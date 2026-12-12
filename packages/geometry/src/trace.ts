import { CURVE_LIMIT, POSITION_GAP } from "./limits.ts";
import { outlinePolyline } from "./model.ts";
import { outlineSpans, pointOnSpan } from "./outline.ts";
import { roundHalfAway } from "./readouts.ts";
import type { BodyField } from "./shapes.ts";
import type { CubicSpan, DesignCurve, HandlePair, Point } from "./types.ts";

/**
 * Tracing a photographed sketch (spec: sketch-tracing). A fixed algorithm, no AI:
 * 1. ink: pixels clearly darker than their neighbourhood;
 * 2. the outline: the ink line through the two points the user marked, small gaps closed;
 * 3. the profile: across the centreline, the outermost point of that line on each side;
 * 4. the fit: the five points of the outline from the profile, then the eight curve
 *    constants that bring the outline closest to it.
 */

/** A grey image: one byte per pixel, row by row, 0 black to 255 white. */
export interface GrayImage {
  readonly width: number;
  readonly height: number;
  readonly data: ArrayLike<number>;
}

/** The body values a trace sets, in mm. */
export type TracedBody = Readonly<
  Record<
    Exclude<BodyField, "depthNeck" | "depthTail" | "soundholeDiameter" | "soundholePosition">,
    number
  >
>;

export type TraceFailure =
  /** No ink line at the marked tail end. */
  | "noOutline"
  /** The line was found on too few rows of either side. */
  | "incomplete"
  /** No upper bout, waist and lower bout in order. */
  | "noWaist"
  /** The two marks are too close together. */
  | "tooShort";

export interface TraceResult {
  readonly ok: true;
  readonly body: TracedBody;
  readonly curve: DesignCurve;
  /** The largest distance, in mm, between the traced profile and the fitted outline. */
  readonly gap: number;
  /** Whether both sides were traced, or one side of a half outline, mirrored. */
  readonly sides: "both" | "half";
  /** The traced half outline in plan coordinates (mm), from the neck end to the tail end. */
  readonly profile: readonly Point[];
}

export type Trace = TraceResult | { readonly ok: false; readonly reason: TraceFailure };

/** Rows across the centreline at which the profile is measured. */
export const TRACE_ROWS = 300;
/** The two marks must be at least this many pixels apart. */
export const TRACE_MIN_LENGTH = 100;

/** Ink: darker than the mean of its neighbourhood by 10 % of that mean, and at least 12 levels. */
export function inkMask(image: GrayImage): Uint8Array {
  const { width: w, height: h, data } = image;
  const radius = Math.max(4, Math.round(Math.max(w, h) / 80));
  // Integral image, one row and column of zeros in front.
  const sums = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += data[y * w + x] ?? 255;
      sums[(y + 1) * (w + 1) + x + 1] = (sums[y * (w + 1) + x + 1] ?? 0) + row;
    }
  }
  const ink = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(h, y + radius + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(w, x + radius + 1);
      const total =
        (sums[y1 * (w + 1) + x1] ?? 0) -
        (sums[y0 * (w + 1) + x1] ?? 0) -
        (sums[y1 * (w + 1) + x0] ?? 0) +
        (sums[y0 * (w + 1) + x0] ?? 0);
      const mean = total / ((x1 - x0) * (y1 - y0));
      const value = data[y * w + x] ?? 255;
      if (mean - value >= Math.max(12, 0.1 * mean)) ink[y * w + x] = 1;
    }
  }
  return ink;
}

