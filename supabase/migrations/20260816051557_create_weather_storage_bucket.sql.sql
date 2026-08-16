/*
# Create weather-data storage bucket

1. Storage
- Create a public storage bucket named `weather-data` to hold archived weather JSON files.
- Files are uploaded by the `weather-atlas` edge function using the service role key.
- The bucket is public so the anon-key frontend can download archived files directly when needed.
2. Security
- No RLS policies are required on a public bucket; access is governed by bucket public flag.
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('weather-data', 'weather-data', true)
ON CONFLICT (id) DO NOTHING;
