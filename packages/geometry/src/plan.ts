import {
  bridgeCornerRadius,
  bridgeLines,
  bridgeOutline,
  bridgeRect,
  bridgeShapeOf,
  type Fret,
  fretboard,
  headstock,
  nutPosition,
  type Rect,
  type Segment,
  saddleLine,
} from "./neck.ts";
import { outlinePath } from "./outline.ts";
import type { BridgeShape, Design, Point } from "./types.ts";

export interface DimensionLine {
  readonly which: "bodyLength" | "upperBoutWidth" | "waistWidth" | "lowerBoutWidth";
  readonly value: number;
  readonly line: Segment;
  /** Where the label sits. */
  readonly label: Point;
}

export interface Plan {
  readonly outline: string;
  readonly centreline: Segment;
  readonly soundhole: { readonly cx: number; readonly cy: number; readonly r: number };
  readonly fretboard: readonly Point[];
  readonly frets: readonly Fret[];
  readonly nut: Segment;
  readonly bridge: Rect;
  readonly bridgeShape: BridgeShape;
  /** Corner radius of the bridge, mm. */
  readonly bridgeCorner: number;
  /** Lines across the bridge: a pyramid bridge's ridges. */
  readonly bridgeLines: readonly Segment[];
  /** A traced bridge's outline, drawn in place of the footprint (traced-bridge); else null. */
  readonly bridgeOutline: readonly Point[] | null;
  readonly saddle: Segment;
  readonly headstock: readonly Point[];
  readonly dimensions: readonly DimensionLine[];
  /** The drawing's extent with a margin for the labels: x, y, width, height. */
  readonly viewBox: readonly [number, number, number, number];
}

/** Room around the drawing for the dimension lines and labels, mm. */
export const PLAN_MARGIN = 40;
/** How far the body length dimension sits left of the widest point, mm. */
const LENGTH_OFFSET = 24;
/** Gap between a width's end and its label, mm. */
const LABEL_GAP = 6;

/** The drawing primitives of a design's front view, in mm (design decision 7). */
export function plan(design: Design): Plan {
  const board = fretboard(design);
  const nutY = nutPosition(design);
  const head = headstock(design);
  const topY = Math.min(...head.map((p) => p[1]));
  const halfWidest =
    Math.max(design.upperBoutWidth, design.lowerBoutWidth, design.headstockWidth) / 2;
  const lengthX = -halfWidest - LENGTH_OFFSET;
  const across = (
    which: "upperBoutWidth" | "waistWidth" | "lowerBoutWidth",
    position: number,
  ): DimensionLine => {
    const half = design[which] / 2;
    return {
      which,
      value: design[which],
      line: { from: [-half, position], to: [half, position] },
      label: [half + LABEL_GAP, position],
    };
  };
  const x0 = lengthX - PLAN_MARGIN / 2;
  const x1 = halfWidest + PLAN_MARGIN;
  const y0 = topY - PLAN_MARGIN / 2;
  const y1 = design.bodyLength + PLAN_MARGIN / 2;
  return {
    outline: outlinePath(design),
    centreline: { from: [0, topY], to: [0, design.bodyLength] },
    soundhole: { cx: 0, cy: design.soundholePosition, r: design.soundholeDiameter / 2 },
    fretboard: board.corners,
    frets: board.frets,
    nut: { from: board.corners[0], to: [board.corners[1][0], nutY] },
    bridge: bridgeRect(design),
    bridgeShape: bridgeShapeOf(design),
    bridgeCorner: bridgeCornerRadius(design),
    bridgeLines: bridgeLines(design),
    bridgeOutline: bridgeOutline(design),
    saddle: saddleLine(design),
    headstock: head,
    dimensions: [
      {
        which: "bodyLength",
        value: design.bodyLength,
        line: { from: [lengthX, 0], to: [lengthX, design.bodyLength] },
        label: [lengthX - 4, design.bodyLength / 2],
      },
      across("upperBoutWidth", design.upperBoutPosition),
      across("waistWidth", design.waistPosition),
      across("lowerBoutWidth", design.lowerBoutPosition),
    ],
    viewBox: [x0, y0, x1 - x0, y1 - y0],
  };
}
