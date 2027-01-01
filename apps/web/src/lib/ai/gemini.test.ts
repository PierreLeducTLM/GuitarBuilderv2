// @vitest-environment node
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { AiBusyError, askGemini, DEFAULT_GEMINI_MODEL, geminiConfig } = await import("./gemini");

describe("geminiConfig", () => {
  it("is null without a key", () => {
    expect(geminiConfig({})).toBeNull();
    expect(geminiConfig({ GEMINI_API_KEY: " ", GEMINI_MODEL: "x" })).toBeNull();
  });
  it("takes the named model, or the default", () => {
    expect(geminiConfig({ GEMINI_API_KEY: "k" })?.model).toBe(DEFAULT_GEMINI_MODEL);
    expect(geminiConfig({ GEMINI_API_KEY: "k", GEMINI_MODEL: "other" })?.model).toBe("other");
  });
});

describe("askGemini", () => {
  let server: Server | undefined;
  afterEach(() => {
    vi.unstubAllEnvs();
    server?.closeAllConnections();
    server?.close();
  });

  /** A Gemini that gives `reply`, or never answers. */
  async function gemini(...replies: ({ status: number; body: unknown } | "silent")[]) {
    const received: { key: unknown; body: Record<string, unknown> }[] = [];
    server?.close();
    server = createServer(async (request, response) => {
      let text = "";
      for await (const chunk of request) text += chunk;
      received.push({ key: request.headers["x-goog-api-key"], body: JSON.parse(text) });
      const reply = replies[Math.min(received.length, replies.length) - 1];
      if (!reply || reply === "silent") return;
      response.writeHead(reply.status, { "content-type": "application/json" });
      response.end(JSON.stringify(reply.body));
    });
    await new Promise<void>((resolve) => server?.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    vi.stubEnv("GOOGLE_GEMINI_BASE_URL", `http://127.0.0.1:${port}`);
    return received;
  }
  const busy = { status: 503, body: { error: { message: "high demand" } } };
  const ask = (signal = AbortSignal.timeout(5000), waits = [1, 1]) =>
    askGemini(
      { apiKey: "secret", model: "m1" },
      { system: "the rules", input: "the data", schema: { type: "object" } },
      signal,
      waits,
    );
  const reply = (status: string, text: string) => ({
    status: 200,
    body: {
      id: "i",
      status,
      steps: [{ type: "model_output", content: [{ type: "text", text }] }],
    },
  });

  it("sends the rules, the data and the shape, and asks that nothing be kept", async () => {
    const received = await gemini(reply("completed", "{}"));
    expect(await ask()).toBe("{}");
    expect(received).toHaveLength(1);
    expect(received[0]).toMatchObject({
      key: "secret",
      body: {
        model: "m1",
        system_instruction: "the rules",
        input: "the data",
        store: false,
        response_format: { mime_type: "application/json", schema: { type: "object" } },
      },
    });
  });
  it("fails on an error, without asking again", async () => {
    for (const status of [400, 429, 500]) {
      const received = await gemini({ status, body: { error: { message: "no" } } });
      const error = await ask().catch((thrown: unknown) => thrown);
      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(AiBusyError);
      expect(received).toHaveLength(1);
    }
  });
  it("asks an overloaded model again", async () => {
    const received = await gemini(busy, busy, reply("completed", "{}"));
    expect(await ask()).toBe("{}");
    expect(received).toHaveLength(3);
  });
  it("says so when the model stays overloaded", async () => {
    const received = await gemini(busy);
    await expect(ask()).rejects.toThrow(AiBusyError);
    expect(received).toHaveLength(3);
  });
  it("does not wait for an overloaded model past the time limit", async () => {
    const received = await gemini(busy);
    await expect(ask(AbortSignal.timeout(300), [60_000])).rejects.toThrow(AiBusyError);
    expect(received).toHaveLength(1);
  });
  it("fails when the answer is refused or cut short", async () => {
    await gemini(reply("incomplete", '{"cov'));
    await expect(ask()).rejects.toThrow("incomplete");
  });
  it("stops waiting at the time limit", async () => {
    await gemini("silent");
    await expect(ask(AbortSignal.timeout(100))).rejects.toThrow();
  });
});
