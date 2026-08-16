import { createClient } from "npm:@supabase/supabase-js@2.49.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};
const bucket = "weather-data";
const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

type WeatherInput = { latitude: number; longitude: number; start_date: string; end_date: string };

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

function validateInput(input: WeatherInput) {
  if (!Number.isFinite(input.latitude) || input.latitude < -90 || input.latitude > 90) return "Latitude must be between -90 and 90.";
  if (!Number.isFinite(input.longitude) || input.longitude < -180 || input.longitude > 180) return "Longitude must be between -180 and 180.";
  const start = new Date(`${input.start_date}T00:00:00Z`);
  const end = new Date(`${input.end_date}T00:00:00Z`);
  const days = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.start_date) || !/^\d{4}-\d{2}-\d{2}$/.test(input.end_date) || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "Dates must use YYYY-MM-DD format.";
  if (days < 1) return "End date must be on or after start date.";
  if (days > 31) return "Date range cannot exceed 31 days.";
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  try {
    const url = new URL(req.url);
    const route = url.pathname.split("/functions/v1/weather-atlas")[1] || "";
    if (req.method === "POST" && route === "/store-weather-data") {
      const input = await req.json() as WeatherInput;
      const validationError = validateInput(input);
      if (validationError) return response({ status: "error", message: validationError }, 400);
      const apiUrl = new URL("https://archive-api.open-meteo.com/v1/archive");
      apiUrl.search = new URLSearchParams({ latitude: String(input.latitude), longitude: String(input.longitude), start_date: input.start_date, end_date: input.end_date, daily: "temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min", timezone: "UTC" }).toString();
      const weatherResponse = await fetch(apiUrl);
      if (!weatherResponse.ok) return response({ status: "error", message: "Open-Meteo could not provide data for this request." }, 502);
      const weather = await weatherResponse.json();
      const file = `weather_${input.latitude}_${input.longitude}_${input.start_date}_${input.end_date}_${Date.now()}.json`;
      const upload = await supabase.storage.from(bucket).upload(file, JSON.stringify({ latitude: input.latitude, longitude: input.longitude, start_date: input.start_date, end_date: input.end_date, daily: weather.daily }), { contentType: "application/json", upsert: false });
      if (upload.error) return response({ status: "error", message: "Weather was fetched but could not be archived." }, 500);
      return response({ status: "ok", file });
    }
    if (req.method === "GET" && route === "/list-weather-files") {
      const listing = await supabase.storage.from(bucket).list("", { limit: 100, sortBy: { column: "created_at", order: "desc" } });
      if (listing.error) return response({ status: "error", message: "Stored files could not be loaded." }, 500);
      return response({ files: (listing.data || []).filter((file) => file.name.endsWith(".json")).map((file) => ({ name: file.name, size: file.metadata?.size || 0, created_at: file.created_at })) });
    }
    if (req.method === "GET" && route.startsWith("/weather-file-content/")) {
      const file = decodeURIComponent(route.replace("/weather-file-content/", ""));
      if (!file || file.includes("/") || !file.endsWith(".json")) return response({ status: "error", message: "File not found." }, 404);
      const downloaded = await supabase.storage.from(bucket).download(file);
      if (downloaded.error) return response({ status: "error", message: "File not found." }, 404);
      return response({ data: await downloaded.data.json() });
    }
    return response({ status: "error", message: "Route not found." }, 404);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return response({ status: "error", message }, 500);
  }
});
