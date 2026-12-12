import { describe, expect, it } from "vitest";
import { curveIsValid } from "./limits.ts";
import { outlineHalfWidth, outlinePolyline } from "./model.ts";
import { outlineSpans } from "./outline.ts";
import { classical, dreadnought, orchestra } from "./test-support/designs.ts";
import {
  circlePixels,
  outlinePixels,
  type Placement,
  Sketch,
  toPixels,
} from "./test-support/sketch.ts";
import { dilate, fitOutline, inkMask, type Trace, traceSketch } from "./trace.ts";
import type { Design, Point } from "./types.ts";

/** The largest distance from the traced outline to the true one, in mm. */
function distanceToTruth(trace: Trace, truth: Design): number {
  if (!trace.ok) throw new Error(trace.reason);
  const fitted = outlinePolyline(outlineSpans({ ...trace.body, curve: trace.curve }), 1);
  const exact = outlinePolyline(outlineSpans(truth), 0.25);
  let worst = 0;
  for (const p of fitted) {
    let best = Infinity;
    for (const q of exact) best = Math.min(best, Math.hypot(p[0] - q[0], p[1] - q[1]));
    worst = Math.max(worst, best);
  }
  return worst;
}

const PLACEMENT: Placement = { scale: 1.6, neck: [400, 100], angle: 0.05 };

/** A drawing of `design`: outline, soundhole, bridge, the neck's sides above the body. */
function drawing(
  design: Design,
  options: { half?: "right" | "left"; pen?: number; placement?: Placement } = {},
) {
  const placement = options.placement ?? PLACEMENT;
  const pen = options.pen ?? 3;
  const sketch = new Sketch(800, 1000);
  for (const line of outlinePixels(design, placement, options.half)) sketch.line(line, pen);
  sketch.line(circlePixels(placement, design.soundholePosition, design.soundholeDiameter / 2), pen);
  const bridge: Point[] = [
    [-76, 370],
    [76, 370],
    [76, 400],
    [-76, 400],
    [-76, 370],
  ];
  sketch.line(
    bridge.map((p) => toPixels(placement, p)),
    pen,
  );
  sketch.line([toPixels(placement, [22, 0]), toPixels(placement, [24, -60])], pen);
  sketch.line([toPixels(placement, [-22, 0]), toPixels(placement, [-24, -60])], pen);
  if (options.half) {
    sketch.line(
      [toPixels(placement, [0, -15]), toPixels(placement, [0, design.bodyLength + 15])],
      2,
    );
  }
  sketch.noise(10);
  return {
    sketch,
    neck: toPixels(placement, [0, 0]),
    tail: toPixels(placement, [0, design.bodyLength]),
  };
}

function expectWidthsNear(trace: Trace, truth: Design, tolerance = 1) {
  if (!trace.ok) throw new Error(trace.reason);
  expect(Math.abs(trace.body.upperBoutWidth - truth.upperBoutWidth)).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(trace.body.waistWidth - truth.waistWidth)).toBeLessThanOrEqual(tolerance);
  expect(Math.abs(trace.body.lowerBoutWidth - truth.lowerBoutWidth)).toBeLessThanOrEqual(tolerance);
}

describe("fitOutline", () => {
  for (const [name, truth] of [
    ["Classical", classical()],
    ["Orchestra", orchestra()],
    ["Dreadnought", dreadnought()],
  ] as const) {
    it(`fits the exact ${name} outline`, () => {
      const spans = outlineSpans(truth);
      const profile = Array.from({ length: 301 }, (_, i): Point => {
        const y = (i / 300) * truth.bodyLength;
        return [outlineHalfWidth(spans, y), y];
      });
      const fit = fitOutline(profile, truth.bodyLength);
      if (!fit.ok) throw new Error(fit.reason);
      expect(fit.body.bodyLength).toBe(truth.bodyLength);
      expect(fit.body.upperBoutWidth).toBe(truth.upperBoutWidth);
      expect(fit.body.waistWidth).toBe(truth.waistWidth);
      expect(fit.body.lowerBoutWidth).toBe(truth.lowerBoutWidth);
      expect(curveIsValid(fit.curve)).toBe(true);
      expect(fit.gap).toBeLessThan(0.5);
      expect(distanceToTruth(fit, truth)).toBeLessThan(0.5);
    });
  }

  it("finds no waist in a circle", () => {
    const profile = Array.from({ length: 201 }, (_, i): Point => {
      const y = (i / 200) * 400;
      return [Math.sqrt(Math.max(0, 200 ** 2 - (y - 200) ** 2)), y];
    });
    expect(fitOutline(profile, 400)).toEqual({ ok: false, reason: "noWaist" });
  });
});

