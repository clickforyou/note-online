"use server";

import { createClient } from "@/lib/supabase/server";

export type SignUpResult = {
  ok: boolean;
  /** machine code: "invite" | "config" | otherwise a raw Supabase message */
  error?: string;
  /** true when Confirm email is ON and no session was returned */
  needsConfirm?: boolean;
};

/**
 * Sign up gated by a secret invite code checked on the server, so the code
 * is never shipped to the client bundle.
 */
export async function signUpWithInvite(
  email: string,
  password: string,
  invite: string,
): Promise<SignUpResult> {
  const code = process.env.SIGNUP_INVITE_CODE;
  if (!code) return { ok: false, error: "config" };
  if (invite.trim() !== code) return { ok: false, error: "invite" };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { ok: false, error: error.message };

  return { ok: true, needsConfirm: !data.session };
}
