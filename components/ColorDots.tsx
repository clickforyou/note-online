"use client";

import { COLORS, type NoteColor } from "@/lib/types";

export default function ColorDots({
  value,
  onChange,
  compact = false,
}: {
  value: NoteColor;
  onChange: (c: NoteColor) => void;
  compact?: boolean;
}) {
  return (
    <div className={`flex items-center ${compact ? "gap-1.5" : "gap-2"}`}>
      {COLORS.map((c) => (
        <button
          key={c.key}
          type="button"
          aria-label={`สี ${c.key}`}
          onClick={() => onChange(c.key)}
          className={`${compact ? "h-4 w-4" : "h-5 w-5"} rounded-full transition hover:scale-110`}
          style={{
            backgroundColor: c.dot,
            boxShadow:
              value === c.key
                ? "0 0 0 2px #ffffff, 0 0 0 4px rgba(30,41,59,0.75)"
                : "none",
          }}
        />
      ))}
    </div>
  );
}
