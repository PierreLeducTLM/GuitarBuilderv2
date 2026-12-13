import type { NeckDetails } from "./neck-details.ts";

/** The two guitar types a design can have. Fixed when the design is created. */
export type GuitarType = "classical" | "steel_string";

/** The built-in body shapes a design can start from. */
export type BodyShapeId = "classical" | "orchestra" | "dreadnought";

/** A design's body shape: the built-in shape it started from, or a traced sketch (sketch-tracing). */
export type DesignShape = BodyShapeId | "traced";

/** Every body shape a design can have. */
export const DESIGN_SHAPES: readonly DesignShape[] = [
  "classical",
  "orchestra",
  "dreadnought",
  "traced",
];

/** A pair of handle lengths, each a fraction of its span's extent. */
export type HandlePair = readonly [number, number];

/**
 * The eight curve constants of an outline (spec: Body Outline Curve), stored with
 * each design: shoulder [a, b], upper waist [c, d], lower waist [e, f], tail [g, h].
 */
export interface DesignCurve {
  readonly shoulder: HandlePair;
  readonly upperWaist: HandlePair;
  readonly lowerWaist: HandlePair;
  readonly tail: HandlePair;
}

/** The numeric inputs of the designer, in the order of its input groups. */
export const DESIGN_FIELDS = [
  "bodyLength",
  "upperBoutWidth",
  "waistWidth",
  "lowerBoutWidth",
  "upperBoutPosition",
  "waistPosition",
  "lowerBoutPosition",
  "depthNeck",
  "depthTail",
  "soundholeDiameter",
  "soundholePosition",
  "scaleLength",
  "bodyJoinFret",
  "fretCount",
  "nutWidth",
  "fretboardWidth12",
  "compTreble",
  "compBass",
  "saddleSpacing",
  "headstockLength",
  "headstockWidth",
] as const;

export type DesignField = (typeof DESIGN_FIELDS)[number];

/** Every numeric input of a design. Lengths are in mm. */
export type DesignValues = Readonly<Record<DesignField, number>>;

/** The headstock outlines (headstocks-bridges); "traced" follows a traced sketch. */
export type HeadstockShape = "paddle" | "tapered" | "crowned" | "traced";
export const HEADSTOCK_SHAPES: readonly HeadstockShape[] = [
  "paddle",
  "tapered",
  "crowned",
  "traced",
];

/** The bridge shapes (headstocks-bridges); "traced" follows a traced bridge (traced-bridge). */
export type BridgeShape = "belly" | "rectangle" | "pyramid" | "traced";
export const BRIDGE_SHAPES: readonly BridgeShape[] = ["belly", "rectangle", "pyramid", "traced"];

/**
 * A traced bridge (traced-bridge): its width and depth in mm, and its half outline from
 * the middle of the front edge round the end to the middle of the back edge, points
 * [x, u], x across as a fraction of half the width, u from the outline's foremost point
 * as a fraction of the depth, each from 0 to 1. The other half mirrors it.
 */
export interface BridgeOutline {
  readonly width: number;
  readonly depth: number;
  readonly points: readonly Point[];
}
/** A traced bridge's width and depth, mm. */
export const BRIDGE_OUTLINE_WIDTH = { min: 100, max: 220 } as const;
export const BRIDGE_OUTLINE_DEPTH = { min: 15, max: 80 } as const;
/** A traced bridge outline has from 3 to this many points. */
export const BRIDGE_OUTLINE_MAX = 96;

/**
 * A traced headstock's half outline, from beside the nut round to the middle of the tip:
 * points [x, u], x across as a fraction of half the headstock width, u from the nut as a
 * fraction of the headstock length, each from 0 to 1. The other half mirrors it.
 */
export type HeadstockOutline = readonly Point[];
/** A traced headstock outline has from 2 to this many points. */
export const HEADSTOCK_OUTLINE_MAX = 64;

/** Everything the geometry needs to draw a design and compute its numbers. */
export interface Design extends DesignValues {
  readonly guitarType: GuitarType;
  readonly curve: DesignCurve;
  /** Paddle when not given. */
  readonly headstockShape?: HeadstockShape;
  /** Set exactly when the headstock shape is "traced". */
  readonly headstockOutline?: HeadstockOutline | null;
  /** The guitar type's default (BRIDGE_DEFAULT) when not given. */
  readonly bridgeShape?: BridgeShape;
  /** Set exactly when the bridge shape is "traced". */
  readonly bridgeOutline?: BridgeOutline | null;
  /** The heel, volute and headstock veneers (neck-details); NECK_DEFAULTS when not given. */
  readonly neckDetails?: NeckDetails;
}

/** A point in plan coordinates: x from the centreline, y from the body's neck end, in mm. */
export type Point = readonly [number, number];

/** A cubic Bézier span: start, two control points, end. */
export type CubicSpan = readonly [Point, Point, Point, Point];
