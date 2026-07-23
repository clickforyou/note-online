export type NoteColor = "yellow" | "green" | "pink" | "blue" | "purple";

export interface Note {
  id: string;
  user_id: string;
  content: string;
  color: NoteColor;
  pinned: boolean;
  done: boolean;
  /** YYYY-MM-DD or null when the task has no scheduled day */
  due_date: string | null;
  /** storage paths in the note-images bucket */
  images: string[];
  /** starred by the owner (Favorites view) */
  favorite: boolean;
  /** moved to the Archive */
  archived: boolean;
  /** ISO timestamp when soft-deleted (in Trash); null = live note */
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Palette keys a tag can use (see migration 006 check constraint). */
export type TagColor =
  | "blue"
  | "green"
  | "amber"
  | "purple"
  | "pink"
  | "rose"
  | "cyan"
  | "slate";

export interface Tag {
  id: string;
  user_id: string;
  name: string;
  color: TagColor;
  created_at: string;
}

/** Tailwind-ish swatches for tag dots/chips, keyed by TagColor. */
export const TAG_COLORS: Record<TagColor, { dot: string; chip: string; text: string }> = {
  blue: { dot: "#3B82F6", chip: "#DBEAFE", text: "#1D4ED8" },
  green: { dot: "#22C55E", chip: "#DCFCE7", text: "#15803D" },
  amber: { dot: "#F59E0B", chip: "#FEF3C7", text: "#B45309" },
  purple: { dot: "#A855F7", chip: "#F3E8FF", text: "#7E22CE" },
  pink: { dot: "#EC4899", chip: "#FCE7F3", text: "#BE185D" },
  rose: { dot: "#F43F5E", chip: "#FFE4E6", text: "#BE123C" },
  cyan: { dot: "#06B6D4", chip: "#CFFAFE", text: "#0E7490" },
  slate: { dot: "#64748B", chip: "#E2E8F0", text: "#334155" },
};

/** A note that was shared with the current user (read-only), plus who shared it. */
export interface SharedNote {
  note: Note;
  /** email of the person who shared it */
  owner_email: string;
  permission: "view";
  shared_at: string;
}

/** A recipient a note is currently shared with (owner's view). */
export interface ShareRecipient {
  id: string;
  email: string;
}

/** One of my notes that I've shared out, plus who I shared it with. */
export interface SharedOutNote {
  note: Note;
  /** emails of everyone this note is shared with */
  recipients: string[];
  /** most recent time it was shared */
  shared_at: string;
}

export interface ColorSpec {
  key: NoteColor;
  /** Card background */
  card: string;
  /** Card border */
  border: string;
  /** Selector dot */
  dot: string;
}

export const COLORS: ColorSpec[] = [
  { key: "yellow", card: "#FCF4C8", border: "#F2E39A", dot: "#EAB308" },
  { key: "green", card: "#D6F2E1", border: "#A9E3C4", dot: "#34D399" },
  { key: "pink", card: "#FBE1EC", border: "#F3BBD3", dot: "#EC4899" },
  { key: "blue", card: "#DCEAFB", border: "#B7D2F5", dot: "#60A5FA" },
  { key: "purple", card: "#ECE6FB", border: "#CFBFF4", dot: "#A78BFA" },
];

export const DEFAULT_COLOR: NoteColor = "yellow";

export function colorSpec(key: NoteColor): ColorSpec {
  return COLORS.find((c) => c.key === key) ?? COLORS[0];
}
