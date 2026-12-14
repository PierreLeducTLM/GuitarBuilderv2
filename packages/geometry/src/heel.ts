import type { HeelStyle } from "./neck-details.ts";
import type { Point } from "./types.ts";

type Vec3 = readonly [number, number, number];

/**
 * The heel's shape (spec: neck-details, Heel on the Model; design: The heel is a sweep along
 * its profile). Seen from the side, the neck's back leaves the shaft in a concave quarter
 * circle and drops in a straight face to the cap. Each section of the heel lies across that
 * profile; the styles differ in plan.
 */

/** The fillet's radius, as a share of the heel's length. */
export const HEEL_FILLET_SHARE = 0.55;

/** The power of the neck's rounded section: z = −depth × sin^p across the neck. */
export const NECK_SECTION_POWER = 0.85;
/** The power of a flat-backed section, where a volute meets the headstock's back. */
export const FLAT_SECTION_POWER = 0.15;

/** The section's power for a flatness from 0 (the neck's rounded section) to 1 (flat-backed). */
export const sectionPower = (flat: number) =>
  NECK_SECTION_POWER + (FLAT_SECTION_POWER - NECK_SECTION_POWER) * flat;

/**
 * Each style's face, in plan at the cap: how far its edges sit back from the centre (mm),
 * how much narrower it is at the cap, and how far its foot flares out on each side (mm).
 */
export const HEEL_FACE: Readonly<
  Record<HeelStyle, { readonly depth: number; readonly narrow: number; readonly flare: number }>
> = {
  rounded: { depth: 12, narrow: 0.12, flare: 0 },
  pointed: { depth: 14, narrow: 0.35, flare: 0 },
  square: { depth: 9, narrow: 0, flare: 6 },
};

/** A square heel's foot flares over this height above the cap (mm). */
export const HEEL_FLARE_HEIGHT = 18;

const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The fillet's radius and the foot, the cap's length along the neck, for a heel `length`
 * long that drops `drop` from the shaft's back to the cap.
 */
export function heelFillet(length: number, drop: number): { radius: number; foot: number } {
  const radius = clamp(HEEL_FILLET_SHARE * length, 0, Math.max(0, drop));
  return { radius, foot: length - radius };
}

/**
 * How far the shaft's rounded section sits back from its centre at `c` = x / half-width:
 * 0 at the centre, `depth` at the edges.
 */
export function shaftSetBack(depth: number, c: number): number {
  const s = Math.sqrt(Math.max(0, 1 - c * c));
  return depth * (1 - s ** NECK_SECTION_POWER);
}

/** How far the style's face sits back from its centre at `c` = x / half-width, in plan. */
export function faceSetBack(style: HeelStyle, halfWidth: number, c: number): number {
  const { depth } = HEEL_FACE[style];
  if (style === "rounded") return shaftSetBack(depth, c);
  if (style === "pointed") return depth * Math.abs(c);
  // Square: flat, with rounded corners of radius `depth`.
  const u = Math.abs(c) * halfWidth - (halfWidth - depth);
  return u > 0 ? depth - Math.sqrt(Math.max(0, depth * depth - u * u)) : 0;
}

export interface HeelInput {
  readonly style: HeelStyle;
  /** From where the heel leaves the shaft to the body's neck end (mm). */
  readonly length: number;
  /** The shaft's depth below the top's plane where the heel starts. */
  readonly shaftDepth: number;
  /** The cap's depth below the top's plane. */
  readonly capDepth: number;
  /** The neck's half-width at y. */
  readonly halfWidth: (y: number) => number;
  /** Points across a section, less one. */
  readonly segments: number;
}

export interface HeelSurface {
  /** Where the heel leaves the shaft: y = −length. */
  readonly start: number;
  readonly radius: number;
  readonly foot: number;
  readonly capDepth: number;
  /**
   * The sections, from the shaft to the cap, each from the treble edge (x > 0) through the
   * back to the bass edge. The first is the shaft's section at the heel's start.
   */
  readonly rows: readonly (readonly Vec3[])[];
  /**
   * The treble side's flat panel: per section, its edge and the same height at the body's
   * neck end. The bass side's is the same with x negated.
   */
  readonly side: readonly (readonly [Vec3, Vec3])[];
  /** The cap's outline in plan (x, y), at z = −capDepth. */
  readonly cap: readonly Point[];
  /** The heel's end against the body (x, z), at y = 0. */
  readonly end: readonly Point[];
}

/** The heel's surface for a style and sizes (Heel on the Model). */
export function heelSurface(input: HeelInput): HeelSurface {
  const { style, length, shaftDepth: d0, capDepth, segments: K } = input;
  const { radius: R, foot } = heelFillet(length, capDepth - d0);
  const face = HEEL_FACE[style];
  const arcLength = (Math.PI * R) / 2;
  const faceLength = Math.max(0, capDepth - d0 - R);
  const total = arcLength + faceLength || 1;

  // The profile: points [y, z], inward normals, the blend from the shaft's section to the
  // face's, and the share of the profile done.
  const profile: { p: Point; n: Point; t: number; q: number }[] = [];
  const arcSteps = Math.max(2, Math.ceil(R / 1.5));
  for (let j = 0; j <= arcSteps; j++) {
    const k = j / arcSteps;
    const phi = (Math.PI / 2) * k;
    profile.push({
      p: [-length + R * Math.sin(phi), -(d0 + R) + R * Math.cos(phi)],
      n: [Math.sin(phi), Math.cos(phi)],
      t: smooth(k),
      q: (arcLength * k) / total,
    });
  }
  const faceSteps = Math.ceil(faceLength / 3);
  for (let j = 1; j <= faceSteps; j++) {
    const k = j / faceSteps;
    profile.push({
      p: [-foot, -(d0 + R) - faceLength * k],
      n: [1, 0],
      t: 1,
      q: (arcLength + faceLength * k) / total,
    });
  }

  const rows: Vec3[][] = [];
  const side: [Vec3, Vec3][] = [];
  const widths: number[] = [];
  for (const { p, n, t, q } of profile) {
    const above = p[1] + capDepth;
    const flare = face.flare * Math.max(0, 1 - above / HEEL_FLARE_HEIGHT) ** 2;
    const w = input.halfWidth(p[0]) * (1 - face.narrow * q) + flare;
    widths.push(w);
    const row = Array.from({ length: K + 1 }, (_, k): Vec3 => {
      const c = Math.cos((Math.PI * k) / K);
      const e = shaftSetBack(d0, c) * (1 - t) + faceSetBack(style, w, c) * t;
      return [w * c, Math.min(0, p[0] + n[0] * e), p[1] + n[1] * e];
    });
    rows.push(row);
    const edge = row[0] as Vec3;
    side.push([edge, [edge[0], 0, edge[2]]]);
  }

  const last = rows[rows.length - 1] as Vec3[];
  const lastWidth = widths[widths.length - 1] as number;
  const cap: Point[] = [...last.map(([x, y]): Point => [x, y]), [-lastWidth, 0], [lastWidth, 0]];
  const treble = side.map(([, [x, , z]]): Point => [x, z]);
  const end: Point[] = [...treble, ...treble.map(([x, z]): Point => [-x, z]).reverse()];
  return { start: -length, radius: R, foot, capDepth, rows, side, cap, end };
}
