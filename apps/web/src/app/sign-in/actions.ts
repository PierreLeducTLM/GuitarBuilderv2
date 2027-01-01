"use server";

import type { Route } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/routes";
import { isPin, PIN_COOKIE, PIN_COOKIE_MAX_AGE, pinProof, sharedPin } from "@/lib/sharedPin";
import { createClient } from "@/lib/supabase/server";

/** The messages are `auth.pin.wrong`, `auth.pin.limit` and `auth.errors.unexpected`. */
export type PinError = "wrong" | "limit" | "unexpected";

/** Checks the PIN and signs this device in to the shared account (user-auth: PIN Sign-In). */
export async function signInWithPin(
  _previous: PinError | null,
  form: FormData,
): Promise<PinError | null> {
  const shared = sharedPin();
  if (!shared) return "unexpected";
  const supabase = await createClient();
  // Counted before the check, so that attempts sent together cannot pass the limit.
  const { data: allowed, error } = await supabase.rpc("claim_pin_attempt");
  if (error) {
    console.error("PIN attempt not counted:", error.message);
    return "unexpected";
  }
  if (!allowed) return "limit";
  if (!isPin(String(form.get("pin") ?? ""), shared)) return "wrong";

  const { error: refused } = await supabase.auth.signInWithPassword(shared.account);
  if (refused) {
    console.error("Shared account sign-in failed:", refused.message);
    return "unexpected";
  }
  (await cookies()).set(PIN_COOKIE, pinProof(shared), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PIN_COOKIE_MAX_AGE,
  });
  const next = form.get("next");
  redirect(safeNextPath(typeof next === "string" ? next : null) as Route);
}
