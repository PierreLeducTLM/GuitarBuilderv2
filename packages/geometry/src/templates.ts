import {
  bridgeCornerRadius,
  bridgeLines,
  bridgeOutline,
  bridgeRect,
  fretboard,
  headstock,
  nutPosition,
  type Rect,
  type Segment,
  saddleLine,
} from "./neck.ts";
import { outlinePath } from "./outline.ts";
import type { Design, Point } from "./types.ts";

/** The paper sizes the outputs print on, portrait, in mm (spec: design-outputs). */
export const PAPER_SIZES = {
  a4: { width: 210, height: 297 },
  letter: { width: 215.9, height: 279.4 },
} as const;
export type Paper = keyof typeof PAPER_SIZES;
export const PAPERS: readonly Paper[] = ["a4", "letter"];

/** The blank edge of every printed sheet, mm. */
export const SHEET_MARGIN = 10;
/** How much neighbouring template pages overlap, mm. */
export const TILE_OVERLAP = 10;
/** The room left around a template's drawing, mm. */
export const TEMPLATE_PAD = 10;
/** The length of the calibration bar, mm. */
export const CALIBRATION_LENGTH = 100;

/** A rectangle in drawing coordinates, mm: its top-left corner and size. */
export type Box = Rect;

export interface Tile {
  /** 0-based column and row; pages are numbered row by row from the top left. */
  readonly column: number;
  readonly row: number;
  /** Column letter and row number, as "A1". */
  readonly label: string;
  /** The part of the drawing this page prints: its printable area in drawing coordinates. */
  readonly area: Box;
}

export interface Tiling {
  readonly orientation: "portrait" | "landscape";
  /** The sheet's size in this orientation, mm. */
  readonly sheet: { readonly width: number; readonly height: number };
  readonly columns: number;
  readonly rows: number;
  readonly tiles: readonly Tile[];
  /** Registration crosses, in drawing coordinates; each one prints on every page it falls on. */
  readonly marks: readonly Point[];
}

/** Letters for the columns: A, B, …, Z, AA, AB, … */
export function columnLetter(column: number): string {
  let n = column;
  let letters = "";
  do {
    letters = String.fromCharCode(65 + (n % 26)) + letters;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return letters;
}

/** Below this, a length is taken as zero: guards against rounding in the page count. */
const EPSILON = 1e-9;

/** How many pages of printable length `area`, overlapping by TILE_OVERLAP, cover `length`. */
function pagesAcross(length: number, area: number): number {
  return Math.max(1, Math.ceil((length - TILE_OVERLAP) / (area - TILE_OVERLAP) - EPSILON));
}

function tileIn(
  box: Box,
  sheet: { width: number; height: number },
  orientation: Tiling["orientation"],
): Tiling {
  const areaW = sheet.width - 2 * SHEET_MARGIN;
  const areaH = sheet.height - 2 * SHEET_MARGIN;
  const stepW = areaW - TILE_OVERLAP;
  const stepH = areaH - TILE_OVERLAP;
  const columns = pagesAcross(box.width, areaW);
  const rows = pagesAcross(box.height, areaH);
  // The pages are centred on the drawing.
  const x0 = box.x - (columns * stepW + TILE_OVERLAP - box.width) / 2;
  const y0 = box.y - (rows * stepH + TILE_OVERLAP - box.height) / 2;
  const tiles: Tile[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      tiles.push({
        column,
        row,
        label: `${columnLetter(column)}${row + 1}`,
        area: { x: x0 + column * stepW, y: y0 + row * stepH, width: areaW, height: areaH },
      });
    }
  }
  // A cross in the middle of each overlap: at the centre of each page row (or column)
  // along the overlap, and where two overlaps meet.
  const midX = Array.from(
    { length: columns - 1 },
    (_, c) => x0 + (c + 1) * stepW + TILE_OVERLAP / 2,
  );
  const midY = Array.from({ length: rows - 1 }, (_, r) => y0 + (r + 1) * stepH + TILE_OVERLAP / 2);
  const centreX = Array.from({ length: columns }, (_, c) => x0 + c * stepW + areaW / 2);
  const centreY = Array.from({ length: rows }, (_, r) => y0 + r * stepH + areaH / 2);
  const marks: Point[] = [];
  for (const y of centreY) for (const x of midX) marks.push([x, y]);
  for (const y of midY) for (const x of centreX) marks.push([x, y]);
  for (const y of midY) for (const x of midX) marks.push([x, y]);
  return { orientation, sheet, columns, rows, tiles, marks };
}

/**
 * Splits a drawing into pages of the paper at 1:1, with a 10 mm blank edge and 10 mm of
 * overlap, in the orientation needing fewer pages (portrait on a tie).
 */
export function tileSheets(box: Box, paper: Paper): Tiling {
  const size = PAPER_SIZES[paper];
  const portrait = tileIn(box, size, "portrait");
  const landscape = tileIn(box, { width: size.height, height: size.width }, "landscape");
  return landscape.tiles.length < portrait.tiles.length ? landscape : portrait;
}

