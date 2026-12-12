import { describe, expect, it } from "vitest";
import { roundHalfAway } from "./readouts.ts";
import { classical, orchestra } from "./test-support/designs.ts";
import { checkFit, WOOD_SLOTS, type WoodNeed, woodNeed } from "./woods.ts";

const shown = (need: WoodNeed) => ({
  pieces: need.pieces,
  length: roundHalfAway(need.length, 1),
  width: need.width === null ? null : roundHalfAway(need.width, 1),
  thickness: need.thickness,
});

describe("Wood Needs", () => {
  it("lists the slots in the order of the wood categories", () => {
    expect(WOOD_SLOTS).toEqual(["top", "back", "sides", "neck", "fretboard", "bridge", "binding"]);
  });

  it("gives the Orchestra scenario", () => {
    const design = orchestra();
    expect(shown(woodNeed(design, "top", 2))).toEqual({
      pieces: 2,
      length: 492,
      width: 190.5,
      thickness: 2.5,
    });
    expect(shown(woodNeed(design, "sides", 2))).toEqual({
      pieces: 2,
      length: 749.1,
      width: 105,
      thickness: 2,
    });
    expect(shown(woodNeed(design, "neck", 1))).toEqual({
      pieces: 1,
      length: 532.8,
      width: 76,
      thickness: 18,
    });
    expect(shown(woodNeed(design, "fretboard", 1))).toEqual({
      pieces: 1,
      length: 450,
      width: 61.9,
      thickness: 6,
    });
    expect(shown(woodNeed(design, "bridge", 1))).toEqual({
      pieces: 1,
      length: 152,
      width: 35,
      thickness: 8.5,
    });
    expect(shown(woodNeed(design, "binding", 1))).toEqual({
      pieces: 1,
      length: 749.1,
      width: null,
      thickness: 2.2,
    });
  });

  it("follows the pieces", () => {
    const design = orchestra();
    expect(woodNeed(design, "top", 1).width).toBe(381);
    expect(woodNeed(design, "back", 2).width).toBe(190.5);
    expect(woodNeed(design, "neck", 2).width).toBe(38);
    expect(roundHalfAway(woodNeed(design, "sides", 1).length, 1)).toBe(1498.2);
    for (const slot of ["fretboard", "bridge", "binding"] as const) {
      expect(woodNeed(design, slot, 2)).toEqual({ ...woodNeed(design, slot, 1), pieces: 2 });
    }
  });

  it("uses the guitar type's bridge", () => {
    const need = woodNeed(classical(), "bridge", 1);
    expect(need.thickness).toBe(8.5);
    expect(need.length).not.toBe(0);
  });
});

describe("Fit Check", () => {
  const top = woodNeed(orchestra(), "top", 2);

  it("fits a large enough part", () => {
    expect(checkFit(top, { length: 560, width: 215, thickness: 3.5 })).toEqual({
      fits: true,
      problems: [],
    });
  });

  it("reports each dimension that is too small", () => {
    expect(checkFit(top, { length: 480, width: 180, thickness: 2 })).toEqual({
      fits: false,
      problems: [
        { dimension: "length", kind: "small", value: 480, need: 492 },
        { dimension: "width", kind: "small", value: 180, need: 190.5 },
        { dimension: "thickness", kind: "small", value: 2, need: 2.5 },
      ],
    });
  });

  it("reports dimensions not measured", () => {
    const neck = woodNeed(orchestra(), "neck", 1);
    expect(checkFit(neck, { length: 650, width: null, thickness: null })).toEqual({
      fits: false,
      problems: [
        { dimension: "width", kind: "unknown" },
        { dimension: "thickness", kind: "unknown" },
      ],
    });
  });

  it("needs twice the side length from one-piece sides", () => {
    const sides = woodNeed(orchestra(), "sides", 1);
    const fit = checkFit(sides, { length: 800, width: 110, thickness: 2.2 });
    expect(fit.fits).toBe(false);
    expect(fit.problems).toHaveLength(1);
    const [problem] = fit.problems;
    expect(problem?.kind === "small" && roundHalfAway(problem.need, 1)).toBe(1498.2);
  });

  it("compares exactly", () => {
    const sides = woodNeed(orchestra(), "sides", 2);
    // The side length is 749.0986 mm, shown as 749.1.
    expect(roundHalfAway(sides.length, 1)).toBe(749.1);
    expect(checkFit(sides, { length: 749.09, width: 105, thickness: 2 }).problems).toEqual([
      { dimension: "length", kind: "small", value: 749.09, need: sides.length },
    ]);
    expect(checkFit(sides, { length: 749.1, width: 105, thickness: 2 }).fits).toBe(true);
  });

  it("does not check the binding's width", () => {
    const binding = woodNeed(orchestra(), "binding", 1);
    expect(checkFit(binding, { length: 760, width: null, thickness: 2.2 }).fits).toBe(true);
  });
});
