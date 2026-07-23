"use client";

import { useEffect, useRef, useState } from "react";
import {
  colorSpec,
  TAG_COLORS,
  type Note,
  type NoteColor,
  type Tag,
} from "@/lib/types";
import { formatThaiDateTime, formatDueShort } from "@/lib/date";
import ColorDots from "./ColorDots";
import TagPicker from "./TagPicker";

export default function NoteCard({
  note,
  readOnly = false,
  ownerEmail,
  variant = "card",
  compact = false,
  trashMode = false,
  shareCount = 0,
  allTags = [],
  noteTagIds = [],
  onToggleTag,
  onCreateTag,
  onExpand,
  onShare,
  onSave,
  onToggleFavorite,
  onArchive,
  onTrash,
  onRestore,
  onDeleteForever,
  onTogglePin,
  onToggleDone,
  onSetDue,
  onAddImages,
  onRemoveImage,
  signImages,
}: {
  note: Note;
  /** shared-with-me notes render read-only (edits blocked by RLS anyway) */
  readOnly?: boolean;
  /** email of the person who shared this note (shown when readOnly) */
  ownerEmail?: string;
  /** "card" = compact grid tile · "detail" = enlarged view inside a modal */
  variant?: "card" | "detail";
  /** denser layout: smaller padding/text, shorter preview — fits many notes */
  compact?: boolean;
  /** note is in Trash: content locked, footer shows restore / delete-forever */
  trashMode?: boolean;
  /** how many people this (owned) note is shared with — shows a status chip */
  shareCount?: number;
  /** the owner's full tag list (for the picker) */
  allTags?: Tag[];
  /** tag ids currently on this note */
  noteTagIds?: string[];
  onToggleTag?: (noteId: string, tagId: string, on: boolean) => void;
  onCreateTag?: (name: string) => Promise<Tag | null>;
  /** open this note in the enlarged modal (card variant only) */
  onExpand?: (note: Note) => void;
  /** open the share dialog for this note (owner only) */
  onShare?: (note: Note) => void;
  onSave?: (id: string, content: string, color: NoteColor) => Promise<void>;
  onToggleFavorite?: (id: string, favorite: boolean) => void;
  onArchive?: (note: Note) => void;
  onTrash?: (id: string) => void;
  onRestore?: (id: string) => void;
  onDeleteForever?: (id: string) => void;
  onTogglePin?: (id: string, pinned: boolean) => Promise<void>;
  onToggleDone?: (id: string, done: boolean) => Promise<void>;
  onSetDue?: (id: string, due: string | null) => Promise<void>;
  onAddImages?: (note: Note, files: File[]) => Promise<void>;
  onRemoveImage?: (note: Note, path: string) => Promise<void>;
  signImages: (paths: string[]) => Promise<Record<string, string>>;
}) {
  const [content, setContent] = useState(note.content);
  const [color, setColor] = useState<NoteColor>(note.color);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<{ url: string; name: string } | null>(
    null,
  );
  const [uploading, setUploading] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const isDetail = variant === "detail";
  const editable = !readOnly && !trashMode;
  const locked = !editable;
  const COLLAPSED = compact ? 104 : 176;
  const EXPANDED_MAX = 640;
  const DETAIL_MAX = 900;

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
    if (!list || list.length === 0 || !onAddImages) return;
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
    // In the detail modal the note is always fully expanded — no "see more".
    if (isDetail) {
      setOverflowing(false);
      el.style.height = `${Math.min(full, DETAIL_MAX)}px`;
      el.style.overflowY = full > DETAIL_MAX ? "auto" : "hidden";
      return;
    }
    setOverflowing(full > COLLAPSED + 12);
    const cap = expanded ? EXPANDED_MAX : COLLAPSED;
    el.style.height = `${Math.min(full, cap)}px`;
    el.style.overflowY = expanded && full > cap ? "auto" : "hidden";
  }, [content, expanded, isDetail]);

  const spec = colorSpec(color);
  const dirty = editable && (content !== note.content || color !== note.color);

  async function handleSave() {
    if (!dirty || saving || !onSave) return;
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

  const showMeta = locked ? note.done || Boolean(note.due_date) : true;

  return (
    <div
      className={`group relative flex flex-col border transition-shadow duration-200 ${
        isDetail ? "rounded-[20px] p-5 sm:p-6" : compact ? "rounded-2xl p-2.5" : "rounded-[20px] p-4"
      }`}
      style={{
        backgroundColor: spec.card,
        borderColor: spec.border,
        boxShadow: note.pinned
          ? "0 6px 22px -6px rgba(245,158,11,0.35)"
          : "0 1px 3px rgba(15,23,42,0.06)",
      }}
    >
      {/* Pin — owner only */}
      {editable && (
        <button
          type="button"
          onClick={() => onTogglePin?.(note.id, !note.pinned)}
          title={note.pinned ? "เลิกปักหมุด" : "ปักหมุด"}
          className={`absolute right-2.5 top-2.5 z-10 rounded-full p-1.5 transition ${
            note.pinned
              ? "bg-amber-400 text-white shadow-sm"
              : "text-slate-400 hover:bg-black/10 hover:text-slate-600"
          }`}
        >
          <PinIcon filled={note.pinned} />
        </button>
      )}

      {/* Shared-from badge — recipient only */}
      {readOnly && ownerEmail && (
        <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
          <ShareIcon />
          <span className="truncate">แชร์จาก {ownerEmail}</span>
          <span className="ml-auto shrink-0 rounded-full bg-black/5 px-2 py-0.5 text-[10px] text-slate-500">
            ดูอย่างเดียว
          </span>
        </div>
      )}

      {/* Trash badge */}
      {trashMode && (
        <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-medium text-rose-500">
          <TrashIcon />
          อยู่ในถังขยะ
        </div>
      )}

      {/* Content */}
      <div className={`relative mb-3 ${locked ? "" : "pr-6"}`}>
        <textarea
          ref={taRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onFocus={() => !locked && setExpanded(true)}
          readOnly={locked}
          rows={2}
          autoFocus={isDetail && editable}
          className={`min-h-14 w-full resize-none bg-transparent leading-relaxed break-words outline-none placeholder:text-slate-400 ${
            isDetail ? "text-base" : compact ? "text-[13px]" : "text-[15px]"
          } ${locked ? "cursor-default" : ""} ${
            note.done ? "text-slate-400 line-through decoration-slate-400" : "text-slate-800"
          }`}
          placeholder={locked ? "" : "เขียนงาน..."}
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

      {/* Shared-out status — owner only, tap to manage recipients */}
      {editable && shareCount > 0 && (
        <button
          type="button"
          onClick={() => onShare?.(note)}
          title="จัดการการแชร์"
          className="mb-3 inline-flex w-fit items-center gap-1.5 self-start rounded-full bg-sky-100 px-2.5 py-1 text-xs font-medium text-sky-700 transition hover:bg-sky-200"
        >
          <ShareIcon />
          แชร์อยู่ · {shareCount} คน
        </button>
      )}

      {/* Tags */}
      {(noteTagIds.length > 0 || (editable && onToggleTag)) && (
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          {allTags
            .filter((t) => noteTagIds.includes(t.id))
            .map((t) => {
              const c = TAG_COLORS[t.color];
              return (
                <span
                  key={t.id}
                  className="inline-flex items-center gap-1.5 rounded-full py-0.5 pl-1.5 pr-2 text-[11px] font-semibold"
                  style={{
                    backgroundColor: c.chip,
                    color: c.text,
                    boxShadow: `inset 0 0 0 1px ${c.dot}55`,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: c.dot }}
                  />
                  {t.name}
                  {editable && onToggleTag && (
                    <button
                      type="button"
                      onClick={() => onToggleTag(note.id, t.id, false)}
                      title="เอาแท็กออก"
                      className="-mr-0.5 rounded-full p-0.5 opacity-60 transition hover:bg-black/10 hover:opacity-100"
                    >
                      <XIcon size={10} />
                    </button>
                  )}
                </span>
              );
            })}
          {editable && onToggleTag && onCreateTag && (
            <TagPicker
              allTags={allTags}
              selectedIds={noteTagIds}
              onToggle={(tagId, on) => onToggleTag(note.id, tagId, on)}
              onCreate={onCreateTag}
            />
          )}
        </div>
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
                  loading="lazy"
                  decoding="async"
                  onClick={() =>
                    setLightbox({ url: urls[path], name: fileName(path) })
                  }
                  className="h-full w-full cursor-zoom-in rounded-lg object-cover ring-1 ring-black/5"
                />
              ) : (
                <div className="h-full w-full animate-pulse rounded-lg bg-black/5" />
              )}
              {editable && (
                <button
                  type="button"
                  onClick={() => onRemoveImage?.(note, path)}
                  title="ลบรูป"
                  className="absolute right-1 top-1 rounded-full bg-slate-900/60 p-0.5 text-white opacity-0 transition group-hover/img:opacity-100"
                >
                  <XIcon size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Meta: done + due date */}
      {showMeta && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {locked ? (
            note.done && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-700">
                <CheckboxIcon checked /> เสร็จแล้ว
              </span>
            )
          ) : (
            <button
              type="button"
              onClick={() => onToggleDone?.(note.id, !note.done)}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                note.done
                  ? "bg-emerald-500/15 text-emerald-700"
                  : "text-slate-600 hover:bg-black/5"
              }`}
            >
              <CheckboxIcon checked={note.done} />
              {note.done ? "เสร็จแล้ว" : "เสร็จ"}
            </button>
          )}

          {locked ? (
            note.due_date && (
              <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-black/5 px-2.5 py-1 text-xs font-medium text-slate-700">
                <CalendarMiniIcon />
                {formatDueShort(note.due_date)}
              </span>
            )
          ) : (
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
                  onClick={() => onSetDue?.(note.id, null)}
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
                onChange={(e) => onSetDue?.(note.id, e.target.value || null)}
                tabIndex={-1}
                aria-hidden
                className="pointer-events-none absolute h-0 w-0 opacity-0"
              />
            </div>
          )}
        </div>
      )}

      <div className="h-px bg-black/5" />

      {/* Footer: colors + actions — wraps so it never overflows a narrow card */}
      <div
        className={`flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 ${
          compact ? "mt-2" : "mt-3"
        }`}
      >
        {editable ? (
          <ColorDots value={color} onChange={setColor} compact={compact} />
        ) : (
          <span />
        )}

        <div className="flex items-center gap-0.5">
          {editable && (
            <>
              <button
                type="button"
                onClick={() => onToggleFavorite?.(note.id, !note.favorite)}
                title={note.favorite ? "เอาออกจากรายการโปรด" : "เพิ่มในรายการโปรด"}
                className={`rounded-lg p-1.5 transition hover:bg-black/5 ${
                  note.favorite
                    ? "text-amber-500"
                    : "text-slate-400 hover:text-amber-500"
                }`}
              >
                <StarIcon filled={note.favorite} />
              </button>
              <button
                type="button"
                onClick={() => onShare?.(note)}
                title="แชร์งาน"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-black/5 hover:text-sky-600"
              >
                <ShareIcon />
              </button>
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
            </>
          )}
          {!isDetail && onExpand && (
            <button
              type="button"
              onClick={() => onExpand(note)}
              title="ขยายเต็ม"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-black/5 hover:text-slate-700"
            >
              <ExpandIcon />
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            title="คัดลอกข้อความ"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-black/5 hover:text-slate-700"
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </button>

          {/* Overflow menu — archive / move to trash */}
          {editable && (
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center rounded-lg p-1.5 text-slate-400 transition hover:bg-black/5 hover:text-slate-700">
                <KebabIcon />
              </summary>
              <div className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-sm shadow-xl dark:border-slate-700 dark:bg-slate-800">
                <MenuItem
                  icon={<ArchiveIcon />}
                  label={note.archived ? "เอาออกจากคลัง" : "เก็บถาวร"}
                  onClick={() => onArchive?.(note)}
                />
                <MenuItem
                  icon={<TrashIcon />}
                  label="ลบ (ไปถังขยะ)"
                  danger
                  onClick={() => onTrash?.(note.id)}
                />
              </div>
            </details>
          )}

          {/* Trash mode — restore / delete forever */}
          {trashMode && (
            <>
              <button
                type="button"
                onClick={() => onRestore?.(note.id)}
                title="กู้คืน"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-black/5 hover:text-emerald-600"
              >
                <RestoreIcon />
              </button>
              <button
                type="button"
                onClick={() => onDeleteForever?.(note.id)}
                title="ลบถาวร"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-black/5 hover:text-rose-600"
              >
                <TrashIcon />
              </button>
            </>
          )}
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

      {!compact && (
        <p className="mt-3 text-[11px] text-slate-500/90">
          แก้ไข {formatThaiDateTime(note.updated_at)}
        </p>
      )}

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-6 animate-[fadeIn_120ms_ease-out]"
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox.url}
            alt=""
            onClick={(e) => e.stopPropagation()}
            className="max-h-full max-w-full rounded-xl object-contain shadow-2xl"
          />
          <div className="absolute right-5 top-5 flex items-center gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                downloadImage(lightbox.url, lightbox.name);
              }}
              title="ดาวน์โหลดรูป"
              className="rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
            >
              <DownloadIcon />
            </button>
            <button
              type="button"
              onClick={() => setLightbox(null)}
              title="ปิด"
              className="rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
            >
              <XIcon size={20} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuItem({
  icon,
  label,
  danger = false,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        (e.currentTarget.closest("details") as HTMLDetailsElement).open = false;
        onClick();
      }}
      className={`flex w-full items-center gap-2.5 px-3 py-2 text-left transition hover:bg-slate-50 dark:hover:bg-slate-700 ${
        danger ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-slate-200"
      }`}
    >
      <span className={danger ? "text-rose-500" : "text-slate-400"}>{icon}</span>
      {label}
    </button>
  );
}

function ShareIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.59 13.51 6.83 3.98M15.41 6.51 8.59 10.49" />
    </svg>
  );
}

/** storage path "{uid}/{uuid}.ext" → a friendly download filename */
function fileName(path: string) {
  const base = path.split("/").pop() || "image";
  const ext = base.includes(".") ? base.split(".").pop() : "png";
  return `note-image-${base.slice(0, 8)}.${ext}`;
}

/** Fetch the (signed) image and save it, rather than opening it in a tab. */
async function downloadImage(url: string, name: string) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  } catch {
    window.open(url, "_blank");
  }
}

function DownloadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="M7 10l5 5 5-5M12 15V3" />
    </svg>
  );
}

function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}

function KebabIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none">
      <circle cx="12" cy="5" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="12" cy="19" r="1.6" />
    </svg>
  );
}

function ArchiveIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="5" rx="1" />
      <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

function RestoreIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 7v6h6" />
      <path d="M3.51 13a9 9 0 1 0 2.13-9.36L3 7" />
    </svg>
  );
}

function ExpandIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </svg>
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
