"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { TAG_COLORS, type Note, type Tag } from "@/lib/types";
import type { Section } from "./shell/Sidebar";

type Cmd = {
  id: string;
  group: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  keywords: string;
  run: () => void;
};

const SECTIONS: { key: Section; label: string; icon: React.ReactNode }[] = [
  { key: "all", label: "โน้ตทั้งหมด", icon: <GridIcon /> },
  { key: "favorites", label: "รายการโปรด", icon: <StarIcon /> },
  { key: "today", label: "วันนี้", icon: <CalIcon /> },
  { key: "pinned", label: "ปักหมุด", icon: <PinIcon /> },
  { key: "archive", label: "เก็บถาวร", icon: <ArchiveIcon /> },
  { key: "trash", label: "ถังขยะ", icon: <TrashIcon /> },
  { key: "calendar", label: "ปฏิทิน", icon: <CalIcon /> },
  { key: "shared", label: "แชร์กับฉัน", icon: <ShareIcon /> },
  { key: "sharedby", label: "ฉันแชร์ไป", icon: <ShareIcon /> },
];

export default function CommandPalette({
  open,
  onClose,
  notes,
  tags,
  theme,
  onOpenNote,
  onGoSection,
  onGoTag,
  onNewNote,
  onToggleTheme,
}: {
  open: boolean;
  onClose: () => void;
  notes: Note[];
  tags: Tag[];
  theme: "light" | "dark";
  onOpenNote: (id: string) => void;
  onGoSection: (s: Section) => void;
  onGoTag: (id: string) => void;
  onNewNote: () => void;
  onToggleTheme: () => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
      // focus after mount
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const commands = useMemo<Cmd[]>(() => {
    const q = query.trim().toLowerCase();
    const list: Cmd[] = [];

    // Actions
    list.push({
      id: "act-new",
      group: "การกระทำ",
      label: "สร้างงานใหม่",
      hint: "New",
      icon: <PlusIcon />,
      keywords: "new note create งานใหม่ สร้าง เพิ่ม",
      run: () => {
        onClose();
        onNewNote();
      },
    });
    list.push({
      id: "act-theme",
      group: "การกระทำ",
      label: theme === "dark" ? "โหมดสว่าง" : "โหมดมืด",
      icon: theme === "dark" ? <SunIcon /> : <MoonIcon />,
      keywords: "theme dark light โหมด มืด สว่าง ธีม",
      run: () => {
        onToggleTheme();
      },
    });

    // Navigation
    for (const s of SECTIONS)
      list.push({
        id: `nav-${s.key}`,
        group: "ไปที่",
        label: s.label,
        icon: s.icon,
        keywords: `${s.label} ${s.key}`,
        run: () => {
          onClose();
          onGoSection(s.key);
        },
      });

    // Tags
    for (const t of tags)
      list.push({
        id: `tag-${t.id}`,
        group: "แท็ก",
        label: t.name,
        icon: (
          <span
            className="h-3 w-3 rounded-full"
            style={{ backgroundColor: TAG_COLORS[t.color].dot }}
          />
        ),
        keywords: `tag แท็ก ${t.name}`,
        run: () => {
          onClose();
          onGoTag(t.id);
        },
      });

    // Notes (only when searching)
    if (q) {
      const matches = notes
        .filter((n) => !n.deleted_at && n.content.toLowerCase().includes(q))
        .slice(0, 8);
      for (const n of matches)
        list.push({
          id: `note-${n.id}`,
          group: "โน้ต",
          label: n.content.trim().split("\n")[0] || "(งานไม่มีข้อความ)",
          icon: <NoteIcon />,
          keywords: n.content.toLowerCase(),
          run: () => {
            onClose();
            onOpenNote(n.id);
          },
        });
    }

    if (!q) return list;
    return list.filter(
      (c) =>
        c.label.toLowerCase().includes(q) || c.keywords.toLowerCase().includes(q),
    );
  }, [
    query,
    notes,
    tags,
    theme,
    onClose,
    onNewNote,
    onToggleTheme,
    onGoSection,
    onGoTag,
    onOpenNote,
  ]);

  useEffect(() => {
    setActive((a) => Math.min(a, Math.max(0, commands.length - 1)));
  }, [commands.length]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % Math.max(1, commands.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? commands.length - 1 : a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      commands[active]?.run();
    } else if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    }
  }

  // Keep the active row in view.
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-idx="${active}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  let lastGroup = "";

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center p-4 pt-[12vh]">
      <div
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px] animate-[fadeIn_120ms_ease-out]"
        onClick={onClose}
      />
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-[popIn_140ms_ease-out] dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 dark:border-slate-800">
          <span className="text-slate-400">
            <SearchIcon />
          </span>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="ค้นหาโน้ต หรือพิมพ์คำสั่ง..."
            className="w-full bg-transparent py-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100"
          />
          <kbd className="hidden rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:block dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500">
            Esc
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-1.5">
          {commands.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              ไม่พบผลลัพธ์
            </p>
          ) : (
            commands.map((c, i) => {
              const showGroup = c.group !== lastGroup;
              lastGroup = c.group;
              return (
                <div key={c.id}>
                  {showGroup && (
                    <div className="px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      {c.group}
                    </div>
                  )}
                  <button
                    data-idx={i}
                    onClick={() => c.run()}
                    onMouseMove={() => setActive(i)}
                    className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                      i === active
                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-200"
                        : "text-slate-700 dark:text-slate-200"
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center ${
                        i === active
                          ? "text-indigo-600 dark:text-indigo-300"
                          : "text-slate-400"
                      }`}
                    >
                      {c.icon}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{c.label}</span>
                    {c.hint && (
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {c.hint}
                      </span>
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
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
function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function SunIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
    </svg>
  );
}
function MoonIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z" />
    </svg>
  );
}
function GridIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}
function StarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}
function CalIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}
function PinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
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
function NoteIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.5z" />
      <path d="M15 3v6h6" />
    </svg>
  );
}
