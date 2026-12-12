/**
 * Guitar geometry for Guitar Builder: built-in body shapes, the outline curve, frets,
 * saddle, fretboard, bridge, headstock, readouts, warnings and validation
 * (spec: guitar-design). This package must stay free of DOM APIs.
 */
export {
  BODY_JOIN_FRETS,
  CURVE_LIMIT,
  curveIsValid,
  type DesignError,
  type DesignInput,
  type FieldLimit,
  LIMITS,
  POSITION_GAP,
  RULE_FIELDS,
  type Validation,
  validateDesign,
  withinLimit,
} from "./limits.ts";
export {
  type GuitarModel,
  type GuitarString,
  guitarModel,
  MODEL,
  type NeckSection,
  type OutlineJoint,
  outlineHalfWidth,
  outlineIsSmooth,
  outlineJoints,
  outlinePolyline,
  type RosetteMaterial,
  type Tuner,
  type Vec3,
} from "./model.ts";
export {
  bridgeRect,
  type Fret,
  type Fretboard,
  fretboard,
  fretboardWidthAt,
  fretDistance,
  headstock,
  nutPosition,
  type Rect,
  type Segment,
  saddleLine,
  scaleLinePosition,
} from "./neck.ts";
export { outlineArea, outlinePath, outlineSpans, pointOnSpan, sideLength } from "./outline.ts";
export { type DimensionLine, PLAN_MARGIN, type Plan, plan } from "./plan.ts";
export {
  type DesignWarning,
  type Readouts,
  readouts,
  roundHalfAway,
  scalePositions,
  TAIL_CLEARANCE,
  warnings,
} from "./readouts.ts";
export {
  BODY_SHAPE_IDS,
  BODY_SHAPES,
  type BodyField,
  type BodyShape,
  BRIDGE_FRONT_OFFSET,
  BRIDGE_SIZE,
  FRETBOARD_EXTENSION,
  GUITAR_TYPES,
  HEADSTOCK_FLARE,
  newDesignValues,
  SUGGESTED_SHAPE,
  TYPE_DEFAULTS,
  type TypeField,
} from "./shapes.ts";
export {
  fitOutline,
  type GrayImage,
  TRACE_MIN_LENGTH,
  type Trace,
  type TracedBody,
  type TraceFailure,
  type TraceResult,
  traceSketch,
} from "./trace.ts";
export {
  type BodyShapeId,
  type CubicSpan,
  DESIGN_FIELDS,
  DESIGN_SHAPES,
  type Design,
  type DesignCurve,
  type DesignField,
  type DesignShape,
  type DesignValues,
  type GuitarType,
  type HandlePair,
  type Point,
} from "./types.ts";
export {
  checkFit,
  type Fit,
  type FitProblem,
  WOOD_DIMENSIONS,
  WOOD_SLOTS,
  WOOD_THICKNESS,
  type WoodDimension,
  type WoodNeed,
  type WoodSize,
  type WoodSlot,
  woodNeed,
} from "./woods.ts";
