import type { FieldLimit } from "./limits.ts";
import type { Point } from "./types.ts";

/**
 * The rosette and pickguard of a design, from a part's photo (spec: design-trim). The marks
 * are in the photo's own pixels, x to the right and y down, with the size of the photo they
 * were made on. The same rules are checked by `part_motif_is_valid` in the database; a test
 * compares the two.
 */

/** The trim slots of a design; each slot's name is its parts category. */
export const TRIM_SLOTS = ["rosette", "pickguard"] as const;
export type TrimSlot = (typeof TRIM_SLOTS)[number];

/** A rosette's outer diameter, in mm. */
export const ROSETTE_DIAMETER: FieldLimit = { min: 40, max: 250 };
/** A pickguard's length, its largest extent, in mm. */
export const PICKGUARD_LENGTH: FieldLimit = { min: 30, max: 400 };
/** The pickguard's offsets from its default place, in mm. */
export const PICKGUARD_OFFSET: FieldLimit = { min: -150, max: 150 };
/** The pickguard's rotation, in degrees, counterclockwise from the front. */
export const PICKGUARD_ROTATION: FieldLimit = { min: -180, max: 180 };
/** The points of a pickguard outline. */
export const OUTLINE_POINTS: FieldLimit = { min: 3, max: 200, integer: true };
/** The largest photo side the marks may refer to, in pixels. */
export const MOTIF_PHOTO_MAX = 20000;
/** How far, as a share of the photo's side, a rosette's outer circle may pass its edge. */
export const ROSETTE_EDGE_SLACK = 0.05;
/** The samples of the smoothed outline between two clicked points. */
export const OUTLINE_SMOOTHING = 8;

/**
 * The side of the photo the guitar's neck points to. A photo is turned so that this side
 * faces the neck on the model; the photo is never mirrored.
 */
export const NECK_SIDES = ["top", "right", "bottom", "left"] as const;
export type NeckSide = (typeof NECK_SIDES)[number];

/**
 * An offset on a photo (x to the right, y down) as an offset on the top seen from the
 * front (x to the treble side, y to the tail), for a photo whose neck is on `neck`.
 */
export function photoToTop(neck: NeckSide, dx: number, dy: number): Point {
  switch (neck) {
    case "right":
      return [dy, 0 - dx];
    case "bottom":
      return [0 - dx, 0 - dy];
    case "left":
      return [0 - dy, dx];
    default:
      return [dx, dy];
  }
}

/** The turn that brings the photo's neck side to the top, in degrees clockwise on screen. */
export function neckTurn(neck: NeckSide): number {
  return { top: 0, right: -90, bottom: 180, left: 90 }[neck];
}

export interface RosetteMotif {
  readonly kind: "rosette";
  readonly photo: string;
  readonly size: Point;
  /** The side of the photo the neck points to. */
  readonly neck: NeckSide;
  readonly centre: Point;
  /** The inner and outer radii, in pixels. */
  readonly inner: number;
  readonly outer: number;
  /** The outer diameter, in mm. */
  readonly diameter: number;
}

export interface PickguardMotif {
  readonly kind: "pickguard";
  readonly photo: string;
  readonly size: Point;
  /** The side of the photo the neck points to. */
  readonly neck: NeckSide;
  readonly outline: readonly Point[];
  /** The largest distance across the pickguard, in mm. */
  readonly length: number;
}

export type Motif = RosetteMotif | PickguardMotif;

/** The pickguard's place relative to the default pickguard. */
export interface PickguardPosition {
  /** Towards the treble side, in mm. */
  readonly across: number;
  /** Towards the neck, in mm. */
  readonly along: number;
  /** Counterclockwise as seen from the front, in degrees. */
  readonly rotation: number;
}

export const PICKGUARD_HOME: PickguardPosition = { across: 0, along: 0, rotation: 0 };

function within(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

function pointOn(value: unknown, width: number, height: number): value is Point {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    within(value[0], 0, width) &&
    within(value[1], 0, height)
  );
}