/** Grows the mask by `radius` pixels in each direction (a square), closing small gaps. */
export function dilate(mask: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  const across = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let previous = -Infinity;
    const next = new Int32Array(w).fill(2 ** 30);
    let upcoming = 2 ** 30;
    for (let x = w - 1; x >= 0; x--) {
      if (mask[y * w + x]) upcoming = x;
      next[x] = upcoming;
    }
    for (let x = 0; x < w; x++) {
      if (mask[y * w + x]) previous = x;
      if (x - previous <= radius || (next[x] ?? 2 ** 30) - x <= radius) across[y * w + x] = 1;
    }
  }
  const out = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    let previous = -Infinity;
    const next = new Int32Array(h);
    let upcoming = 2 ** 30;
    for (let y = h - 1; y >= 0; y--) {
      if (across[y * w + x]) upcoming = y;
      next[y] = upcoming;
    }
    for (let y = 0; y < h; y++) {
      if (across[y * w + x]) previous = y;
      if (y - previous <= radius || (next[y] ?? 2 ** 30) - y <= radius) out[y * w + x] = 1;
    }
  }
  return out;
}

/** The nearest set pixel to `point` within `radius`, or null. */
function nearestSet(mask: Uint8Array, w: number, h: number, point: Point, radius: number) {
  const cx = Math.round(point[0]);
  const cy = Math.round(point[1]);
  let best: number | null = null;
  let bestDistance = Infinity;
  for (let y = Math.max(0, cy - radius); y <= Math.min(h - 1, cy + radius); y++) {
    for (let x = Math.max(0, cx - radius); x <= Math.min(w - 1, cx + radius); x++) {
      if (!mask[y * w + x]) continue;
      const distance = (x - cx) ** 2 + (y - cy) ** 2;
      if (distance < bestDistance && distance <= radius * radius) {
        bestDistance = distance;
        best = y * w + x;
      }
    }
  }
  return best;
}

/**
 * Marks with 1 every pixel of `mask` connected (8 neighbours) to one of `seeds` through
 * pixels where `inside(x, y)` holds.
 */
function component(
  mask: Uint8Array,
  w: number,
  h: number,
  seeds: readonly number[],
  inside: (x: number, y: number) => boolean,
): Uint8Array {
  const found = new Uint8Array(w * h);
  const stack: number[] = [];
  for (const seed of seeds) {
    if (!found[seed]) {
      found[seed] = 1;
      stack.push(seed);
    }
  }
  while (stack.length > 0) {
    const index = stack.pop() as number;
    const x = index % w;
    const y = (index - x) / w;
    for (let dy = -1; dy <= 1; dy++) {
      const ny = y + dy;
      if (ny < 0 || ny >= h) continue;
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        if (nx < 0 || nx >= w) continue;
        const neighbour = ny * w + nx;
        if (mask[neighbour] && !found[neighbour] && inside(nx, ny)) {
          found[neighbour] = 1;
          stack.push(neighbour);
        }
      }
    }
  }
  return found;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

interface Crossing {
  /** Distance from the scan's origin to the outer edge of the line, in px. */
  readonly outer: number;
  /** Width of the line along the scan, in px. */
  readonly run: number;
}

/** Ray angles, from the centreline towards the side, of the scans at the two ends. */
const RAY_ANGLES = Array.from({ length: 86 }, (_, i) => (i * Math.PI) / 180);
/** Where the rays start, as fractions of the body length from the neck end. */
const RAY_ORIGINS = { shoulder: 0.25, tail: 0.7 } as const;

/** Traced outline points before scaling: x across the centreline and y along it, in px. */
export type TracedPoints =
  | { ok: true; points: Point[]; length: number; sides: TraceResult["sides"] }
  | { ok: false; reason: TraceFailure };

/**
 * The points of the outline, one per row across the centreline and one per ray from two
 * points on it at the ends, or a failure.
 */
