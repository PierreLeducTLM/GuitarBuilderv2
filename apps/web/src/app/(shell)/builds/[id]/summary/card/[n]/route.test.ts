// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { possibleCards } from "@/lib/summary/figures";
import { goodAnswer } from "@/lib/summary/test/answer";
import { fullSource } from "@/lib/summary/test/source";
import { readAnswer } from "@/lib/summary/writing";
import en from "../../../../../../../../messages/en.json";

vi.mock("server-only", () => ({}));
const getSummary = vi.hoisted(() => vi.fn());
vi.mock("@/lib/summary/queries", () => ({ getSummary }));
const { GET } = await import("./route");

const get = (n: string) =>
  GET(new NextRequest(`http://app.test/builds/b1/summary/card/${n}`), {
    params: Promise.resolve({ id: "b1", n }),
  });

beforeEach(() => {
  const written = readAnswer(JSON.stringify(goodAnswer()), possibleCards(fullSource, "en", en));
  if (!written.ok) throw new Error(written.reason);
  getSummary.mockResolvedValue({ cards: written.summary.cards, workshop: "Maple Lane" });
});

describe("GET /builds/[id]/summary/card/[n]", () => {
  it("gives each card as a picture of 1080 by 1350 that is not kept by others", async () => {
    for (const n of ["1", "2", "5"]) {
      const response = await get(n);
      const png = Buffer.from(await response.arrayBuffer());
      expect(response.headers.get("content-type")).toBe("image/png");
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
    }
  });
  it.each(["0", "6", "10", "x", "1.5"])("has no card %s", async (n) => {
    expect((await get(n)).status).toBe(404);
  });
  it.each([null, "failed"])("is not found when the visitor reads no summary (%s)", async (none) => {
    getSummary.mockResolvedValue(none);
    expect((await get("1")).status).toBe(404);
  });
});