/**
 * The marks of a part of `category` with `photos`, or null when they do not hold (Motif
 * Storage Rules). The same checks as the database's.
 */
export function readMotif(
  category: string,
  photos: readonly string[],
  value: unknown,
): Motif | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const m = value as Record<string, unknown>;
  const keys = Object.keys(m).length;
  if (m.kind !== category || typeof m.photo !== "string" || !photos.includes(m.photo)) return null;
  const size = m.size;
  if (
    !Array.isArray(size) ||
    size.length !== 2 ||
    !within(size[0], 1, MOTIF_PHOTO_MAX) ||
    !within(size[1], 1, MOTIF_PHOTO_MAX)
  ) {
    return null;
  }
  const [width, height] = size as [number, number];
  // The neck side is optional: marks stored without it have the neck at the top.
  const hasNeck = "neck" in m;
  if (hasNeck && !NECK_SIDES.includes(m.neck as NeckSide)) return null;
  const neck = hasNeck ? (m.neck as NeckSide) : "top";
  const extra = hasNeck ? 1 : 0;

  if (m.kind === "rosette") {
    const { centre, inner, outer, diameter } = m;
    if (
      keys !== 7 + extra ||
      !pointOn(centre, width, height) ||
      !within(inner, 0, MOTIF_PHOTO_MAX) ||
      !within(outer, 0, MOTIF_PHOTO_MAX) ||
      !within(diameter, ROSETTE_DIAMETER.min, ROSETTE_DIAMETER.max) ||
      !(inner > 0 && inner < outer)
    ) {
      return null;
    }
    const [cx, cy] = centre;
    const slack = ROSETTE_EDGE_SLACK;
    if (
      cx - outer < -slack * width ||
      cx + outer > (1 + slack) * width ||
      cy - outer < -slack * height ||
      cy + outer > (1 + slack) * height
    ) {
      return null;
    }
    return {
      kind: "rosette",
      photo: m.photo,
      size: [width, height],
      neck,
      centre: [cx, cy],
      inner,
      outer,
      diameter,
    };
  }

  if (m.kind === "pickguard") {
    const { outline, length } = m;
    if (
      keys !== 5 + extra ||
      !Array.isArray(outline) ||
      outline.length < OUTLINE_POINTS.min ||
      outline.length > OUTLINE_POINTS.max ||
      !outline.every((p) => pointOn(p, width, height)) ||
      new Set(outline.map((p: Point) => `${p[0]},${p[1]}`)).size < 3 ||
      !within(length, PICKGUARD_LENGTH.min, PICKGUARD_LENGTH.max)
    ) {
      return null;
    }
    return {
      kind: "pickguard",
      photo: m.photo,
      size: [width, height],
      neck,
      outline: (outline as Point[]).map(([x, y]): Point => [x, y]),
      length,
    };
  }
  return null;
}

/** The rosette's scale, in mm per pixel. */
export function rosetteScale(motif: RosetteMotif): number {
  return motif.diameter / (2 * motif.outer);
}

/**
 * The rosette's ring on the model, in mm from the sound hole's centre: the marked inner
 * edge at the rosette's scale, or the sound hole's edge when that is larger, to half the
 * outer diameter (Rosette on the Model).
 */
export function rosetteRing(
  motif: RosetteMotif,
  soundholeRadius: number,
): { readonly inner: number; readonly outer: number } {
  const outer = motif.diameter / 2;
  const inner = Math.min(outer, Math.max(motif.inner * rosetteScale(motif), soundholeRadius));
  return { inner, outer };
}

/** The outline without points that repeat the one before them, the last against the first. */
function distinctPoints(points: readonly Point[]): Point[] {
  const kept: Point[] = [];
  for (const p of points) {
    const last = kept[kept.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) kept.push(p);
  }
  while (kept.length > 1) {
    const first = kept[0] as Point;
    const last = kept[kept.length - 1] as Point;
    if (first[0] !== last[0] || first[1] !== last[1]) break;
    kept.pop();
  }
  return kept;
}

