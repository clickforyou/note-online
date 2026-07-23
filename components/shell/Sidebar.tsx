"use client";

import { TAG_COLORS, type Tag } from "@/lib/types";

export type Section =
  | "all"
  | "favorites"
  | "today"
  | "pinned"
  | "archive"
  | "trash"
  | "calendar"
  | "shared"
  | "sharedby";

export type NavCounts = Record<Section, number>;

const MAIN: { key: Section; label: string; icon: React.ReactNode }[] = [
  { key: "all", label: "โน้ตทั้งหมด", icon: <AllIcon /> },
  { key: "favorites", label: "รายการโปรด", icon: <StarIcon /> },
  { key: "today", label: "วันนี้", icon: <TodayIcon /> },
  { key: "pinned", label: "ปักหมุด", icon: <PinIcon /> },
  { key: "archive", label: "เก็บถาวร", icon: <ArchiveIcon /> },
  { key: "trash", label: "ถังขยะ", icon: <TrashIcon /> },
];

const VIEWS: { key: Section; label: string; icon: React.ReactNode }[] = [
  { key: "calendar", label: "ปฏิทิน", icon: <CalIcon /> },
  { key: "shared", label: "แชร์กับฉัน", icon: <InboxIcon /> },
  { key: "sharedby", label: "ฉันแชร์ไป", icon: <ShareIcon /> },
];

