-- Run once in the Supabase SQL Editor to enable private report photo uploads.
alter table public.reports add column if not exists photo_path text;
grant insert on table public.reports to anon;
grant insert on table public.reports to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('report-images', 'report-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can upload report images" on storage.objects;
create policy "Public can upload report images"
on storage.objects for insert to anon, authenticated
with check (bucket_id = 'report-images' and (storage.foldername(name))[1] = 'reports');

drop policy if exists "Admins can view report images" on storage.objects;
create policy "Admins can view report images"
on storage.objects for select to authenticated
using (bucket_id = 'report-images' and public.is_admin());

drop policy if exists "Admins can delete report images" on storage.objects;
create policy "Admins can delete report images"
on storage.objects for delete to authenticated
using (bucket_id = 'report-images' and public.is_admin());
