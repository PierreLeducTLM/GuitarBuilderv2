import { describe, expect, it, vi } from "vitest";
import { type AnnounceSteps, announceStory, type DueSubscriber } from "./announce";

const TOKEN = "dddddddd-0000-4000-8000-00000000000d";
const subscriber = (id: string, locale: "en" | "fr" = "en"): DueSubscriber => ({
  id,
  endpoint: `https://web.push.apple.com/${id}`,
  p256dh: "key",
  auth: "secret",
  locale,
  buildName: "OM #3",
});

function steps(overrides: Partial<AnnounceSteps> = {}) {
  return {
    ownToken: vi.fn(async (): Promise<string | null> => TOKEN),
    claim: vi.fn(async () => [subscriber("a"), subscriber("b", "fr")]),
    text: vi.fn(async (locale: string, name: string) => ({ title: `${locale} ${name}`, body: "" })),
    send: vi.fn<AnnounceSteps["send"]>(async () => "sent"),
    forget: vi.fn(async () => {}),
    ...overrides,
  };
}

describe("announceStory", () => {
  it("notifies each browser in its story's language", async () => {
    const send = vi.fn<AnnounceSteps["send"]>(async () => "sent");
    const run = steps({ send });
    await announceStory(run);
    expect(send.mock.calls.map(([to, message]) => [to.id, message.title])).toEqual([
      ["a", "en OM #3"],
      ["b", "fr OM #3"],
    ]);
    expect(send.mock.calls[0]?.[1]).toMatchObject({
      tag: `story-${TOKEN}`,
      path: `/story/${TOKEN}`,
    });
    expect(run.forget).not.toHaveBeenCalled();
  });

  it("does not even look for another user's announcement", async () => {
    const run = steps({ ownToken: async () => null });
    await announceStory(run);
    expect(run.claim).not.toHaveBeenCalled();
    expect(run.send).not.toHaveBeenCalled();
  });

  it("forgets only the browsers whose subscription is gone", async () => {
    const answers = { a: "gone", b: "failed", c: "sent" } as const;
    const run = steps({
      claim: vi.fn(async () => ["a", "b", "c"].map((id) => subscriber(id))),
      send: vi.fn<AnnounceSteps["send"]>(async ({ id }) => answers[id as "a" | "b" | "c"]),
    });
    await announceStory(run);
    expect(run.forget).toHaveBeenCalledExactlyOnceWith(["a"]);
  });
});
