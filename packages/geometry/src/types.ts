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

/** Everything the geometry needs to draw a design and compute its numbers. */
export interface Design extends DesignValues {
  readonly guitarType: GuitarType;
  readonly curve: DesignCurve;
}

/** A point in plan coordinates: x from the centreline, y from the body's neck end, in mm. */
export type Point = readonly [number, number];

/** A cubic Bézier span: start, two control points, end. */
export type CubicSpan = readonly [Point, Point, Point, Point];
