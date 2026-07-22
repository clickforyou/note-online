import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Note, SharedNote } from "@/lib/types";
import NoteBoard from "@/components/NoteBoard";

export const dynamic = "force-dynamic";

type ShareRow = {
  permission: "view";
  created_at: string;
  note: Note | null;
  owner: { email: string } | null;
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

  return (
    <NoteBoard
      initialNotes={(notes as Note[]) ?? []}
      sharedWithMe={sharedWithMe}
      email={user.email ?? ""}
      userId={user.id}
    />
  );
}
