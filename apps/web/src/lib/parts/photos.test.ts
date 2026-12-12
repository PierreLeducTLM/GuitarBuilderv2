import { describe, expect, it } from "vitest";
import { acceptsPhoto, PHOTO_NAME, partPhotoName, photoBatchProblem } from "./photos";

const MB = 1024 * 1024;
const jpeg = { type: "image/jpeg", size: 2 * MB };

describe("part photo names", () => {
  it("follow the storage format, with the extension of the media type", () => {
    const fixed = (array: Uint8Array) => array.fill(1);
    expect(partPhotoName("image/jpeg", 1733500000000, fixed)).toBe("1733500000000_bbbbbbbb.jpg");
    expect(partPhotoName("image/png", 1, fixed)).toBe("1_bbbbbbbb.png");
    expect(partPhotoName("image/webp", 1, fixed)).toBe("1_bbbbbbbb.webp");
    expect(partPhotoName("image/jpeg")).toMatch(PHOTO_NAME);
  });

  it("are refused for another media type", () => {
    expect(() => partPhotoName("image/heic")).toThrow();
  });

  it("match only the stored pattern", () => {
    expect(PHOTO_NAME.test("1733500000000_k3j9x2ab.jpg")).toBe(true);
    for (const name of [
      "photo.jpg",
      "1733500000000_K3J9X2AB.jpg",
      "1_k3j9x2ab.heic",
      "a/1_k3j9x2ab.jpg",
    ]) {
      expect(PHOTO_NAME.test(name)).toBe(false);
    }
  });
});

describe("part photo limits", () => {
  it("accept JPEG, PNG and WebP images up to 10 MB", () => {
    expect(acceptsPhoto(jpeg)).toBe(true);
    expect(acceptsPhoto({ type: "image/png", size: 10 * MB })).toBe(true);
    expect(acceptsPhoto({ type: "image/webp", size: 10 * MB + 1 })).toBe(false);
    expect(acceptsPhoto({ type: "application/pdf", size: MB })).toBe(false);
    expect(acceptsPhoto({ type: "image/heic", size: MB })).toBe(false);
  });

  it("refuse a batch that would pass 8 photos, before looking at the files", () => {
    expect(photoBatchProblem([jpeg], 7)).toBeNull();
    expect(photoBatchProblem([jpeg, jpeg], 7)).toBe("limit");
    expect(photoBatchProblem([{ type: "application/pdf", size: 1 }], 8)).toBe("limit");
  });

  it("refuse a batch holding a file of another kind or size", () => {
    expect(photoBatchProblem([jpeg, { type: "application/pdf", size: 1 }], 0)).toBe("kind");
    expect(photoBatchProblem([{ type: "image/jpeg", size: 12 * MB }], 0)).toBe("kind");
  });
});
