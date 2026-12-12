import { MODEL } from "./model.ts";
import { fretboard, fretDistance } from "./neck.ts";
import { sideLength } from "./outline.ts";
import { BRIDGE_SIZE } from "./shapes.ts";
import type { Design } from "./types.ts";

/**
 * The wood slots of a design and the size each needs (spec: design-woods). The slots are
 * the wood categories of the parts inventory, in its order.
 */
export const WOOD_SLOTS = [
  "top",
  "back",
  "sides",
  "neck",
  "fretboard",
  "bridge",
  "binding",
] as const;
export type WoodSlot = (typeof WOOD_SLOTS)[number];

/** Finished thicknesses that the model does not otherwise fix, in mm (design decision 5). */
export const WOOD_THICKNESS = { top: 2.5, back: 2.5, sides: 2 } as const;

export type WoodDimension = "length" | "width" | "thickness";
export const WOOD_DIMENSIONS: readonly WoodDimension[] = ["length", "width", "thickness"];

/** The least size of each piece of a part, in mm; a null width is not checked. */
export interface WoodNeed {
  readonly pieces: 1 | 2;
  readonly length: number;
  readonly width: number | null;
  readonly thickness: number;
}

/** Spec: Wood Needs. The size each piece of a part in `slot` must at least have. */
export function woodNeed(design: Design, slot: WoodSlot, pieces: 1 | 2): WoodNeed {
  const halves = (width: number) => (pieces === 2 ? width / 2 : width);
  switch (slot) {
    case "top":
    case "back":
      return {
        pieces,
        length: design.bodyLength,
        width: halves(design.lowerBoutWidth),
        thickness: WOOD_THICKNESS[slot],
      };
    case "sides": {
      const side = sideLength(design);
      return {
        pieces,
        length: pieces === 2 ? side : 2 * side,
        width: design.depthTail,
        thickness: WOOD_THICKNESS.sides,
      };
    }
    case "neck": {
      const board = fretboard(design);
      const toBody = fretDistance(design.scaleLength, design.bodyJoinFret);
      return {
        pieces,
        length: design.headstockLength + toBody,
        width: halves(Math.max(design.headstockWidth, board.widthAtNeckEnd)),
        thickness: MODEL.neckAtBody - MODEL.fretboardThickness,
      };
    }
    case "fretboard": {
      const board = fretboard(design);
      const [, , end] = board.corners;
      return {
        pieces,
        length: board.endPosition - board.corners[0][1],
        width: 2 * end[0],
        thickness: MODEL.fretboardThickness,
      };
    }
    case "bridge": {
      const size = BRIDGE_SIZE[design.guitarType];
      return { pieces, length: size.width, width: size.depth, thickness: MODEL.bridgeHeight };
    }
    case "binding":
      return { pieces, length: sideLength(design), width: null, thickness: MODEL.bindingWidth };
  }
}

/** A part's measured size, in mm; null when not measured. */
export type WoodSize = Readonly<Record<WoodDimension, number | null>>;

export type FitProblem =
  | {
      readonly dimension: WoodDimension;
      readonly kind: "small";
      readonly value: number;
      readonly need: number;
    }
  | { readonly dimension: WoodDimension; readonly kind: "unknown" };

export interface Fit {
  readonly fits: boolean;
  readonly problems: readonly FitProblem[];
}

/** Spec: Fit Check. Every checked dimension must be measured and at least the need. */
export function checkFit(need: WoodNeed, size: WoodSize): Fit {
  const problems: FitProblem[] = [];
  for (const dimension of WOOD_DIMENSIONS) {
    const wanted = need[dimension];
    if (wanted === null) continue;
    const value = size[dimension];
    if (value === null) problems.push({ dimension, kind: "unknown" });
    else if (value < wanted) problems.push({ dimension, kind: "small", value, need: wanted });
  }
  return { fits: problems.length === 0, problems };
}
