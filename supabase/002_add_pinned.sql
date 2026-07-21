-- Migration: add pin support (run once in Supabase SQL Editor)
alter table public.notes
  add column if not exists pinned boolean not null default false;

create index if not exists notes_user_updated_idx
  on public.notes (user_id, pinned desc, updated_at desc);
