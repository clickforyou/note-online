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
  created_at: string;
  updated_at: string;
}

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
