"use client";

import { useMemo, useState } from "react";
import type { Note, NoteColor } from "@/lib/types";
import { formatThaiDateFull, formatThaiMonthYear, THAI_WEEKDAYS } from "@/lib/date";
import NoteCard from "./NoteCard";

type Handlers = {
  onSave: (id: string, content: string, color: NoteColor) => Promise<void>;
  onToggleFavorite: (id: string, favorite: boolean) => void;
  onArchive: (note: Note) => void;
  onTrash: (id: string) => void;
  onTogglePin: (id: string, pinned: boolean) => Promise<void>;
  onToggleDone: (id: string, done: boolean) => Promise<void>;
  onSetDue: (id: string, due: string | null) => Promise<void>;
  onAddImages: (note: Note, files: File[]) => Promise<void>;
  onRemoveImage: (note: Note, path: string) => Promise<void>;
  signImages: (paths: string[]) => Promise<Record<string, string>>;
  onExpand?: (note: Note) => void;
};

function pad(n: number) {
  return n < 10 ? `0${n}` : String(n);
}
function keyOf(y: number, m: number, d: number) {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

export default function CalendarView({
  notes,
  ...handlers
}: { notes: Note[] } & Handlers) {
  const now = new Date();
  const todayKey = keyOf(now.getFullYear(), now.getMonth(), now.getDate());

  const [view, setView] = useState({
    year: now.getFullYear(),
    month: now.getMonth(),
  });
  const [selected, setSelected] = useState<string>(todayKey);

  // Aggregate tasks per due date.
  const stats = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const n of notes) {
      if (!n.due_date) continue;
      const s = map.get(n.due_date) ?? { total: 0, done: 0 };
      s.total += 1;
      if (n.done) s.done += 1;
      map.set(n.due_date, s);
    }
    return map;
  }, [notes]);

  const firstOfMonth = new Date(view.year, view.month, 1);
  const startOffset = firstOfMonth.getDay();
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  function shiftMonth(delta: number) {
    setView((v) => {
      const m = v.month + delta;
      return {
        year: v.year + Math.floor(m / 12),
        month: ((m % 12) + 12) % 12,
      };
    });
  }

  const selectedNotes = notes.filter((n) => n.due_date === selected);
  const selectedStats = stats.get(selected);

  return (
    <div className="space-y-6">
      {/* Calendar card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-3 shadow-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={() => shiftMonth(-1)}
            className="rounded-lg p-2 text-sky-500 transition hover:bg-sky-50 dark:hover:bg-slate-800"
            aria-label="เดือนก่อนหน้า"
          >
            <ChevronLeft />
          </button>
          <div className="text-lg font-bold text-slate-700 dark:text-slate-100">
            {formatThaiMonthYear(firstOfMonth)}
          </div>
          <button
            onClick={() => shiftMonth(1)}
            className="rounded-lg p-2 text-sky-500 transition hover:bg-sky-50 dark:hover:bg-slate-800"
            aria-label="เดือนถัดไป"
          >
            <ChevronRight />
          </button>
        </div>

        <div className="mb-2 grid grid-cols-7 text-center text-xs font-medium text-slate-400 sm:text-sm dark:text-slate-500">
          {THAI_WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {cells.map((day, i) => {
            if (day === null) return <div key={i} />;
            const k = keyOf(view.year, view.month, day);
            const s = stats.get(k);
            const isToday = k === todayKey;
            const isSelected = k === selected;
            const complete = s && s.done === s.total;

            const base =
              "flex min-h-[54px] flex-col rounded-lg p-1 text-left transition sm:min-h-[88px] sm:rounded-xl sm:p-2";
            let cls = "";
            if (isToday)
              cls =
                "border-2 border-blue-400 bg-blue-50/60 hover:bg-blue-50 dark:bg-blue-500/10 dark:hover:bg-blue-500/20";
            else if (isSelected)
              cls =
                "border-2 border-slate-300 bg-white dark:border-slate-500 dark:bg-slate-800";
            else if (s)
              cls =
                "border border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-slate-600";
            else
              cls =
                "border border-transparent hover:bg-slate-50 dark:hover:bg-slate-800";

            return (
              <button
                key={i}
                onClick={() => setSelected(k)}
                className={`${base} ${cls}`}
              >
                <span
                  className={`text-xs font-semibold sm:text-sm ${
                    isToday
                      ? "text-blue-600 dark:text-blue-400"
                      : s
                        ? "text-slate-700 dark:text-slate-200"
                        : "text-slate-300 dark:text-slate-600"
                  }`}
                >
                  {day}
                </span>
                {s && (
                  <span
                    className={`mt-0.5 text-[10px] font-medium leading-tight sm:mt-1 sm:text-xs ${
                      complete ? "text-emerald-600" : "text-slate-400"
                    }`}
                  >
                    {complete ? "✓" : ""}
                    {s.done}/{s.total}
                    <span className="hidden sm:inline"> งาน</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected day's tasks */}
      <div>
        <h2 className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-slate-600 dark:text-slate-300">
          งานวันที่ {formatThaiDateFull(new Date(selected + "T00:00:00"))}
          <span className="font-normal text-slate-400 dark:text-slate-500">
            {selectedStats
              ? `${selectedStats.done}/${selectedStats.total} เสร็จ`
              : "ไม่มีงาน"}
          </span>
        </h2>
        {selectedNotes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white/50 p-8 text-center text-sm text-slate-400 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-500">
            ยังไม่มีงานในวันนี้ — เพิ่มงานแล้วกำหนดวันที่นี้ได้ในหน้ารายวัน
          </div>
        ) : (
          <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {selectedNotes.map((n) => (
              <NoteCard key={n.id} note={n} {...handlers} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ChevronLeft() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}
function ChevronRight() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
