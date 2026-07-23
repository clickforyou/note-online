"use client";

import { useEffect, useState } from "react";
import { TAG_COLORS, type Tag, type TagColor } from "@/lib/types";

const PALETTE = Object.keys(TAG_COLORS) as TagColor[];

export default function TagManager({
  tags,
  tagCounts,
  onCreate,
  onRename,
  onSetColor,
  onDelete,
  onClose,
}: {
  tags: Tag[];
  tagCounts: Record<string, number>;
  onCreate: (name: string, color: TagColor) => Promise<Tag | null>;
  onRename: (id: string, name: string) => void;
  onSetColor: (id: string, color: TagColor) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState<TagColor>(PALETTE[0]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    const t = await onCreate(name.trim(), color);
    if (t) {
      setName("");
      setColor(PALETTE[(PALETTE.indexOf(color) + 1) % PALETTE.length]);
    }
    setBusy(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] animate-[fadeIn_120ms_ease-out]"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-[popIn_140ms_ease-out] dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-2">
          <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
            จัดการแท็ก
          </h3>
          <button
            onClick={onClose}
            className="ml-auto rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title="ปิด"
          >
            <XIcon />
          </button>
        </div>

        {/* Add */}
        <form onSubmit={add} className="mb-4">
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ชื่อแท็กใหม่..."
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-2 focus:ring-indigo-400/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
            />
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-40"
            >
              เพิ่ม
            </button>
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            {PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                title={c}
                className="h-6 w-6 rounded-full transition hover:scale-110"
                style={{
                  backgroundColor: TAG_COLORS[c].dot,
                  boxShadow:
                    color === c
                      ? "0 0 0 2px #ffffff, 0 0 0 4px rgba(30,41,59,0.7)"
                      : "none",
                }}
              />
            ))}
          </div>
        </form>

        {/* List */}
        {tags.length === 0 ? (
          <p className="rounded-xl bg-slate-50 py-6 text-center text-sm text-slate-400">
            ยังไม่มีแท็ก
          </p>
        ) : (
          <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
            {tags.map((t) => (
              <TagRow
                key={t.id}
                tag={t}
                count={tagCounts[t.id] ?? 0}
                onRename={onRename}
                onSetColor={onSetColor}
                onDelete={onDelete}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function TagRow({
  tag,
  count,
  onRename,
  onSetColor,
  onDelete,
}: {
  tag: Tag;
  count: number;
  onRename: (id: string, name: string) => void;
  onSetColor: (id: string, color: TagColor) => void;
  onDelete: (id: string) => void;
}) {
  const [value, setValue] = useState(tag.name);
  const [confirming, setConfirming] = useState(false);

  function commit() {
    const v = value.trim();
    if (v && v !== tag.name) onRename(tag.id, v);
    else setValue(tag.name);
  }

  return (
    <li className="flex items-center gap-2 rounded-xl px-2 py-1.5 transition hover:bg-slate-50 dark:hover:bg-slate-800">
      <button
        type="button"
        title="เปลี่ยนสี"
        onClick={() =>
          onSetColor(
            tag.id,
            PALETTE[(PALETTE.indexOf(tag.color) + 1) % PALETTE.length],
          )
        }
        className="h-4 w-4 shrink-0 rounded-full transition hover:scale-110"
        style={{ backgroundColor: TAG_COLORS[tag.color].dot }}
      />
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className="min-w-0 flex-1 rounded-lg bg-transparent px-1 py-1 text-sm text-slate-700 outline-none focus:bg-white focus:ring-1 focus:ring-slate-200 dark:text-slate-200 dark:focus:bg-slate-800 dark:focus:ring-slate-700"
      />
      <span className="shrink-0 text-xs text-slate-400">{count}</span>
      {confirming ? (
        <span className="flex shrink-0 items-center gap-1">
          <button
            onClick={() => onDelete(tag.id)}
            className="rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-medium text-white"
          >
            ลบ
          </button>
          <button
            onClick={() => setConfirming(false)}
            className="rounded-md px-1.5 py-0.5 text-[11px] text-slate-500 hover:bg-slate-100"
          >
            ยกเลิก
          </button>
        </span>
      ) : (
        <button
          onClick={() => setConfirming(true)}
          title="ลบแท็ก"
          className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
        >
          <TrashIcon />
        </button>
      )}
    </li>
  );
}

function XIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}
