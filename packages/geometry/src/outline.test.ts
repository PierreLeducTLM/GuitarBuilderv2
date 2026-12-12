import { describe, expect, it } from "vitest";
import { LIMITS, POSITION_GAP, validateDesign } from "./limits.ts";
import { outlineArea, outlinePath, outlineSpans, pointOnSpan, sideLength } from "./outline.ts";
import { roundHalfAway } from "./readouts.ts";
import { BODY_SHAPES } from "./shapes.ts";
import { classical, dreadnought, orchestra, seeded } from "./test-support/designs.ts";
import type { CubicSpan, Design, Point } from "./types.ts";

const SAMPLES = 2000;

function sample(span: CubicSpan): Point[] {
  return Array.from({ length: SAMPLES + 1 }, (_, i) => pointOnSpan(span, i / SAMPLES));
}

/** Width of the outline at height y (twice x), by bisection on the span that holds y. */
function widthAt(design: Design, y: number): number {
  for (const span of outlineSpans(design)) {
    if (y < span[0][1] || y > span[3][1]) continue;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 60; i++) {
      const mid = (lo + hi) / 2;
      if (pointOnSpan(span, mid)[1] < y) lo = mid;
      else hi = mid;
    }
    return 2 * pointOnSpan(span, (lo + hi) / 2)[0];
  }
  throw new Error(`no span at ${y}`);
}

describe("outlineSpans", () => {
  it("gives the control points of the four spans for the Orchestra defaults", () => {
    const [shoulder, upperWaist, lowerWaist, tail] = outlineSpans(orchestra());
    const close = (span: CubicSpan, expected: Point[]) =>
      span.forEach((p, i) => {
        expect(p[0]).toBeCloseTo(expected[i]?.[0] ?? Number.NaN, 10);
        expect(p[1]).toBeCloseTo(expected[i]?.[1] ?? Number.NaN, 10);
      });
    // a = 0.78, b = 0.62; Wu/2 = 143, yu = 95
    close(shoulder, [
      [0, 0],
      [0.78 * 143, 0],
      [143, 95 - 0.62 * 95],
      [143, 95],
    ]);
    // c = 0.55, d = 0.45; Ww/2 = 119, yw = 188
    close(upperWaist, [
      [143, 95],
      [143, 95 + 0.55 * 93],
      [119, 188 - 0.45 * 93],
      [119, 188],
    ]);
    // e = 0.46, f = 0.60; Wl/2 = 190.5, yl = 352
    close(lowerWaist, [
      [119, 188],
      [119, 188 + 0.46 * 164],
      [190.5, 352 - 0.6 * 164],
      [190.5, 352],
    ]);
    // g = 0.64, h = 0.72; L = 492
    close(tail, [
      [190.5, 352],
      [190.5, 352 + 0.64 * 140],
      [0.72 * 190.5, 492],
      [0, 492],
    ]);
  });

  it("reads the design's own curve, not the built-in shape's", () => {
    const own = orchestra({ curve: { ...BODY_SHAPES.orchestra.curve, shoulder: [0.5, 0.5] } });
    expect(outlineSpans(own)[0][1][0]).toBeCloseTo(0.5 * 143, 10);
    expect(outlineSpans(own)[0][2][1]).toBeCloseTo(95 - 0.5 * 95, 10);
  });
});

