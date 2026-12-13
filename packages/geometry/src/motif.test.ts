import { describe, expect, it } from "vitest";
import {
  largestExtent,
  type NeckSide,
  neckTurn,
  PICKGUARD_HOME,
  type PickguardMotif,
  photoToTop,
  placePickguard,
  polygonCentroid,
  type RosetteMotif,
  readMotif,
  rosetteRing,
  rosetteScale,
  smoothOutline,
} from "./motif.ts";
import { roundHalfAway } from "./readouts.ts";
import type { Point } from "./types.ts";

const r3 = (v: number) => roundHalfAway(v, 3);
const PHOTOS = ["1700000000000_abcdefgh.jpg", "1700000000001_bcdefghi.png"];

/** The spec's rosette: 120 mm across, marked 300 and 400 px from its centre. */
const rosette = (extra: Record<string, unknown> = {}) => ({
  kind: "rosette",
  photo: PHOTOS[1],
  size: [1000, 800],
  centre: [500, 400],
  inner: 300,
  outer: 400,
  diameter: 120,
  ...extra,
});

const pickguard = (extra: Record<string, unknown> = {}) => ({
  kind: "pickguard",
  photo: PHOTOS[0],
  size: [600, 900],
  outline: [
    [10, 10],
    [500, 40],
    [550, 800],
    [60, 850],
  ],
  length: 150,
  ...extra,
});

describe("Motif Storage Rules", () => {
  it("reads rosette marks, with the neck at the photo's top when no side is stored", () => {
    expect(readMotif("rosette", PHOTOS, rosette())).toEqual(rosette({ neck: "top" }));
    expect(readMotif("rosette", PHOTOS, rosette({ neck: "right" }))).toEqual(
      rosette({ neck: "right" }),
    );
  });

  it("reads a pickguard outline", () => {
    expect(readMotif("pickguard", PHOTOS, pickguard())).toEqual(pickguard({ neck: "top" }));
    expect(readMotif("pickguard", PHOTOS, pickguard({ neck: "left" }))).toEqual(
      pickguard({ neck: "left" }),
    );
  });

  it("refuses a neck side that is not one of the four", () => {
    expect(readMotif("rosette", PHOTOS, rosette({ neck: "up" }))).toBeNull();
    expect(readMotif("pickguard", PHOTOS, pickguard({ neck: null }))).toBeNull();
    expect(readMotif("rosette", PHOTOS, rosette({ neck: "top", extra: 1 }))).toBeNull();
  });

  it("refuses marks of another category", () => {
    expect(readMotif("pickguard", PHOTOS, rosette())).toBeNull();
    expect(readMotif("rosette", PHOTOS, pickguard())).toBeNull();
    expect(readMotif("top", PHOTOS, { ...rosette(), kind: "top" })).toBeNull();
  });

  it("refuses marks on a photo the part does not have", () => {
    expect(readMotif("rosette", [PHOTOS[0] as string], rosette())).toBeNull();
  });

  it("refuses a rosette out of range", () => {
    expect(readMotif("rosette", PHOTOS, rosette({ diameter: 39.9 }))).toBeNull();
    expect(readMotif("rosette", PHOTOS, rosette({ diameter: 250.1 }))).toBeNull();
    expect(readMotif("rosette", PHOTOS, rosette({ diameter: 40 }))).not.toBeNull();
    expect(readMotif("rosette", PHOTOS, rosette({ diameter: "120" }))).toBeNull();
    expect(readMotif("rosette", PHOTOS, rosette({ diameter: Number.NaN }))).toBeNull();
    expect(readMotif("rosette", PHOTOS, rosette({ inner: 400, outer: 300 }))).toBeNull();
    expect(readMotif("rosette", PHOTOS, rosette({ inner: 0 }))).toBeNull();
    expect(readMotif("rosette", PHOTOS, rosette({ centre: [1200, 400] }))).toBeNull();
    expect(readMotif("rosette", PHOTOS, rosette({ size: [0, 800] }))).toBeNull();
    expect(readMotif("rosette", PHOTOS, rosette({ extra: 1 }))).toBeNull();
  });

  it("lets the outer circle pass the photo's edge by 5 % at most", () => {
    // 800 px high: the circle may reach from −40 to 840 px.
    expect(readMotif("rosette", PHOTOS, rosette({ inner: 100, outer: 440 }))).not.toBeNull();
    expect(readMotif("rosette", PHOTOS, rosette({ inner: 100, outer: 440.1 }))).toBeNull();
  });

  it("refuses a pickguard out of range", () => {
    const two = pickguard({
      outline: [
        [10, 10],
        [500, 40],
      ],
    });
    expect(readMotif("pickguard", PHOTOS, two)).toBeNull();
    const same = pickguard({
      outline: [
        [10, 10],
        [10, 10],
        [10, 10],
        [500, 40],
      ],
    });
    expect(readMotif("pickguard", PHOTOS, same)).toBeNull();
    const off = pickguard({
      outline: [
        [10, 10],
        [500, 40],
        [700, 800],
      ],
    });
    expect(readMotif("pickguard", PHOTOS, off)).toBeNull();
    const many = pickguard({ outline: Array.from({ length: 201 }, (_, i) => [i, i % 2]) });
    expect(readMotif("pickguard", PHOTOS, many)).toBeNull();
    expect(readMotif("pickguard", PHOTOS, pickguard({ length: 29.9 }))).toBeNull();
    expect(readMotif("pickguard", PHOTOS, pickguard({ length: 400.1 }))).toBeNull();
    expect(readMotif("pickguard", PHOTOS, null)).toBeNull();
    expect(readMotif("pickguard", PHOTOS, [pickguard()])).toBeNull();
  });
});

