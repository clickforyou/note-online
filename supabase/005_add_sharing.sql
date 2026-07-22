-- ============================================================
--  Migration 005 — share notes with other users (by email, read-only)
--  Run once in the Supabase Dashboard → SQL Editor → New query.
-- ============================================================

-- ------------------------------------------------------------
-- 1) profiles: a public mirror of auth.users so the app can
--    resolve an email → user id and display who owns a shared note.
--    (auth.users is not reachable from the client under RLS.)
-- ------------------------------------------------------------
create table if not exists public.profiles (
  id    uuid primary key references auth.users(id) on delete cascade,
  email text not null
);

create unique index if not exists profiles_email_key
  on public.profiles (lower(email));

-- Keep profiles in sync with auth.users.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update of email on auth.users
  for each row execute function public.handle_new_user();

-- Backfill anyone who signed up before this migration.
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do update set email = excluded.email;

alter table public.profiles enable row level security;

-- Team is invite-gated and small: authenticated members may read the
-- directory (needed to look up an email and show owner names).
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated" on public.profiles
  for select using (auth.role() = 'authenticated');

-- ------------------------------------------------------------
-- 2) note_shares: one row per (note, recipient). view-only for now.
--    FKs point at profiles so PostgREST can embed the owner /
--    recipient email in a single query.
-- ------------------------------------------------------------
create table if not exists public.note_shares (
  id          uuid primary key default gen_random_uuid(),
  note_id     uuid not null references public.notes(id)    on delete cascade,
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  shared_with uuid not null references public.profiles(id) on delete cascade,
  permission  text not null default 'view' check (permission in ('view')),
  created_at  timestamptz not null default now(),
  unique (note_id, shared_with)
);

create index if not exists note_shares_recipient_idx
  on public.note_shares (shared_with, created_at desc);
create index if not exists note_shares_note_idx
  on public.note_shares (note_id);

alter table public.note_shares enable row level security;

-- Owner and recipient can both see the share row.
drop policy if exists "note_shares_select" on public.note_shares;
create policy "note_shares_select" on public.note_shares
  for select using (
    owner_id = auth.uid() or shared_with = auth.uid()
  );

-- Only the note's owner may share it, and never with themselves.
drop policy if exists "note_shares_insert" on public.note_shares;
create policy "note_shares_insert" on public.note_shares
  for insert with check (
    owner_id = auth.uid()
    and shared_with <> auth.uid()
    and exists (
      select 1 from public.notes n
      where n.id = note_id and n.user_id = auth.uid()
    )
  );

-- Only the owner may revoke a share.
drop policy if exists "note_shares_delete" on public.note_shares;
create policy "note_shares_delete" on public.note_shares
  for delete using (owner_id = auth.uid());

-- ------------------------------------------------------------
-- 3) Let recipients READ (only) the notes shared with them.
--    No update/delete policy is added, so shared notes stay
--    read-only for the recipient — enforced by the database.
-- ------------------------------------------------------------
drop policy if exists "notes_select_shared" on public.notes;
create policy "notes_select_shared" on public.notes
  for select using (
    exists (
      select 1 from public.note_shares s
      where s.note_id = notes.id and s.shared_with = auth.uid()
    )
  );

-- ------------------------------------------------------------
-- 4) Storage: let recipients view images that belong to a note
--    shared with them (owner's folder is otherwise private).
-- ------------------------------------------------------------
drop policy if exists "note_images_select_shared" on storage.objects;
create policy "note_images_select_shared" on storage.objects
  for select using (
    bucket_id = 'note-images'
    and exists (
      select 1
      from public.note_shares s
      join public.notes n on n.id = s.note_id
      where s.shared_with = auth.uid()
        and storage.objects.name = any (n.images)
    )
  );
