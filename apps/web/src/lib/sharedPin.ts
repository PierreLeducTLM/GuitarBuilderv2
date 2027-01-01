/**
 * The PIN in front of the shared account (user-auth: PIN Sign-In). Server-side only: the
 * PIN is an operator setting, never part of the code or of anything sent to the browser.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { type SharedAccount, sharedAccount } from "./sharedAccount";

/** Proves that this device entered the current PIN. */
export const PIN_COOKIE = "gb-pin";
/** As long as browsers keep a cookie: 400 days. */
export const PIN_COOKIE_MAX_AGE = 60 * 60 * 24 * 400;

export interface SharedPin {
  account: SharedAccount;
  pin: string;
}

/** The shared account and its PIN, or null unless both are set. */
export function sharedPin(): SharedPin | null {
  const account = sharedAccount();
  const pin = process.env.SHARED_ACCOUNT_PIN?.trim();
  return account && pin ? { account, pin } : null;
}

/** The cookie's value: it says nothing of the PIN, and another PIN or password changes it. */
export function pinProof({ account, pin }: SharedPin): string {
  return createHmac("sha256", account.password).update(`gb-pin:${pin}`).digest("base64url");
}

const same = (given: string, expected: string): boolean => {
  const [a, b] = [Buffer.from(given), Buffer.from(expected)];
  return a.length === b.length && timingSafeEqual(a, b);
};

export const isPin = (given: string, shared: SharedPin): boolean => same(given.trim(), shared.pin);

/** Whether a session of `email` must still enter the PIN. Other accounts never do. */
export function needsPin(
  shared: SharedPin | null,
  email: string | null,
  proof: string | undefined,
): boolean {
  if (!shared || email?.toLowerCase() !== shared.account.email.toLowerCase()) return false;
  return !proof || !same(proof, pinProof(shared));
}
