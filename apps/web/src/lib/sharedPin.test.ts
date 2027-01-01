import { afterEach, describe, expect, it, vi } from "vitest";
import { isPin, needsPin, pinProof, sharedPin } from "./sharedPin";

const account = { email: "Bench@example.com", password: "spruce123" };
const shared = { account, pin: "2468" };
afterEach(() => vi.unstubAllEnvs());

describe("sharedPin", () => {
  const configure = (email: string, pin: string) => {
    vi.stubEnv("SHARED_ACCOUNT_EMAIL", email);
    vi.stubEnv("SHARED_ACCOUNT_PASSWORD", account.password);
    vi.stubEnv("SHARED_ACCOUNT_PIN", pin);
    return sharedPin();
  };
  it("needs both the account and the PIN", () => {
    expect(configure(account.email, " 2468 ")).toEqual(shared);
    expect(configure(account.email, " ")).toBeNull();
    expect(configure("", "2468")).toBeNull();
  });
});

describe("isPin", () => {
  it("accepts the PIN alone", () => {
    expect(isPin(" 2468 ", shared)).toBe(true);
    for (const other of ["", "2469", "24680", "246"]) expect(isPin(other, shared)).toBe(false);
  });
});

describe("the proof", () => {
  it("changes with the PIN and the password, and does not show the PIN", () => {
    const proof = pinProof(shared);
    expect(proof).not.toContain("2468");
    expect(pinProof({ account, pin: "1357" })).not.toBe(proof);
    expect(pinProof({ account: { ...account, password: "other" }, pin: "2468" })).not.toBe(proof);
  });
  it("is asked of the shared account only, whatever the case of its address", () => {
    expect(needsPin(shared, "bench@example.com", undefined)).toBe(true);
    expect(needsPin(shared, "bench@example.com", pinProof(shared))).toBe(false);
    expect(needsPin(shared, "other@example.com", undefined)).toBe(false);
    expect(needsPin(null, "bench@example.com", undefined)).toBe(false);
  });
});
