import { describe, expect, it } from "vitest";
import { contrastRatio, parseHex } from "./contrast.ts";
import { finish, finishColors, lightNames, solidNames, woodNames } from "./finish.ts";

describe("finish tokens", () => {
  it("lists every material of the default finish", () => {
    expect([...woodNames].sort()).toEqual(
      ["cedar", "ebony", "koa", "mahogany", "maple", "rosewood", "spruce", "walnut"].sort(),
    );
    expect(Object.keys(finish.wood).sort()).toEqual([...woodNames].sort());
    expect([...solidNames].sort()).toEqual(
      [
        "abalone",
        "bone",
        "bronze",
        "chrome",
        "endGrain",
        "interior",
        "ivoroid",
        "nickel",
        "pearl",
        "purfling",
        "steel",
      ].sort(),
    );
    expect(Object.keys(finish.solid).sort()).toEqual([...solidNames].sort());
    expect(Object.keys(finish.light).sort()).toEqual([...lightNames].sort());
    expect(finish.tortoise.grain.length).toBeGreaterThan(0);
  });

  it("gives every wood a base pair and at least two grain colours", () => {
    for (const name of woodNames) {
      expect(finish.wood[name].base).toHaveLength(2);
      expect(finish.wood[name].grain.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("uses six-digit hex colours only, all distinct paths", () => {
    const colors = finishColors();
    expect(new Set(colors.map(([path]) => path)).size).toBe(colors.length);
    for (const [path, color] of colors) {
      expect(color, path).toMatch(/^#[0-9A-F]{6}$/);
      expect(() => parseHex(color)).not.toThrow();
    }
  });

  it("keeps the approved look: pale spruce, dark rosewood and ebony, light trim", () => {
    // The top must read clearly lighter than the back and the fretboard (Approved Look).
    expect(contrastRatio(finish.wood.spruce.base[0], finish.wood.rosewood.base[1])).toBeGreaterThan(
      4,
    );
    expect(contrastRatio(finish.wood.spruce.base[0], finish.wood.ebony.base[1])).toBeGreaterThan(7);
    expect(contrastRatio(finish.solid.ivoroid, finish.rosewoodSide)).toBeGreaterThan(7);
    expect(contrastRatio(finish.stripes[0], finish.stripes[1])).toBeGreaterThan(15);
  });
});
