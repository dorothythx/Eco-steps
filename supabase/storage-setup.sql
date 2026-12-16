-- Eco Steps: private mission evidence storage
-- Run once in the Supabase SQL Editor for the STAGING project first.
-- Each uploaded image is compressed to WebP (max 1 MB) in the browser.

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'mission-evidence',
  'mission-evidence',
  false,
  1048576,
  array['image/webp']::text[]
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 1048576,
  allowed_mime_types = array['image/webp']::text[];

drop policy if exists "Mission evidence: read own or admin" on storage.objects;
create policy "Mission evidence: read own or admin"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'mission-evidence'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_admin()
  )
);

drop policy if exists "Mission evidence: upload own" on storage.objects;
create policy "Mission evidence: upload own"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'mission-evidence'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "Mission evidence: delete own or admin" on storage.objects;
create policy "Mission evidence: delete own or admin"
on storage.objects
for delete
to authenticated
using (
  bucket_id = 'mission-evidence'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_admin()
  )
);
