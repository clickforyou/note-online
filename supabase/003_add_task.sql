-- Migration: turn notes into "งาน" — add done status + due date
-- Run once in Supabase SQL Editor.
alter table public.notes
  add column if not exists done boolean not null default false;

alter table public.notes
  add column if not exists due_date date;

create index if not exists notes_due_idx
  on public.notes (user_id, due_date);
