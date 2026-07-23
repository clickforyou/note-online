"use client";

export type SortKey = "updated" | "created" | "due" | "title";
export type Sort = { key: SortKey; dir: "asc" | "desc" };

const OPTIONS: { key: SortKey; dir: "asc" | "desc"; label: string }[] = [
  { key: "updated", dir: "desc", label: "อัปเดตล่าสุด" },
  { key: "created", dir: "desc", label: "สร้างล่าสุด" },
  { key: "due", dir: "asc", label: "ใกล้ครบกำหนด" },
  { key: "title", dir: "asc", label: "ชื่อ ก-ฮ" },
];

export default function SortMenu({
  sort,
  onChange,
}: {
  sort: Sort;
  onChange: (s: Sort) => void;
}) {
  const current =
    OPTIONS.find((o) => o.key === sort.key && o.dir === sort.dir) ?? OPTIONS[0];

  return (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700">
        <SortIcon />
        <span className="hidden sm:inline">จัดเรียง:</span>
        <span className="font-medium text-slate-700 dark:text-slate-100">
          {current.label}
        </span>
        <ChevronIcon />
      </summary>
      <div className="absolute right-0 z-20 mt-1.5 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-800">
        {OPTIONS.map((o) => {
          const active = o.key === sort.key && o.dir === sort.dir;
          return (
            <button
              key={`${o.key}-${o.dir}`}
              onClick={(e) => {
                onChange({ key: o.key, dir: o.dir });
                // close the <details> dropdown
                (e.currentTarget.closest("details") as HTMLDetailsElement).open =
                  false;
              }}
              className={`flex w-full items-center justify-between px-3 py-2 text-left text-sm transition hover:bg-slate-50 dark:hover:bg-slate-700 ${
                active
                  ? "font-medium text-indigo-600 dark:text-indigo-400"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              {o.label}
              {active && <CheckIcon />}
            </button>
          );
        })}
      </div>
    </details>
  );
}

function SortIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h13M3 12h9M3 18h5M18 8V4m0 0-2 2m2-2 2 2" />
    </svg>
  );
}
function ChevronIcon() {
  return (
    <svg className="transition group-open:rotate-180" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
