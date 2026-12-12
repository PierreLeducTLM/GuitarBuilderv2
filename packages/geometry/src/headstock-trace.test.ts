import { describe, expect, it } from "vitest";
import { headstockHalfWidth, nutPosition, headstock as outlineOf } from "./neck.ts";
import { orchestra } from "./test-support/designs.ts";
import { type Placement, Sketch, toPixels } from "./test-support/sketch.ts";
import { type HeadstockTraceResult, traceHeadstock } from "./trace.ts";
import type { Design, Point } from "./types.ts";

/** The nut at the bottom of the page and the headstock drawn upwards, 2 px per mm. */
const PLACEMENT: Placement = { scale: 2, neck: [300, 520], angle: Math.PI + 0.04 };

/** [x, u] on the headstock (u from the nut towards the tip) to pixels. */
const at = (p: Point) => toPixels(PLACEMENT, p);

/** A drawing of `design`'s headstock: its outline, the neck's sides, a nut line and tuners. */
function drawing(design: Design, options: { half?: boolean; pen?: number } = {}) {
  const pen = options.pen ?? 3;
  const sketch = new Sketch(600, 600);
  const nut = nutPosition(design);
  const outline = outlineOf(design).map(([x, y]): Point => [x, nut - y]);
  const halfNut = design.nutWidth / 2;
  if (options.half) {
    // The left side only (x < 0 is drawn on the photo's right), with a centreline.
    const side: Point[] = [...outline.filter(([x]) => x < 0), [0, design.headstockLength]];
    sketch.line(side.map(at), pen);
    sketch.line([at([0, -20]), at([0, design.headstockLength + 10])], 2);
  } else {
    sketch.line(outline.map(at), pen);
  }
  for (const s of options.half ? [-1] : [-1, 1]) {
    sketch.line([at([s * halfNut, 0]), at([s * (halfNut + 3), -100])], pen);
  }
  sketch.line([at([-halfNut, 0]), at([halfNut, 0])], pen);
  for (const u of [50, 90, 130]) {
    for (const s of [-1, 1]) {
      const x = s * (headstockHalfWidth(design, u) - 14);
      const circle: Point[] = [];
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * 2 * Math.PI;
        circle.push(at([x + 5 * Math.cos(a), u + 5 * Math.sin(a)]));
      }
      sketch.line(circle, 2);
    }
  }
  return sketch;
}

/** The largest distance (mm) from the stored outline of `result` to `design`'s headstock. */
function distanceToTruth(result: HeadstockTraceResult, design: Design): number {
  const nut = nutPosition(design);
  const exact = outlineOf(design).map(([x, y]): Point => [x, nut - y]);
  // The true outline without the nut's straight line, densely sampled.
  const dense: Point[] = [];
  for (let k = 1; k < exact.length; k++) {
    const [x0, u0] = exact[k - 1] as Point;
    const [x1, u1] = exact[k] as Point;
    for (let t = 0; t <= 100; t++)
      dense.push([x0 + ((x1 - x0) * t) / 100, u0 + ((u1 - u0) * t) / 100]);
  }
  let worst = 0;
  for (const [fx, fu] of result.outline) {
    const p: Point = [(-fx * result.width) / 2, fu * design.headstockLength];
    let best = Infinity;
    for (const q of dense) best = Math.min(best, Math.hypot(p[0] - q[0], p[1] - q[1]));
    worst = Math.max(worst, best);
  }
  return worst;
}

const NUT = at([0, 0]);
const tip = (design: Design) => at([0, design.headstockLength]);

describe("traceHeadstock", () => {
  for (const shape of ["paddle", "tapered", "crowned"] as const) {
    it(`traces a drawn ${shape} headstock within 1 mm`, () => {
      const design = orchestra({ headstockShape: shape });
      const result = traceHeadstock(drawing(design), NUT, tip(design), 175);
      if (!result.ok) throw new Error(result.reason);
      expect(Math.abs(result.width - 76)).toBeLessThanOrEqual(1);
      expect(result.sides).toBe("both");
      expect(distanceToTruth(result, design)).toBeLessThanOrEqual(1);
      expect(result.gap).toBeLessThanOrEqual(2);
      expect(result.outline.length).toBeLessThanOrEqual(64);
      expect(Math.max(...result.outline.map((p) => p[0]))).toBe(1);
      expect(result.outline.at(-1)).toEqual([0, 1]);
    });
  }

  it("mirrors a half outline", () => {
    const design = orchestra();
    const result = traceHeadstock(drawing(design, { half: true }), NUT, tip(design), 175);
    if (!result.ok) throw new Error(result.reason);
    expect(result.sides).toBe("half");
    expect(Math.abs(result.width - 76)).toBeLessThanOrEqual(1);
    expect(distanceToTruth(result, design)).toBeLessThanOrEqual(1);
  });

  it("doubles the width when the length is doubled", () => {
    const design = orchestra();
    const one = traceHeadstock(drawing(design), NUT, tip(design), 175);
    const two = traceHeadstock(drawing(design), NUT, tip(design), 350);
    if (!one.ok || !two.ok) throw new Error("failed");
    expect(Math.abs(two.width - 2 * one.width)).toBeLessThanOrEqual(0.2);
    expect(Math.abs(two.gap - 2 * one.gap)).toBeLessThanOrEqual(1);
  });

  it("works with a thick pen", () => {
    const design = orchestra();
    const result = traceHeadstock(drawing(design, { pen: 7 }), NUT, tip(design), 175);
    if (!result.ok) throw new Error(result.reason);
    expect(Math.abs(result.width - 76)).toBeLessThanOrEqual(1);
  });

  it("fails on marks too close together, or a tip mark away from any line", () => {
    const design = orchestra();
    expect(traceHeadstock(drawing(design), NUT, at([0, 30]), 175)).toEqual({
      ok: false,
      reason: "tooShort",
    });
    expect(traceHeadstock(new Sketch(600, 600), NUT, tip(design), 175)).toEqual({
      ok: false,
      reason: "noOutline",
    });
  });

  it("fails when the outline is missing along most of the headstock", () => {
    const design = orchestra();
    const sketch = new Sketch(600, 600);
    const end: Point[] = [
      [-38, 175],
      [38, 175],
    ];
    sketch.line(end.map(at), 3);
    expect(traceHeadstock(sketch, NUT, tip(design), 175)).toEqual({
      ok: false,
      reason: "incomplete",
    });
  });
});
