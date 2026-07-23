import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Note, SharedNote, SharedOutNote, Tag } from "@/lib/types";
import NoteBoard from "@/components/NoteBoard";

export const dynamic = "force-dynamic";

type ShareRow = {
  permission: "view";
  created_at: string;
  note: Note | null;
  owner: { email: string } | null;
};

type OutShareRow = {
  note_id: string;
  created_at: string;
  note: Note | null;
  recipient: { email: string } | null;
};

export default async function Home() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // My own notes (editable board).
  const { data: notes } = await supabase
    .from("notes")
    .select("*")
    .eq("user_id", user.id)
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  // Notes other people shared with me (read-only), with the owner's email.
  const { data: shareRows } = await supabase
    .from("note_shares")
    .select(
      "permission, created_at, note:notes(*), owner:profiles!note_shares_owner_id_fkey(email)",
    )
    .eq("shared_with", user.id)
    .order("created_at", { ascending: false });

  const sharedWithMe: SharedNote[] = ((shareRows as ShareRow[] | null) ?? [])
    .filter((r) => r.note)
    .map((r) => ({
      note: r.note as Note,
      owner_email: r.owner?.email ?? "ไม่ทราบผู้แชร์",
      permission: r.permission,
      shared_at: r.created_at,
    }));

  // Notes I have shared out — so I can see what I shared and with whom.
  const { data: outRows } = await supabase
    .from("note_shares")
    .select(
      "note_id, created_at, note:notes(*), recipient:profiles!note_shares_shared_with_fkey(email)",
    )
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  const shareCounts: Record<string, number> = {};
  const outByNote = new Map<string, SharedOutNote>();
  for (const r of (outRows as OutShareRow[] | null) ?? []) {
    if (!r.note) continue;
    shareCounts[r.note_id] = (shareCounts[r.note_id] ?? 0) + 1;
    const existing = outByNote.get(r.note_id);
    if (existing) {
      if (r.recipient?.email) existing.recipients.push(r.recipient.email);
    } else {
      outByNote.set(r.note_id, {
        note: r.note,
        recipients: r.recipient?.email ? [r.recipient.email] : [],
        shared_at: r.created_at,
      });
    }
  }
  const sharedByMe: SharedOutNote[] = [...outByNote.values()];

  // Tags + which notes carry which tag.
  const { data: tags } = await supabase
    .from("tags")
    .select("*")
    .order("created_at", { ascending: true });

  const { data: noteTagRows } = await supabase
    .from("note_tags")
    .select("note_id, tag_id");

  const noteTags: Record<string, string[]> = {};
  for (const r of (noteTagRows as { note_id: string; tag_id: string }[] | null) ??
    []) {
    (noteTags[r.note_id] ??= []).push(r.tag_id);
  }

  return (
    <NoteBoard
      initialNotes={(notes as Note[]) ?? []}
      sharedWithMe={sharedWithMe}
      sharedByMe={sharedByMe}
      shareCounts={shareCounts}
      initialTags={(tags as Tag[]) ?? []}
      initialNoteTags={noteTags}
      email={user.email ?? ""}
      userId={user.id}
    />
  );
}
