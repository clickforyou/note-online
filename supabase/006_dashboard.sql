-- ============================================================
--  Migration 006 — dashboard redesign foundation
--  Adds: favorite / archived / soft-delete on notes, and a
--  per-user tag system (tags + note_tags).
--  Run once in the Supabase Dashboard → SQL Editor → New query.
-- ============================================================

-- ------------------------------------------------------------
-- 1) notes: favorite ⭐, archive 📁, and soft-delete 🗑️ (Trash)
--    deleted_at IS NULL  → live note
--    deleted_at NOT NULL → in Trash (recoverable)
-- ------------------------------------------------------------
alter table public.notes
  add column if not exists favorite boolean not null default false;
alter table public.notes
  add column if not exists archived boolean not null default false;
alter table public.notes
  add column if not exists deleted_at timestamptz;

create index if not exists notes_favorite_idx
  on public.notes (user_id, favorite);
create index if not exists notes_archived_idx
  on public.notes (user_id, archived);
create index if not exists notes_deleted_idx
  on public.notes (user_id, deleted_at);

-- ------------------------------------------------------------
-- 2) tags — per-user labels with a color (DevOps / System / …)
-- ------------------------------------------------------------
create table if not exists public.tags (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null,
  color      text not null default 'blue'
             check (color in (
               'blue', 'green', 'amber', 'purple',
               'pink', 'rose', 'cyan', 'slate'
             )),
  created_at timestamptz not null default now()
);

-- one tag name per user (case-insensitive)
create unique index if not exists tags_user_name_key
  on public.tags (user_id, lower(name));
create index if not exists tags_user_idx on public.tags (user_id);

alter table public.tags enable row level security;

drop policy if exists "tags_select_own" on public.tags;
create policy "tags_select_own" on public.tags
  for select using (auth.uid() = user_id);

drop policy if exists "tags_insert_own" on public.tags;
create policy "tags_insert_own" on public.tags
  for insert with check (auth.uid() = user_id);

drop policy if exists "tags_update_own" on public.tags;
create policy "tags_update_own" on public.tags
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "tags_delete_own" on public.tags;
create policy "tags_delete_own" on public.tags
  for delete using (auth.uid() = user_id);

-- ------------------------------------------------------------
-- 3) note_tags — which tags are on which note (many-to-many)
-- ------------------------------------------------------------
create table if not exists public.note_tags (
  note_id uuid not null references public.notes(id) on delete cascade,
  tag_id  uuid not null references public.tags(id)  on delete cascade,
  primary key (note_id, tag_id)
);

create index if not exists note_tags_tag_idx on public.note_tags (tag_id);

alter table public.note_tags enable row level security;

-- You may link/read/unlink a tag only on notes you own, using tags you own.
drop policy if exists "note_tags_select" on public.note_tags;
create policy "note_tags_select" on public.note_tags
  for select using (
    exists (
      select 1 from public.notes n
      where n.id = note_id and n.user_id = auth.uid()
    )
  );

drop policy if exists "note_tags_insert" on public.note_tags;
create policy "note_tags_insert" on public.note_tags
  for insert with check (
    exists (
      select 1 from public.notes n
      where n.id = note_id and n.user_id = auth.uid()
    )
    and exists (
      select 1 from public.tags t
      where t.id = tag_id and t.user_id = auth.uid()
    )
  );

drop policy if exists "note_tags_delete" on public.note_tags;
create policy "note_tags_delete" on public.note_tags
  for delete using (
    exists (
      select 1 from public.notes n
      where n.id = note_id and n.user_id = auth.uid()
    )
  );
