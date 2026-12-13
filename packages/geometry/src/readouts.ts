import {
  bridgeRect,
  fretboard,
  fretDistance,
  onBridge,
  saddleLine,
  scaleLinePosition,
} from "./neck.ts";
import { outlineArea, sideLength } from "./outline.ts";
import type { Design, DesignValues } from "./types.ts";

export interface Readouts {
  /** P, mm. */
  readonly saddleFromNeckEnd: number;
  /** L − P, mm. */
  readonly saddleFromTail: number;
  /** Lower bout position − P, mm: positive when the saddle is above the widest point. */
  readonly saddleToLowerBout: number;
  /** cm². */
  readonly outlineArea: number;
  /** mm. */
  readonly sideLength: number;
  /** Headstock length + d(J) + body length, mm. */
  readonly overallLength: number;
  /** Soundhole's near edge − fretboard end, mm. */
  readonly fretboardToSoundhole: number;
}

/** The "Numbers" readouts, unrounded (spec: Derived Readouts). */
export function readouts(design: Design): Readouts {
  const p = scaleLinePosition(design.scaleLength, design.bodyJoinFret);
  const board = fretboard(design);
  return {
    saddleFromNeckEnd: p,
    saddleFromTail: design.bodyLength - p,
    saddleToLowerBout: design.lowerBoutPosition - p,
    outlineArea: outlineArea(design) / 100,
    sideLength: sideLength(design),
    overallLength:
      design.headstockLength +
      fretDistance(design.scaleLength, design.bodyJoinFret) +
      design.bodyLength,
    fretboardToSoundhole:
      design.soundholePosition - design.soundholeDiameter / 2 - board.endPosition,
  };
}

export type DesignWarning =
  | "bridgeAboveWaist"
  | "bridgeNearTail"
  | "fretboardOverSoundhole"
  | "soundholeReachesBridge"
  | "saddleOffBridge";

/** The bridge's rear edge must stay at least this far from the tail end, in mm. */
export const TAIL_CLEARANCE = 30;

/** The design warnings that hold, in the spec's order (spec: Design Warnings). */
export function warnings(design: Design): DesignWarning[] {
  const p = scaleLinePosition(design.scaleLength, design.bodyJoinFret);
  const bridge = bridgeRect(design);
  const rear = bridge.y + bridge.height;
  const found: DesignWarning[] = [];
  if (p <= design.waistPosition) found.push("bridgeAboveWaist");
  if (rear > design.bodyLength - TAIL_CLEARANCE) found.push("bridgeNearTail");
  if (readouts(design).fretboardToSoundhole < 0) found.push("fretboardOverSoundhole");
  if (design.soundholePosition + design.soundholeDiameter / 2 >= bridge.y) {
    found.push("soundholeReachesBridge");
  }
  // traced-bridge: both ends of the saddle line on the bridge.
  const saddle = saddleLine(design);
  if (!onBridge(design, saddle.from) || !onBridge(design, saddle.to)) {
    found.push("saddleOffBridge");
  }
  return found;
}

/** Rounds half away from zero to `decimals` places. */
export function roundHalfAway(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const scaled = Math.abs(value) * factor;
  // Absorb binary noise such as 96.54999999 standing for 96.55.
  const rounded = Math.round(Number(scaled.toPrecision(12)));
  return (Math.sign(value) * rounded) / factor;
}

/**
 * Moves the three bout positions so each keeps its fraction of the body length,
 * rounded to 0.1 mm (spec: Body Length Keeps Proportions).
 */
export function scalePositions(
  values: Pick<DesignValues, "upperBoutPosition" | "waistPosition" | "lowerBoutPosition">,
  oldLength: number,
  newLength: number,
): Pick<DesignValues, "upperBoutPosition" | "waistPosition" | "lowerBoutPosition"> {
  const ratio = newLength / oldLength;
  return {
    upperBoutPosition: roundHalfAway(values.upperBoutPosition * ratio, 1),
    waistPosition: roundHalfAway(values.waistPosition * ratio, 1),
    lowerBoutPosition: roundHalfAway(values.lowerBoutPosition * ratio, 1),
  };
}
