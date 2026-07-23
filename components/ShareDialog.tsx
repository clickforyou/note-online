"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Note } from "@/lib/types";

type Recipient = { shareId: string; id: string; email: string };
type Profile = { id: string; email: string };

type ShareRow = {
  id: string;
  recipient: { id: string; email: string } | null;
};

export default function ShareDialog({
  note,
  userId,
  onClose,
  showToast,
}: {
  note: Note;
  userId: string;
  onClose: () => void;
  showToast: (message: string, type?: "success" | "error") => void;
}) {
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [selected, setSelected] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [suggestions, setSuggestions] = useState<Profile[]>([]);
  const [activeIdx, setActiveIdx] = useState(-1);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function loadRecipients() {
    const { data } = await supabase
      .from("note_shares")
      .select("id, recipient:profiles!note_shares_shared_with_fkey(id,email)")
      .eq("note_id", note.id)
      .eq("owner_id", userId)
      .order("created_at", { ascending: true });
    const rows = (data as ShareRow[] | null) ?? [];
    setRecipients(
      rows
        .filter((r) => r.recipient)
        .map((r) => ({
          shareId: r.id,
          id: r.recipient!.id,
          email: r.recipient!.email,
        })),
    );
    setLoading(false);
  }

  useEffect(() => {
    loadRecipients();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live autocomplete — suggest members, excluding anyone already shared
  // with or already picked (so you can't share twice).
  const takenIds = [
    ...recipients.map((r) => r.id),
    ...selected.map((s) => s.id),
  ].join(",");
  useEffect(() => {
    const q = email.trim().toLowerCase();
    if (!q) {
      setSuggestions([]);
      setActiveIdx(-1);
      return;
    }
    let active = true;
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id, email")
        .ilike("email", `%${q}%`)
        .limit(8);
      if (!active) return;
      const taken = new Set([userId, ...takenIds.split(",").filter(Boolean)]);
      setSuggestions(
        ((data as Profile[] | null) ?? []).filter((p) => !taken.has(p.id)),
      );
      setActiveIdx(-1);
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email, takenIds]);

  // ---- Staged selection (pick first, share later) ----
  function addToSelection(profile: Profile) {
    if (profile.id === userId) {
      showToast("แชร์ให้ตัวเองไม่ได้", "error");
      return;
    }
    if (recipients.some((r) => r.id === profile.id)) {
      showToast(`${profile.email} ถูกแชร์ไปแล้ว`, "error");
      return;
    }
    if (selected.some((s) => s.id === profile.id)) {
      showToast("เลือกคนนี้ไว้แล้ว", "error");
      return;
    }
    setSelected((prev) => [...prev, profile]);
    setEmail("");
    setSuggestions([]);
    setActiveIdx(-1);
  }

  function removeFromSelection(id: string) {
    setSelected((prev) => prev.filter((p) => p.id !== id));
  }

  async function pickFromInput(e: React.FormEvent) {
    e.preventDefault();
    // Highlighted suggestion wins.
    if (activeIdx >= 0 && suggestions[activeIdx]) {
      addToSelection(suggestions[activeIdx]);
      return;
    }
    const target = email.trim().toLowerCase();
    if (!target) return;
    const { data: profile } = await supabase
      .from("profiles")
      .select("id, email")
      .ilike("email", target)
      .maybeSingle();
    if (!profile) {
      showToast("ไม่พบผู้ใช้ที่ใช้อีเมลนี้ (ต้องเป็นสมาชิกก่อน)", "error");
      return;
    }
    addToSelection(profile as Profile);
  }

  function onInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    }
  }

  // ---- Commit: actually create the shares (batch) ----
  async function commitShare() {
    if (sharing || selected.length === 0) return;
    // Guard against duplicates one more time before inserting.
    const fresh = selected.filter(
      (s) => !recipients.some((r) => r.id === s.id),
    );
    if (fresh.length === 0) {
      showToast("ทุกคนที่เลือกถูกแชร์ไปแล้ว", "error");
      setSelected([]);
      return;
    }
    setSharing(true);
    const { error } = await supabase.from("note_shares").insert(
      fresh.map((p) => ({
        note_id: note.id,
        owner_id: userId,
        shared_with: p.id,
      })),
    );
    if (error) {
      showToast("แชร์ไม่สำเร็จ: " + error.message, "error");
    } else {
      showToast(
        fresh.length === 1
          ? `แชร์ให้ ${fresh[0].email} แล้ว`
          : `แชร์ให้ ${fresh.length} คนแล้ว`,
        "success",
      );
      setSelected([]);
      setEmail("");
      setSuggestions([]);
      await loadRecipients();
    }
    setSharing(false);
  }

  async function removeRecipient(shareId: string, who: string) {
    const prev = recipients;
    setRecipients((r) => r.filter((x) => x.shareId !== shareId));
    const { error } = await supabase
      .from("note_shares")
      .delete()
      .eq("id", shareId);
    if (error) {
      showToast("ถอนสิทธิ์ไม่สำเร็จ: " + error.message, "error");
      setRecipients(prev);
    } else {
      showToast(`ถอนสิทธิ์ ${who} แล้ว`, "success");
    }
  }

  const preview = note.content.trim().split("\n")[0] || "(งานไม่มีข้อความ)";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] animate-[fadeIn_120ms_ease-out]"
        onClick={onClose}
      />
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-[popIn_140ms_ease-out] dark:bg-slate-900">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
            <ShareIcon />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-800 dark:text-slate-100">
              แชร์งานนี้
            </h3>
            <p className="mt-0.5 truncate text-sm text-slate-500 dark:text-slate-400">
              {preview}
            </p>
          </div>
          <button
            onClick={onClose}
            className="ml-auto rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title="ปิด"
          >
            <XIcon />
          </button>
        </div>

        {/* Pick members — suggestions from the directory, add to a list first */}
        <form onSubmit={pickFromInput} className="mt-5">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <MailIcon />
            </span>
            <input
              type="text"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder="พิมพ์อีเมลหรือชื่อสมาชิก แล้วเลือก..."
              autoComplete="off"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-400/25 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800"
            />
            {suggestions.length > 0 && (
              <ul className="absolute left-0 right-0 top-full z-10 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl dark:border-slate-700 dark:bg-slate-800">
                {suggestions.map((p, i) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => addToSelection(p)}
                      onMouseEnter={() => setActiveIdx(i)}
                      className={`flex w-full items-center gap-2 px-2.5 py-2 text-left transition ${
                        i === activeIdx ? "bg-sky-50" : "hover:bg-slate-50 dark:hover:bg-slate-800"
                      }`}
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-100 text-[10px] font-semibold uppercase text-sky-700">
                        {p.email.slice(0, 2)}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm text-slate-700 dark:text-slate-200">
                        {highlight(p.email, email.trim())}
                      </span>
                      <span className="shrink-0 text-[11px] font-medium text-sky-600">
                        เลือก
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </form>

        {/* Staged selection chips */}
        {selected.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {selected.map((p) => (
              <span
                key={p.id}
                className="inline-flex items-center gap-1 rounded-full bg-sky-100 py-1 pl-2.5 pr-1 text-xs font-medium text-sky-700"
              >
                {p.email}
                <button
                  type="button"
                  onClick={() => removeFromSelection(p.id)}
                  title="เอาออก"
                  className="rounded-full p-0.5 text-sky-500 transition hover:bg-sky-200 hover:text-sky-800"
                >
                  <XIcon size={13} />
                </button>
              </span>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={commitShare}
          disabled={sharing || selected.length === 0}
          className="mt-3 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-40"
        >
          {sharing
            ? "กำลังแชร์..."
            : selected.length > 0
              ? `แชร์ให้ ${selected.length} คน`
              : "แชร์"}
        </button>

        <p className="mt-2 text-xs text-slate-400">
          เลือกได้หลายคน กด “แชร์” ครั้งเดียว · ผู้ที่ถูกแชร์เห็นแบบอ่านอย่างเดียว
        </p>

        {/* Current recipients */}
        <div className="mt-4">
          <div className="mb-2 text-xs font-semibold text-slate-500">
            แชร์อยู่กับ {recipients.length > 0 ? `(${recipients.length})` : ""}
          </div>
          {loading ? (
            <p className="py-4 text-center text-sm text-slate-400">
              กำลังโหลด...
            </p>
          ) : recipients.length === 0 ? (
            <p className="rounded-xl bg-slate-50 py-5 text-center text-sm text-slate-400">
              ยังไม่ได้แชร์ให้ใคร
            </p>
          ) : (
            <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
              {recipients.map((r) => (
                <li
                  key={r.shareId}
                  className="flex items-center gap-2 rounded-xl px-2.5 py-2 transition hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-100 text-xs font-semibold uppercase text-sky-700">
                    {r.email.slice(0, 2)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-700 dark:text-slate-200">
                    {r.email}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                    ดูอย่างเดียว
                  </span>
                  <button
                    onClick={() => removeRecipient(r.shareId, r.email)}
                    title="ถอนสิทธิ์"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                  >
                    <XIcon size={15} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/** Bold the part of the email that matches what was typed. */
function highlight(text: string, q: string) {
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <span className="font-semibold text-slate-900">
        {text.slice(idx, idx + q.length)}
      </span>
      {text.slice(idx + q.length)}
    </>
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
function MailIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}
function XIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}
