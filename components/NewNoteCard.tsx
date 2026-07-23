"use client";

import { useEffect, useRef, useState } from "react";
import { colorSpec, DEFAULT_COLOR, type NoteColor } from "@/lib/types";
import { formatDueShort } from "@/lib/date";
import ColorDots from "./ColorDots";

export default function NewNoteCard({
  onCreate,
  uploadFiles,
  signImages,
  removeFiles,
}: {
  onCreate: (
    content: string,
    color: NoteColor,
    due: string | null,
    images: string[],
  ) => Promise<void>;
  uploadFiles: (files: File[]) => Promise<string[]>;
  signImages: (paths: string[]) => Promise<Record<string, string>>;
  removeFiles: (paths: string[]) => Promise<void>;
}) {
  const [content, setContent] = useState("");
  const [color, setColor] = useState<NoteColor>(DEFAULT_COLOR);
  const [due, setDue] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const dateRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const spec = colorSpec(color);

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 360)}px`;
  }, [content]);

  const imagesKey = images.join(",");
  useEffect(() => {
    if (images.length === 0) {
      setUrls({});
      return;
    }
    let active = true;
    signImages(images).then((m) => active && setUrls(m));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imagesKey]);

  async function handleFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    setUploading(true);
    const paths = await uploadFiles(Array.from(list));
    setImages((prev) => [...prev, ...paths]);
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function removeImage(path: string) {
    setImages((prev) => prev.filter((p) => p !== path));
    await removeFiles([path]);
  }

  async function handleAdd() {
    if (saving || !content.trim()) return;
    setSaving(true);
    await onCreate(content.trim(), color, due || null, images);
    setContent("");
    setColor(DEFAULT_COLOR);
    setDue("");
    setImages([]);
    setSaving(false);
  }

  function openDatePicker() {
    const el = dateRef.current as (HTMLInputElement & { showPicker?: () => void }) | null;
    if (!el) return;
    if (typeof el.showPicker === "function") el.showPicker();
    else el.focus();
  }

  return (
    <div
      className="flex flex-col rounded-[22px] border p-4 sm:p-5"
      style={{
        backgroundColor: spec.card,
        borderColor: spec.border,
        boxShadow:
          "0 10px 30px -12px rgba(15,23,42,0.22), 0 2px 6px rgba(15,23,42,0.06)",
      }}
    >
      <div className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700">
        <PlusIcon />
        เพิ่มงานใหม่
      </div>

      <textarea
        ref={taRef}
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") handleAdd();
        }}
        rows={3}
        className="mb-3 min-h-20 w-full resize-none overflow-y-auto bg-transparent text-[15px] leading-relaxed break-words text-slate-800 outline-none placeholder:text-slate-400"
        placeholder="เขียนงานใหม่ตรงนี้..."
      />

      {images.length > 0 && (
        <div className="mb-3 grid grid-cols-3 gap-1.5">
          {images.map((path) => (
            <div key={path} className="group/img relative aspect-square">
              {urls[path] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={urls[path]}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full rounded-lg object-cover ring-1 ring-black/5"
                />
              ) : (
                <div className="h-full w-full animate-pulse rounded-lg bg-black/5" />
              )}
              <button
                type="button"
                onClick={() => removeImage(path)}
                title="ลบรูป"
                className="absolute right-1 top-1 rounded-full bg-slate-900/60 p-0.5 text-white opacity-0 transition group-hover/img:opacity-100"
              >
                <XIcon size={12} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="mb-3 flex items-center gap-1">
        <button
          type="button"
          onClick={openDatePicker}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
            due ? "bg-black/5 text-slate-700" : "text-slate-500 hover:bg-black/5"
          }`}
        >
          <CalendarMiniIcon />
          {due ? formatDueShort(due) : "กำหนดวัน"}
        </button>
        {due && (
          <button
            type="button"
            onClick={() => setDue("")}
            title="ล้างวันที่"
            className="rounded-full p-1 text-slate-400 transition hover:bg-black/5 hover:text-slate-600"
          >
            <XIcon size={12} />
          </button>
        )}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          className="ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-slate-500 transition hover:bg-black/5 disabled:opacity-50"
        >
          {uploading ? <SpinnerIcon /> : <ImageIcon />}
          รูป
        </button>
        <input
          ref={dateRef}
          type="date"
          value={due}
          onChange={(e) => setDue(e.target.value)}
          tabIndex={-1}
          aria-hidden
          className="pointer-events-none absolute h-0 w-0 opacity-0"
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
      </div>

      <div className="h-px bg-black/5" />

      <div className="mt-3 flex items-center justify-between gap-2">
        <ColorDots value={color} onChange={setColor} />

        <button
          type="button"
          onClick={handleAdd}
          disabled={saving || !content.trim()}
          className="rounded-lg bg-slate-800 px-4 py-1.5 text-sm font-medium text-white shadow-sm transition hover:bg-slate-700 disabled:opacity-40"
        >
          {saving ? "..." : "เพิ่มงาน"}
        </button>
      </div>
    </div>
  );
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5v14M5 12h14" />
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

function ImageIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg className="animate-spin" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

function XIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
