import { describe, expect, it } from "vitest";
import { planToPhoto, scaledSize, toGray } from "./photo";

describe("photo", () => {
  it("scales the long side to 1200 px and never enlarges", () => {
    expect(scaledSize(4032, 3024)).toEqual({ width: 1200, height: 900 });
    expect(scaledSize(3000, 4000)).toEqual({ width: 900, height: 1200 });
    expect(scaledSize(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it("turns RGBA into grey", () => {
    expect([...toGray([255, 255, 255, 255, 0, 0, 0, 255, 255, 0, 0, 255], 3, 1)]).toEqual([
      255, 0, 76,
    ]);
  });

  it("maps plan millimetres onto the photo along the marks", () => {
    // Neck at (100, 50), tail 400 px below: 2 px per mm for a 200 mm body.
    const map = planToPhoto([100, 50], [100, 450], 200);
    expect(map([0, 0])).toEqual([100, 50]);
    expect(map([0, 200])).toEqual([100, 450]);
    expect(map([10, 100])).toEqual([80, 250]);
    expect(map([-10, 100])).toEqual([120, 250]);
  });
});
