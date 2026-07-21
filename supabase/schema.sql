-- ============================================================
--  สมุดโน้ต (note-online) — Supabase schema
--  Run this in the Supabase Dashboard → SQL Editor → New query
-- ============================================================

create extension if not exists "pgcrypto";

create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  content    text not null default '',
  color      text not null default 'yellow'
             check (color in ('yellow', 'green', 'pink', 'blue', 'purple')),
  pinned     boolean not null default false,
  done       boolean not null default false,
  due_date   date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- If the table already exists from an earlier version, add the columns:
alter table public.notes add column if not exists pinned boolean not null default false;
alter table public.notes add column if not exists done boolean not null default false;
alter table public.notes add column if not exists due_date date;

create index if not exists notes_user_updated_idx
  on public.notes (user_id, pinned desc, updated_at desc);
create index if not exists notes_due_idx
  on public.notes (user_id, due_date);

-- Row Level Security: each user only sees / edits their own notes.
alter table public.notes enable row level security;

drop policy if exists "notes_select_own" on public.notes;
create policy "notes_select_own" on public.notes
  for select using (auth.uid() = user_id);

drop policy if exists "notes_insert_own" on public.notes;
create policy "notes_insert_own" on public.notes
  for insert with check (auth.uid() = user_id);

drop policy if exists "notes_update_own" on public.notes;
create policy "notes_update_own" on public.notes
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "notes_delete_own" on public.notes;
create policy "notes_delete_own" on public.notes
  for delete using (auth.uid() = user_id);