export function traceOutlinePoints(image: GrayImage, neck: Point, tail: Point): TracedPoints {
  const { width: w, height: h } = image;
  const length = Math.hypot(tail[0] - neck[0], tail[1] - neck[1]);
  if (length < TRACE_MIN_LENGTH) return { ok: false, reason: "tooShort" };
  const ink = dilate(inkMask(image), w, h, Math.max(1, Math.round(Math.max(w, h) / 500)));
  const reach = Math.max(6, Math.round(0.04 * length));
  const seeds = [nearestSet(ink, w, h, tail, reach), nearestSet(ink, w, h, neck, reach)];
  if (seeds[0] === null) return { ok: false, reason: "noOutline" };
  // u runs along the centreline from the neck end; n across it, to the right side as
  // seen on the photo with the neck at the top.
  const ux = (tail[0] - neck[0]) / length;
  const uy = (tail[1] - neck[1]) / length;
  const nx = -uy;
  const ny = ux;
  const line = component(
    ink,
    w,
    h,
    seeds.filter((seed): seed is number => seed !== null),
    // Only between the two ends: whatever the neck lines or the tail lead to is not the body.
    (x, y) => {
      const along = (x - neck[0]) * ux + (y - neck[1]) * uy;
      return along >= -0.02 * length && along <= 1.02 * length;
    },
  );

  const far = Math.round(0.6 * length);
  const margin = 0.01 * length;

  /** The outermost crossing of the line from (along, 0) in the direction (cos, sin) of (u, n). */
  const scan = (from: number, du: number, dn: number): Crossing | null => {
    let start = -1;
    let end = -1;
    let inRun = false;
    for (let k = 0; k <= far; k++) {
      const along = from + du * k;
      if (along < -margin || along > length + margin) break;
      const across = dn * k;
      const x = Math.round(neck[0] + ux * along + nx * across);
      const y = Math.round(neck[1] + uy * along + ny * across);
      const on = x >= 0 && y >= 0 && x < w && y < h && line[y * w + x] === 1;
      if (on && !inRun) start = k;
      if (on) end = k;
      inRun = on;
    }
    return end < 0 ? null : { outer: end, run: end - start + 1 };
  };

  type Scan = { from: number; du: number; dn: number; middle: boolean };
  const scans: Scan[] = [];
  for (let i = 0; i <= TRACE_ROWS; i++) {
    const along = (i / TRACE_ROWS) * length;
    scans.push({
      from: along,
      du: 0,
      dn: 1,
      middle: i >= TRACE_ROWS * 0.1 && i <= TRACE_ROWS * 0.9,
    });
  }
  for (const angle of RAY_ANGLES) {
    scans.push({
      from: RAY_ORIGINS.shoulder * length,
      du: -Math.cos(angle),
      dn: Math.sin(angle),
      middle: false,
    });
  }
  for (const angle of [...RAY_ANGLES].reverse()) {
    scans.push({
      from: RAY_ORIGINS.tail * length,
      du: Math.cos(angle),
      dn: Math.sin(angle),
      middle: false,
    });
  }
  const crossings = {
    right: scans.map((s) => scan(s.from, s.du, s.dn)),
    left: scans.map((s) => scan(s.from, s.du, -s.dn)),
  };

  // A crossing next to the centreline is a drawn centreline, not the outline.
  const real = (c: Crossing | null | undefined, s: Scan) =>
    c !== null && c !== undefined && c.outer * s.dn >= 0.05 * length;
  const coverage = (side: "right" | "left") => {
    let rows = 0;
    let hits = 0;
    scans.forEach((s, i) => {
      if (!s.middle) return;
      rows += 1;
      if (real(crossings[side][i], s)) hits += 1;
    });
    return hits / rows;
  };
  const right = coverage("right");
  const left = coverage("left");
  if (right < 0.8 && left < 0.8) return { ok: false, reason: "incomplete" };
  const sides: TraceResult["sides"] = right >= 0.8 && left >= 0.8 ? "both" : "half";
  const used =
    sides === "both" ? (["right", "left"] as const) : ([right >= 0.8 ? "right" : "left"] as const);

  // Half the line's own width, measured where it runs along the centreline, is taken off
  // its outer edge: the outline is the middle of the line.
  const runs: number[] = [];
  for (const side of used) {
    scans.forEach((s, i) => {
      const c = crossings[side][i];
      if (s.middle && c && real(c, s)) runs.push(c.run);
    });
  }
  const half = median(runs) / 2;

  const distances = scans.map((s, i) => {
    const values = used
      .map((side) => crossings[side][i])
      .filter((c): c is Crossing => c !== null && c !== undefined && real(c, s))
      .map((c) => Math.max(0, c.outer - half + 0.5));
    return values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : null;
  });
  // Rows and rays where the line was not found are left out; too many is a failure.
  const missing = distances.filter((d, i) => d === null && (scans[i] as Scan).middle).length;
  if (missing > 0.2 * TRACE_ROWS) return { ok: false, reason: "incomplete" };
  const smoothed = smoothRuns(distances);
  const points: Point[] = [[0, 0]];
  scans.forEach((s, i) => {
    const d = smoothed[i];
    // Near the ends a row runs almost along the line: the rays measure there instead.
    if (d === null || d === undefined || (s.du === 0 && !s.middle)) return;
    points.push([s.dn * d, s.from + s.du * d]);
  });
  points.push([0, length]);
  return { ok: true, points: orderPoints(points, length), length, sides };
}

