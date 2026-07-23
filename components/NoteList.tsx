"use client";

import { colorSpec, TAG_COLORS, type Note, type Tag } from "@/lib/types";
import { formatThaiDateTime, formatDueShort } from "@/lib/date";

export default function NoteList({
  notes,
  allTags,
  noteTags,
  onExpand,
  onToggleFavorite,
  onToggleDone,
  onShare,
  onArchive,
  onTrash,
  onRestore,
  onDeleteForever,
}: {
  notes: Note[];
  allTags: Tag[];
  noteTags: Record<string, string[]>;
  onExpand: (note: Note) => void;
  onToggleFavorite: (id: string, favorite: boolean) => void;
  onToggleDone: (id: string, done: boolean) => void;
  onShare: (note: Note) => void;
  onArchive: (note: Note) => void;
  onTrash: (id: string) => void;
  onRestore: (id: string) => void;
  onDeleteForever: (id: string) => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      {notes.map((n, i) => {
        const trashMode = Boolean(n.deleted_at);
        const spec = colorSpec(n.color);
        const title = n.content.trim().split("\n")[0] || "(งานไม่มีข้อความ)";
        const tagIds = noteTags[n.id] ?? [];
        const tags = allTags.filter((t) => tagIds.includes(t.id));
        return (
          <div
            key={n.id}
            className={`flex items-center gap-3 px-3 py-2.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/60 ${
              i > 0 ? "border-t border-slate-100 dark:border-slate-800" : ""
            }`}
          >
            {/* done */}
            {!trashMode && (
              <button
                type="button"
                onClick={() => onToggleDone(n.id, !n.done)}
                title={n.done ? "ทำเครื่องหมายยังไม่เสร็จ" : "ทำเครื่องหมายเสร็จ"}
                className={`shrink-0 transition ${
                  n.done
                    ? "text-emerald-500"
                    : "text-slate-300 hover:text-emerald-500 dark:text-slate-600"
                }`}
              >
                <CheckboxIcon checked={n.done} />
              </button>
            )}

            {/* color dot */}
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: spec.dot }}
            />

            {/* title + tags (click to open) */}
            <button
              type="button"
              onClick={() => onExpand(n)}
              className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left"
            >
              <span
                className={`w-full truncate text-sm ${
                  n.done
                    ? "text-slate-400 line-through dark:text-slate-500"
                    : "text-slate-800 dark:text-slate-100"
                }`}
              >
                {n.pinned && <PinDot />}
                {title}
              </span>
              {tags.length > 0 && (
                <span className="flex flex-wrap items-center gap-1">
                  {tags.map((t) => {
                    const c = TAG_COLORS[t.color];
                    return (
                      <span
                        key={t.id}
                        className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold"
                        style={{ backgroundColor: c.chip, color: c.text }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: c.dot }}
                        />
                        {t.name}
                      </span>
                    );
                  })}
                </span>
              )}
            </button>

            {/* due date */}
            {n.due_date && (
              <span className="hidden shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 sm:inline-flex dark:bg-slate-800 dark:text-slate-300">
                <CalendarMiniIcon />
                {formatDueShort(n.due_date)}
              </span>
            )}

            {/* updated */}
            <span className="hidden shrink-0 text-[11px] text-slate-400 lg:block dark:text-slate-500">
              {formatThaiDateTime(n.updated_at)}
            </span>

            {/* actions */}
            <div className="flex shrink-0 items-center gap-0.5">
              {trashMode ? (
                <>
                  <IconButton
                    title="กู้คืน"
                    onClick={() => onRestore(n.id)}
                    hover="hover:text-emerald-600"
                  >
                    <RestoreIcon />
                  </IconButton>
                  <IconButton
                    title="ลบถาวร"
                    onClick={() => onDeleteForever(n.id)}
                    hover="hover:text-rose-600"
                  >
                    <TrashIcon />
                  </IconButton>
                </>
              ) : (
                <>
                  <IconButton
                    title={
                      n.favorite ? "เอาออกจากรายการโปรด" : "เพิ่มในรายการโปรด"
                    }
                    onClick={() => onToggleFavorite(n.id, !n.favorite)}
                    className={n.favorite ? "text-amber-500" : ""}
                    hover="hover:text-amber-500"
                  >
                    <StarIcon filled={n.favorite} />
                  </IconButton>
                  <IconButton
                    title="ขยายเต็ม"
                    onClick={() => onExpand(n)}
                    hover="hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <ExpandIcon />
                  </IconButton>
                  <details className="relative">
                    <summary className="flex cursor-pointer list-none items-center rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200">
                      <KebabIcon />
                    </summary>
                    <div className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-sm shadow-xl dark:border-slate-700 dark:bg-slate-800">
                      <MenuItem
                        icon={<ShareIcon />}
                        label="แชร์"
                        onClick={() => onShare(n)}
                      />
                      <MenuItem
                        icon={<ArchiveIcon />}
                        label={n.archived ? "เอาออกจากคลัง" : "เก็บถาวร"}
                        onClick={() => onArchive(n)}
                      />
                      <MenuItem
                        icon={<TrashIcon />}
                        label="ลบ (ไปถังขยะ)"
                        danger
                        onClick={() => onTrash(n.id)}
                      />
                    </div>
                  </details>
                </>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function IconButton({
  title,
  onClick,
  children,
  className = "",
  hover = "",
}: {
  title: string;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
  hover?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-slate-800 ${hover} ${className}`}
    >
      {children}
    </button>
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

function PinDot() {
  return (
    <span
      className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
      style={{ backgroundColor: "#f59e0b" }}
      title="ปักหมุด"
    />
  );
}
function CheckboxIcon({ checked }: { checked: boolean }) {
  if (checked)
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="5" fill="currentColor" stroke="none" />
        <path d="m8 12 3 3 5-6" stroke="#fff" />
      </svg>
    );
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="5" />
    </svg>
  );
}
function CalendarMiniIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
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
function ExpandIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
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
