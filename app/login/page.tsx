"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { signUpWithInvite } from "@/app/actions/auth";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [invite, setInvite] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);

    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (error) {
        setError(mapError(error.message));
        setLoading(false);
        return;
      }
      router.replace("/");
      router.refresh();
    } else {
      const res = await signUpWithInvite(email, password, invite);
      if (!res.ok) {
        setError(mapError(res.error ?? "unknown"));
        setLoading(false);
        return;
      }
      if (!res.needsConfirm) {
        router.replace("/");
        router.refresh();
      } else {
        setInfo("สมัครสมาชิกสำเร็จ กรุณายืนยันอีเมลแล้วเข้าสู่ระบบ");
        setMode("signin");
        setLoading(false);
      }
    }
  }

  function switchMode(m: "signin" | "signup") {
    setMode(m);
    setError(null);
    setInfo(null);
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      {/* Soft on-brand backdrop */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -left-24 -top-28 h-80 w-80 rounded-full bg-amber-200/55 blur-3xl" />
        <div className="absolute -right-24 -top-16 h-72 w-72 rounded-full bg-sky-200/55 blur-3xl" />
        <div className="absolute -bottom-24 left-1/5 h-80 w-80 rounded-full bg-pink-200/45 blur-3xl" />
        <div className="absolute -bottom-16 right-1/5 h-72 w-72 rounded-full bg-violet-200/45 blur-3xl" />
        <div className="absolute left-[9%] top-[20%] hidden h-24 w-24 rotate-[-12deg] rounded-2xl bg-[#FCF4C8] shadow-sm ring-1 ring-black/5 lg:block" />
        <div className="absolute right-[9%] bottom-[18%] hidden h-20 w-20 rotate-[11deg] rounded-2xl bg-[#D6F2E1] shadow-sm ring-1 ring-black/5 lg:block" />
      </div>

      <div className="w-full max-w-[400px] animate-[popIn_220ms_ease-out]">
        {/* Brand */}
        <div className="mb-6 flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-icon.png"
            alt="MindKeep"
            width={56}
            height={56}
            className="mb-3 h-14 w-14 rounded-2xl object-cover shadow-lg shadow-indigo-500/25"
          />
          <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">
            MindKeep
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            จดงาน จัดระเบียบทุกอย่างในที่เดียว
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-[24px] border border-slate-200/80 bg-white/90 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-sm sm:p-7 dark:border-slate-800 dark:bg-slate-900/90"
        >
          {/* Segmented toggle */}
          <div className="mb-6 grid grid-cols-2 gap-1 rounded-2xl bg-slate-100 p-1 text-sm font-medium dark:bg-slate-800">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => switchMode(m)}
                className={`rounded-xl py-2.5 transition ${
                  mode === m
                    ? "bg-white text-slate-800 shadow-sm dark:bg-slate-700 dark:text-slate-100"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                }`}
              >
                {m === "signin" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
              </button>
            ))}
          </div>

          <Field label="อีเมล" icon={<MailIcon />}>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              className={inputCls}
            />
          </Field>

          <Field label="รหัสผ่าน" icon={<LockIcon />}>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              className={inputCls}
            />
          </Field>

          {mode === "signup" && (
            <Field label="รหัสเชิญ" icon={<KeyIcon />}>
              <input
                type="text"
                required
                value={invite}
                onChange={(e) => setInvite(e.target.value)}
                placeholder="กรอกรหัสเชิญเพื่อสมัคร"
                autoComplete="off"
                className={inputCls}
              />
            </Field>
          )}

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2.5 text-sm text-rose-600">
              <AlertIcon />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="mb-4 flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">
              <CheckIcon />
              <span>{info}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60"
          >
            {loading && <Spinner />}
            {loading
              ? "กำลังดำเนินการ..."
              : mode === "signin"
                ? "เข้าสู่ระบบ"
                : "สมัครสมาชิก"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-400">
          {mode === "signin"
            ? "ยังไม่มีบัญชี? กด “สมัครสมาชิก” ด้านบน"
            : "การสมัครต้องใช้รหัสเชิญจากผู้ดูแล"}
        </p>
      </div>
    </main>
  );
}

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-400/25 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:bg-slate-800";

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      <label className="mb-1.5 block text-sm font-medium text-slate-600 dark:text-slate-300">
        {label}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
          {icon}
        </span>
        {children}
      </div>
    </div>
  );
}

function mapError(msg: string): string {
  if (msg === "invite") return "รหัสเชิญไม่ถูกต้อง";
  if (msg === "config") return "ระบบยังไม่ได้ตั้งค่ารหัสเชิญ (SIGNUP_INVITE_CODE)";
  if (/invalid login credentials/i.test(msg))
    return "อีเมลหรือรหัสผ่านไม่ถูกต้อง";
  if (/already registered/i.test(msg)) return "อีเมลนี้ถูกใช้งานแล้ว";
  if (/at least 6/i.test(msg)) return "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร";
  if (/rate limit/i.test(msg)) return "ส่งอีเมลบ่อยเกินไป กรุณารอสักครู่";
  return msg;
}

function MailIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}
function LockIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}
function KeyIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m21 2-2 2m-3.5 3.5L11 12m0 0-2 2m2-2 2 2m-8.5 2.5a4 4 0 1 0 0 .01" />
      <circle cx="7.5" cy="15.5" r="3.5" />
      <path d="m14 8 3 3 4-4-3-3" />
    </svg>
  );
}
function AlertIcon() {
  return (
    <svg className="mt-0.5 shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4M12 16h.01" />
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg className="mt-0.5 shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}
function Spinner() {
  return (
    <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}