describe("traceSketch", () => {
  for (const [name, truth] of [
    ["Classical", classical()],
    ["Orchestra", orchestra()],
    ["Dreadnought", dreadnought()],
  ] as const) {
    it(`traces a drawn ${name} to within 2 mm`, () => {
      const { sketch, neck, tail } = drawing(truth);
      const trace = traceSketch(sketch, neck, tail, truth.bodyLength);
      if (!trace.ok) throw new Error(trace.reason);
      expect(trace.sides).toBe("both");
      expect(trace.body.bodyLength).toBe(truth.bodyLength);
      expectWidthsNear(trace, truth);
      expect(trace.gap).toBeLessThan(2);
      expect(distanceToTruth(trace, truth)).toBeLessThan(2);
      expect(curveIsValid(trace.curve)).toBe(true);
    });
  }

  it("traces a half outline drawn on either side of a centreline", () => {
    const truth = orchestra();
    for (const half of ["right", "left"] as const) {
      const { sketch, neck, tail } = drawing(truth, { half });
      const trace = traceSketch(sketch, neck, tail, truth.bodyLength);
      if (!trace.ok) throw new Error(trace.reason);
      expect(trace.sides).toBe("half");
      expectWidthsNear(trace, truth, 1.5);
      expect(distanceToTruth(trace, truth)).toBeLessThan(2);
    }
  });

  it("takes the middle of a thick line", () => {
    const truth = orchestra();
    const { sketch, neck, tail } = drawing(truth, { pen: 8 });
    const trace = traceSketch(sketch, neck, tail, truth.bodyLength);
    expectWidthsNear(trace, truth, 1.5);
    expect(distanceToTruth(trace, truth)).toBeLessThan(2.5);
  });

  it("closes a small gap in the line and ignores a dark table around the paper", () => {
    const truth = orchestra();
    const { sketch, neck, tail } = drawing(truth);
    // A 2 px gap at the waist on one side, and a dark border.
    const [gx, gy] = toPixels(PLACEMENT, [truth.waistWidth / 2, truth.waistPosition]);
    sketch.fill(
      Math.round(gx) - 4,
      Math.round(gy) - 1,
      Math.round(gx) + 4,
      Math.round(gy) + 1,
      235,
    );
    sketch.fill(0, 0, 800, 40, 50);
    sketch.fill(0, 0, 30, 1000, 50);
    const trace = traceSketch(sketch, neck, tail, truth.bodyLength);
    expectWidthsNear(trace, truth);
    expect(distanceToTruth(trace, truth)).toBeLessThan(2);
  });

  it("works with the neck end at the bottom of the photo", () => {
    const truth = dreadnought();
    const placement: Placement = { scale: 1.6, neck: [400, 920], angle: Math.PI + 0.03 };
    const { sketch, neck, tail } = drawing(truth, { placement });
    const trace = traceSketch(sketch, neck, tail, truth.bodyLength);
    expectWidthsNear(trace, truth);
    expect(distanceToTruth(trace, truth)).toBeLessThan(2);
  });

  it("scales the outline to the body length given", () => {
    const truth = orchestra();
    const { sketch, neck, tail } = drawing(truth);
    const trace = traceSketch(sketch, neck, tail, 2 * truth.bodyLength);
    if (!trace.ok) throw new Error(trace.reason);
    expect(trace.body.bodyLength).toBe(984);
    expect(Math.abs(trace.body.lowerBoutWidth - 2 * truth.lowerBoutWidth)).toBeLessThanOrEqual(2);
  });

  it("fails without a line at the tail end, with marks too close, or with half a body", () => {
    const truth = orchestra();
    const { sketch, neck, tail } = drawing(truth);
    expect(traceSketch(sketch, neck, [tail[0] + 150, tail[1] + 40], 492)).toEqual({
      ok: false,
      reason: "noOutline",
    });
    expect(traceSketch(sketch, neck, [neck[0], neck[1] + 60], 492)).toEqual({
      ok: false,
      reason: "tooShort",
    });
    const empty = new Sketch(800, 1000);
    const shoulder = outlinePolyline(outlineSpans(truth), 1).filter((p) => p[1] < 150);
    empty.line(
      shoulder.map((p) => toPixels(PLACEMENT, p)),
      3,
    );
    empty.line(
      [toPixels(PLACEMENT, [0, truth.bodyLength - 2]), toPixels(PLACEMENT, [5, truth.bodyLength])],
      3,
    );
    expect(traceSketch(empty, neck, tail, 492)).toEqual({ ok: false, reason: "incomplete" });
  });
});

describe("ink", () => {
  it("finds lines, not flat dark areas or paper", () => {
    const sketch = new Sketch(200, 200);
    sketch.fill(0, 0, 60, 200, 40);
    sketch.line(
      [
        [100, 20],
        [100, 180],
      ],
      3,
    );
    const ink = inkMask(sketch);
    expect(ink[100 * 200 + 100]).toBe(1);
    expect(ink[100 * 200 + 150]).toBe(0);
    expect(ink[100 * 200 + 20]).toBe(0);
  });

  it("dilates by the radius in each direction", () => {
    const mask = new Uint8Array(25);
    mask[12] = 1;
    const grown = dilate(mask, 5, 5, 1);
    expect([...grown]).toEqual([
      0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0,
    ]);
  });
});
