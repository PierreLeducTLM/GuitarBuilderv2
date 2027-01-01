import { beforeEach, describe, expect, it, vi } from "vitest";
import { PIN_COOKIE } from "@/lib/sharedPin";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), signIn: vi.fn(), setCookie: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ rpc: mocks.rpc, auth: { signInWithPassword: mocks.signIn } }),
}));
vi.mock("next/headers", () => ({ cookies: async () => ({ set: mocks.setCookie }) }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));
const { signInWithPin } = await import("./actions");

function enter(pin: string, next = "/chat") {
  const form = new FormData();
  form.set("pin", pin);
  form.set("next", next);
  return signInWithPin(null, form);
}
const nobodySignedIn = () => {
  expect(mocks.signIn).not.toHaveBeenCalled();
  expect(mocks.setCookie).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("SHARED_ACCOUNT_EMAIL", "bench@example.com");
  vi.stubEnv("SHARED_ACCOUNT_PASSWORD", "spruce123");
  vi.stubEnv("SHARED_ACCOUNT_PIN", "2468");
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  mocks.signIn.mockResolvedValue({ error: null });
});

describe("signInWithPin", () => {
  it("signs in with the right PIN and goes to the requested page", async () => {
    await expect(enter("2468")).rejects.toThrow("redirect /chat");
    expect(mocks.setCookie).toHaveBeenCalledWith(
      PIN_COOKIE,
      expect.any(String),
      expect.objectContaining({ httpOnly: true }),
    );
  });
  it("never leaves the site", async () => {
    await expect(enter("2468", "//evil.example")).rejects.toThrow("redirect /builds");
  });
  it("refuses another PIN, after counting it", async () => {
    expect(await enter("1111")).toBe("wrong");
    expect(mocks.rpc).toHaveBeenCalledWith("claim_pin_attempt");
    nobodySignedIn();
  });
  it("refuses even the right PIN over the limit", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    expect(await enter("2468")).toBe("limit");
    nobodySignedIn();
  });
  it("refuses when the attempt cannot be counted or no PIN is set", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "no function" } });
    expect(await enter("2468")).toBe("unexpected");
    vi.stubEnv("SHARED_ACCOUNT_PIN", "");
    expect(await enter("")).toBe("unexpected");
    nobodySignedIn();
  });
  it("leaves no proof when the shared account is refused", async () => {
    mocks.signIn.mockResolvedValue({ error: { message: "Invalid login" } });
    expect(await enter("2468")).toBe("unexpected");
    expect(mocks.setCookie).not.toHaveBeenCalled();
  });
});
