"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  COLORS,
  TAG_COLORS,
  type Note,
  type NoteColor,
  type SharedNote,
  type SharedOutNote,
  type Tag,
  type TagColor,
} from "@/lib/types";
import NewNoteCard from "./NewNoteCard";
import NoteCard from "./NoteCard";
import NoteList from "./NoteList";
import CalendarView from "./CalendarView";
import ConfirmDialog from "./ConfirmDialog";
import ShareDialog from "./ShareDialog";
import TagManager from "./TagManager";
import CommandPalette from "./CommandPalette";
import Toaster, { type ToastItem, type ToastType } from "./Toast";
import Sidebar, { type Section, type NavCounts } from "./shell/Sidebar";
import TopBar from "./shell/TopBar";
import StatCards from "./shell/StatCards";
import SortMenu, { type Sort } from "./shell/SortMenu";

const BUCKET = "note-images";

const TITLES: Record<Section, string> = {
  all: "โน้ตทั้งหมด",
  favorites: "รายการโปรด",
  today: "วันนี้",
  pinned: "ปักหมุด",
  archive: "เก็บถาวร",
  trash: "ถังขยะ",
  calendar: "ปฏิทิน",
  shared: "แชร์กับฉัน",
  sharedby: "ฉันแชร์ไป",
};

const NOTE_SECTIONS: Section[] = [
  "all",
  "favorites",
  "today",
  "pinned",
  "archive",
  "trash",
];

function pad(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

/**
 * Downscale + re-encode an image in the browser before upload so we store a
 * web-sized file (fast to fetch) instead of the original multi-MB photo.
 * Animated GIFs and already-small files are left untouched.
 */
async function compressImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const MAX = 1600;
    let { width, height } = bitmap;
    if (width > MAX || height > MAX) {
      const scale = MAX / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, "image/webp", 0.82),
    );
    if (!blob || blob.size >= file.size) return file; // keep original if no win
    const name = file.name.replace(/\.[^.]+$/, "") + ".webp";
    return new File([blob], name, { type: "image/webp" });
  } catch {
    return file;
  }
}

function sortList(list: Note[], sort: Sort, pinnedFirst: boolean) {
  const dir = sort.dir === "asc" ? 1 : -1;
  const sorted = [...list].sort((a, b) => {
    let cmp = 0;
    switch (sort.key) {
      case "created":
        cmp =
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        break;
      case "due":
        if (!a.due_date && !b.due_date) cmp = 0;
        else if (!a.due_date) return 1; // nulls last
        else if (!b.due_date) return -1;
        else cmp = a.due_date.localeCompare(b.due_date);
        break;
      case "title":
        cmp = a.content.localeCompare(b.content, "th");
        break;
      default:
        cmp =
          new Date(a.updated_at).getTime() - new Date(b.updated_at).getTime();
    }
    return cmp * dir;
  });
  // Pinned float to the top (stable sort keeps the order above).
  if (pinnedFirst)
    sorted.sort((a, b) => (a.pinned === b.pinned ? 0 : a.pinned ? -1 : 1));
  return sorted;
}

