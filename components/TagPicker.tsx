"use client";

import { useEffect, useRef, useState } from "react";
import { TAG_COLORS, type Tag } from "@/lib/types";

export default function TagPicker({
  allTags,
  selectedIds,
  onToggle,
  onCreate,
}: {
  allTags: Tag[];
  selectedIds: string[];
  onToggle: (tagId: string, on: boolean) => void;
  onCreate: (name: string) => Promise<Tag | null>;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = new Set(selectedIds);

  // Close on click-outside / Escape so the popover never gets stuck open.
  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n || busy) return;
    setBusy(true);
    const t = await onCreate(n);
    if (t) {
      onToggle(t.id, true);
      setName("");
    }
    setBusy(false);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 transition hover:bg-slate-200 hover:text-slate-700 dark:bg-slate-700/60 dark:text-slate-300 dark:hover:bg-slate-700"
      >
        <TagIcon />
        เพิ่มแท็ก
      </button>

      {open && (
        <div className="absolute left-0 z-30 mt-1 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-800">
          <div className="px-2 pb-1 pt-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            ติดแท็กให้งานนี้
          </div>
          <div className="max-h-48 overflow-y-auto">
            {allTags.length === 0 ? (
              <p className="px-2 py-3 text-center text-xs text-slate-400">
                ยังไม่มีแท็ก — พิมพ์เพื่อสร้าง
              </p>
            ) : (
              allTags.map((t) => {
                const on = selected.has(t.id);
                const c = TAG_COLORS[t.color];
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onToggle(t.id, !on)}
                    className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-slate-700"
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: c.dot }}
                    />
                    <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200">
                      {t.name}
                    </span>
                    {on && <CheckIcon />}
                  </button>
                );
              })
            )}
          </div>
          <form
            onSubmit={create}
            className="mt-1 flex gap-1 border-t border-slate-100 p-1 dark:border-slate-700"
          >
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="แท็กใหม่..."
              className="min-w-0 flex-1 rounded-lg bg-slate-50 px-2 py-1.5 text-sm outline-none placeholder:text-slate-400 focus:bg-slate-100 dark:bg-slate-700 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-600"
            />
            <button
              type="submit"
              disabled={busy || !name.trim()}
              className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-slate-700 disabled:opacity-40"
            >
              สร้าง
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function TagIcon() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.59 13.41 13.42 20.6a2 2 0 0 1-2.83 0L3 13V3h10l7.59 7.59a2 2 0 0 1 0 2.82z" />
      <path d="M7 7h.01" />
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