/** Whether a registration cross (with its arm length) is inside a page's printable area. */
export function markOnTile(mark: Point, tile: Tile, arm: number): boolean {
  const { x, y, width, height } = tile.area;
  return (
    mark[0] - arm >= x - EPSILON &&
    mark[0] + arm <= x + width + EPSILON &&
    mark[1] - arm >= y - EPSILON &&
    mark[1] + arm <= y + height + EPSILON
  );
}

export interface Station {
  readonly which: "upperBoutWidth" | "waistWidth" | "lowerBoutWidth";
  readonly value: number;
  readonly line: Segment;
}

/** The body template: the outline at 1:1 with what is marked on the top. */
export interface BodyTemplate {
  /** A half template holds the treble side (x ≥ 0) only, to be flipped on the centreline. */
  readonly half: boolean;
  readonly box: Box;
  readonly outline: string;
  readonly centreline: Segment;
  readonly soundhole: { readonly cx: number; readonly cy: number; readonly r: number };
  readonly bridge: Rect;
  readonly bridgeCorner: number;
  readonly bridgeLines: readonly Segment[];
  /** A traced bridge's outline, drawn in place of the footprint (traced-bridge); else null. */
  readonly bridgeOutline: readonly Point[] | null;
  readonly saddle: Segment;
  /** The part of the fretboard over the body, from the neck end to the fretboard end. */
  readonly fretboard: readonly Point[];
  /** The widths across the bouts and the waist. */
  readonly stations: readonly Station[];
}

/** The neck template: fretboard, frets, nut and headstock at 1:1. */
export interface NeckTemplate {
  readonly box: Box;
  readonly fretboard: readonly Point[];
  readonly nut: Segment;
  readonly frets: readonly { readonly n: number; readonly line: Segment }[];
  readonly headstock: readonly Point[];
  readonly centreline: Segment;
  /** Where the body's neck end crosses the fretboard. */
  readonly neckEnd: Segment;
}

function padded(x0: number, y0: number, x1: number, y1: number): Box {
  return {
    x: x0 - TEMPLATE_PAD,
    y: y0 - TEMPLATE_PAD,
    width: x1 - x0 + 2 * TEMPLATE_PAD,
    height: y1 - y0 + 2 * TEMPLATE_PAD,
  };
}

/** The body template of a design, whole or half (spec: design-outputs, Body Template). */
export function bodyTemplate(design: Design, { half: halfOnly = false } = {}): BodyTemplate {
  // The outline's widest points are the bouts: every handle stays within them.
  const half = Math.max(design.upperBoutWidth, design.lowerBoutWidth) / 2;
  const board = fretboard(design);
  const halfAtNeckEnd = board.widthAtNeckEnd / 2;
  const station = (
    which: Station["which"],
    position: "upperBoutPosition" | "waistPosition" | "lowerBoutPosition",
  ): Station => ({
    which,
    value: design[which],
    line: {
      from: [-design[which] / 2, design[position]],
      to: [design[which] / 2, design[position]],
    },
  });
  return {
    half: halfOnly,
    box: padded(halfOnly ? 0 : -half, 0, half, design.bodyLength),
    outline: outlinePath(design),
    centreline: { from: [0, 0], to: [0, design.bodyLength] },
    soundhole: { cx: 0, cy: design.soundholePosition, r: design.soundholeDiameter / 2 },
    bridge: bridgeRect(design),
    bridgeCorner: bridgeCornerRadius(design),
    bridgeLines: bridgeLines(design),
    bridgeOutline: bridgeOutline(design),
    saddle: saddleLine(design),
    fretboard: [[-halfAtNeckEnd, 0], [halfAtNeckEnd, 0], board.corners[2], board.corners[3]],
    stations: [
      station("upperBoutWidth", "upperBoutPosition"),
      station("waistWidth", "waistPosition"),
      station("lowerBoutWidth", "lowerBoutPosition"),
    ],
  };
}

/** The neck template of a design (spec: design-outputs, Neck Template). */
export function neckTemplate(design: Design): NeckTemplate {
  const board = fretboard(design);
  const head = headstock(design);
  const nutY = nutPosition(design);
  const top = Math.min(...head.map((p) => p[1]));
  const end = board.endPosition;
  const half = Math.max(board.corners[2][0], ...head.map((p) => Math.abs(p[0])));
  const halfAtNeckEnd = board.widthAtNeckEnd / 2;
  return {
    box: padded(-half, top, half, end),
    fretboard: board.corners,
    nut: { from: board.corners[0], to: [board.corners[1][0], nutY] },
    frets: board.frets.map((fret) => ({
      n: fret.n,
      line: { from: [-fret.halfWidth, fret.y], to: [fret.halfWidth, fret.y] },
    })),
    headstock: head,
    centreline: { from: [0, top], to: [0, end] },
    neckEnd: { from: [-halfAtNeckEnd, 0], to: [halfAtNeckEnd, 0] },
  };
}
