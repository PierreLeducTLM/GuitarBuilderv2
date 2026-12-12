import {
  BRIDGE_CORNER,
  BRIDGE_DEFAULT,
  BRIDGE_FRONT_OFFSET,
  BRIDGE_SIZE,
  CROWN_RISE,
  FRETBOARD_EXTENSION,
  HEADSTOCK_FLARE,
  PYRAMID_LENGTH,
  TAPER_START,
} from "./shapes.ts";
import {
  type BridgeShape,
  type Design,
  HEADSTOCK_OUTLINE_MAX,
  type HeadstockShape,
  type Point,
} from "./types.ts";

/** Distance from the nut to fret n, in mm: d(n) = S − S / 2^(n/12) (spec: Fret Positions). */
export function fretDistance(scale: number, n: number): number {
  return scale - scale / 2 ** (n / 12);
}

/** Where the scale line crosses the centreline, from the body's neck end: P = S / 2^(J/12). */
export function scaleLinePosition(scale: number, joinFret: number): number {
  return scale / 2 ** (joinFret / 12);
}

/** The nut's y in plan coordinates: d(J) above the body's neck end. */
export function nutPosition(design: Pick<Design, "scaleLength" | "bodyJoinFret">): number {
  return -fretDistance(design.scaleLength, design.bodyJoinFret);
}

export interface Segment {
  readonly from: Point;
  readonly to: Point;
}

/** The saddle line, from its bass end (left, x < 0) to its treble end (spec: Saddle Position). */
export function saddleLine(
  design: Pick<
    Design,
    "scaleLength" | "bodyJoinFret" | "saddleSpacing" | "compBass" | "compTreble"
  >,
): Segment {
  const p = scaleLinePosition(design.scaleLength, design.bodyJoinFret);
  const half = design.saddleSpacing / 2;
  return { from: [-half, p + design.compBass], to: [half, p + design.compTreble] };
}

export interface Fret {
  readonly n: number;
  /** Distance from the nut, mm. */
  readonly fromNut: number;
  /** Distance from the previous fret (the nut for fret 1), mm. */
  readonly fromPrevious: number;
  /** y in plan coordinates. */
  readonly y: number;
  /** Half the fretboard width at this fret. */
  readonly halfWidth: number;
}

export interface Fretboard {
  /** Nut left, nut right, end right, end left. */
  readonly corners: readonly [Point, Point, Point, Point];
  /** Distance of the fretboard end from the body's neck end (positive towards the tail). */
  readonly endPosition: number;
  /** Width where the fretboard crosses the body's neck end. */
  readonly widthAtNeckEnd: number;
  readonly frets: readonly Fret[];
}

type NeckDesign = Pick<
  Design,
  "guitarType" | "scaleLength" | "bodyJoinFret" | "fretCount" | "nutWidth" | "fretboardWidth12"
>;

/** Fretboard width at distance d from the nut: w(d) = n + (w12 − n) × d / (S/2). */
export function fretboardWidthAt(design: NeckDesign, fromNut: number): number {
  return (
    design.nutWidth +
    ((design.fretboardWidth12 - design.nutWidth) * fromNut) / (design.scaleLength / 2)
  );
}

/** The fretboard and its frets (spec: Fretboard Geometry, Fret Positions). */
export function fretboard(design: NeckDesign): Fretboard {
  const nutY = nutPosition(design);
  const endFromNut =
    fretDistance(design.scaleLength, design.fretCount) + FRETBOARD_EXTENSION[design.guitarType];
  const halfNut = design.nutWidth / 2;
  const halfEnd = fretboardWidthAt(design, endFromNut) / 2;
  const frets: Fret[] = [];
  let previous = 0;
  for (let n = 1; n <= design.fretCount; n++) {
    const fromNut = fretDistance(design.scaleLength, n);
    frets.push({
      n,
      fromNut,
      fromPrevious: fromNut - previous,
      y: nutY + fromNut,
      halfWidth: fretboardWidthAt(design, fromNut) / 2,
    });
    previous = fromNut;
  }
  const endY = nutY + endFromNut;
  return {
    corners: [
      [-halfNut, nutY],
      [halfNut, nutY],
      [halfEnd, endY],
      [-halfEnd, endY],
    ],
    endPosition: endY,
    widthAtNeckEnd: fretboardWidthAt(design, -nutY),
    frets,
  };
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The generic bridge: front edge 10 mm nearer the neck than the scale line, centred. */
export function bridgeRect(
  design: Pick<Design, "guitarType" | "scaleLength" | "bodyJoinFret">,
): Rect {
  const { width, depth } = BRIDGE_SIZE[design.guitarType];
  const front = scaleLinePosition(design.scaleLength, design.bodyJoinFret) - BRIDGE_FRONT_OFFSET;
  return { x: -width / 2, y: front, width, height: depth };
}

type HeadstockDesign = Pick<
  Design,
  | "scaleLength"
  | "bodyJoinFret"
  | "nutWidth"
  | "headstockLength"
  | "headstockWidth"
  | "headstockShape"
  | "headstockOutline"
>;

/** The design's headstock shape: paddle unless another is set, and never traced without a profile. */
export function headstockShapeOf(
  design: Pick<Design, "headstockShape" | "headstockOutline">,
): HeadstockShape {
  const shape = design.headstockShape ?? "paddle";
  if (shape === "traced" && !headstockOutlineIsValid(design.headstockOutline)) return "paddle";
  return shape;
}

/** The design's bridge shape: the guitar type's default unless another is set. */
export function bridgeShapeOf(design: Pick<Design, "guitarType" | "bridgeShape">): BridgeShape {
  return design.bridgeShape ?? BRIDGE_DEFAULT[design.guitarType];
}

/**
 * A traced headstock outline holds 2 to 64 points [x, u], each coordinate a finite number
 * from 0 to 1 (spec: Headstock Shapes).
 */
export function headstockOutlineIsValid(outline: unknown): outline is readonly Point[] {
  return (
    Array.isArray(outline) &&
    outline.length >= 2 &&
    outline.length <= HEADSTOCK_OUTLINE_MAX &&
    outline.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1),
    )
  );
}