export default function NoteBoard({
  initialNotes,
  sharedWithMe = [],
  sharedByMe = [],
  shareCounts = {},
  initialTags = [],
  initialNoteTags = {},
  email,
  userId,
}: {
  initialNotes: Note[];
  sharedWithMe?: SharedNote[];
  sharedByMe?: SharedOutNote[];
  shareCounts?: Record<string, number>;
  initialTags?: Tag[];
  initialNoteTags?: Record<string, string[]>;
  email: string;
  userId: string;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [notes, setNotes] = useState<Note[]>(initialNotes);
  const [section, setSection] = useState<Section>("all");
  const [sort, setSort] = useState<Sort>({ key: "updated", dir: "desc" });
  const [layout, setLayout] = useState<"comfortable" | "compact" | "list">(
    "comfortable",
  );
  const [query, setQuery] = useState("");
  const [colorFilter, setColorFilter] = useState<NoteColor | null>(null);
  const [quickFilter, setQuickFilter] = useState<"images" | "week" | null>(null);
  const [tags, setTags] = useState<Tag[]>(initialTags);
  const [noteTags, setNoteTags] =
    useState<Record<string, string[]>>(initialNoteTags);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [tagManagerOpen, setTagManagerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [storageBytes, setStorageBytes] = useState<number | null>(null);
  const [seenShares, setSeenShares] = useState<Set<string>>(new Set());
  const [confirmEmpty, setConfirmEmpty] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<Note | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(true); // default = ย่อ
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastId = useRef(0);
  // Cache signed URLs by path so we never re-sign the same image.
  const urlCacheRef = useRef<Record<string, string>>({});

  // Remember the chosen layout (grid density / list) across sessions.
  useEffect(() => {
    const saved = localStorage.getItem("note-layout");
    if (saved === "compact" || saved === "comfortable" || saved === "list")
      setLayout(saved);
  }, []);
  useEffect(() => {
    localStorage.setItem("note-layout", layout);
  }, [layout]);

  // Sidebar collapse — default collapsed; only expand if the user chose so.
  useEffect(() => {
    if (localStorage.getItem("note-sidebar") === "expanded") setCollapsed(false);
  }, []);

  // Real storage usage = sum of image sizes in this user's bucket folder.
  useEffect(() => {
    let active = true;
    supabase.storage
      .from(BUCKET)
      .list(userId, { limit: 1000 })
      .then(({ data }) => {
        if (!active || !data) return;
        const total = data.reduce(
          (a, f) => a + ((f.metadata?.size as number) ?? 0),
          0,
        );
        setStorageBytes(total);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function toggleCollapse() {
    setCollapsed((c) => {
      const next = !c;
      localStorage.setItem("note-sidebar", next ? "collapsed" : "expanded");
      return next;
    });
  }

  // Restore theme from storage on mount (authoritative — not reliant on the
  // pre-paint script), so a refresh keeps the chosen theme.
  useEffect(() => {
    const saved = localStorage.getItem("note-theme");
    const isDark =
      saved === "dark" ||
      (!saved &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", isDark);
    setTheme(isDark ? "dark" : "light");
  }, []);
  function toggleTheme() {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      localStorage.setItem("note-theme", next);
      return next;
    });
  }

  // Notifications = shares I haven't looked at yet (cleared on open).
  useEffect(() => {
    try {
      const raw = localStorage.getItem("note-seen-shares");
      if (raw) setSeenShares(new Set(JSON.parse(raw) as string[]));
    } catch {
      /* ignore */
    }
  }, []);
  const unseenShares = sharedWithMe.filter(
    (s) => !seenShares.has(s.note.id),
  ).length;
  function openSharedAndClear() {
    const ids = sharedWithMe.map((s) => s.note.id);
    setSeenShares(new Set(ids));
    localStorage.setItem("note-seen-shares", JSON.stringify(ids));
    selectSection("shared");
  }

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

  function reorder(list: Note[]) {
    return sortList(list, sort, true);
  }

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(
    now.getDate(),
  )}`;
  const weekEnd = new Date(now);
  weekEnd.setDate(now.getDate() + 6);
  const weekEndStr = `${weekEnd.getFullYear()}-${pad(
    weekEnd.getMonth() + 1,
  )}-${pad(weekEnd.getDate())}`;

  const counts: NavCounts = useMemo(() => {
    const live = notes.filter((n) => !n.deleted_at);
    const active = live.filter((n) => !n.archived);
    return {
      all: active.length,
      favorites: active.filter((n) => n.favorite).length,
      today: active.filter((n) => n.due_date === todayStr).length,
      pinned: active.filter((n) => n.pinned).length,
      archive: live.filter((n) => n.archived).length,
      trash: notes.filter((n) => n.deleted_at).length,
      calendar: 0,
      shared: sharedWithMe.length,
      sharedby: sharedByMe.length,
    };
  }, [notes, sharedWithMe, sharedByMe, todayStr]);

  const sectionBase = useMemo(() => {
    const active = notes.filter((n) => !n.deleted_at && !n.archived);
    switch (section) {
      case "favorites":
        return active.filter((n) => n.favorite);
      case "today":
        return active.filter((n) => n.due_date === todayStr);
      case "pinned":
        return active.filter((n) => n.pinned);
      case "archive":
        return notes.filter((n) => !n.deleted_at && n.archived);
      case "trash":
        return notes.filter((n) => n.deleted_at);
      default:
        return active; // all / calendar
    }
  }, [notes, section, todayStr]);

  const visibleNotes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sectionBase.filter((n) => {
      if (colorFilter && n.color !== colorFilter) return false;
      if (q && !n.content.toLowerCase().includes(q)) return false;
      if (quickFilter === "images" && (n.images?.length ?? 0) === 0)
        return false;
      if (
        quickFilter === "week" &&
        (!n.due_date || n.due_date < todayStr || n.due_date > weekEndStr)
      )
        return false;
      if (tagFilter && !(noteTags[n.id] ?? []).includes(tagFilter))
        return false;
      return true;
    });
    return sortList(list, sort, section !== "trash");
  }, [
    sectionBase,
    query,
    colorFilter,
    quickFilter,
    tagFilter,
    noteTags,
    sort,
    section,
    todayStr,
    weekEndStr,
  ]);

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
    setNotes((prev) => reorder([data as Note, ...prev]));
    showToast("เพิ่มงานแล้ว", "success");
  }

  // ---- Image storage (private bucket + signed URLs) ----
  async function uploadFiles(files: File[]): Promise<string[]> {
    const paths: string[] = [];
    for (const raw of files) {
      const file = await compressImage(raw);
      const ext = (file.type.split("/")[1] || "png").toLowerCase();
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
    const cache = urlCacheRef.current;
    const missing = paths.filter((p) => p && !cache[p]);
    if (missing.length > 0) {
      const { data } = await supabase.storage
        .from(BUCKET)
        .createSignedUrls(missing, 60 * 60 * 8);
      data?.forEach((d) => {
        if (d.path && d.signedUrl) cache[d.path] = d.signedUrl;
      });
    }
    const map: Record<string, string> = {};
    for (const p of paths) if (cache[p]) map[p] = cache[p];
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
      reorder(cur.map((n) => (n.id === id ? { ...n, ...patch } : n))),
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
      reorder(cur.map((n) => (n.id === id ? (data as Note) : n))),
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

  const togglePin = (id: string, pinned: boolean) => patchNote(id, { pinned });
  const toggleDone = (id: string, done: boolean) => patchNote(id, { done });
  const setDue = (id: string, due_date: string | null) =>
    patchNote(id, { due_date });
  const toggleFavorite = (id: string, favorite: boolean) =>
    patchNote(
      id,
      { favorite },
      { toast: favorite ? "เพิ่มในรายการโปรดแล้ว" : "เอาออกจากรายการโปรด" },
    );
  const archiveNote = (note: Note) =>
    patchNote(
      note.id,
      { archived: !note.archived },
      { toast: note.archived ? "เอาออกจากคลังแล้ว" : "เก็บเข้าคลังแล้ว" },
    );
  const trashNote = (id: string) =>
    patchNote(
      id,
      { deleted_at: new Date().toISOString() },
      { toast: "ย้ายไปถังขยะแล้ว" },
    );
  const restoreNote = (id: string) =>
    patchNote(id, { deleted_at: null }, { toast: "กู้คืนแล้ว" });

  async function emptyTrash() {
    setConfirmEmpty(false);
    const trashed = notes.filter((n) => n.deleted_at);
    if (trashed.length === 0) return;
    const ids = trashed.map((n) => n.id);
    const imgs = trashed.flatMap((n) => n.images ?? []);
    const prev = notes;
    setNotes((cur) => cur.filter((n) => !n.deleted_at));
    const { error } = await supabase.from("notes").delete().in("id", ids);
    if (error) {
      showToast("ล้างถังขยะไม่สำเร็จ: " + error.message);
      setNotes(prev);
    } else {
      if (imgs.length) await supabase.storage.from(BUCKET).remove(imgs);
      showToast("ล้างถังขยะแล้ว", "success");
    }
  }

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

  // ---- Tags ----
  const tagCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const n of notes) {
      if (n.deleted_at) continue;
      for (const tid of noteTags[n.id] ?? []) c[tid] = (c[tid] ?? 0) + 1;
    }
    return c;
  }, [notes, noteTags]);

  async function createTag(
    name: string,
    color?: TagColor,
  ): Promise<Tag | null> {
    const trimmed = name.trim();
    if (!trimmed) return null;
    if (tags.some((t) => t.name.toLowerCase() === trimmed.toLowerCase())) {
      showToast("มีแท็กนี้อยู่แล้ว");
      return null;
    }
    const palette = Object.keys(TAG_COLORS) as TagColor[];
    const chosen = color ?? palette[tags.length % palette.length];
    const { data, error } = await supabase
      .from("tags")
      .insert({ name: trimmed, color: chosen })
      .select()
      .single();
    if (error) {
      showToast("สร้างแท็กไม่สำเร็จ: " + error.message);
      return null;
    }
    setTags((prev) => [...prev, data as Tag]);
    return data as Tag;
  }

  async function renameTag(id: string, name: string) {
    const prev = tags;
    setTags((cur) => cur.map((t) => (t.id === id ? { ...t, name } : t)));
    const { error } = await supabase
      .from("tags")
      .update({ name })
      .eq("id", id);
    if (error) {
      showToast("เปลี่ยนชื่อไม่สำเร็จ: " + error.message);
      setTags(prev);
    }
  }

  async function setTagColorFn(id: string, color: TagColor) {
    const prev = tags;
    setTags((cur) => cur.map((t) => (t.id === id ? { ...t, color } : t)));
    const { error } = await supabase
      .from("tags")
      .update({ color })
      .eq("id", id);
    if (error) {
      showToast("เปลี่ยนสีไม่สำเร็จ: " + error.message);
      setTags(prev);
    }
  }

  async function deleteTag(id: string) {
    const prevTags = tags;
    const prevNoteTags = noteTags;
    setTags((cur) => cur.filter((t) => t.id !== id));
    setNoteTags((cur) => {
      const next: Record<string, string[]> = {};
      for (const [nid, ids] of Object.entries(cur))
        next[nid] = ids.filter((x) => x !== id);
      return next;
    });
    if (tagFilter === id) setTagFilter(null);
    const { error } = await supabase.from("tags").delete().eq("id", id);
    if (error) {
      showToast("ลบแท็กไม่สำเร็จ: " + error.message);
      setTags(prevTags);
      setNoteTags(prevNoteTags);
    } else {
      showToast("ลบแท็กแล้ว", "success");
    }
  }

  function toggleNoteTag(noteId: string, tagId: string, on: boolean) {
    const prev = noteTags;
    setNoteTags((cur) => {
      const list = cur[noteId] ?? [];
      const next = on ? [...new Set([...list, tagId])] : list.filter((x) => x !== tagId);
      return { ...cur, [noteId]: next };
    });
    const run = on
      ? supabase.from("note_tags").insert({ note_id: noteId, tag_id: tagId })
      : supabase
          .from("note_tags")
          .delete()
          .eq("note_id", noteId)
          .eq("tag_id", tagId);
    run.then(({ error }) => {
      if (error) {
        showToast("อัปเดตแท็กไม่สำเร็จ: " + error.message);
        setNoteTags(prev);
      }
    });
  }

  function selectTag(id: string | null) {
    setTagFilter(id);
    if (id) setSection("all");
    setNavOpen(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  function selectSection(s: Section) {
    setSection(s);
    setTagFilter(null);
    setNavOpen(false);
  }

  async function handleCreate(
    content: string,
    color: NoteColor,
    due: string | null,
    images: string[],
  ) {
    await createNote(content, color, due, images);
    setComposeOpen(false);
    setSection("all");
  }

  function closeShareDialog() {
    setShareTarget(null);
    router.refresh();
  }

  function openExpand(n: Note) {
    setExpandedId(n.id);
  }

  // Keep the modal in sync with live state (own notes update after edits).
  const expandedOwn = expandedId
    ? notes.find((n) => n.id === expandedId) ?? null
    : null;
  const expandedShared =
    expandedId && !expandedOwn
      ? sharedWithMe.find((s) => s.note.id === expandedId) ?? null
      : null;

  // Escape closes whichever overlay is open; Ctrl/⌘+K toggles the palette.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
        return;
      }
      if (e.key === "Escape") {
        setExpandedId(null);
        setComposeOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const compact = layout === "compact";
  const isList = layout === "list";
  const MASONRY = compact
    ? "gap-3 columns-1 sm:columns-2 xl:columns-3 2xl:columns-4"
    : "gap-4 sm:columns-2 xl:columns-3";
  const filtering = Boolean(query || colorFilter || quickFilter || tagFilter);
  const activeTagName = tagFilter
    ? tags.find((t) => t.id === tagFilter)?.name
    : null;
  const isNoteSection = NOTE_SECTIONS.includes(section);
  const showToolbar = section !== "calendar";

  const storage = {
    notes: notes.filter((n) => !n.deleted_at).length,
    images: notes.reduce((a, n) => a + (n.images?.length ?? 0), 0),
    bytes: storageBytes,
  };

  const renderNote = (n: Note) => (
    <div key={n.id} className="mb-4 break-inside-avoid">
      <NoteCard
        note={n}
        compact={compact}
        trashMode={Boolean(n.deleted_at)}
        shareCount={shareCounts[n.id] ?? 0}
        allTags={tags}
        noteTagIds={noteTags[n.id] ?? []}
        onToggleTag={toggleNoteTag}
        onCreateTag={createTag}
        onExpand={openExpand}
        onShare={setShareTarget}
        onSave={saveNote}
        onToggleFavorite={toggleFavorite}
        onArchive={archiveNote}
        onTrash={trashNote}
        onRestore={restoreNote}
        onDeleteForever={setPendingDelete}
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
        compact={compact}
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
        compact={compact}
        shareCount={item.recipients.length}
        allTags={tags}
        noteTagIds={noteTags[item.note.id] ?? []}
        onToggleTag={toggleNoteTag}
        onCreateTag={createTag}
        onExpand={openExpand}
        onShare={setShareTarget}
        onSave={saveNote}
        onToggleFavorite={toggleFavorite}
        onArchive={archiveNote}
        onTrash={trashNote}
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
          {item.recipients.map((e) => (
            <span
              key={e}
              className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
            >
              {e}
            </span>
          ))}
        </div>
      )}
    </div>
  );

  function emptyText(): { title: string; sub: string } {
    if (filtering)
      return { title: "ไม่พบงานที่ตรงกับเงื่อนไข", sub: "ลองล้างตัวกรองหรือคำค้นหา" };
    switch (section) {
      case "favorites":
        return { title: "ยังไม่มีรายการโปรด", sub: "กดดาวบนงานเพื่อเพิ่มที่นี่" };
      case "today":
        return { title: "ไม่มีงานกำหนดวันนี้", sub: "สบาย ๆ วันนี้ว่าง 🎉" };
      case "pinned":
        return { title: "ยังไม่มีงานปักหมุด", sub: "ปักหมุดงานสำคัญให้อยู่ด้านบน" };
      case "archive":
        return { title: "ไม่มีงานในคลัง", sub: "งานที่เก็บถาวรจะมาอยู่ที่นี่" };
      case "trash":
        return { title: "ถังขยะว่าง", sub: "งานที่ลบจะมาพักที่นี่ก่อน" };
      default:
        return { title: "ยังไม่มีงาน", sub: "กด “งานใหม่” เพื่อเริ่มจดงานแรก" };
    }
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-slate-50 dark:bg-slate-950">
      <Sidebar
        section={section}
        counts={counts}
        storage={storage}
        email={email}
        tags={tags}
        tagCounts={tagCounts}
        activeTag={tagFilter}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
        onSelect={selectSection}
        onSelectTag={selectTag}
        onManageTags={() => setTagManagerOpen(true)}
        onSignOut={signOut}
        mobileOpen={navOpen}
        onCloseMobile={() => setNavOpen(false)}
      />

      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar
          query={query}
          onQuery={setQuery}
          onNewNote={() => setComposeOpen(true)}
          onOpenNav={() => setNavOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          notifCount={unseenShares}
          onNotif={openSharedAndClear}
        />

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
            <h2 className="mb-5 flex items-center gap-2 text-2xl font-bold text-slate-800 dark:text-slate-100">
              {activeTagName ? (
                <>
                  <span className="text-slate-400 dark:text-slate-500">แท็ก</span>
                  {activeTagName}
                </>
              ) : (
                TITLES[section]
              )}
            </h2>

            {isNoteSection && (
              <StatCards
                counts={counts}
                section={section}
                onSelect={selectSection}
              />
            )}

            {/* Toolbar: color filter + sort + density */}
            {showToolbar && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setColorFilter(null)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                      colorFilter === null
                        ? "bg-slate-800 text-white"
                        : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-100"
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

                  {isNoteSection && (
                    <>
                      <span className="mx-1 h-5 w-px bg-slate-200" />
                      <button
                        onClick={() =>
                          setQuickFilter((q) => (q === "images" ? null : "images"))
                        }
                        className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                          quickFilter === "images"
                            ? "bg-indigo-600 text-white"
                            : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-700"
                        }`}
                      >
                        รูปภาพ
                      </button>
                      <button
                        onClick={() =>
                          setQuickFilter((q) => (q === "week" ? null : "week"))
                        }
                        className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                          quickFilter === "week"
                            ? "bg-indigo-600 text-white"
                            : "bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-slate-700"
                        }`}
                      >
                        สัปดาห์นี้
                      </button>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {isNoteSection && (
                    <SortMenu sort={sort} onChange={setSort} />
                  )}
                  <div className="flex items-center rounded-xl bg-slate-100 p-0.5 dark:bg-slate-800">
                    <button
                      onClick={() => setLayout("comfortable")}
                      title="การ์ดใหญ่"
                      className={`rounded-lg p-1.5 transition ${
                        layout === "comfortable"
                          ? "bg-white text-slate-800 shadow-sm dark:bg-slate-700 dark:text-slate-100"
                          : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                      }`}
                    >
                      <ComfortIcon />
                    </button>
                    <button
                      onClick={() => setLayout("compact")}
                      title="การ์ดเล็ก (เห็นเยอะ)"
                      className={`rounded-lg p-1.5 transition ${
                        layout === "compact"
                          ? "bg-white text-slate-800 shadow-sm dark:bg-slate-700 dark:text-slate-100"
                          : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                      }`}
                    >
                      <CompactIcon />
                    </button>
                    <button
                      onClick={() => setLayout("list")}
                      title="รายการ (ตาราง)"
                      className={`rounded-lg p-1.5 transition ${
                        layout === "list"
                          ? "bg-white text-slate-800 shadow-sm dark:bg-slate-700 dark:text-slate-100"
                          : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                      }`}
                    >
                      <ListIcon />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Active filters banner — shows what's being filtered + how to clear */}
            {filtering && (
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  กำลังกรอง
                </span>
                {query && (
                  <FilterPill label={`“${query}”`} onClear={() => setQuery("")} />
                )}
                {colorFilter && (
                  <FilterPill
                    label={`สี ${colorFilter}`}
                    dot={COLORS.find((c) => c.key === colorFilter)?.dot}
                    onClear={() => setColorFilter(null)}
                  />
                )}
                {quickFilter === "images" && (
                  <FilterPill label="มีรูปภาพ" onClear={() => setQuickFilter(null)} />
                )}
                {quickFilter === "week" && (
                  <FilterPill
                    label="ครบกำหนดสัปดาห์นี้"
                    onClear={() => setQuickFilter(null)}
                  />
                )}
                {tagFilter && (
                  <FilterPill
                    label={`แท็ก: ${activeTagName}`}
                    dot={
                      TAG_COLORS[
                        tags.find((t) => t.id === tagFilter)?.color ?? "blue"
                      ].dot
                    }
                    onClear={() => setTagFilter(null)}
                  />
                )}
                <button
                  onClick={() => {
                    setQuery("");
                    setColorFilter(null);
                    setQuickFilter(null);
                    setTagFilter(null);
                  }}
                  className="text-xs font-medium text-indigo-600 transition hover:underline dark:text-indigo-400"
                >
                  ล้างทั้งหมด
                </button>
              </div>
            )}

            {/* Content */}
            {section === "calendar" ? (
              <CalendarView
                notes={visibleNotes}
                onExpand={openExpand}
                onSave={saveNote}
                onToggleFavorite={toggleFavorite}
                onArchive={archiveNote}
                onTrash={trashNote}
                onTogglePin={togglePin}
                onToggleDone={toggleDone}
                onSetDue={setDue}
                onAddImages={addImages}
                onRemoveImage={removeImage}
                signImages={signImages}
              />
            ) : section === "shared" ? (
              filteredShared.length === 0 ? (
                <EmptyState
                  icon={<InboxIcon />}
                  title={
                    filtering ? "ไม่พบงานที่ตรงกับเงื่อนไข" : "ยังไม่มีใครแชร์งานให้คุณ"
                  }
                  sub="เมื่อมีคนแชร์งานให้ งานจะมาโผล่ที่นี่ (ดูอย่างเดียว)"
                />
              ) : (
                <div className={MASONRY}>{filteredShared.map(renderShared)}</div>
              )
            ) : section === "sharedby" ? (
              filteredSharedByMe.length === 0 ? (
                <EmptyState
                  icon={<ShareIcon />}
                  title={
                    filtering ? "ไม่พบงานที่ตรงกับเงื่อนไข" : "คุณยังไม่ได้แชร์งานให้ใคร"
                  }
                  sub="กดปุ่มแชร์บนการ์ดงาน เพื่อส่งให้เพื่อนร่วมทีมดู"
                />
              ) : (
                <div className={MASONRY}>
                  {filteredSharedByMe.map(renderSharedByMe)}
                </div>
              )
            ) : (
              <>
                {section === "trash" && counts.trash > 0 && (
                  <div className="mb-4 flex justify-end">
                    <button
                      onClick={() => setConfirmEmpty(true)}
                      className="flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20"
                    >
                      ล้างถังขยะทั้งหมด
                    </button>
                  </div>
                )}
                {visibleNotes.length === 0 ? (
                  <EmptyState icon={<NoteIcon />} {...emptyText()} />
                ) : isList ? (
                  <NoteList
                    notes={visibleNotes}
                    allTags={tags}
                    noteTags={noteTags}
                    onExpand={openExpand}
                    onToggleFavorite={toggleFavorite}
                    onToggleDone={toggleDone}
                    onShare={setShareTarget}
                    onArchive={archiveNote}
                    onTrash={trashNote}
                    onRestore={restoreNote}
                    onDeleteForever={setPendingDelete}
                  />
                ) : (
                  <div className={MASONRY}>{visibleNotes.map(renderNote)}</div>
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {/* New note composer */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] animate-[fadeIn_120ms_ease-out]"
            onClick={() => setComposeOpen(false)}
          />
          <div className="relative flex min-h-full items-start justify-center p-4 sm:p-8">
            <div className="relative w-full max-w-2xl animate-[popIn_140ms_ease-out]">
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                title="ปิด"
                className="absolute -right-1 -top-1 z-10 rounded-full bg-white p-2 text-slate-500 shadow-lg transition hover:text-slate-800 sm:-right-3 sm:-top-3 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-slate-100"
              >
                <CloseIcon />
              </button>
              <NewNoteCard
                onCreate={handleCreate}
                uploadFiles={uploadFiles}
                signImages={signImages}
                removeFiles={removeFiles}
              />
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        danger
        title="ลบถาวร?"
        message="เมื่อลบแล้วจะไม่สามารถกู้คืนได้"
        confirmLabel="ลบถาวร"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmDialog
        open={confirmEmpty}
        danger
        title="ล้างถังขยะทั้งหมด?"
        message="งานทั้งหมดในถังขยะจะถูกลบถาวร กู้คืนไม่ได้"
        confirmLabel="ล้างถังขยะ"
        onConfirm={emptyTrash}
        onCancel={() => setConfirmEmpty(false)}
      />

      {shareTarget && (
        <ShareDialog
          note={shareTarget}
          userId={userId}
          onClose={closeShareDialog}
          showToast={showToast}
        />
      )}

      {tagManagerOpen && (
        <TagManager
          tags={tags}
          tagCounts={tagCounts}
          onCreate={createTag}
          onRename={renameTag}
          onSetColor={setTagColorFn}
          onDelete={deleteTag}
          onClose={() => setTagManagerOpen(false)}
        />
      )}

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        notes={notes}
        tags={tags}
        theme={theme}
        onOpenNote={(id) => setExpandedId(id)}
        onGoSection={selectSection}
        onGoTag={selectTag}
        onNewNote={() => setComposeOpen(true)}
        onToggleTheme={toggleTheme}
      />

      {(expandedOwn || expandedShared) && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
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
                className="absolute -right-1 -top-1 z-10 rounded-full bg-white p-2 text-slate-500 shadow-lg transition hover:text-slate-800 sm:-right-3 sm:-top-3 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-slate-100"
              >
                <CloseIcon />
              </button>
              {expandedOwn ? (
                <NoteCard
                  note={expandedOwn}
                  variant="detail"
                  trashMode={Boolean(expandedOwn.deleted_at)}
                  shareCount={shareCounts[expandedOwn.id] ?? 0}
                  allTags={tags}
                  noteTagIds={noteTags[expandedOwn.id] ?? []}
                  onToggleTag={toggleNoteTag}
                  onCreateTag={createTag}
                  onShare={setShareTarget}
                  onSave={saveNote}
                  onToggleFavorite={toggleFavorite}
                  onArchive={archiveNote}
                  onTrash={(id) => {
                    setExpandedId(null);
                    trashNote(id);
                  }}
                  onRestore={restoreNote}
                  onDeleteForever={(id) => {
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

function FilterPill({
  label,
  dot,
  onClear,
}: {
  label: string;
  dot?: string;
  onClear: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-200/70 py-1 pl-2.5 pr-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
      {dot && (
        <span
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: dot }}
        />
      )}
      {label}
      <button
        type="button"
        onClick={onClear}
        title="เอาออก"
        className="rounded-full p-0.5 text-slate-500 transition hover:bg-black/10 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </span>
  );
}

function EmptyState({
  icon,
  title,
  sub,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 py-20 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
        {icon}
      </span>
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
        {title}
      </p>
      <p className="text-xs text-slate-400 dark:text-slate-500">{sub}</p>
    </div>
  );
}

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
function ComfortIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}
function CompactIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="4.5" height="4.5" rx="1" />
      <rect x="9.75" y="3" width="4.5" height="4.5" rx="1" />
      <rect x="16.5" y="3" width="4.5" height="4.5" rx="1" />
      <rect x="3" y="9.75" width="4.5" height="4.5" rx="1" />
      <rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1" />
      <rect x="16.5" y="9.75" width="4.5" height="4.5" rx="1" />
      <rect x="3" y="16.5" width="4.5" height="4.5" rx="1" />
      <rect x="9.75" y="16.5" width="4.5" height="4.5" rx="1" />
      <rect x="16.5" y="16.5" width="4.5" height="4.5" rx="1" />
    </svg>
  );
}
function InboxIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </svg>
  );
}
function ListIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
    </svg>
  );
}
function ShareIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.59 13.51 6.83 3.98M15.41 6.51 8.59 10.49" />
    </svg>
  );
}
function NoteIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5z" />
      <path d="M15 3v6h6" />
    </svg>
  );
}
