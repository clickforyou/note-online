"use client";

import type { Section, NavCounts } from "./Sidebar";

type Stat = {
  key: Section;
  label: string;
  sub: string;
  icon: React.ReactNode;
  ring: string;
  iconWrap: string;
};

const STATS: Stat[] = [
  {
    key: "all",
    label: "โน้ตทั้งหมด",
    sub: "ทั้งหมด",
    icon: <AllIcon />,
    ring: "ring-indigo-500",
    iconWrap: "bg-indigo-100 text-indigo-600",
  },
  {
    key: "pinned",
    label: "ปักหมุด",
    sub: "ปักหมุด",
    icon: <PinIcon />,
    ring: "ring-amber-500",
    iconWrap: "bg-amber-100 text-amber-600",
  },
  {
    key: "today",
    label: "วันนี้",
    sub: "วันนี้",
    icon: <CalIcon />,
    ring: "ring-emerald-500",
    iconWrap: "bg-emerald-100 text-emerald-600",
  },
  {
    key: "archive",
    label: "เก็บถาวร",
    sub: "เก็บถาวร",
    icon: <ArchiveIcon />,
    ring: "ring-sky-500",
    iconWrap: "bg-sky-100 text-sky-600",
  },
  {
    key: "favorites",
    label: "รายการโปรด",
    sub: "รายการโปรด",
    icon: <HeartIcon />,
    ring: "ring-rose-500",
    iconWrap: "bg-rose-100 text-rose-600",
  },
];

export default function StatCards({
  counts,
  section,
  onSelect,
}: {
  counts: NavCounts;
  section: Section;
  onSelect: (s: Section) => void;
}) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {STATS.map((s) => {
        const active = section === s.key;
        return (
          <button
            key={s.key}
            onClick={() => onSelect(s.key)}
            className={`flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left transition hover:shadow-sm sm:p-4 dark:border-slate-800 dark:bg-slate-900 ${
              active ? `ring-2 ${s.ring} ring-offset-1 dark:ring-offset-slate-950` : ""
            }`}
          >
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${s.iconWrap}`}
            >
              {s.icon}
            </span>
            <div className="min-w-0">
              <div className="text-xl font-bold leading-tight text-slate-800 dark:text-slate-100">
                {counts[s.key]}
              </div>
              <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                {s.sub}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function AllIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}
function PinIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}
function CalIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}
function ArchiveIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="5" rx="1" />
      <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4" />
    </svg>
  );
}
function HeartIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z" />
    </svg>
  );
}
