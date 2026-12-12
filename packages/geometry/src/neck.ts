import {
  BRIDGE_FRONT_OFFSET,
  BRIDGE_SIZE,
  FRETBOARD_EXTENSION,
  HEADSTOCK_FLARE,
} from "./shapes.ts";
import type { Design, Point } from "./types.ts";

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

/**
 * The paddle headstock as a closed polygon, clockwise from the nut's left end: nut
 * width at the nut, widening in straight lines to the headstock width 25 mm above it,
 * then straight to a square end at the headstock length.
 */
export function headstock(
  design: Pick<
    Design,
    "scaleLength" | "bodyJoinFret" | "nutWidth" | "headstockLength" | "headstockWidth"
  >,
): readonly Point[] {
  const nutY = nutPosition(design);
  const halfNut = design.nutWidth / 2;
  const half = design.headstockWidth / 2;
  const flareY = nutY - HEADSTOCK_FLARE;
  const endY = nutY - design.headstockLength;
  return [
    [-halfNut, nutY],
    [-half, flareY],
    [-half, endY],
    [half, endY],
    [half, flareY],
    [halfNut, nutY],
  ];
}