describe("Outline Meets the Typed Dimensions", () => {
  it("meets 286, 238 and 381 at 95, 188 and 352 for the Orchestra defaults", () => {
    const d = orchestra();
    expect(widthAt(d, 95)).toBeCloseTo(286, 9);
    expect(widthAt(d, 188)).toBeCloseTo(238, 9);
    expect(widthAt(d, 352)).toBeCloseTo(381, 9);
  });

  it("changes only the lower bout when it widens to 400", () => {
    const d = orchestra({ lowerBoutWidth: 400 });
    expect(widthAt(d, 352)).toBeCloseTo(400, 9);
    expect(widthAt(d, 95)).toBeCloseTo(286, 9);
    expect(widthAt(d, 188)).toBeCloseTo(238, 9);
    // The upper spans do not move at all.
    expect(outlineSpans(d).slice(0, 2)).toEqual(outlineSpans(orchestra()).slice(0, 2));
  });

  it("is never wider than a bout or narrower than the waist, for random valid designs", () => {
    const random = seeded(20261212);
    const between = (min: number, max: number) => min + (max - min) * random();
    let checked = 0;
    while (checked < 300) {
      const L = between(LIMITS.bodyLength.min, LIMITS.bodyLength.max);
      const Wu = between(LIMITS.upperBoutWidth.min, LIMITS.upperBoutWidth.max);
      const Wl = between(LIMITS.lowerBoutWidth.min, LIMITS.lowerBoutWidth.max);
      const Ww = between(LIMITS.waistWidth.min, Math.min(Wu, Wl, LIMITS.waistWidth.max));
      const yu = between(POSITION_GAP, L - 3 * POSITION_GAP);
      const yw = between(yu + POSITION_GAP, L - 2 * POSITION_GAP);
      const yl = between(yw + POSITION_GAP, L - POSITION_GAP);
      const k = () => between(0.05, 0.95);
      const d = classical({
        bodyLength: L,
        upperBoutWidth: Wu,
        waistWidth: Ww,
        lowerBoutWidth: Wl,
        upperBoutPosition: yu,
        waistPosition: yw,
        lowerBoutPosition: yl,
        curve: {
          shoulder: [k(), k()],
          upperWaist: [k(), k()],
          lowerWaist: [k(), k()],
          tail: [k(), k()],
        },
      });
      if (!validateDesign(d).valid) continue;
      checked++;
      const points = outlineSpans(d).flatMap((span) =>
        Array.from({ length: 201 }, (_, i) => pointOnSpan(span, i / 200)),
      );
      const eps = 1e-9;
      const bad = points.filter(([x, y], i) => {
        const prevY = points[i - 1]?.[1] ?? 0;
        return (
          x < -eps ||
          y < prevY - eps ||
          (y <= yw && 2 * x > Wu + eps) ||
          (y >= yw && 2 * x > Wl + eps) ||
          (y >= yu && y <= yl && 2 * x < Ww - eps)
        );
      });
      expect(bad).toEqual([]);
    }
  });
});

/** Shoelace area of a fine polygon through the outline, mm². */
function polygonArea(design: Design): number {
  const right = outlineSpans(design).flatMap((s) => sample(s).slice(0, -1));
  right.push([0, design.bodyLength]);
  const points: Point[] = [
    ...right,
    ...right
      .slice(1, -1)
      .reverse()
      .map(([x, y]): Point => [-x, y]),
  ];
  let twice = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i] as Point;
    const b = points[(i + 1) % points.length] as Point;
    twice += a[0] * b[1] - b[0] * a[1];
  }
  return Math.abs(twice) / 2;
}

describe("outlineArea", () => {
  it.each([
    ["Classical", classical(), 1393.4],
    ["Orchestra", orchestra(), 1440.1],
    ["Dreadnought", dreadnought(), 1590.4],
    ["Orchestra, lower bout 400", orchestra({ lowerBoutWidth: 400 }), 1479.3],
  ])("%s encloses %s cm²", (_, d, cm2) => {
    expect(roundHalfAway(outlineArea(d) / 100, 1)).toBe(cm2);
  });

  it("agrees with a fine polygon of the same curve", () => {
    for (const d of [classical(), orchestra(), dreadnought()]) {
      expect(Math.abs(outlineArea(d) - polygonArea(d))).toBeLessThan(0.1);
    }
  });
});

/** Polyline length through the outline's right side, mm. */
function polylineLength(design: Design, n: number): number {
  let total = 0;
  for (const span of outlineSpans(design)) {
    let prev = pointOnSpan(span, 0);
    for (let i = 1; i <= n; i++) {
      const p = pointOnSpan(span, i / n);
      total += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      prev = p;
    }
  }
  return total;
}

describe("sideLength", () => {
  it.each([
    ["Classical", classical(), 733.1],
    ["Orchestra", orchestra(), 749.1],
    ["Dreadnought", dreadnought(), 774.2],
    ["Orchestra, lower bout 400", orchestra({ lowerBoutWidth: 400 }), 762.4],
  ])("%s is %s mm along one side", (_, d, mm) => {
    expect(roundHalfAway(sideLength(d), 1)).toBe(mm);
  });

  it("agrees with a fine polyline to 0.001 mm", () => {
    for (const d of [classical(), orchestra(), dreadnought()]) {
      expect(Math.abs(sideLength(d) - polylineLength(d, 20000))).toBeLessThan(0.001);
    }
  });
});

describe("outlinePath", () => {
  it("is a closed path through both sides", () => {
    const path = outlinePath(orchestra());
    expect(path.startsWith("M 0 0 C ")).toBe(true);
    expect(path.endsWith(" Z")).toBe(true);
    expect(path.match(/C /g)).toHaveLength(8);
    expect(path).toContain("143 95");
    expect(path).toContain("-143 95");
    expect(path).toContain("190.5 352");
    expect(path).toContain("-190.5 352");
    expect(path).toContain("0 492");
  });
});
