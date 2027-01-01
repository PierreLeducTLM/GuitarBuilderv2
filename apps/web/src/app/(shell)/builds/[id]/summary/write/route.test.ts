// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { goodAnswer } from "@/lib/summary/test/answer";
import { emptySource, fullSource } from "@/lib/summary/test/source";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  session: { userId: "owner" } as { userId: string } | null,
  build: { id: "b1", ownerId: "owner" } as object | null,
  ask: vi.fn(),
  summarySource: vi.fn(),
  rpc: vi.fn(),
  upsert: vi.fn(),
}));
vi.mock("@/lib/session", () => ({ getShellSession: async () => mocks.session }));
vi.mock("@/lib/builds/queries", () => ({ getBuild: async () => mocks.build }));
vi.mock("@/lib/summary/queries", () => ({
  summarySource: mocks.summarySource,
  lastWorkshop: async () => "Maple Lane",
}));
vi.mock("@/lib/ai/gemini", async (original) => ({
  ...(await original<typeof import("@/lib/ai/gemini")>()),
  askGemini: mocks.ask,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    rpc: mocks.rpc,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
      upsert: (row: object) => ({
        select: () => ({ single: async () => mocks.upsert(row) }),
      }),
    }),
  }),
}));
const { AiBusyError } = await import("@/lib/ai/gemini");
const { POST } = await import("./route");

const post = (body: unknown = { locale: "en" }) =>
  POST(
    new NextRequest("http://app.test/builds/b1/summary/write", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "b1" }) },
  );
const nothingWritten = () => {
  expect(mocks.ask).not.toHaveBeenCalled();
  expect(mocks.upsert).not.toHaveBeenCalled();
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("GEMINI_API_KEY", "secret-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.session = { userId: "owner" };
  mocks.build = { id: "b1", ownerId: "owner" };
  mocks.summarySource.mockResolvedValue(fullSource);
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  mocks.ask.mockResolvedValue(JSON.stringify(goodAnswer()));
  mocks.upsert.mockImplementation((row: object) => ({
    data: { ...row, updated_at: "2027-01-02T00:00:00Z" },
    error: null,
  }));
});

describe("POST /builds/[id]/summary/write", () => {
  it("writes and stores the summary of the user's build", async () => {
    const response = await post();
    expect(response.status).toBe(200);
    expect(mocks.rpc).toHaveBeenCalledWith("claim_ai_request", { p_build_id: "b1" });
    expect(mocks.upsert.mock.calls[0]?.[0]).toMatchObject({
      build_id: "b1",
      locale: "en",
      workshop: "Maple Lane",
    });
    const text = await response.text();
    expect(text).toContain("197.7");
    expect(text).not.toContain("secret-key");
  });

  it.each([
    ["a visitor", null, { id: "b1", ownerId: "owner" }],
    ["an administrator", { userId: "admin" }, { id: "b1", ownerId: "owner" }],
    ["another user, who cannot read the build", { userId: "other" }, null],
  ])("is not found for %s", async (_, session, build) => {
    mocks.session = session;
    mocks.build = build;
    expect((await post()).status).toBe(404);
    expect(mocks.rpc).not.toHaveBeenCalled();
    nothingWritten();
  });

  it("refuses an unknown language", async () => {
    expect((await post({ locale: "de" })).status).toBe(400);
    expect((await post(null)).status).toBe(400);
    nothingWritten();
  });

  it("says when no key is set", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(await (await post()).json()).toEqual({ error: "notConfigured" });
    expect(mocks.rpc).not.toHaveBeenCalled();
    nothingWritten();
  });

  it("refuses a build with too little data without counting the request", async () => {
    mocks.summarySource.mockResolvedValue(emptySource);
    expect(await (await post()).json()).toEqual({ error: "tooLittle" });
    expect(mocks.rpc).not.toHaveBeenCalled();
    nothingWritten();
  });

  it("says when the AI service stays overloaded, and stores nothing", async () => {
    mocks.ask.mockRejectedValue(new AiBusyError("high demand"));
    const response = await post();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "busy" });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("refuses over the daily limit without calling the AI service", async () => {
    mocks.rpc.mockResolvedValue({ data: false, error: null });
    const response = await post();
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "limit" });
    nothingWritten();
  });

  it.each([
    ["the AI service fails", () => mocks.ask.mockRejectedValue(new Error("timeout"))],
    ["both answers are refused", () => mocks.ask.mockResolvedValue("178 Hz")],
  ])("keeps the previous summary when %s", async (_, arrange) => {
    arrange();
    const response = await post();
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "failed" });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("says when the summary could not be stored", async () => {
    mocks.upsert.mockReturnValue({ data: null, error: { message: "no" } });
    expect(await (await post()).json()).toEqual({ error: "failed" });
  });
});
