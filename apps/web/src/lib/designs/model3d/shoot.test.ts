import { describe, expect, it } from "vitest";
import { SHOOT_HEIGHT, shootSize, viewSize } from "./shoot";

describe("shootSize", () => {
  it("is as tall as the screen's longer side in device pixels, 3:4", () => {
    // A phone: 844 points at 3 device pixels each.
    expect(shootSize(844, 3, 8192)).toEqual({ width: 1899, height: 2532 });
    // A 1080p desktop at 1×.
    expect(shootSize(1920, 1, 16384)).toEqual({ width: 1440, height: 1920 });
  });

  it("is never smaller than the minimum, nor larger than the maximum or the GPU allows", () => {
    expect(shootSize(800, 1, 16384).height).toBe(SHOOT_HEIGHT.min);
    expect(shootSize(3840, 2, 16384).height).toBe(SHOOT_HEIGHT.max);
    expect(shootSize(3840, 2, 2048)).toEqual({ width: 1536, height: 2048 });
  });

  it("reads a missing pixel ratio as 1", () => {
    expect(shootSize(1920, 0, 16384).height).toBe(1920);
  });
});

describe("viewSize", () => {
  it("keeps a standing view portrait and lays a landscape view down, 4:3", () => {
    const size = shootSize(844, 3, 8192);
    expect(viewSize(size, false)).toEqual({ width: 1899, height: 2532 });
    expect(viewSize(size, true)).toEqual({ width: 2532, height: 1899 });
  });
});
