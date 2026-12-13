import { describe, expect, it } from "vitest";
import { bellyBridge, mirrored, type Placement, Sketch, toPixels } from "./test-support/sketch.ts";
import { type BridgeTraceResult, traceBridge } from "./trace.ts";
import type { Point } from "./types.ts";

/** 4 px per mm, the front of the bridge upwards, its front middle at (400, 150). */
const PLACEMENT: Placement = { scale: 4, neck: [400, 150] };

/** A dense version of a polyline, for distances to it. */
function dense(line: readonly Point[]): Point[] {
  const out: Point[] = [];
  for (let k = 1; k < line.length; k++) {
    const [x0, u0] = line[k - 1] as Point;
    const [x1, u1] = line[k] as Point;
    for (let t = 0; t < 20; t++) out.push([x0 + ((x1 - x0) * t) / 20, u0 + ((u1 - u0) * t) / 20]);
  }
  out.push(line[line.length - 1] as Point);
  return out;
}

/** The largest distance (mm) from the kept outline's points to the true half outline. */
function distanceToTruth(result: BridgeTraceResult, truth: readonly Point[]): number {
  const samples = dense(truth);
  let worst = 0;
  for (const [x, u] of dense(result.kept)) {
    let best = Infinity;
    for (const [tx, tu] of samples) best = Math.min(best, Math.hypot(x - tx, u - tu));
    worst = Math.max(worst, best);
  }
  return worst;
}

/** A drawing of a bridge: its outline, a saddle slot and six pin holes. */
function drawing(
  half: readonly Point[],
  options: { placement?: Placement; pen?: number; onlyHalf?: boolean } = {},
) {
  const placement = options.placement ?? PLACEMENT;
  const pen = options.pen ?? 3;
  const at = (p: Point) => toPixels(placement, p);
  const sketch = new Sketch(800, 400);
  if (options.onlyHalf) {
    sketch.line(half.map(at), pen);
    sketch.line([at([0, -12]), at([0, 50])], 2);
  } else {
    sketch.line([...mirrored(half), half[0] as Point].map(at), pen);
  }
  // The saddle slot, slanted, and the pin holes.
  sketch.line([at([-36, 8]), at([36, 6]), at([36, 9]), at([-36, 11]), at([-36, 8])], 2);
  for (let k = 0; k < 6; k++) {
    const x = -27 + k * 10.8;
    const circle: Point[] = [];
    for (let j = 0; j <= 24; j++) {
      const a = (j / 24) * 2 * Math.PI;
      circle.push(at([x + 2.5 * Math.cos(a), 18 + 2.5 * Math.sin(a)]));
    }
    sketch.line(circle, 2);
  }
  return { sketch, at };
}

