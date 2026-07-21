"use client";

import { useEffect, useRef, useState } from "react";
import { colorSpec, type Note, type NoteColor } from "@/lib/types";
import { formatThaiDateTime, formatDueShort } from "@/lib/date";
import ColorDots from "./ColorDots";

export default function NoteCard({
  note,
  onSave,
  onDelete,
  onTogglePin,
  onToggleDone,
  onSetDue,
  onAddImages,
  onRemoveImage,
  signImages,
}: {
  note: Note;
  onSave: (id: string, content: string, color: NoteColor) => Promise<void>;
  onDelete: (id: string) => void;
  onTogglePin: (id: string, pinned: boolean) => Promise<void>;
  onToggleDone: (id: string, done: boolean) => Promise<void>;
  onSetDue: (id: string, due: string | null) => Promise<void>;
  onAddImages: (note: Note, files: File[]) => Promise<void>;
  onRemoveImage: (note: Note, path: string) => Promise<void>;
  signImages: (paths: string[]) => Promise<Record<string, string>>;
}) {
  const [content, setContent] = useState(note.content);
  const [color, setColor] = useState<NoteColor>(note.color);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const COLLAPSED = 176;
  const EXPANDED_MAX = 640;

  useEffect(() => {
    setContent(note.content);
    setColor(note.color);
  }, [note.content, note.color]);

  // Resolve signed URLs whenever the image list changes.
  const imagesKey = (note.images ?? []).join(",");
  useEffect(() => {
    const paths = note.images ?? [];
    if (paths.length === 0) {
      setUrls({});
      return;
    }
    let active = true;
    signImages(paths).then((map) => {
      if (active) setUrls(map);
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imagesKey]);

  async function handleFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    setUploading(true);
    await onAddImages(note, Array.from(list));
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    const full = el.scrollHeight;
    setOverflowing(full > COLLAPSED + 12);
    const cap = expanded ? EXPANDED_MAX : COLLAPSED;
    el.style.height = `${Math.min(full, cap)}px`;
    el.style.overflowY = expanded && full > cap ? "auto" : "hidden";
  }, [content, expanded]);

  const spec = colorSpec(color);
  const dirty = content !== note.content || color !== note.color;

  async function handleSave() {
    if (!dirty || saving) return;
    setSaving(true);
    await onSave(note.id, content, color);
    setSaving(false);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* ignore */
    }
  }

  function openDatePicker() {
    const el = dateRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
    if (!el) return;
    if (typeof el.showPicker === "function") el.showPicker();
    else el.focus();
  }

  return (
    <div
      className="group relative flex flex-col rounded-[20px] border p-4 transition-shadow duration-200"
      style={{
        backgroundColor: spec.card,
        borderColor: spec.border,
        boxShadow: note.pinned
          ? "0 6px 22px -6px rgba(245,158,11,0.35)"
          : "0 1px 3px rgba(15,23,42,0.06)",
      }}
    >
      {/* Pin — subtle by default, amber when active */}
      <button
        type="button"
        onClick={() => onTogglePin(note.id, !note.pinned)}
        title={note.pinned ? "เลิกปักหมุด" : "ปักหมุด"}
        className={`absolute right-2.5 top-2.5 z-10 rounded-full p-1.5 transition ${
          note.pinned
            ? "bg-amber-400 text-white shadow-sm"
            : "text-slate-400 hover:bg-black/10 hover:text-slate-600"
        }`}
      >
        <PinIcon filled={note.pinned} />
      </button>

      {/* Content */}
      <div className="relative mb-3 pr-6">
        <textarea
          ref={taRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onFocus={() => setExpanded(true)}
          rows={2}
          className={`min-h-14 w-full resize-none bg-transparent text-[15px] leading-relaxed break-words outline-none placeholder:text-slate-400 ${
            note.done ? "text-slate-400 line-through decoration-slate-400" : "text-slate-800"
          }`}
          placeholder="เขียนงาน..."
        />
        {!expanded && overflowing && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-9"
            style={{
              background: `linear-gradient(to bottom, ${spec.card}00, ${spec.card})`,
            }}
          />
        )}
      </div>

      {overflowing && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mb-3 self-start text-xs font-medium text-slate-500 transition hover:text-slate-800"
        >
          {expanded ? "ย่อลง" : "ดูเพิ่มเติม"}
        </button>
      )}

      {/* Image attachments */}
      {(note.images?.length ?? 0) > 0 && (
        <div className="mb-3 grid grid-cols-3 gap-1.5">
          {note.images.map((path) => (
            <div key={path} className="group/img relative aspect-square">
              {urls[path] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={urls[path]}
                  alt=""
                  onClick={() => setLightbox(urls[path])}
                  className="h-full w-full cursor-zoom-in rounded-lg object-cover ring-1 ring-black/5"
                />
              ) : (
                <div className="h-full w-full animate-pulse rounded-lg bg-black/5" />
              )}
              <button
                type="button"
                onClick={() => onRemoveImage(note, path)}
                title="ลบรูป"
                className="absolute right-1 top-1 rounded-full bg-slate-900/60 p-0.5 text-white opacity-0 transition group-hover/img:opacity-100"
              >
                <XIcon size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Meta: done + due date */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onToggleDone(note.id, !note.done)}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
            note.done
              ? "bg-emerald-500/15 text-emerald-700"
              : "text-slate-600 hover:bg-black/5"
          }`}
        >
          <CheckboxIcon checked={note.done} />
          {note.done ? "เสร็จแล้ว" : "เสร็จ"}
        </button>

        <div className="ml-auto flex items-center">
          <button
            type="button"
            onClick={openDatePicker}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
              note.due_date
                ? "bg-black/5 text-slate-700"
                : "text-slate-500 hover:bg-black/5"
            }`}
          >
            <CalendarMiniIcon />
            {note.due_date ? formatDueShort(note.due_date) : "กำหนดวัน"}
          </button>
          {note.due_date && (
            <button
              type="button"
              onClick={() => onSetDue(note.id, null)}
              title="ล้างวันที่"
              className="ml-0.5 rounded-full p-1 text-slate-400 transition hover:bg-black/5 hover:text-slate-600"
            >
              <XIcon size={12} />
            </button>
          )}
          <input
            ref={dateRef}
            type="date"
            value={note.due_date ?? ""}
            onChange={(e) => onSetDue(note.id, e.target.value || null)}
            tabIndex={-1}
            aria-hidden
            className="pointer-events-none absolute h-0 w-0 opacity-0"
          />
        </div>
      </div>

      <div className="h-px bg-black/5" />

      {/* Footer: colors + actions */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <ColorDots value={color} onChange={setColor} />

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            title="แนบรูป"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-black/5 hover:text-slate-700 disabled:opacity-50"
          >
            {uploading ? <SpinnerIcon /> : <ImageIcon />}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            onChange={(e) => handleFiles(e.target.files)}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleCopy}
            title="คัดลอกข้อความ"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-black/5 hover:text-slate-700"
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </button>
          <button
            type="button"
            onClick={() => onDelete(note.id)}
            title="ลบงาน"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-black/5 hover:text-rose-600"
          >
            <XIcon />
          </button>
        </div>
      </div>

      {dirty && (
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="mt-3 w-full rounded-lg bg-slate-800 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-slate-700 disabled:opacity-50"
        >
          {saving ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}
        </button>
      )}

      <p className="mt-3 text-[11px] text-slate-500/90">
        แก้ไข {formatThaiDateTime(note.updated_at)}
      </p>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-6 animate-[fadeIn_120ms_ease-out]"
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox}
            alt=""
            className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
          />
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute right-5 top-5 rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
          >
            <XIcon size={20} />
          </button>
        </div>
      )}
    </div>
  );
}

function ImageIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

function CheckboxIcon({ checked }: { checked: boolean }) {
  if (checked)
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="5" fill="currentColor" stroke="none" />
        <path d="m8 12 3 3 5-6" stroke="#fff" />
      </svg>
    );
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="5" />
    </svg>
  );
}

function CalendarMiniIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

function PinIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function XIcon({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
