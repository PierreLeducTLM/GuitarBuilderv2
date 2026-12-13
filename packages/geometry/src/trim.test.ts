import { describe, expect, it } from "vitest";
import { guitarModel, MODEL } from "./model.ts";
import { type PickguardMotif, polygonCentroid, type RosetteMotif } from "./motif.ts";
import { insidePolygon } from "./neck.ts";
import { orchestra } from "./test-support/designs.ts";
import { polygonMeetsCircle, trimWarnings } from "./trim.ts";

const rosette = (inner: number): RosetteMotif => ({
  kind: "rosette",
  photo: "1700000000001_bcdefghi.png",
  size: [1000, 800],
  neck: "top",
  centre: [500, 400],
  inner,
  outer: 400,
  diameter: 120,
});

/** A 30 mm square pickguard. */
const square: PickguardMotif = {
  kind: "pickguard",
  photo: "1700000000000_abcdefgh.jpg",
  size: [100, 100],
  neck: "top",
  outline: [
    [10, 10],
    [90, 10],
    [90, 90],
    [10, 90],
  ],
  length: 30,
};

describe("Trim on the model", () => {
  const d = orchestra();

  it("keeps the default rosette and pickguard without trim", () => {
    const m = guitarModel(d);
    expect(m.rosette).toHaveLength(MODEL.rosette.length);
    expect(m.photoRosette).toBeNull();
    expect(m.pickguardUv).toBeNull();
    expect(guitarModel(d, {}).pickguard).toEqual(m.pickguard);
  });

  it("replaces the rings with the photo's ring", () => {
    const m = guitarModel(d, { rosette: rosette(360) });
    expect(m.rosette).toEqual([]);
    // 0.15 mm per px: the inner edge at 54 mm, outside the 50 mm sound hole.
    expect(m.photoRosette).toEqual({ inner: 54, outer: 60 });
    expect(guitarModel(d, { rosette: rosette(300) }).photoRosette).toEqual({
      inner: 50,
      outer: 60,
    });
  });

  it("places the traced pickguard on the default pickguard's centroid", () => {
    const home = polygonCentroid(guitarModel(d).pickguard);
    const m = guitarModel(d, { pickguard: square });
    const [cx, cy] = polygonCentroid(m.pickguard);
    expect(cx).toBeCloseTo(home[0], 6);
    expect(cy).toBeCloseTo(home[1], 6);
    expect(m.pickguardUv).toHaveLength(m.pickguard.length);
    expect(m.rosette).toHaveLength(MODEL.rosette.length);
  });

  it("has no pickguard when the design has none, traced or not", () => {
    expect(guitarModel(d, { noPickguard: true }).pickguard).toEqual([]);
    const m = guitarModel(d, { noPickguard: true, pickguard: square, rosette: rosette(360) });
    expect(m.pickguard).toEqual([]);
    expect(m.pickguardUv).toBeNull();
    expect(m.photoRosette).toEqual({ inner: 54, outer: 60 });
    expect(trimWarnings(d, { noPickguard: true, pickguard: square })).toEqual([]);
  });
});

describe("Trim Warnings", () => {
  const d = orchestra();
  const home = polygonCentroid(guitarModel(d).pickguard);

  it("warns of nothing without trim, or with a pickguard at home", () => {
    expect(trimWarnings(d, {})).toEqual([]);
    expect(trimWarnings(d, { pickguard: square })).toEqual([]);
    expect(trimWarnings(d, { pickguard: square, rosette: rosette(360) })).toEqual([]);
  });

  it("warns when the pickguard goes past the body's edge", () => {
    const position = { across: 150, along: 0, rotation: 0 };
    expect(trimWarnings(d, { pickguard: square, position })).toEqual(["pickguardPastEdge"]);
  });

  it("warns when the pickguard covers the sound hole and the rosette", () => {
    // Moved onto the sound hole's centre (146 mm from the neck end).
    const position = { across: -home[0], along: home[1] - 146, rotation: 0 };
    expect(trimWarnings(d, { pickguard: square, position })).toEqual(["pickguardOverSoundhole"]);
    expect(trimWarnings(d, { pickguard: square, position, rosette: rosette(360) })).toEqual([
      "pickguardOverSoundhole",
      "pickguardOverRosette",
    ]);
  });

  it("warns when the pickguard overlaps the rosette only", () => {
    // 15 mm nearer the sound hole's centre than 60 + 15 mm: inside the rosette, not the hole.
    const along = home[1] - 146;
    const k = 70 / Math.hypot(home[0], along);
    const position = { across: home[0] * (k - 1), along: along * (1 - k), rotation: 0 };
    expect(trimWarnings(d, { pickguard: square, position, rosette: rosette(360) })).toEqual([
      "pickguardOverRosette",
    ]);
  });

  it("warns when the rosette's inner edge is inside the sound hole", () => {
    // The spec's rosette: 90 mm inside a 100 mm sound hole.
    expect(trimWarnings(d, { rosette: rosette(300) })).toEqual(["rosetteInsideSoundhole"]);
    // 49.5 mm, within the 0.5 mm tolerance.
    expect(trimWarnings(d, { rosette: rosette(330) })).toEqual([]);
    expect(trimWarnings(d, { rosette: rosette(329.9) })).toEqual(["rosetteInsideSoundhole"]);
  });
});

describe("Polygon tests", () => {
  const box = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ] as const;

  it("finds points inside", () => {
    expect(insidePolygon([5, 5], box)).toBe(true);
    expect(insidePolygon([15, 5], box)).toBe(false);
  });

  it("finds circles that the polygon reaches", () => {
    expect(polygonMeetsCircle(box, [5, 5], 1)).toBe(true);
    expect(polygonMeetsCircle(box, [15, 5], 5.1)).toBe(true);
    expect(polygonMeetsCircle(box, [15, 5], 4.9)).toBe(false);
    expect(polygonMeetsCircle([], [0, 0], 1)).toBe(false);
  });
});
