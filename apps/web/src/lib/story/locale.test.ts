import { describe, expect, it, vi } from "vitest";
import { DEFAULT_STORY_LOCALE, pickStoryLocale, requestStoryLocale } from "./locale";

const TOKEN = "11111111-1111-4111-8111-111111111111";

describe("pickStoryLocale", () => {
  it("prefers the visitor's choice on a story", () => {
    expect(pickStoryLocale("en", "fr", "fr")).toBe("en");
    expect(pickStoryLocale("fr", "en", "en")).toBe("fr");
  });

  it("otherwise follows the build's story language, not the app language", () => {
    expect(pickStoryLocale(undefined, "fr", "en")).toBe("fr");
    expect(pickStoryLocale("de", "en", "fr")).toBe("en");
  });

  it("falls back to the app language, then English, when no build is known", () => {
    expect(pickStoryLocale(undefined, null, "fr")).toBe("fr");
    expect(pickStoryLocale(undefined, null, undefined)).toBe("en");
  });

  it("defaults a build's story language to French", () => {
    expect(DEFAULT_STORY_LOCALE).toBe("fr");
  });
});

describe("requestStoryLocale", () => {
  it("answers the build's language", async () => {
    const fetch = vi.fn(async () => ({ data: "en", error: null }));
    expect(await requestStoryLocale(TOKEN, fetch)).toBe("en");
    expect(fetch).toHaveBeenCalledWith(TOKEN);
  });

  it("answers null for a malformed token without asking", async () => {
    const fetch = vi.fn(async () => ({ data: "en", error: null }));
    expect(await requestStoryLocale("nope", fetch)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("answers null when nothing is shared, on an unknown value, or on failure", async () => {
    expect(await requestStoryLocale(TOKEN, async () => ({ data: null, error: null }))).toBeNull();
    expect(await requestStoryLocale(TOKEN, async () => ({ data: "de", error: null }))).toBeNull();
    expect(await requestStoryLocale(TOKEN, async () => ({ data: null, error: {} }))).toBeNull();
    expect(
      await requestStoryLocale(TOKEN, async () => {
        throw new Error("down");
      }),
    ).toBeNull();
  });
});
