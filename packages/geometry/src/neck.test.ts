import { describe, expect, it } from "vitest";
import {
  bridgeRect,
  fretboard,
  fretboardWidthAt,
  fretDistance,
  headstock,
  nutPosition,
  saddleLine,
  scaleLinePosition,
} from "./neck.ts";
import { roundHalfAway } from "./readouts.ts";
import { classical, orchestra } from "./test-support/designs.ts";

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
