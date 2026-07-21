const THAI_MONTHS = [
  "ม.ค.",
  "ก.พ.",
  "มี.ค.",
  "เม.ย.",
  "พ.ค.",
  "มิ.ย.",
  "ก.ค.",
  "ส.ค.",
  "ก.ย.",
  "ต.ค.",
  "พ.ย.",
  "ธ.ค.",
];

const THAI_MONTHS_FULL = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** e.g. "20 ก.ค. 14:53" */
export function formatThaiDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()} ${THAI_MONTHS[d.getMonth()]} ${pad(d.getHours())}:${pad(
    d.getMinutes(),
  )}`;
}

/** e.g. "20 กรกฎาคม 2568" (Buddhist year) */
export function formatThaiDateFull(d: Date): string {
  return `${d.getDate()} ${THAI_MONTHS_FULL[d.getMonth()]} ${d.getFullYear() + 543}`;
}

/** e.g. "กรกฎาคม 2568" */
export function formatThaiMonthYear(d: Date): string {
  return `${THAI_MONTHS_FULL[d.getMonth()]} ${d.getFullYear() + 543}`;
}

/** Local YYYY-MM-DD key for grouping by day. */
export function dayKey(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "2026-07-21" -> "21 ก.ค. 69" (short Thai + 2-digit BE year) */
export function formatDueShort(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const be = (y + 543) % 100;
  return `${d} ${THAI_MONTHS[m - 1]} ${be}`;
}

export const THAI_WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
