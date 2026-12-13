import { describe, expect, it } from "vitest";
import { applyShellac, shellacColor } from "./shellac";

describe("shellacColor", () => {
  // design-woods: Finished Look of Part Photos, and the fitted colours of shellac-finish.
  it("deepens rosewood a lot", () => {
    expect(shellacColor(140, 95, 75)).toEqual([95, 55, 39]);
  });

  it("changes spruce little", () => {
    expect(shellacColor(222, 206, 170)).toEqual([213, 190, 141]);
  });

  it("gives mahogany and maple their finished colours", () => {
    expect(shellacColor(185, 125, 95)).toEqual([150, 84, 56]);
    expect(shellacColor(230, 215, 190)).toEqual([224, 203, 165]);
  });

  it("keeps black black and darkens nothing to below black", () => {
    expect(shellacColor(0, 0, 0)).toEqual([0, 0, 0]);
    const [r, g, b] = shellacColor(255, 255, 255);
    expect(r).toBe(255);
    expect(g).toBeLessThan(255);
    expect(b).toBeLessThan(g);
  });

  it("widens the contrast between dark and light figure", () => {
    const dark = shellacColor(110, 70, 55);
    const light = shellacColor(170, 120, 95);
    expect(light[0] - dark[0]).toBeGreaterThan(170 - 110);
  });
});

describe("applyShellac", () => {
  it("changes each pixel's colour and keeps its alpha", () => {
    const pixels = new Uint8ClampedArray([140, 95, 75, 255, 222, 206, 170, 128, 140, 95, 75, 0]);
    applyShellac(pixels);
    expect([...pixels]).toEqual([95, 55, 39, 255, 213, 190, 141, 128, 95, 55, 39, 0]);
  });
});