/** A moving median over 5 neighbouring scans of the same kind, gaps kept. */
function smoothRuns(values: readonly (number | null)[]): (number | null)[] {
  return values.map((value, i) => {
    if (value === null) return null;
    const near = values.slice(Math.max(0, i - 2), i + 3).filter((v): v is number => v !== null);
    return near.length >= 3 ? median(near) : value;
  });
}

/** Orders points from the neck end to the tail end: by y, and outwards then inwards at the ends. */
function orderPoints(points: Point[], length: number): Point[] {
  return points
    .filter((p) => p[1] >= 0 && p[1] <= length)
    .sort((a, b) => a[1] - b[1] || (a[1] < length / 2 ? a[0] - b[0] : b[0] - a[0]));
}

/** The extreme of `profile` (max when `sign` is 1, min when -1) for y in [from, to]: [y, x]. */
function extreme(profile: readonly Point[], from: number, to: number, sign: 1 | -1): Point | null {
  let best: Point | null = null;
  for (const point of profile) {
    if (point[1] < from || point[1] > to) continue;
    if (!best || sign * point[0] > sign * best[0]) best = point;
  }
  if (!best) return null;
  // The middle of the rows within 0.25 mm of the extreme, next to it: a flat bout's centre.
  const near = profile.filter(
    (p) =>
      p[1] >= from &&
      p[1] <= to &&
      Math.abs(p[0] - (best as Point)[0]) <= 0.25 &&
      Math.abs(p[1] - (best as Point)[1]) <= 0.1 * (to - from),
  );
  const y = near.reduce((sum, p) => sum + p[1], 0) / near.length;
  return [best[0], y];
}

function distanceToPolyline(point: Point, line: readonly Point[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1] as Point;
    const b = line[i] as Point;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const lengthSquared = dx * dx + dy * dy;
    const t =
      lengthSquared === 0
        ? 0
        : Math.max(
            0,
            Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / lengthSquared),
          );
    const d = Math.hypot(point[0] - a[0] - t * dx, point[1] - a[1] - t * dy);
    if (d < best) best = d;
  }
  return best;
}

type SpanName = keyof DesignCurve;
const SPAN_NAMES: readonly SpanName[] = ["shoulder", "upperWaist", "lowerWaist", "tail"];

/** The best handle pair of one span, by least squares from `points` to the curve. */
function fitSpan(spanOf: (pair: HandlePair) => CubicSpan, points: readonly Point[]): HandlePair {
  const cost = (pair: HandlePair) => {
    const span = spanOf(pair);
    const line = Array.from({ length: 49 }, (_, k) => pointOnSpan(span, k / 48));
    let total = 0;
    for (const point of points) total += distanceToPolyline(point, line) ** 2;
    return total;
  };
  const values = (from: number, to: number, step: number) => {
    const list: number[] = [];
    for (let v = from; v <= to + 1e-9; v += step) {
      const r = Math.round(v * 100) / 100;
      if (r >= CURVE_LIMIT.min && r <= CURVE_LIMIT.max) list.push(r);
    }
    return list;
  };
  let best: HandlePair = [0.5, 0.5];
  let bestCost = Infinity;
  for (const a of values(CURVE_LIMIT.min, CURVE_LIMIT.max, 0.05)) {
    for (const b of values(CURVE_LIMIT.min, CURVE_LIMIT.max, 0.05)) {
      const c = cost([a, b]);
      if (c < bestCost) {
        bestCost = c;
        best = [a, b];
      }
    }
  }
  const [a0, b0] = best;
  for (const a of values(a0 - 0.04, a0 + 0.04, 0.01)) {
    for (const b of values(b0 - 0.04, b0 + 0.04, 0.01)) {
      const c = cost([a, b]);
      if (c < bestCost) {
        bestCost = c;
        best = [a, b];
      }
    }
  }
  return best;
}