export default function Sidebar({
  section,
  counts,
  storage,
  email,
  tags,
  tagCounts,
  activeTag,
  collapsed,
  onToggleCollapse,
  onSelect,
  onSelectTag,
  onManageTags,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: {
  section: Section;
  counts: NavCounts;
  storage: { notes: number; images: number; bytes: number | null };
  email: string;
  tags: Tag[];
  tagCounts: Record<string, number>;
  activeTag: string | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelect: (s: Section) => void;
  onSelectTag: (id: string | null) => void;
  onManageTags: () => void;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  // Collapsed (icon-only) only applies on desktop; the mobile drawer is full.
  const mini = collapsed && !mobileOpen;
  const STORAGE_LIMIT = 1024 * 1024 * 1024; // 1 GB (Supabase free tier)
  const usedBytes = storage.bytes ?? 0;
  const storagePct = Math.min(
    100,
    Math.round((usedBytes / STORAGE_LIMIT) * 100),
  );
  const usedLabel =
    storage.bytes == null
      ? "กำลังคำนวณ..."
      : usedBytes < 1024 * 1024
        ? `${(usedBytes / 1024).toFixed(0)} KB`
        : `${(usedBytes / 1024 / 1024).toFixed(1)} MB`;

  const Item = ({
    item,
    count,
    badge,
  }: {
    item: { key: Section; label: string; icon: React.ReactNode };
    count: number;
    badge?: boolean;
  }) => {
    const active = section === item.key;
    return (
      <button
        onClick={() => onSelect(item.key)}
        title={item.label}
        className={`flex w-full items-center rounded-xl text-sm font-medium transition ${
          mini ? "justify-center p-2.5" : "gap-3 px-3 py-2.5"
        } ${
          active
            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
            : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        }`}
      >
        <span
          className={`relative shrink-0 ${active ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400 dark:text-slate-500"}`}
        >
          {item.icon}
          {mini && count > 0 && (
            <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[9px] font-semibold leading-none text-white">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </span>
        {!mini && (
          <>
            <span className="flex-1 truncate whitespace-nowrap text-left">
              {item.label}
            </span>
            {count > 0 &&
              (badge ? (
                <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[10px] font-semibold leading-none text-white">
                  {count}
                </span>
              ) : (
                <span
                  className={`shrink-0 text-xs ${active ? "text-indigo-500" : "text-slate-400"}`}
                >
                  {count}
                </span>
              ))}
          </>
        )}
      </button>
    );
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[1px] md:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white transition-[transform,width] duration-200 md:relative md:translate-x-0 dark:border-slate-800 dark:bg-slate-900 ${
          mini ? "w-16" : "w-64"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        {/* Collapse/expand toggle — a round button straddling the right divider */}
        <button
          onClick={onToggleCollapse}
          title={mini ? "ขยายเมนู" : "ย่อเมนู"}
          className="absolute -right-3 top-1/2 z-50 hidden h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600 md:flex dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-indigo-500 dark:hover:text-indigo-400"
        >
          {mini ? <ChevronRight /> : <ChevronLeft />}
        </button>

        {/* Brand */}
        <div
          className={`flex items-center py-5 ${mini ? "justify-center px-2" : "gap-2.5 px-5"}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-icon.png"
            alt="MindKeep"
            width={mini ? 34 : 36}
            height={mini ? 34 : 36}
            className={`rounded-xl object-cover shadow-sm ${mini ? "h-8 w-8" : "h-9 w-9"}`}
          />
          {!mini && (
            <h1 className="text-lg font-bold text-slate-800 dark:text-slate-100">
              MindKeep
            </h1>
          )}
        </div>

        {/* Nav (scrolls) */}
        <nav
          className={`no-scrollbar flex-1 space-y-1 overflow-y-auto overflow-x-hidden pb-4 ${mini ? "px-2" : "px-3"}`}
        >
          {MAIN.map((item) => (
            <Item key={item.key} item={item} count={counts[item.key]} />
          ))}

          {mini ? (
            <div className="mx-1 my-2 border-t border-slate-100 dark:border-slate-800" />
          ) : (
            <div className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              มุมมอง
            </div>
          )}
          {VIEWS.map((item) => (
            <Item
              key={item.key}
              item={item}
              count={counts[item.key]}
              badge={item.key !== "calendar"}
            />
          ))}

          {mini ? (
            <div className="mx-1 my-2 border-t border-slate-100 dark:border-slate-800" />
          ) : (
            <div className="flex items-center justify-between px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              <span>แท็ก</span>
              <button
                onClick={onManageTags}
                title="จัดการแท็ก"
                className="rounded-md p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              >
                <PlusIcon />
              </button>
            </div>
          )}

          {tags.length === 0
            ? !mini && (
                <button
                  onClick={onManageTags}
                  className="px-3 py-2 text-xs text-slate-400 transition hover:text-slate-600"
                >
                  + สร้างแท็กแรก
                </button>
              )
            : tags.map((t) => {
                const active = activeTag === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => onSelectTag(active ? null : t.id)}
                    title={t.name}
                    className={`flex w-full items-center rounded-xl text-sm font-medium transition ${
                      mini ? "justify-center p-2.5" : "gap-3 px-3 py-2"
                    } ${
                      active
                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                        : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${active ? "ring-2 ring-indigo-300 ring-offset-1 dark:ring-offset-slate-900" : ""}`}
                      style={{ backgroundColor: TAG_COLORS[t.color].dot }}
                    />
                    {!mini && (
                      <>
                        <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">
                          {t.name}
                        </span>
                        {(tagCounts[t.id] ?? 0) > 0 && (
                          <span
                            className={`shrink-0 text-xs ${active ? "text-indigo-500" : "text-slate-400"}`}
                          >
                            {tagCounts[t.id]}
                          </span>
                        )}
                      </>
                    )}
                  </button>
                );
              })}

          {mini && (
            <button
              onClick={onManageTags}
              title="จัดการแท็ก"
              className="flex w-full justify-center rounded-xl p-2.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            >
              <PlusIcon />
            </button>
          )}
        </nav>

        {/* Storage — only when expanded */}
        {!mini && (
          <div className="mx-3 mb-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <DatabaseIcon />
              พื้นที่จัดเก็บ
              <span className="ml-auto font-normal text-slate-400 dark:text-slate-500">
                {usedLabel} / 1 GB
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
              <div
                className="h-full rounded-full bg-indigo-500 transition-[width] duration-500"
                style={{ width: `${Math.max(2, storagePct)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400 dark:text-slate-500">
              {storage.notes} โน้ต · {storage.images} รูป
            </p>
          </div>
        )}

        {/* User */}
        <div
          className={`flex items-center border-t border-slate-100 py-3 dark:border-slate-800 ${mini ? "flex-col gap-2 px-2" : "gap-2.5 px-4"}`}
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold uppercase text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
            title={email}
          >
            {email.slice(0, 1) || "?"}
          </span>
          {!mini && (
            <span className="min-w-0 flex-1 truncate text-xs text-slate-500 dark:text-slate-400">
              {email}
            </span>
          )}
          <button
            onClick={onSignOut}
            title="ออกจากระบบ"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <LogoutIcon />
          </button>
        </div>
      </aside>
    </>
  );
}

/* ---- icons ---- */
function ChevronLeft() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="m15 18-6-6 6-6" />
    </svg>
  );
}
function ChevronRight() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
function AllIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}
function StarIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
    </svg>
  );
}
function TodayIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <circle cx="12" cy="16" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}
function PinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </svg>
  );
}
function ArchiveIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="5" rx="1" />
      <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8M10 12h4" />
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M10 11v6M14 11v6" />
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
function InboxIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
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
function DatabaseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5v14a9 3 0 0 0 18 0V5M3 12a9 3 0 0 0 18 0" />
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