/** Points of the crown's arc, from the left corner to the right, without the corners. */
const CROWN_STEPS = 16;

/**
 * One side of the headstock (x ≤ 0), from the nut to the centreline or the end's
 * corner, as [x, u] with u the distance from the nut. The other side mirrors it.
 */
function headstockSide(design: HeadstockDesign): Point[] {
  const halfNut = design.nutWidth / 2;
  const half = design.headstockWidth / 2;
  const length = design.headstockLength;
  switch (headstockShapeOf(design)) {
    case "tapered":
      return [
        [-halfNut, 0],
        [-Math.max(halfNut, TAPER_START * half), HEADSTOCK_FLARE],
        [-half, length],
      ];
    case "crowned": {
      // A circular arc through both corners, CROWN_RISE below the centre of the end.
      const radius = (half * half + CROWN_RISE * CROWN_RISE) / (2 * CROWN_RISE);
      const reach = Math.asin(half / radius);
      const arc: Point[] = [];
      for (let i = 1; i < CROWN_STEPS / 2; i++) {
        const angle = reach * (1 - (2 * i) / CROWN_STEPS);
        arc.push([-radius * Math.sin(angle), length - radius + radius * Math.cos(angle)]);
      }
      return [
        [-halfNut, 0],
        [-half, HEADSTOCK_FLARE],
        [-half, length - CROWN_RISE],
        ...arc,
        [0, length],
      ];
    }
    case "traced": {
      const outline = design.headstockOutline as readonly Point[];
      return [[-halfNut, 0], ...outline.map(([x, u]): Point => [0 - x * half, u * length])];
    }
    default:
      return [
        [-halfNut, 0],
        [-half, HEADSTOCK_FLARE],
        [-half, length],
      ];
  }
}

/**
 * The headstock as a closed polygon in plan coordinates, clockwise from the nut's left
 * end (spec: Headstock Shapes). The paddle is nut width at the nut, widening in straight
 * lines to the headstock width 25 mm above it, then straight to a square end at the
 * headstock length; the others are described in the spec.
 */
export function headstock(design: HeadstockDesign): readonly Point[] {
  const nutY = nutPosition(design);
  const side = headstockSide(design);
  const left = side.map(([x, u]): Point => [x, nutY - u]);
  // A side that ends on the centreline shares that point with the other side.
  const last = side[side.length - 1] as Point;
  const mirrored = last[0] === 0 ? side.slice(0, -1) : side;
  const right = [...mirrored].reverse().map(([x, u]): Point => [0 - x, nutY - u]);
  return [...left, ...right];
}

/** Half the headstock's width at distance u from the nut: its widest there (0 beyond its ends). */
export function headstockHalfWidth(design: HeadstockDesign, u: number): number {
  const side = headstockSide(design);
  let best = 0;
  for (let i = 1; i < side.length; i++) {
    const [x0, u0] = side[i - 1] as Point;
    const [x1, u1] = side[i] as Point;
    if (u < Math.min(u0, u1) || u > Math.max(u0, u1)) continue;
    const x = u1 === u0 ? Math.min(x0, x1) : x0 + ((x1 - x0) * (u - u0)) / (u1 - u0);
    best = Math.max(best, -x);
  }
  return best;
}

/**
 * Lines drawn across a bridge of the given shape in the plan: the ridges of a pyramid
 * bridge's two pyramids, PYRAMID_LENGTH from each end.
 */
export function bridgeLines(
  design: Pick<Design, "guitarType" | "scaleLength" | "bodyJoinFret" | "bridgeShape">,
): readonly Segment[] {
  if (bridgeShapeOf(design) !== "pyramid") return [];
  const r = bridgeRect(design);
  return [r.x + PYRAMID_LENGTH, r.x + r.width - PYRAMID_LENGTH].map((x) => ({
    from: [x, r.y] as Point,
    to: [x, r.y + r.height] as Point,
  }));
}

/** The corner radius of the bridge's footprint, mm: a belly bridge is rounder. */
export function bridgeCornerRadius(design: Pick<Design, "guitarType" | "bridgeShape">): number {
  return BRIDGE_CORNER[bridgeShapeOf(design)];
}
