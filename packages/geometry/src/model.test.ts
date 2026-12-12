import { describe, expect, it } from "vitest";
import {
  guitarModel,
  MODEL,
  outlineHalfWidth,
  outlineIsSmooth,
  outlineJoints,
  outlinePolyline,
  type Vec3,
} from "./model.ts";
import { fretboard, fretboardWidthAt, fretDistance } from "./neck.ts";
import { outlineSpans, pointOnSpan } from "./outline.ts";
import { roundHalfAway } from "./readouts.ts";
import { HEADSTOCK_FLARE } from "./shapes.ts";
import { dreadnought, orchestra, seeded } from "./test-support/designs.ts";
import type { CubicSpan, Point } from "./types.ts";

const r1 = (v: number) => roundHalfAway(v, 1);
const r2 = (v: number) => roundHalfAway(v, 2);
const dist = (a: readonly number[], b: readonly number[]) =>
  Math.hypot(...a.map((v, i) => v - (b[i] ?? 0)));
const tilt = (MODEL.headstockTilt * Math.PI) / 180;

describe("Model Follows the Flat Geometry", () => {
  const d = orchestra();
  const m = guitarModel(d);

  it("follows the Orchestra outline and parts", () => {
    expect(m.bodyLength).toBe(492);
    expect(Math.max(...m.outline.map(([, y]) => y))).toBe(492);
    expect(Math.min(...m.outline.map(([, y]) => y))).toBe(0);
    expect([95, 188, 352].map((y) => r1(2 * m.halfWidthAt(y)))).toEqual([286, 238, 381]);
    expect(m.soundhole).toEqual({ cx: 0, cy: 146, r: 50 });
    expect(r1(m.nut.y)).toBe(-357.8);
    expect(m.nut.width).toBe(44.5);
    expect(m.saddle.from.map(r1)).toEqual([-28.5, 291.9]);
    expect(m.saddle.to.map(r1)).toEqual([28.5, 289.4]);
    expect(r1(m.bridge.y)).toBe(277.4);
    expect(r1(m.bridge.y + m.bridge.depth)).toBe(312.4);
    expect([m.bridge.x, m.bridge.x + m.bridge.width]).toEqual([-76, 76]);
    expect(r1(m.fretboard.endY)).toBe(92.2);
    expect(m.fretboard.corners.map(([x, y]) => [r1(x), r1(y)])).toEqual([
      [-22.3, -357.8],
      [22.3, -357.8],
      [r1(m.fretboard.corners[2][0]), 92.2],
      [r1(m.fretboard.corners[3][0]), 92.2],
    ]);
  });

  it("closes the outline: the right side down, the mirrored left side back up", () => {
    expect(m.side[0]).toEqual([0, 0]);
    expect(m.side[m.side.length - 1]).toEqual([0, 492]);
    expect(m.outline).toHaveLength(2 * m.side.length - 2);
    const n = m.side.length;
    for (let i = 1; i < n - 1; i++) {
      const [x, y] = m.side[i] as Point;
      expect(m.outline[2 * n - 2 - i]).toEqual([-x, y]);
    }
  });

  it("samples the outline every 2 mm or finer, on the curve within 0.01 mm", () => {
    for (const shape of [orchestra(), dreadnought()]) {
      const spans = outlineSpans(shape);
      const side = outlinePolyline(spans, MODEL.outlineStep);
      for (let i = 1; i < side.length; i++) {
        const p = side[i] as Point;
        expect(dist(p, side[i - 1] as Point)).toBeLessThanOrEqual(MODEL.outlineStep);
        expect(Math.abs(p[0] - outlineHalfWidth(spans, p[1]))).toBeLessThan(0.01);
      }
    }
  });

  it("keeps every chord of a coarse polyline within its step", () => {
    const spans = outlineSpans(orchestra());
    for (const step of [5, 20]) {
      const side = outlinePolyline(spans, step);
      for (let i = 1; i < side.length; i++) {
        expect(dist(side[i] as Point, side[i - 1] as Point)).toBeLessThanOrEqual(step);
      }
      expect(side.length).toBeLessThan(outlinePolyline(spans, step / 2).length);
    }
  });

  it("splits each span into pieces by the length of its control polygon", () => {
    // A straight span in thirds: legs of 50 / 3 each, 50 in all, so 75 pieces of 2 mm.
    const line: CubicSpan = [
      [100, 200],
      [110, 200 + 40 / 3],
      [120, 200 + 80 / 3],
      [130, 240],
    ];
    const points = outlinePolyline([line], 2);
    expect(points).toHaveLength(76);
    expect(points[0]).toEqual([100, 200]);
    expect(points[75]).toEqual([130, 240]);
    expect(outlinePolyline([line, line], 2)).toHaveLength(151);
    expect(outlinePolyline([line], 1000)).toHaveLength(2);
  });

  it("finds the half-width on random curves", () => {
    const rand = seeded(7);
    for (let k = 0; k < 20; k++) {
      const curve = {
        shoulder: [0.05 + 0.9 * rand(), 0.05 + 0.9 * rand()] as const,
        upperWaist: [0.05 + 0.9 * rand(), 0.05 + 0.9 * rand()] as const,
        lowerWaist: [0.05 + 0.9 * rand(), 0.05 + 0.9 * rand()] as const,
        tail: [0.05 + 0.9 * rand(), 0.05 + 0.9 * rand()] as const,
      };
      const spans = outlineSpans(orchestra({ curve }));
      for (const span of spans) {
        for (const t of [0.1, 0.37, 0.5, 0.81]) {
          const [x, y] = pointOnSpan(span, t);
          expect(Math.abs(outlineHalfWidth(spans, y) - x)).toBeLessThan(1e-6);
        }
      }
    }
  });

  it("reports no width at and beyond the body's ends", () => {
    expect(m.halfWidthAt(0)).toBe(0);
    expect(m.halfWidthAt(-5)).toBe(0);
    expect(m.halfWidthAt(0.5)).toBeGreaterThan(0);
    expect(r2(m.halfWidthAt(492))).toBe(0);
    expect(r2(m.halfWidthAt(600))).toBe(0);
  });

  it("places the rosette rings and the pickguard on the treble side", () => {
    expect(m.rosette).toHaveLength(MODEL.rosette.length);
    expect(m.rosette[0]).toEqual({ inner: 56, outer: 57, material: "purfling" });
    expect(m.rosette.filter((r) => r.material === "abalone")).toEqual([
      { inner: 58, outer: 63, material: "abalone" },
    ]);
    expect(m.pickguard.every(([x]) => x > 0)).toBe(true);
    const nearest = Math.min(...m.pickguard.map(([x, y]) => Math.hypot(x, y - 146)));
    expect(r1(nearest)).toBe(50 + MODEL.pickguardGap);
    const margin = (g: typeof m) => Math.min(...g.pickguard.map(([x, y]) => g.halfWidthAt(y) - x));
    expect(r2(margin(m))).toBe(MODEL.pickguardEdge);
    const wide = guitarModel(dreadnought());
    expect(margin(wide)).toBeGreaterThan(MODEL.pickguardEdge);
    const R = wide.soundhole.r + MODEL.pickguardGap;
    expect(wide.pickguard).toContainEqual([R + 52, wide.soundhole.cy + R * 0.55]);
  });

  it("draws the pickguard as an arc closed by two curves", () => {
    // The Dreadnought's pickguard stays clear of the edge, so its points are unclamped.
    const g = guitarModel(dreadnought());
    const { cy, r } = g.soundhole;
    const R = r + MODEL.pickguardGap;
    const at = (a: number): Point => [R * Math.cos(a), cy + R * Math.sin(a)];
    const quad = (p: Point, c: Point, q: Point, t: number): Point => [
      (1 - t) ** 2 * p[0] + 2 * (1 - t) * t * c[0] + t * t * q[0],
      (1 - t) ** 2 * p[1] + 2 * (1 - t) * t * c[1] + t * t * q[1],
    ];
    const start = at(0.15);
    const end = at(1.25);
    const far: Point = [R + 52, cy + R * 0.55];
    expect(g.pickguard).toHaveLength(25 + 16 + 15);
    const close = (p: Point | undefined, q: Point) => {
      expect(p?.[0]).toBeCloseTo(q[0], 9);
      expect(p?.[1]).toBeCloseTo(q[1], 9);
    };
    close(g.pickguard[0], start);
    close(g.pickguard[12], at(0.15 + 1.1 / 2));
    close(g.pickguard[24], end);
    close(g.pickguard[25 + 7], quad(end, [end[0] + 40, end[1] + 60], far, 0.5));
    close(g.pickguard[40], far);
    close(g.pickguard[41 + 7], quad(far, [R + 62, cy + 10], start, 0.5));
    close(g.pickguard[55], quad(far, [R + 62, cy + 10], start, 15 / 16));
  });

  it("moves the neck parts with the scale length", () => {
    const short = guitarModel(orchestra({ scaleLength: 632.5 }));
    expect(short.nut.y).toBeGreaterThan(m.nut.y);
    expect(short.frets[11]?.y).not.toBe(m.frets[11]?.y);
    expect(short.saddle.from[1]).toBeLessThan(m.saddle.from[1]);
    expect(short.bridge.y).toBeLessThan(m.bridge.y);
    expect(short.headstock.pivot[1]).toBe(short.nut.y);
    expect(short.strings[0]?.points[2][1]).toBe(short.nut.y);
  });
});

