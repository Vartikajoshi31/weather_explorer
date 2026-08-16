import { createClient, type FunctionInvokeOptions } from '@supabase/supabase-js'

export type WeatherFile = {
  name: string
  size: number
  created_at: string
}

export type WeatherPayload = {
  latitude: number
  longitude: number
  start_date: string
  end_date: string
  daily: {
    time: string[]
    temperature_2m_max: number[]
    temperature_2m_min: number[]
    apparent_temperature_max: number[]
    apparent_temperature_min: number[]
  }
}

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)

export async function callWeatherApi<T>(path: string, body?: unknown): Promise<T> {
  const options: FunctionInvokeOptions = body ? { body: JSON.stringify(body) } : {}
  const { data, error } = await supabase.functions.invoke<T>(path, options)
  if (error) throw new Error(error.message || 'The weather service is unavailable.')
  if (!data) throw new Error('The weather service returned no data.')
  return data
}

export async function fetchWeatherFiles(): Promise<WeatherFile[]> {
  const response = await callWeatherApi<{ files: WeatherFile[] }>('weather-atlas/list-weather-files')
  return response.files
}

export async function storeWeatherData(input: {
  latitude: number
  longitude: number
  start_date: string
  end_date: string
}): Promise<{ file: string }> {
  const response = await callWeatherApi<{ file: string }>('weather-atlas/store-weather-data', input)
  return { file: response.file }
}

export async function fetchWeatherFile(file: string): Promise<WeatherPayload> {
  const response = await callWeatherApi<{ data: WeatherPayload }>(
    `weather-atlas/weather-file-content/${encodeURIComponent(file)}`,
  )
  return response.data
}