/**
 * The clicked outline smoothed by a closed centripetal Catmull-Rom spline, which passes
 * through every point and does not loop between close ones: `samples` points per click,
 * the clicked points among them.
 */
export function smoothOutline(points: readonly Point[], samples = OUTLINE_SMOOTHING): Point[] {
  const p = distinctPoints(points);
  const n = p.length;
  if (n < 3) return p;
  const at = (i: number) => p[((i % n) + n) % n] as Point;
  const knot = (a: Point, b: Point) => Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1]));
  const lerp = (a: Point, b: Point, ta: number, tb: number, t: number): Point => {
    const k = (t - ta) / (tb - ta);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const t0 = 0;
    const t1 = t0 + knot(p0, p1);
    const t2 = t1 + knot(p1, p2);
    const t3 = t2 + knot(p2, p3);
    for (let k = 0; k < samples; k++) {
      const t = t1 + ((t2 - t1) * k) / samples;
      const a1 = lerp(p0, p1, t0, t1, t);
      const a2 = lerp(p1, p2, t1, t2, t);
      const a3 = lerp(p2, p3, t2, t3, t);
      const b1 = lerp(a1, a2, t0, t2, t);
      const b2 = lerp(a2, a3, t1, t3, t);
      out.push(k === 0 ? [p1[0], p1[1]] : lerp(b1, b2, t1, t2, t));
    }
  }
  return out;
}

/** The largest distance between two points. */
export function largestExtent(points: readonly Point[]): number {
  let best = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i] as Point;
    for (let j = i + 1; j < points.length; j++) {
      const b = points[j] as Point;
      best = Math.max(best, Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
  }
  return best;
}

/** The area centroid of a closed polygon, or the mean of its points when it has no area. */
export function polygonCentroid(points: readonly Point[]): Point {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < points.length; i++) {
    const [x0, y0] = points[i] as Point;
    const [x1, y1] = points[(i + 1) % points.length] as Point;
    const cross = x0 * y1 - x1 * y0;
    area += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  if (Math.abs(area) > 1e-9) return [cx / (3 * area), cy / (3 * area)];
  const n = Math.max(1, points.length);
  return [points.reduce((s, p) => s + p[0], 0) / n, points.reduce((s, p) => s + p[1], 0) / n];
}

/** The placed pickguard: its outline in mm on the top, and each point's place on the photo. */
export interface PlacedPickguard {
  readonly outline: readonly Point[];
  /** u to the right and v up, from 0 to 1 over the photo. */
  readonly uv: readonly Point[];
}

/**
 * Places a traced pickguard on the top (Pickguard on the Model): the smoothed outline at
 * the scale of its length, centred on `home` (the default pickguard's centroid), turned by
 * the rotation and moved by the offsets. At rotation 0 the photo's neck side is towards the
 * neck (−y); a photo with the neck at its top has its right towards the treble side (+x).
 */
export function placePickguard(
  motif: PickguardMotif,
  position: PickguardPosition,
  home: Point,
): PlacedPickguard {
  const smooth = smoothOutline(motif.outline);
  const extent = largestExtent(smooth);
  const scale = extent > 0 ? motif.length / extent : 0;
  const [pcx, pcy] = polygonCentroid(smooth);
  const a = (position.rotation * Math.PI) / 180;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const ox = home[0] + position.across;
  const oy = home[1] - position.along;
  const [w, h] = motif.size;
  return {
    outline: smooth.map(([px, py]): Point => {
      const [tx, ty] = photoToTop(motif.neck, px - pcx, py - pcy);
      const x = tx * scale;
      const y = ty * scale;
      return [ox + x * cos + y * sin, oy - x * sin + y * cos];
    }),
    uv: smooth.map(([px, py]): Point => [px / w, 1 - py / h]),
  };
}