describe("Body Depth in the Model", () => {
  const m = guitarModel(orchestra());

  it("tapers the depth from the neck end to the tail", () => {
    expect(m.depthAt(0)).toBe(92);
    expect(m.depthAt(492)).toBe(105);
    expect(r1(m.depthAt(188))).toBe(97.0);
    expect(m.depthAt(246)).toBeCloseTo(98.5, 10);
    expect(m.depthAt(-50)).toBe(92);
    expect(m.depthAt(600)).toBe(105);
  });

  it("arches the back 4 mm at the centre halfway along, and 0 at the edge", () => {
    expect(m.backZ(0, 246)).toBeCloseTo(-(98.5 + 4), 10);
    expect(m.backZ(m.halfWidthAt(246), 246)).toBeCloseTo(-98.5, 10);
    expect(m.backZ(-m.halfWidthAt(246), 246)).toBeCloseTo(-98.5, 10);
    expect(m.backZ(m.halfWidthAt(246) / 2, 246)).toBeCloseTo(-(98.5 + 3), 10);
    expect(m.backZ(0, 188)).toBeCloseTo(
      -(m.depthAt(188) + 4 * Math.sin((Math.PI * 188) / 492)),
      10,
    );
    expect(m.backZ(0, 0)).toBeCloseTo(-92, 10);
    expect(m.backZ(0, 492)).toBeCloseTo(-105, 10);
    expect(m.backZ(500, 246)).toBeCloseTo(-98.5, 10);
  });

  it("keeps the plan's outline whatever the depths", () => {
    expect(guitarModel(orchestra({ depthNeck: 130, depthTail: 140 })).outline).toEqual(m.outline);
  });
});