describe("traceBridge (spec: Bridge Tracing Algorithm)", () => {
  const belly = bellyBridge();

  it("traces a drawn belly bridge to within 1 mm, at the entered width", () => {
    const { sketch, at } = drawing(belly);
    const result = traceBridge(sketch, at([0, 0]), at([0, 35]), 152);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sides).toBe("both");
    expect(result.width).toBe(152);
    expect(Math.abs(result.depth - 35)).toBeLessThan(1);
    expect(distanceToTruth(result, belly)).toBeLessThan(1);
    expect(result.gap).toBeLessThanOrEqual(0.5);
    expect(result.axis).toBeCloseTo(35, 0);
    // The stored outline: from the front middle to the back middle, at most 96 points.
    const { points } = result.outline;
    expect(points.length).toBeGreaterThanOrEqual(3);
    expect(points.length).toBeLessThanOrEqual(96);
    expect((points[0] as Point)[0]).toBe(0);
    expect((points[0] as Point)[1]).toBeCloseTo(0, 1);
    expect((points[points.length - 1] as Point)[0]).toBe(0);
    expect((points[points.length - 1] as Point)[1]).toBeCloseTo(1, 2);
    expect(Math.max(...points.map((p) => p[0]))).toBe(1);
  });

  it("scales the trace to the entered width", () => {
    const { sketch, at } = drawing(belly);
    const result = traceBridge(sketch, at([0, 0]), at([0, 35]), 160);
    expect(result.ok && result.width).toBe(160);
    expect(result.ok && Math.abs(result.depth - (35 * 160) / 152)).toBeLessThan(1);
  });

  it("traces a rotated, noisy photo with a thick pen", () => {
    const placement: Placement = { scale: 3.5, neck: [380, 120], angle: 0.35 };
    const { sketch, at } = drawing(belly, { placement, pen: 6 });
    sketch.noise(10);
    const result = traceBridge(sketch, at([0, 0]), at([0, 35]), 152);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Math.abs(result.depth - 35)).toBeLessThan(1);
    expect(distanceToTruth(result, belly)).toBeLessThan(1);
  });

  it("mirrors a half outline drawn along a centreline", () => {
    const { sketch, at } = drawing(belly, { onlyHalf: true });
    const result = traceBridge(sketch, at([0, 0]), at([0, 35]), 152);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sides).toBe("half");
    expect(Math.abs(result.depth - 35)).toBeLessThan(1);
    expect(distanceToTruth(result, belly)).toBeLessThan(1);
  });

  it("traces a photographed dark bridge from its edge", () => {
    const sketch = new Sketch(800, 400);
    const at = (p: Point) => toPixels(PLACEMENT, p);
    sketch.polygon(mirrored(belly).map(at), 45);
    sketch.noise(6);
    const result = traceBridge(sketch, at([0, 0]), at([0, 35]), 152);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Math.abs(result.depth - 35)).toBeLessThan(1);
    expect(distanceToTruth(result, belly)).toBeLessThan(1);
  });

  it("traces a rectangle bridge with square corners", () => {
    const rectangle = bellyBridge({ width: 186, depth: 28, belly: 0, corner: 0.5 });
    const placement: Placement = { scale: 3.5, neck: [400, 150] };
    const { sketch, at } = drawing(rectangle, { placement });
    const result = traceBridge(sketch, at([0, 0]), at([0, 28]), 186);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Math.abs(result.depth - 28)).toBeLessThan(1);
    expect(distanceToTruth(result, rectangle)).toBeLessThan(1);
  });

  describe("failures (spec: Tracing a Bridge)", () => {
    it("refuses marks too close together", () => {
      const { sketch, at } = drawing(belly);
      expect(traceBridge(sketch, at([0, 0]), at([0, 2]), 152)).toEqual({
        ok: false,
        reason: "tooShort",
      });
    });

    it("finds no outline on a blank page", () => {
      const sketch = new Sketch(800, 400);
      expect(traceBridge(sketch, [400, 150], [400, 290], 152)).toEqual({
        ok: false,
        reason: "noOutline",
      });
    });

    it("refuses an outline found on too little of the bridge", () => {
      const sketch = new Sketch(800, 400);
      const at = (p: Point) => toPixels(PLACEMENT, p);
      // The front edge only.
      sketch.line([at([-76, 0]), at([76, 0])], 3);
      expect(traceBridge(sketch, at([0, 0]), at([0, 35]), 152)).toEqual({
        ok: false,
        reason: "incomplete",
      });
    });

    it("refuses a trace deeper than 80 mm, with its depth", () => {
      const square = bellyBridge({ width: 80, depth: 80, belly: 0, corner: 4 });
      const { sketch, at } = drawing(square, { placement: { scale: 3, neck: [400, 40] } });
      const result = traceBridge(sketch, at([0, 0]), at([0, 80]), 120);
      expect(result.ok).toBe(false);
      expect(!result.ok && result.reason).toBe("depth");
      expect(!result.ok && Math.abs((result.depth ?? 0) - 120)).toBeLessThan(2);
    });
  });
});