const tenth = (value: number) => roundHalfAway(value, 1);

/**
 * Fits the outline model to the points of a traced half outline (mm, y from the neck end,
 * x from the centreline) of a body `bodyLength` mm long.
 */
export function fitOutline(profile: readonly Point[], bodyLength: number): Trace {
  const L = bodyLength;
  const lower = extreme(profile, 0.35 * L, 0.97 * L, 1);
  const waist = lower ? extreme(profile, 0.15 * L, lower[1], -1) : null;
  const upper = waist ? extreme(profile, 0.03 * L, waist[1], 1) : null;
  if (!lower || !waist || !upper) return { ok: false, reason: "noWaist" };
  const body: TracedBody = {
    bodyLength: tenth(L),
    upperBoutWidth: tenth(2 * upper[0]),
    waistWidth: tenth(2 * waist[0]),
    lowerBoutWidth: tenth(2 * lower[0]),
    upperBoutPosition: tenth(upper[1]),
    waistPosition: tenth(waist[1]),
    lowerBoutPosition: tenth(lower[1]),
  };
  if (
    body.waistWidth >= body.upperBoutWidth ||
    body.waistWidth >= body.lowerBoutWidth ||
    body.waistPosition - body.upperBoutPosition < POSITION_GAP ||
    body.lowerBoutPosition - body.waistPosition < POSITION_GAP ||
    body.upperBoutPosition < POSITION_GAP ||
    body.bodyLength - body.lowerBoutPosition < POSITION_GAP
  ) {
    return { ok: false, reason: "noWaist" };
  }

  const ends = [
    0,
    body.upperBoutPosition,
    body.waistPosition,
    body.lowerBoutPosition,
    body.bodyLength,
  ];
  const curve: Record<SpanName, HandlePair> = {
    shoulder: [0.5, 0.5],
    upperWaist: [0.5, 0.5],
    lowerWaist: [0.5, 0.5],
    tail: [0.5, 0.5],
  };
  SPAN_NAMES.forEach((name, index) => {
    const from = ends[index] as number;
    const to = ends[index + 1] as number;
    const points = profile.filter((p) => p[1] > from && p[1] < to);
    curve[name] = fitSpan(
      (pair) => outlineSpans({ ...body, curve: { ...curve, [name]: pair } })[index] as CubicSpan,
      points,
    );
  });

  const fitted = outlinePolyline(outlineSpans({ ...body, curve }), 1);
  let gap = 0;
  for (const point of profile) gap = Math.max(gap, distanceToPolyline(point, fitted));
  return { ok: true, body, curve, gap, sides: "both", profile };
}

/**
 * Traces the sketch in `image` between the neck end and the tail end the user marked
 * (pixels), scaled so that the body is `bodyLength` mm long.
 */
export function traceSketch(image: GrayImage, neck: Point, tail: Point, bodyLength: number): Trace {
  const traced = traceOutlinePoints(image, neck, tail);
  if (!traced.ok) return traced;
  const mm = bodyLength / traced.length;
  const fit = fitOutline(
    traced.points.map(([x, y]) => [x * mm, y * mm]),
    bodyLength,
  );
  return fit.ok ? { ...fit, sides: traced.sides } : fit;
}