describe("Rosette at real size", () => {
  const motif = rosette() as unknown as RosetteMotif;

  it("scales the marks to the outer diameter", () => {
    // 120 mm over 800 px: 0.15 mm per px, so the inner edge at 300 px is 45 mm out.
    expect(rosetteScale(motif)).toBe(0.15);
    expect(rosetteRing(motif, 40)).toEqual({ inner: 45, outer: 60 });
  });

  it("starts the ring at the sound hole when the marked inner edge is inside it", () => {
    expect(rosetteRing(motif, 50)).toEqual({ inner: 50, outer: 60 });
    expect(rosetteRing(motif, 70)).toEqual({ inner: 60, outer: 60 });
  });
});

describe("Smoothing a traced outline", () => {
  const square: Point[] = [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ];

  it("passes through every clicked point, 8 samples per click", () => {
    const smooth = smoothOutline(square);
    expect(smooth).toHaveLength(32);
    square.forEach((p, i) => {
      expect(smooth[i * 8]).toEqual(p);
    });
  });

  it("is symmetric for a symmetric outline", () => {
    const smooth = smoothOutline(square);
    const [cx, cy] = polygonCentroid(smooth);
    expect(r3(cx)).toBe(5);
    expect(r3(cy)).toBe(5);
    const mid = smooth[4] as Point;
    expect(r3(mid[0])).toBe(5);
    expect(mid[1]).toBeLessThan(0);
  });

  it("ignores repeated points", () => {
    expect(
      smoothOutline([
        [0, 0],
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 0],
      ]),
    ).toHaveLength(24);
  });
});

describe("Polygon measures", () => {
  it("finds the largest extent and the area centroid", () => {
    expect(
      largestExtent([
        [0, 0],
        [3, 4],
        [1, 1],
      ]),
    ).toBe(5);
    expect(
      polygonCentroid([
        [0, 0],
        [6, 0],
        [0, 6],
      ]),
    ).toEqual([2, 2]);
    expect(
      polygonCentroid([
        [0, 0],
        [2, 0],
        [4, 0],
      ]),
    ).toEqual([2, 0]);
  });
});