describe("Construction of the Model", () => {
  const d = orchestra();
  const m = guitarModel(d);

  it("lays fret n at d(n) from the nut", () => {
    expect(m.frets).toHaveLength(20);
    expect(r2((m.frets[11]?.y ?? 0) - m.nut.y)).toBe(322.6);
    expect(m.frets.map((f) => f.n)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(m.frets[0]?.halfWidth).toBeCloseTo(
      (44.5 + (12.5 * fretDistance(645.2, 1)) / 322.6) / 2,
      10,
    );
    expect(guitarModel(orchestra({ fretCount: 22 })).frets).toHaveLength(22);
  });

  it("places the dots between frets, two at the 12th", () => {
    const between = (n: number) => {
      const a = n === 1 ? m.nut.y : (m.frets[n - 2]?.y ?? 0);
      return (a + (m.frets[n - 1]?.y ?? 0)) / 2;
    };
    expect(m.dots).toEqual([
      [0, between(3)],
      [0, between(5)],
      [0, between(7)],
      [0, between(9)],
      [-9, between(12)],
      [9, between(12)],
      [0, between(15)],
      [0, between(17)],
    ]);
    // A model of fewer frets than the designer allows still places only the dots it has.
    const count = (fretCount: number) => guitarModel(orchestra({ fretCount })).dots.length;
    expect([11, 12, 14, 15, 16, 17].map(count)).toEqual([4, 6, 6, 7, 7, 8]);
  });

  it("makes the neck 21 mm thick at the nut and 24 at the body, growing into a heel", () => {
    const first = m.neck[0];
    const last = m.neck[m.neck.length - 1];
    expect(first?.y).toBeCloseTo(m.nut.y - MODEL.neckBehindNut, 10);
    expect(first?.thickness).toBe(21);
    expect(first?.depth).toBe(15);
    expect(first?.halfWidth).toBeCloseTo(44.5 / 2 - 0.2, 10);
    expect(m.neck.find((s) => s.y >= m.nut.y)?.thickness).toBeCloseTo(21, 0);
    expect(last?.y).toBe(0);
    expect(last?.thickness).toBe(24);
    expect(last?.heel).toBe(1);
    expect(last?.depth).toBe(92 - 2);
    expect(last?.halfWidth).toBeCloseTo(fretboard(d).widthAtNeckEnd / 2 - 0.2, 10);
    for (const s of m.neck) {
      const k = Math.min(1, Math.max(0, (s.y + 80) / 80));
      expect(s.heel).toBeCloseTo(3 * k * k - 2 * k * k * k, 10);
      const nutDistance = Math.max(0, s.y - m.nut.y);
      expect(s.halfWidth).toBeCloseTo(fretboardWidthAt(d, nutDistance) / 2 - 0.2, 10);
      expect(s.thickness).toBeCloseTo(21 + (3 * nutDistance) / -m.nut.y, 10);
    }
    const shaft = m.neck.filter((s) => s.y <= -MODEL.heelLength);
    expect(shaft.every((s) => s.heel === 0 && s.depth === s.thickness - 6)).toBe(true);
    for (let i = 1; i < m.neck.length; i++) {
      const a = m.neck[i - 1];
      const b = m.neck[i];
      expect(b?.y).toBeGreaterThan(a?.y ?? 0);
      expect(b?.thickness).toBeGreaterThanOrEqual(a?.thickness ?? 0);
      expect(b?.heel).toBeGreaterThanOrEqual(a?.heel ?? 0);
      expect(b?.halfWidth).toBeGreaterThanOrEqual(a?.halfWidth ?? 0);
    }
    const mid = m.neck.find((s) => s.y >= m.nut.y / 2);
    expect(mid?.thickness).toBeCloseTo(22.5, 0);
    expect(mid?.halfWidth).toBeGreaterThan(44.5 / 2);
  });

  it("lays the plan's paddle on a face tilted back 14° at the nut", () => {
    expect(m.headstock.pivot).toEqual([0, m.nut.y, 0]);
    expect(m.headstock.outline.map(([x, u]) => [r2(x), r2(u)])).toEqual([
      [-22.25, 0],
      [-38, 25],
      [-38, 175],
      [38, 175],
      [38, 25],
      [22.25, 0],
    ]);
    const face = m.headstock.outline.map(([x, u]) => m.headstockPoint(x, u, 0));
    expect(r2(dist(face[0] as Vec3, face[5] as Vec3))).toBe(44.5);
    expect(r2(dist(face[1] as Vec3, face[2] as Vec3))).toBe(150);
    expect(r2(dist(face[2] as Vec3, face[3] as Vec3))).toBe(76);
    expect(r2(dist(face[0] as Vec3, face[1] as Vec3))).toBe(r2(Math.hypot(38 - 22.25, 25)));
    const end = m.headstockPoint(0, 175, 0);
    expect(end[1]).toBeCloseTo(m.nut.y - 175 * Math.cos(tilt), 10);
    expect(end[2]).toBeCloseTo(-175 * Math.sin(tilt), 10);
    // The face's normal leans back by the tilt: w mm above the face.
    const above = m.headstockPoint(0, 0, MODEL.headstockThickness);
    expect(above[1]).toBeCloseTo(m.nut.y - 14 * Math.sin(tilt), 10);
    expect(above[2]).toBeCloseTo(14 * Math.cos(tilt), 10);
    expect(MODEL.headstockThickness).toBe(14);
  });

  it("places three tuners on each side of the paddle", () => {
    expect(m.headstock.tuners).toHaveLength(6);
    const reach = 175 - HEADSTOCK_FLARE;
    expect(m.headstock.tuners).toEqual([
      { side: -1, x: -25, u: 25 + reach * 0.2 },
      { side: -1, x: -25, u: 25 + reach * 0.45 },
      { side: -1, x: -25, u: 25 + reach * 0.7 },
      { side: 1, x: 25, u: 25 + reach * 0.2 },
      { side: 1, x: 25, u: 25 + reach * 0.45 },
      { side: 1, x: 25, u: 25 + reach * 0.7 },
    ]);
  });

  it("insets the tuners from the edge of a tapered headstock", () => {
    const tapered = guitarModel(orchestra({ headstockShape: "tapered" }));
    for (const t of tapered.headstock.tuners) {
      const half = 0.86 * 38 + ((38 - 0.86 * 38) * (t.u - 25)) / 150;
      expect(Math.abs(t.x)).toBeCloseTo(half - MODEL.tunerInset, 10);
    }
    expect(tapered.headstock.outline).toHaveLength(6);
  });

  it("keeps the tuners on the face of a narrow traced headstock", () => {
    const narrow = guitarModel(
      orchestra({
        headstockShape: "traced",
        headstockOutline: [
          [0.3, 0.1],
          [0.3, 0.9],
          [0, 1],
        ],
      }),
    );
    for (const t of narrow.headstock.tuners) expect(Math.abs(t.x)).toBeCloseTo(0.3 * 38 * 0.5, 10);
  });

  it("carries the bridge's shape and corner radius", () => {
    expect(m.bridge).toMatchObject({ shape: "belly", cornerRadius: 8 });
    const pyramid = guitarModel(orchestra({ bridgeShape: "pyramid" }));
    expect(pyramid.bridge).toMatchObject({ shape: "pyramid", cornerRadius: 3, x: -76, width: 152 });
  });

  it("runs six strings from the pins over the saddle and the nut to the posts", () => {
    expect(m.strings).toHaveLength(6);
    expect(m.strings.map((s) => s.wound)).toEqual([true, true, true, true, false, false]);
    const saddle = m.strings.map((s) => s.points[1]);
    expect(saddle[0]?.slice(0, 2)).toEqual([...m.saddle.from]);
    expect(saddle[5]?.[0]).toBeCloseTo(m.saddle.to[0], 10);
    expect(saddle[5]?.[1]).toBeCloseTo(m.saddle.to[1], 10);
    const gaps = saddle.slice(1).map((p, i) => dist(p as Vec3, saddle[i] as Vec3));
    for (const g of gaps) expect(g).toBeCloseTo(dist(m.saddle.from, m.saddle.to) / 5, 10);
    expect(saddle.every((p) => p?.[2] === MODEL.saddleTop)).toBe(true);

    const nut = m.strings.map((s) => s.points[2]);
    expect(nut.map((p) => r2(p[0]))).toEqual([-18.65, -11.19, -3.73, 3.73, 11.19, 18.65]);
    expect(nut.every((p) => p[1] === m.nut.y && p[2] === MODEL.stringAtNut)).toBe(true);

    m.strings.forEach((s, i) => {
      const [pin, sad] = s.points;
      expect(pin).toEqual([sad[0], sad[1] + MODEL.pinOffset, MODEL.bridgeHeight]);
      expect(m.pins[i]).toEqual([sad[0], sad[1] + MODEL.pinOffset]);
    });
    expect(m.pins.every(([, y]) => y > m.bridge.y && y < m.bridge.y + m.bridge.depth)).toBe(true);

    // Bass strings to the bass posts, nearest the nut first; treble strings mirrored.
    const tuners = m.headstock.tuners;
    const post = (k: number) => {
      const t = tuners[k];
      if (!t) throw new Error("no tuner");
      return m.headstockPoint(t.x - t.side * MODEL.postWrapOffset, t.u, MODEL.postWrapHeight);
    };
    expect(m.strings.map((s) => s.points[3])).toEqual([
      post(0),
      post(1),
      post(2),
      post(5),
      post(4),
      post(3),
    ]);
    expect(m.strings[0]?.points[3][0]).toBeCloseTo(-25 + 2.6, 10);
    expect(m.strings[5]?.points[3][0]).toBeCloseTo(25 - 2.6, 10);
    expect(m.strings.map((s) => s.radius)).toEqual([...MODEL.stringRadii]);
  });

  it("keeps the strings above the frets", () => {
    for (const s of m.strings) {
      const [, sad, nut] = s.points;
      for (const f of m.frets.filter((f) => f.y < m.fretboard.endY)) {
        const t = (f.y - nut[1]) / (sad[1] - nut[1]);
        const z = nut[2] + (sad[2] - nut[2]) * t;
        expect(z - s.radius).toBeGreaterThan(MODEL.fretboardThickness + MODEL.fretCrown);
      }
    }
  });

  it("puts the strap button at the tail, halfway down the side", () => {
    expect(m.strapButton).toEqual([0, 492, -105 / 2]);
  });
});

describe("Reflection Lines Check", () => {
  it("finds no corner in the built-in shapes", () => {
    for (const shape of [orchestra(), dreadnought(), orchestra({ guitarType: "classical" })]) {
      const joints = outlineJoints(outlineSpans(shape));
      expect(joints.map((j) => j.point)).toEqual([
        "neckEnd",
        "upperBout",
        "waist",
        "lowerBout",
        "tailEnd",
      ]);
      for (const j of joints) expect(j.bend).toBeLessThan(1e-9);
      expect(joints.map((j) => r2(j.toCentreline))).toEqual([90, 0, 0, 0, 90]);
      expect(outlineIsSmooth(outlineSpans(shape))).toBe(true);
    }
  });

  const broken = (index: number, move: (span: CubicSpan) => CubicSpan) => {
    const spans = [...outlineSpans(orchestra())];
    spans[index] = move(spans[index] as CubicSpan);
    return spans;
  };

  it("fails a curve with a corner at the waist", () => {
    const spans = broken(2, ([p0, p1, p2, p3]) => [p0, [p1[0] + 10, p1[1]], p2, p3]);
    const waist = outlineJoints(spans).find((j) => j.point === "waist");
    expect(waist?.bend).toBeGreaterThan(1);
    expect(outlineIsSmooth(spans)).toBe(false);
  });

  it("fails a curve that meets its mirror at an angle at the tail", () => {
    const spans = broken(3, ([p0, p1, p2, p3]) => [p0, p1, [p2[0], p2[1] - 20], p3]);
    const tail = outlineJoints(spans).find((j) => j.point === "tailEnd");
    expect(tail?.bend).toBeGreaterThan(1);
    expect(r2(tail?.toCentreline ?? 0)).toBeLessThan(90);
    expect(outlineIsSmooth(spans)).toBe(false);
  });

  it("fails a curve that meets its mirror at an angle at the neck end", () => {
    const spans = broken(0, ([p0, p1, p2, p3]) => [p0, [p1[0], p1[1] + 10], p2, p3]);
    expect(outlineJoints(spans)[0]?.bend).toBeGreaterThan(1);
    expect(outlineIsSmooth(spans)).toBe(false);
  });

  it("fails a curve whose bouts are smooth but not along the centreline", () => {
    // Turn the tangent at the upper bout by 5° on both sides: still no corner, but slanted.
    const dir: Point = [Math.sin((5 * Math.PI) / 180), Math.cos((5 * Math.PI) / 180)];
    const spans = [...outlineSpans(orchestra())];
    const [a0, a1, a2, u] = spans[0] as CubicSpan;
    const [, b1, b2, b3] = spans[1] as CubicSpan;
    const before = dist(u, a2);
    const after = dist(b1, u);
    spans[0] = [a0, a1, [u[0] - before * dir[0], u[1] - before * dir[1]], u];
    spans[1] = [u, [u[0] + after * dir[0], u[1] + after * dir[1]], b2, b3];
    const upper = outlineJoints(spans).find((j) => j.point === "upperBout");
    expect(upper?.bend).toBeLessThan(1e-9);
    expect(upper?.toCentreline).toBeGreaterThan(1);
    expect(outlineIsSmooth(spans)).toBe(false);
    expect(outlineIsSmooth(spans, upper?.toCentreline)).toBe(false);
    expect(outlineIsSmooth(spans, (upper?.toCentreline ?? 0) * 1.001)).toBe(true);
  });

  it("fails a corner whose far side still runs along the centreline", () => {
    // Only the direction arriving at the waist turns; the one leaving it is unchanged.
    const spans = broken(1, ([p0, p1, p2, p3]) => [p0, p1, [p2[0] - 10, p2[1]], p3]);
    const waist = outlineJoints(spans).find((j) => j.point === "waist");
    expect(waist?.toCentreline).toBe(0);
    expect(waist?.bend).toBeGreaterThan(1);
    expect(outlineIsSmooth(spans)).toBe(false);
    expect(outlineIsSmooth(spans, waist?.bend)).toBe(false);
    expect(outlineIsSmooth(spans, (waist?.bend ?? 0) * 1.001)).toBe(true);
  });

  it("uses a tolerance in degrees", () => {
    const spans = broken(2, ([p0, p1, p2, p3]) => [p0, [p1[0] + 0.1, p1[1]], p2, p3]);
    const bend = outlineJoints(spans).find((j) => j.point === "waist")?.bend ?? 0;
    expect(bend).toBeGreaterThan(0.01);
    expect(outlineIsSmooth(spans)).toBe(false);
    expect(outlineIsSmooth(spans, bend + 0.001)).toBe(true);
  });
});
