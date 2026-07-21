import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Note } from "@/lib/types";
import NoteBoard from "@/components/NoteBoard";

export const dynamic = "force-dynamic";

export default async function Home() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: notes } = await supabase
    .from("notes")
    .select("*")
    .order("pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  return (
    <NoteBoard
      initialNotes={(notes as Note[]) ?? []}
      email={user.email ?? ""}
      userId={user.id}
    />
  );
}
