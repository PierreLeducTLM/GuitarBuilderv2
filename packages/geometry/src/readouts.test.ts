import { describe, expect, it } from "vitest";
import { readouts, roundHalfAway, scalePositions, warnings } from "./readouts.ts";
import { classical, dreadnought, orchestra } from "./test-support/designs.ts";

const rounded = (values: object) =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, roundHalfAway(v as number, 1)]));

describe("Derived Readouts", () => {
  it("gives the Classical defaults", () => {
    expect(rounded(readouts(classical()))).toEqual({
      saddleFromNeckEnd: 325,
      saddleFromTail: 165,
      saddleToLowerBout: 25,
      outlineArea: 1393.4,
      sideLength: 733.1,
      overallLength: 1005,
      fretboardToSoundhole: 0.9,
    });
  });

  it("gives the Orchestra defaults", () => {
    expect(rounded(readouts(orchestra()))).toEqual({
      saddleFromNeckEnd: 287.4,
      saddleFromTail: 204.6,
      saddleToLowerBout: 64.6,
      outlineArea: 1440.1,
      sideLength: 749.1,
      overallLength: 1024.8,
      fretboardToSoundhole: 3.8,
    });
  });

  it("gives the Dreadnought defaults", () => {
    expect(rounded(readouts(dreadnought()))).toMatchObject({
      outlineArea: 1590.4,
      sideLength: 774.2,
      overallLength: 1040.8,
      fretboardToSoundhole: 6.8,
    });
  });

  it("gives the wider lower bout", () => {
    expect(rounded(readouts(orchestra({ lowerBoutWidth: 400 })))).toMatchObject({
      outlineArea: 1479.3,
      sideLength: 762.4,
    });
  });

  it("is negative when the saddle is below the widest point", () => {
    expect(readouts(orchestra({ lowerBoutPosition: 280 })).saddleToLowerBout).toBeLessThan(0);
  });
});

describe("Design Warnings", () => {
  it("shows none at the defaults", () => {
    expect(warnings(classical())).toEqual([]);
    expect(warnings(orchestra())).toEqual([]);
    expect(warnings(dreadnought())).toEqual([]);
  });

  it("warns when the bridge is above the waist", () => {
    expect(warnings(orchestra({ waistPosition: 290 }))).toContain("bridgeAboveWaist");
    expect(warnings(orchestra({ waistPosition: 287 }))).not.toContain("bridgeAboveWaist");
  });

  it("warns when the bridge is too close to the tail", () => {
    const d = classical({ scaleLength: 700, bodyLength: 390, lowerBoutPosition: 340 });
    // P = 350, so the rear edge P − 10 + 28 = 368 is more than 390 − 30.
    expect(warnings(d)).toContain("bridgeNearTail");
    expect(warnings(classical({ bodyLength: 490 }))).not.toContain("bridgeNearTail");
  });

  it("warns when the fretboard overlaps the soundhole", () => {
    const d = orchestra({ soundholePosition: 140 });
    expect(roundHalfAway(readouts(d).fretboardToSoundhole, 1)).toBe(-2.2);
    expect(warnings(d)).toEqual(["fretboardOverSoundhole"]);
  });

  it("warns when the soundhole reaches the bridge", () => {
    expect(warnings(orchestra({ soundholePosition: 230 }))).toEqual(["soundholeReachesBridge"]);
    expect(warnings(orchestra({ soundholePosition: 227 }))).toEqual([]);
  });
});

describe("Body Length Keeps Proportions", () => {
  it("gives 96.5, 191.1 and 357.7 for a body length of 500", () => {
    expect(
      scalePositions(
        { upperBoutPosition: 95, waistPosition: 188, lowerBoutPosition: 352 },
        492,
        500,
      ),
    ).toEqual({ upperBoutPosition: 96.5, waistPosition: 191.1, lowerBoutPosition: 357.7 });
  });

  it("moves only the three positions, never the depths", () => {
    const moved = scalePositions(orchestra(), 492, 500);
    expect(Object.keys(moved).sort()).toEqual([
      "lowerBoutPosition",
      "upperBoutPosition",
      "waistPosition",
    ]);
  });
});

describe("roundHalfAway", () => {
  it("rounds halves away from zero", () => {
    expect(roundHalfAway(0.25, 1)).toBe(0.3);
    expect(roundHalfAway(-0.25, 1)).toBe(-0.3);
    expect(roundHalfAway(2.675, 2)).toBe(2.68);
    expect(roundHalfAway(1.24, 1)).toBe(1.2);
    expect(roundHalfAway(-2.2449, 1)).toBe(-2.2);
  });
});
