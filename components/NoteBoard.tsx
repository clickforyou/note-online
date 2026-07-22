"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  COLORS,
  type Note,
  type NoteColor,
  type SharedNote,
  type SharedOutNote,
} from "@/lib/types";
import NewNoteCard from "./NewNoteCard";
import NoteCard from "./NoteCard";
import CalendarView from "./CalendarView";
import ConfirmDialog from "./ConfirmDialog";
import ShareDialog from "./ShareDialog";
import Toaster, { type ToastItem, type ToastType } from "./Toast";

type View = "list" | "calendar" | "shared" | "sharedby";

const BUCKET = "note-images";

export default function NoteBoard({
  initialNotes,
  sharedWithMe = [],
  sharedByMe = [],
  shareCounts = {},
  email,
  userId,
}: {
  initialNotes: Note[];
  sharedWithMe?: SharedNote[];
  sharedByMe?: SharedOutNote[];
  shareCounts?: Record<string, number>;
  email: string;
  userId: string;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [notes, setNotes] = useState<Note[]>(initialNotes);
  const [view, setView] = useState<View>("list");
  const [query, setQuery] = useState("");
  const [colorFilter, setColorFilter] = useState<NoteColor | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<Note | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastId = useRef(0);

  function showToast(message: string, type: ToastType = "error") {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => {
      setToasts((t) => t.filter((x) => x.id !== id));
    }, 3000);
  }

  function dismissToast(id: number) {
    setToasts((t) => t.filter((x) => x.id !== id));
  }

  function sortNotes(list: Note[]) {
    return [...list].sort((a, b) => {
      // Pinned notes always float to the top.
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return (
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
    });
  }

  const filteredNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (colorFilter && n.color !== colorFilter) return false;
      if (q && !n.content.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [notes, query, colorFilter]);

  const filteredShared = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sharedWithMe.filter((s) => {
      if (colorFilter && s.note.color !== colorFilter) return false;
      if (
        q &&
        !s.note.content.toLowerCase().includes(q) &&
        !s.owner_email.toLowerCase().includes(q)
      )
        return false;
      return true;
    });
  }, [sharedWithMe, query, colorFilter]);

  const filteredSharedByMe = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sharedByMe.filter((s) => {
      if (colorFilter && s.note.color !== colorFilter) return false;
      if (
        q &&
        !s.note.content.toLowerCase().includes(q) &&
        !s.recipients.some((e) => e.toLowerCase().includes(q))
      )
        return false;
      return true;
    });
  }, [sharedByMe, query, colorFilter]);

  async function createNote(
    content: string,
    color: NoteColor,
    due_date: string | null,
    images: string[] = [],
  ) {
    const { data, error } = await supabase
      .from("notes")
      .insert({ content, color, due_date, images })
      .select()
      .single();
    if (error) {
      showToast("บันทึกไม่สำเร็จ: " + error.message);
      return;
    }
    setNotes((prev) => sortNotes([data as Note, ...prev]));
    showToast("เพิ่มงานแล้ว", "success");
  }

  // ---- Image storage (private bucket + signed URLs) ----
  async function uploadFiles(files: File[]): Promise<string[]> {
    const paths: string[] = [];
    for (const file of files) {
      const ext = (file.name.split(".").pop() || "png").toLowerCase();
      const path = `${userId}/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, { contentType: file.type });
      if (error) {
        showToast("อัปโหลดรูปไม่สำเร็จ: " + error.message);
        continue;
      }
      paths.push(path);
    }
    return paths;
  }

  async function signImages(paths: string[]): Promise<Record<string, string>> {
    if (paths.length === 0) return {};
    const { data } = await supabase.storage
      .from(BUCKET)
      .createSignedUrls(paths, 60 * 60 * 8);
    const map: Record<string, string> = {};
    data?.forEach((d) => {
      if (d.path && d.signedUrl) map[d.path] = d.signedUrl;
    });
    return map;
  }

  async function addImages(note: Note, files: File[]) {
    const paths = await uploadFiles(files);
    if (paths.length === 0) return;
    await patchNote(note.id, { images: [...(note.images ?? []), ...paths] });
    showToast("แนบรูปแล้ว", "success");
  }

  async function removeImage(note: Note, path: string) {
    await supabase.storage.from(BUCKET).remove([path]);
    await patchNote(note.id, {
      images: (note.images ?? []).filter((p) => p !== path),
    });
  }

  async function removeFiles(paths: string[]) {
    if (paths.length > 0) await supabase.storage.from(BUCKET).remove(paths);
  }

  // Generic optimistic update used by all field edits.
  async function patchNote(
    id: string,
    patch: Partial<Note>,
    opts: { toast?: string } = {},
  ) {
    const prev = notes;
    setNotes((cur) =>
      sortNotes(cur.map((n) => (n.id === id ? { ...n, ...patch } : n))),
    );
    const { data, error } = await supabase
      .from("notes")
      .update(patch)
      .eq("id", id)
      .select()
      .single();
    if (error) {
      showToast("อัปเดตไม่สำเร็จ: " + error.message);
      setNotes(prev);
      return;
    }
    setNotes((cur) =>
      sortNotes(cur.map((n) => (n.id === id ? (data as Note) : n))),
    );
    if (opts.toast) showToast(opts.toast, "success");
  }

  function saveNote(id: string, content: string, color: NoteColor) {
    return patchNote(
      id,
      { content, color, updated_at: new Date().toISOString() },
      { toast: "บันทึกแล้ว" },
    );
  }

  const togglePin = (id: string, pinned: boolean) =>
    patchNote(id, { pinned });
  const toggleDone = (id: string, done: boolean) => patchNote(id, { done });
  const setDue = (id: string, due_date: string | null) =>
    patchNote(id, { due_date });

  async function confirmDelete() {
    const id = pendingDelete;
    setPendingDelete(null);
    if (!id) return;
    const prev = notes;
    const target = notes.find((n) => n.id === id);
    setNotes((cur) => cur.filter((n) => n.id !== id));
    const { error } = await supabase.from("notes").delete().eq("id", id);
    if (error) {
      showToast("ลบไม่สำเร็จ: " + error.message);
      setNotes(prev);
    } else {
      if (target?.images?.length) {
        await supabase.storage.from(BUCKET).remove(target.images);
      }
      showToast("ลบงานแล้ว", "success");
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const MASONRY = "gap-4 sm:columns-2 xl:columns-3";
  const pinnedNotes = filteredNotes.filter((n) => n.pinned);
  const otherNotes = filteredNotes.filter((n) => !n.pinned);
  const filtering = Boolean(query || colorFilter);

  const renderNote = (n: Note) => (
    <div key={n.id} className="mb-4 break-inside-avoid">
      <NoteCard
        note={n}
        shareCount={shareCounts[n.id] ?? 0}
        onExpand={openExpand}
        onShare={setShareTarget}
        onSave={saveNote}
        onDelete={setPendingDelete}
        onTogglePin={togglePin}
        onToggleDone={toggleDone}
        onSetDue={setDue}
        onAddImages={addImages}
        onRemoveImage={removeImage}
        signImages={signImages}
      />
    </div>
  );

  const renderShared = (s: SharedNote) => (
    <div key={s.note.id} className="mb-4 break-inside-avoid">
      <NoteCard
        note={s.note}
        readOnly
        ownerEmail={s.owner_email}
        onExpand={openExpand}
        signImages={signImages}
      />
    </div>
  );

  const renderSharedByMe = (item: SharedOutNote) => (
    <div key={item.note.id} className="mb-4 break-inside-avoid">
      <NoteCard
        note={item.note}
        shareCount={item.recipients.length}
        onExpand={openExpand}
        onShare={setShareTarget}
        onSave={saveNote}
        onDelete={setPendingDelete}
        onTogglePin={togglePin}
        onToggleDone={toggleDone}
        onSetDue={setDue}
        onAddImages={addImages}
        onRemoveImage={removeImage}
        signImages={signImages}
      />
      {item.recipients.length > 0 && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1 px-1">
          <span className="text-[11px] text-slate-400">แชร์ให้:</span>
          {item.recipients.map((email) => (
            <span
              key={email}
              className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
            >
              {email}
            </span>
          ))}
        </div>
      )}
    </div>
  );

  function openExpand(n: Note) {
    setExpandedId(n.id);
  }

  function closeShareDialog() {
    setShareTarget(null);
    // Re-fetch server data so share counts / lists reflect the change.
    router.refresh();
  }

  // Keep the modal in sync with live state (own notes update after edits).
  const expandedOwn = expandedId
    ? notes.find((n) => n.id === expandedId) ?? null
    : null;
  const expandedShared =
    expandedId && !expandedOwn
      ? sharedWithMe.find((s) => s.note.id === expandedId) ?? null
      : null;

  // Close the enlarged note on Escape.
  useEffect(() => {
    if (!expandedId) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setExpandedId(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expandedId]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Header */}
      <header className="mb-6 flex items-center justify-between gap-2 sm:mb-8">
        <div className="flex items-center gap-2 text-slate-800">
          <NoteIcon />
          <h1 className="text-xl font-bold sm:text-2xl">สมุดโน้ต</h1>
        </div>

        <nav className="flex items-center gap-0.5 text-sm font-medium text-sky-600 sm:gap-1">
          <button
            onClick={() => setView("list")}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 transition hover:bg-sky-50 sm:px-3 ${
              view === "list" ? "bg-sky-50" : ""
            }`}
          >
            <ListIcon />
            <span className="hidden min-[420px]:inline">รายวัน</span>
          </button>
          <button
            onClick={() => setView("calendar")}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 transition hover:bg-sky-50 sm:px-3 ${
              view === "calendar" ? "bg-sky-50" : ""
            }`}
          >
            <CalIcon />
            <span className="hidden min-[420px]:inline">ปฏิทิน</span>
          </button>
          <button
            onClick={() => setView("shared")}
            className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-2 transition hover:bg-sky-50 sm:px-3 ${
              view === "shared" ? "bg-sky-50" : ""
            }`}
          >
            <InboxIcon />
            <span className="hidden min-[420px]:inline">แชร์กับฉัน</span>
            {sharedWithMe.length > 0 && (
              <span className="ml-0.5 rounded-full bg-sky-600 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                {sharedWithMe.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setView("sharedby")}
            className={`relative flex items-center gap-1.5 rounded-lg px-2.5 py-2 transition hover:bg-sky-50 sm:px-3 ${
              view === "sharedby" ? "bg-sky-50" : ""
            }`}
          >
            <ShareIcon />
            <span className="hidden min-[420px]:inline">ฉันแชร์ไป</span>
            {sharedByMe.length > 0 && (
              <span className="ml-0.5 rounded-full bg-slate-400 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
                {sharedByMe.length}
              </span>
            )}
          </button>
          <button
            onClick={signOut}
            title={email ? `ออกจากระบบ (${email})` : "ออกจากระบบ"}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 transition hover:bg-sky-50 sm:px-3"
          >
            <LogoutIcon />
          </button>
        </nav>
      </header>

      {/* Toolbar: search + color filter */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            <SearchIcon />
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาโน้ต..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-slate-400"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setColorFilter(null)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
              colorFilter === null
                ? "bg-slate-800 text-white"
                : "bg-white text-slate-500 hover:bg-slate-100"
            }`}
          >
            ทั้งหมด
          </button>
          {COLORS.map((c) => (
            <button
              key={c.key}
              onClick={() =>
                setColorFilter((cur) => (cur === c.key ? null : c.key))
              }
              title={`กรองสี ${c.key}`}
              className="h-6 w-6 rounded-full transition hover:scale-110"
              style={{
                backgroundColor: c.dot,
                boxShadow:
                  colorFilter === c.key
                    ? "0 0 0 2px #ffffff, 0 0 0 4px rgba(30,41,59,0.75)"
                    : "none",
              }}
            />
          ))}
        </div>
      </div>

      {view === "list" ? (
        <>
          {/* Composer — always on top and prominent, never pushed down by pins */}
          {!filtering && (
            <div className="mb-7 max-w-2xl">
              <NewNoteCard
                onCreate={createNote}
                uploadFiles={uploadFiles}
                signImages={signImages}
                removeFiles={removeFiles}
              />
            </div>
          )}

          {/* Pinned section */}
          {pinnedNotes.length > 0 && (
            <section className="mb-7">
              <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <PinBadge /> ปักหมุด
              </div>
              <div className={MASONRY}>{pinnedNotes.map(renderNote)}</div>
            </section>
          )}

          {/* Others section */}
          <section>
            {pinnedNotes.length > 0 && otherNotes.length > 0 && (
              <div className="mb-3 text-xs font-semibold text-slate-500">
                อื่น ๆ
              </div>
            )}
            <div className={MASONRY}>{otherNotes.map(renderNote)}</div>
          </section>

          {filteredNotes.length === 0 && filtering && (
            <p className="py-10 text-center text-sm text-slate-400">
              ไม่พบงานที่ตรงกับเงื่อนไข
            </p>
          )}
        </>
      ) : view === "calendar" ? (
        <CalendarView
          notes={filteredNotes}
          onExpand={openExpand}
          onSave={saveNote}
          onDelete={setPendingDelete}
          onTogglePin={togglePin}
          onToggleDone={toggleDone}
          onSetDue={setDue}
          onAddImages={addImages}
          onRemoveImage={removeImage}
          signImages={signImages}
        />
      ) : view === "shared" ? (
        <section>
          {sharedWithMe.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-500">
                <InboxIcon />
              </span>
              <p className="text-sm font-medium text-slate-600">
                ยังไม่มีใครแชร์งานให้คุณ
              </p>
              <p className="text-xs text-slate-400">
                เมื่อมีคนแชร์งานให้ งานเหล่านั้นจะมาโผล่ที่นี่ (ดูอย่างเดียว)
              </p>
            </div>
          ) : (
            <>
              <div className={MASONRY}>{filteredShared.map(renderShared)}</div>
              {filteredShared.length === 0 && filtering && (
                <p className="py-10 text-center text-sm text-slate-400">
                  ไม่พบงานที่ตรงกับเงื่อนไข
                </p>
              )}
            </>
          )}
        </section>
      ) : (
        <section>
          {sharedByMe.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <ShareIcon />
              </span>
              <p className="text-sm font-medium text-slate-600">
                คุณยังไม่ได้แชร์งานให้ใคร
              </p>
              <p className="text-xs text-slate-400">
                กดปุ่มแชร์บนการ์ดงาน เพื่อส่งให้เพื่อนร่วมทีมดู (ดูอย่างเดียว)
              </p>
            </div>
          ) : (
            <>
              <div className={MASONRY}>
                {filteredSharedByMe.map(renderSharedByMe)}
              </div>
              {filteredSharedByMe.length === 0 && filtering && (
                <p className="py-10 text-center text-sm text-slate-400">
                  ไม่พบงานที่ตรงกับเงื่อนไข
                </p>
              )}
            </>
          )}
        </section>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        danger
        title="ลบโน้ตนี้?"
        message="เมื่อลบแล้วจะไม่สามารถกู้คืนได้"
        confirmLabel="ลบ"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />

      {shareTarget && (
        <ShareDialog
          note={shareTarget}
          userId={userId}
          onClose={closeShareDialog}
          showToast={showToast}
        />
      )}

      {(expandedOwn || expandedShared) && (
        <div className="fixed inset-0 z-40 overflow-y-auto">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px] animate-[fadeIn_120ms_ease-out]"
            onClick={() => setExpandedId(null)}
          />
          <div className="relative flex min-h-full items-start justify-center p-4 sm:p-8">
            <div className="relative w-full max-w-2xl animate-[popIn_140ms_ease-out]">
              <button
                type="button"
                onClick={() => setExpandedId(null)}
                title="ปิด"
                className="absolute -right-1 -top-1 z-10 rounded-full bg-white p-2 text-slate-500 shadow-lg transition hover:text-slate-800 sm:-right-3 sm:-top-3"
              >
                <CloseIcon />
              </button>
              {expandedOwn ? (
                <NoteCard
                  note={expandedOwn}
                  variant="detail"
                  shareCount={shareCounts[expandedOwn.id] ?? 0}
                  onShare={setShareTarget}
                  onSave={saveNote}
                  onDelete={(id) => {
                    setExpandedId(null);
                    setPendingDelete(id);
                  }}
                  onTogglePin={togglePin}
                  onToggleDone={toggleDone}
                  onSetDue={setDue}
                  onAddImages={addImages}
                  onRemoveImage={removeImage}
                  signImages={signImages}
                />
              ) : expandedShared ? (
                <NoteCard
                  note={expandedShared.note}
                  variant="detail"
                  readOnly
                  ownerEmail={expandedShared.owner_email}
                  signImages={signImages}
                />
              ) : null}
            </div>
          </div>
        </div>
      )}

      <Toaster items={toasts} onDismiss={dismissToast} />
    </div>
  );
}

function NoteIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5z" />
      <path d="M15 3v6h6" />
    </svg>
  );
}
function ShareIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.59 13.51 6.83 3.98M15.41 6.51 8.59 10.49" />
    </svg>
  );
}
function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
function InboxIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </svg>
  );
}
function PinBadge() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="#f59e0b" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}
function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}
function ListIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
    </svg>
  );
}
function CalIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}
function LogoutIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="m16 17 5-5-5-5M21 12H9" />
    </svg>
  );
}
