import { describe, expect, it } from "vitest";
import {
  bridgeCornerRadius,
  bridgeLines,
  bridgeRect,
  bridgeShapeOf,
  fretboard,
  fretboardWidthAt,
  fretDistance,
  headstock,
  headstockHalfWidth,
  headstockOutlineIsValid,
  headstockShapeOf,
  nutPosition,
  saddleLine,
  scaleLinePosition,
} from "./neck.ts";
import { roundHalfAway } from "./readouts.ts";
import { classical, orchestra } from "./test-support/designs.ts";
import type { Point } from "./types.ts";

const r1 = (v: number) => roundHalfAway(v, 1);
const r2 = (v: number) => roundHalfAway(v, 2);

describe("Fret Positions", () => {
  it("lists a 650 mm scale", () => {
    expect([1, 2, 5, 7, 12, 19].map((n) => r2(fretDistance(650, n)))).toEqual([
      36.48, 70.92, 163.05, 216.18, 325, 433.09,
    ]);
    expect(r2(fretDistance(650, 2) - fretDistance(650, 1))).toBe(34.43);
  });

  it("lists a 645.2 mm scale", () => {
    expect(r2(fretDistance(645.2, 12))).toBe(322.6);
    expect(r2(fretDistance(645.2, 14))).toBe(357.8);
  });

  it("puts the nut at 0 and the 12th fret at half the scale", () => {
    expect(fretDistance(650, 0)).toBe(0);
    expect(fretDistance(631.7, 12)).toBeCloseTo(631.7 / 2, 12);
    expect(fretDistance(631.7, 24)).toBeCloseTo((631.7 * 3) / 4, 12);
  });

  it("lists every fret with its distance from the previous one", () => {
    const board = fretboard(orchestra({ fretCount: 20 }));
    expect(board.frets).toHaveLength(20);
    expect(board.frets.map((f) => f.n)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    const first = board.frets[0];
    const second = board.frets[1];
    expect(first?.fromPrevious).toBe(first?.fromNut);
    expect(second?.fromPrevious).toBeCloseTo((second?.fromNut ?? 0) - (first?.fromNut ?? 0), 12);
  });
});

describe("Saddle Position", () => {
  it("puts the scale line 325.0 mm from the neck end for 650 mm and 12 frets", () => {
    expect(r1(scaleLinePosition(650, 12))).toBe(325);
  });

  it("puts the scale line 287.4 mm from the neck end for 645.2 mm and 14 frets", () => {
    expect(r1(scaleLinePosition(645.2, 14))).toBe(287.4);
  });

  it("runs the saddle line from (−28.5, 291.9) to (28.5, 289.4)", () => {
    const line = saddleLine(orchestra());
    expect([line.from[0], r1(line.from[1])]).toEqual([-28.5, 291.9]);
    expect([line.to[0], r1(line.to[1])]).toEqual([28.5, 289.4]);
  });

  it("moves the scale line from 325.0 to 289.5 when the join fret goes from 12 to 14", () => {
    expect(r1(scaleLinePosition(650, 12))).toBe(325);
    expect(r1(scaleLinePosition(650, 14))).toBe(289.5);
  });

  it("puts the nut d(J) above the neck end, so nut to scale line is the scale length", () => {
    const d = orchestra();
    expect(nutPosition(d)).toBeCloseTo(-fretDistance(645.2, 14), 12);
    expect(scaleLinePosition(645.2, 14) - nutPosition(d)).toBeCloseTo(645.2, 10);
  });
});

describe("Fretboard Geometry", () => {
  it("is 58.4 mm wide at the neck end for the steel-string defaults", () => {
    expect(r1(fretboard(orchestra()).widthAtNeckEnd)).toBe(58.4);
  });

  it("is the nut width at the nut and w12 at the 12th fret", () => {
    const d = orchestra();
    expect(fretboardWidthAt(d, 0)).toBe(44.5);
    expect(fretboardWidthAt(d, 645.2 / 2)).toBeCloseTo(57, 12);
  });

  it("ends 109.1 mm (classical) and 92.2 mm (steel-string) from the neck end", () => {
    expect(r1(fretboard(classical()).endPosition)).toBe(109.1);
    expect(r1(fretboard(orchestra()).endPosition)).toBe(92.2);
  });

  it("has corners at the nut and the end, centred", () => {
    const d = orchestra();
    const board = fretboard(d);
    const [nl, nr, er, el] = board.corners;
    expect(nl).toEqual([-22.25, nutPosition(d)]);
    expect(nr).toEqual([22.25, nutPosition(d)]);
    expect(er[1]).toBe(board.endPosition);
    expect(el[0]).toBe(-er[0]);
    expect(2 * er[0]).toBeCloseTo(fretboardWidthAt(d, fretDistance(645.2, 20) + 8), 12);
  });
});

describe("Generic Bridge and Headstock", () => {
  it("spans 277.4 to 312.4 and ±76 mm for the steel-string defaults", () => {
    const b = bridgeRect(orchestra());
    expect(r1(b.y)).toBe(277.4);
    expect(r1(b.y + b.height)).toBe(312.4);
    expect(b.x).toBe(-76);
    expect(b.width).toBe(152);
  });

  it("is 186 × 28 mm for a classical design, 10 mm before the scale line", () => {
    const b = bridgeRect(classical());
    expect(b).toMatchObject({ x: -93, width: 186, height: 28 });
    expect(b.y).toBeCloseTo(315, 10);
  });

  it("draws the paddle: 44.5 at the nut, 76 from 25 mm above it, square at 175", () => {
    const d = orchestra();
    const nut = nutPosition(d);
    expect(headstock(d)).toEqual([
      [-22.25, nut],
      [-38, nut - 25],
      [-38, nut - 175],
      [38, nut - 175],
      [38, nut - 25],
      [22.25, nut],
    ]);
  });
});

describe("Headstock Shapes", () => {
  /** A traced outline: flaring to the full width, then narrowing to a point at the tip. */
  const traced: readonly Point[] = [
    [0.7, 0.05],
    [1, 0.2],
    [0.8, 0.9],
    [0, 1],
  ];

  it("is a paddle when no shape is set", () => {
    expect(headstockShapeOf(orchestra())).toBe("paddle");
    expect(headstock(orchestra({ headstockShape: "paddle" }))).toEqual(headstock(orchestra()));
  });

  it("tapers from 86 % of the width after the flare to the full width at the end", () => {
    const d = orchestra({ headstockShape: "tapered" });
    const nut = nutPosition(d);
    const outline = headstock(d);
    expect(outline[0]).toEqual([-22.25, nut]);
    expect(outline[1]?.[0]).toBeCloseTo(-32.68, 10);
    expect(outline[1]?.[1]).toBe(nut - 25);
    expect(outline[2]).toEqual([-38, nut - 175]);
    expect(outline[3]).toEqual([38, nut - 175]);
    expect(outline).toHaveLength(6);
    expect(headstockHalfWidth(d, 100)).toBeCloseTo(32.68 + ((38 - 32.68) * 75) / 150, 10);
  });

  it("never tapers narrower than the nut", () => {
    const d = orchestra({ headstockShape: "tapered", nutWidth: 52, headstockWidth: 56 });
    expect(headstock(d)[1]?.[0]).toBe(-26);
  });

  it("crowns the end: corners 10 mm short of the length and an arc to the centre", () => {
    const d = orchestra({ headstockShape: "crowned" });
    const nut = nutPosition(d);
    const outline = headstock(d);
    expect(outline[2]).toEqual([-38, nut - 165]);
    const tip = outline.find((p) => p[0] === 0);
    expect(tip?.[1]).toBeCloseTo(nut - 175, 10);
    expect(outline.filter((p) => p[0] === 0)).toHaveLength(1);
    // Every arc point is on the circle through the corners and the tip.
    const radius = (38 * 38 + 100) / 20;
    for (const [x, y] of outline.slice(3, -3)) {
      expect(Math.hypot(x, y - (nut - 175 + radius))).toBeCloseTo(radius, 6);
    }
    // Symmetric.
    const xs = outline.map((p) => p[0]);
    expect(xs.map((x) => 0 - x).reverse()).toEqual(xs.map((x) => x + 0));
  });

  it("follows a traced outline, scaled by the headstock width and length", () => {
    const d = orchestra({ headstockShape: "traced", headstockOutline: traced });
    const nut = nutPosition(d);
    // The first point, 26.6 mm out, is fitted to the nut's 22.25: 4.35 mm in, fading to
    // nothing 25 mm from the nut.
    const first = 0.7 * 38 - 4.35 * (1 - 8.75 / 25);
    const outline = headstock(d);
    expect(outline[1]?.[0]).toBeCloseTo(-first, 10);
    expect(outline[7]?.[0]).toBeCloseTo(first, 10);
    expect([outline[0], outline.slice(2, 7), outline[8]]).toEqual([
      [-22.25, nut],
      [
        [-38, nut - 35],
        [-0.8 * 38, nut - 157.5],
        [0, nut - 175],
        [0.8 * 38, nut - 157.5],
        [38, nut - 35],
      ],
      [22.25, nut],
    ]);
    expect(headstockHalfWidth(d, 35)).toBeCloseTo(38, 10);
    expect(headstockHalfWidth(d, 166.25)).toBeCloseTo(0.4 * 38, 10);
  });

  it("fits a traced headstock's start to the nut width (Traced headstock at the nut)", () => {
    // Traced from a photo whose neck is 52 mm wide at the nut, on a 44.5 mm nut.
    const wide: readonly Point[] = [
      [26 / 38, 0.005],
      [1, 0.25],
      [1, 1],
      [0, 1],
    ];
    const d = orchestra({ headstockShape: "traced", headstockOutline: wide });
    expect(headstockHalfWidth(d, 0)).toBe(22.25);
    expect(headstockHalfWidth(d, 0.875)).toBeCloseTo(26 - 3.75 * (1 - 0.875 / 25), 10);
    expect(headstockHalfWidth(d, 43.75)).toBeCloseTo(38, 10);
    // Already at the nut width, nothing moves.
    const exact = orchestra({
      headstockShape: "traced",
      headstockOutline: [[22.25 / 38, 0.005], ...wide.slice(1)],
    });
    expect(headstockHalfWidth(exact, 0.875)).toBeCloseTo(22.25, 10);
  });

  it("keeps both tip points of an outline that does not end on the centreline", () => {
    const d = orchestra({
      headstockShape: "traced",
      headstockOutline: [
        [1, 0.1],
        [1, 1],
        [0.5, 1],
      ],
    });
    expect(headstock(d)).toHaveLength(8);
  });

  it("falls back to the paddle when a traced shape has no valid outline", () => {
    expect(headstockShapeOf({ headstockShape: "traced", headstockOutline: null })).toBe("paddle");
    expect(headstockShapeOf({ headstockShape: "traced", headstockOutline: [[0.5, 1]] })).toBe(
      "paddle",
    );
  });

  it("accepts outlines of 2 to 64 points with coordinates from 0 to 1", () => {
    expect(headstockOutlineIsValid(traced)).toBe(true);
    expect(headstockOutlineIsValid(traced.slice(0, 1))).toBe(false);
    expect(headstockOutlineIsValid(Array.from({ length: 65 }, () => [0.5, 0.5]))).toBe(false);
    expect(headstockOutlineIsValid([...traced, [1.01, 1]])).toBe(false);
    expect(headstockOutlineIsValid([...traced, [-0.01, 1]])).toBe(false);
    expect(headstockOutlineIsValid([...traced, [Number.NaN, 1]])).toBe(false);
    expect(headstockOutlineIsValid([...traced, [1]])).toBe(false);
    expect(headstockOutlineIsValid("1,2")).toBe(false);
  });

  it("gives the paddle's half width along its length, and 0 beyond it", () => {
    const d = orchestra();
    expect(headstockHalfWidth(d, 0)).toBe(22.25);
    expect(headstockHalfWidth(d, 12.5)).toBeCloseTo((22.25 + 38) / 2, 10);
    expect(headstockHalfWidth(d, 100)).toBe(38);
    expect(headstockHalfWidth(d, 176)).toBe(0);
  });
});

describe("Bridge Shapes", () => {
  it("is a belly bridge on steel strings and a rectangle on a classical by default", () => {
    expect(bridgeShapeOf(orchestra())).toBe("belly");
    expect(bridgeShapeOf(classical())).toBe("rectangle");
    expect(bridgeShapeOf(classical({ bridgeShape: "pyramid" }))).toBe("pyramid");
  });

  it("keeps the footprint whatever the shape", () => {
    for (const bridgeShape of ["belly", "rectangle", "pyramid"] as const) {
      expect(bridgeRect(orchestra({ bridgeShape }))).toEqual(bridgeRect(orchestra()));
    }
  });

  it("rounds a belly bridge's corners by 8 mm and the others by 3", () => {
    expect(bridgeCornerRadius(orchestra())).toBe(8);
    expect(bridgeCornerRadius(orchestra({ bridgeShape: "rectangle" }))).toBe(3);
    expect(bridgeCornerRadius(orchestra({ bridgeShape: "pyramid" }))).toBe(3);
  });

  it("draws a pyramid bridge's ridges 16 mm from each end", () => {
    const d = orchestra({ bridgeShape: "pyramid" });
    const b = bridgeRect(d);
    expect(bridgeLines(d)).toEqual([
      { from: [-60, b.y], to: [-60, b.y + b.height] },
      { from: [60, b.y], to: [60, b.y + b.height] },
    ]);
    expect(bridgeLines(orchestra())).toEqual([]);
  });
});
