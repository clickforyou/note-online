-- Migration: image attachments on tasks (private Storage + signed URLs)
-- Run once in Supabase SQL Editor.

-- 1) column holding storage paths (not URLs — we sign them on read)
alter table public.notes
  add column if not exists images text[] not null default '{}';

-- 2) private bucket (max 5MB, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'note-images', 'note-images', false, 5242880,
  array['image/png','image/jpeg','image/webp','image/gif']
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 3) RLS on storage.objects — each user owns files under a folder = their uid
drop policy if exists "note_images_select_own" on storage.objects;
create policy "note_images_select_own" on storage.objects
  for select using (
    bucket_id = 'note-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "note_images_insert_own" on storage.objects;
create policy "note_images_insert_own" on storage.objects
  for insert with check (
    bucket_id = 'note-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "note_images_delete_own" on storage.objects;
create policy "note_images_delete_own" on storage.objects
  for delete using (
    bucket_id = 'note-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