describe("Pickguard on the Model", () => {
  const motif = pickguard({ neck: "top" }) as unknown as PickguardMotif;
  const home: Point = [73, 196];

  it("is the traced shape at its length, centred on its home", () => {
    const placed = placePickguard(motif, PICKGUARD_HOME, home);
    expect(r3(largestExtent(placed.outline))).toBe(150);
    const [cx, cy] = polygonCentroid(placed.outline);
    expect(r3(cx)).toBe(73);
    expect(r3(cy)).toBe(196);
    expect(placed.outline).toHaveLength(32);
  });

  it("keeps the photo's top towards the neck and its right towards the treble side", () => {
    const placed = placePickguard(motif, PICKGUARD_HOME, home);
    const first = placed.outline[0] as Point; // the photo's top left
    const second = placed.outline[8] as Point; // its top right
    expect(first[1]).toBeLessThan(196);
    expect(second[0]).toBeGreaterThan(first[0]);
  });

  it("moves by the offsets and turns counterclockwise", () => {
    const moved = placePickguard(motif, { across: 5, along: 10, rotation: 0 }, home);
    const [cx, cy] = polygonCentroid(moved.outline);
    expect(r3(cx)).toBe(78);
    expect(r3(cy)).toBe(186);
    // Turned a quarter counterclockwise, the photo's right points towards the neck.
    const right = placePickguard(
      {
        ...motif,
        outline: [
          [0, 0],
          [600, 450],
          [0, 900],
        ],
      },
      { across: 0, along: 0, rotation: 90 },
      home,
    );
    const tip = right.outline[8] as Point;
    expect(r3(tip[0])).toBeCloseTo(73, 0);
    expect(tip[1]).toBeLessThan(196);
  });

  it("turns a photo whose neck is on another side, without mirroring it", () => {
    // A triangle pointing to the photo's right: with the neck on the right, it points to
    // the neck; with the neck on the left, to the tail; at the bottom, to the bass side.
    const arrow = {
      ...motif,
      outline: [
        [0, 0],
        [600, 450],
        [0, 900],
      ] as Point[],
    };
    const tip = (neck: NeckSide) =>
      placePickguard({ ...arrow, neck }, PICKGUARD_HOME, home).outline[8] as Point;
    expect(tip("right")[1]).toBeLessThan(196);
    expect(r3(tip("right")[0])).toBeCloseTo(73, 0);
    expect(tip("left")[1]).toBeGreaterThan(196);
    expect(tip("bottom")[0]).toBeLessThan(73);
    expect(tip("top")[0]).toBeGreaterThan(73);
    // The photo's bottom goes to the treble side when the neck is on the photo's right.
    const corner = placePickguard({ ...arrow, neck: "right" }, PICKGUARD_HOME, home);
    expect((corner.outline[16] as Point)[0]).toBeGreaterThan(73);
    // The photo is the same; only its place on the top turns.
    expect(corner.uv).toEqual(placePickguard(arrow, PICKGUARD_HOME, home).uv);
  });

  it("maps each point to its place on the photo", () => {
    const placed = placePickguard(motif, PICKGUARD_HOME, home);
    expect(placed.uv[0]).toEqual([10 / 600, 1 - 10 / 900]);
    expect(placed.uv[8]).toEqual([500 / 600, 1 - 40 / 900]);
  });
});

describe("Neck side of a photo", () => {
  it("turns photo offsets onto the top", () => {
    expect(photoToTop("top", 1, 2)).toEqual([1, 2]);
    expect(photoToTop("right", 1, 0)).toEqual([0, -1]);
    expect(photoToTop("bottom", 1, 2)).toEqual([-1, -2]);
    expect(photoToTop("left", -1, 0)).toEqual([0, -1]);
  });

  it("turns the drawn photo so its neck side faces up", () => {
    expect(neckTurn("top")).toBe(0);
    expect(neckTurn("right")).toBe(-90);
    expect(neckTurn("bottom")).toBe(180);
    expect(neckTurn("left")).toBe(90);
  });
});
