import type { BodyShapeId, BridgeShape, DesignCurve, DesignField, GuitarType } from "./types.ts";

/** The body fields a built-in shape gives a design (spec: Built-in Body Shapes). */
export type BodyField = Extract<
  DesignField,
  | "bodyLength"
  | "upperBoutWidth"
  | "waistWidth"
  | "lowerBoutWidth"
  | "upperBoutPosition"
  | "waistPosition"
  | "lowerBoutPosition"
  | "depthNeck"
  | "depthTail"
  | "soundholeDiameter"
  | "soundholePosition"
>;

/** The neck, bridge and headstock fields a guitar type gives a design (spec: Guitar Type Defaults). */
export type TypeField = Exclude<DesignField, BodyField>;

export interface BodyShape {
  readonly id: BodyShapeId;
  readonly body: Readonly<Record<BodyField, number>>;
  readonly curve: DesignCurve;
}

export const BODY_SHAPE_IDS: readonly BodyShapeId[] = ["classical", "orchestra", "dreadnought"];

export const BODY_SHAPES: Readonly<Record<BodyShapeId, BodyShape>> = {
  classical: {
    id: "classical",
    body: {
      bodyLength: 490,
      upperBoutWidth: 280,
      waistWidth: 238,
      lowerBoutWidth: 370,
      upperBoutPosition: 100,
      waistPosition: 195,
      lowerBoutPosition: 350,
      depthNeck: 95,
      depthTail: 100,
      soundholeDiameter: 86,
      soundholePosition: 153,
    },
    curve: {
      shoulder: [0.74, 0.6],
      upperWaist: [0.55, 0.45],
      lowerWaist: [0.46, 0.6],
      tail: [0.64, 0.7],
    },
  },
  orchestra: {
    id: "orchestra",
    body: {
      bodyLength: 492,
      upperBoutWidth: 286,
      waistWidth: 238,
      lowerBoutWidth: 381,
      upperBoutPosition: 95,
      waistPosition: 188,
      lowerBoutPosition: 352,
      depthNeck: 92,
      depthTail: 105,
      soundholeDiameter: 100,
      soundholePosition: 146,
    },
    curve: {
      shoulder: [0.78, 0.62],
      upperWaist: [0.55, 0.45],
      lowerWaist: [0.46, 0.6],
      tail: [0.64, 0.72],
    },
  },
  dreadnought: {
    id: "dreadnought",
    body: {
      bodyLength: 508,
      upperBoutWidth: 292,
      waistWidth: 273,
      lowerBoutWidth: 397,
      upperBoutPosition: 90,
      waistPosition: 195,
      lowerBoutPosition: 365,
      depthNeck: 100,
      depthTail: 124,
      soundholeDiameter: 102,
      soundholePosition: 150,
    },
    curve: {
      shoulder: [0.9, 0.68],
      upperWaist: [0.55, 0.45],
      lowerWaist: [0.46, 0.6],
      tail: [0.66, 0.76],
    },
  },
};

export const GUITAR_TYPES: readonly GuitarType[] = ["classical", "steel_string"];

export const TYPE_DEFAULTS: Readonly<Record<GuitarType, Readonly<Record<TypeField, number>>>> = {
  classical: {
    scaleLength: 650,
    bodyJoinFret: 12,
    fretCount: 19,
    nutWidth: 52,
    fretboardWidth12: 62,
    compTreble: 1.5,
    compBass: 1.5,
    saddleSpacing: 58,
    headstockLength: 190,
    headstockWidth: 74,
  },
  steel_string: {
    scaleLength: 645.2,
    bodyJoinFret: 14,
    fretCount: 20,
    nutWidth: 44.5,
    fretboardWidth12: 57,
    compTreble: 2,
    compBass: 4.5,
    saddleSpacing: 57,
    headstockLength: 175,
    headstockWidth: 76,
  },
};

/** The shape the "New Design" dialog suggests for a guitar type. */
export const SUGGESTED_SHAPE: Readonly<Record<GuitarType, BodyShapeId>> = {
  classical: "classical",
  steel_string: "orchestra",
};

/** How far the fretboard runs past the last fret, in mm (spec: Fretboard Geometry). */
export const FRETBOARD_EXTENSION: Readonly<Record<GuitarType, number>> = {
  classical: 1,
  steel_string: 8,
};

/** The generic bridge of each guitar type, in mm (spec: Generic Bridge and Headstock). */
export const BRIDGE_SIZE: Readonly<Record<GuitarType, { width: number; depth: number }>> = {
  classical: { width: 186, depth: 28 },
  steel_string: { width: 152, depth: 35 },
};

/** The bridge's front edge sits this far nearer the neck than the scale line, in mm. */
export const BRIDGE_FRONT_OFFSET = 10;

/** The paddle headstock reaches its full width this far above the nut, in mm. */
export const HEADSTOCK_FLARE = 25;

/** The bridge shape a new design gets: a belly bridge on steel strings, a rectangle on a classical. */
export const BRIDGE_DEFAULT: Readonly<Record<GuitarType, BridgeShape>> = {
  classical: "rectangle",
  steel_string: "belly",
};

/** A tapered headstock's width at the end of the flare, as a fraction of its full width. */
export const TAPER_START = 0.86;
/** How far a crowned headstock's corners sit below its centre, mm. */
export const CROWN_RISE = 10;
/** The corner radius of a bridge's footprint, mm. */
export const BRIDGE_CORNER: Readonly<Record<BridgeShape, number>> = {
  belly: 8,
  rectangle: 3,
  pyramid: 3,
  traced: 0,
};
/** Where the pyramids of a pyramid bridge start, from each end, mm. */
export const PYRAMID_LENGTH = 16;

/** A new design's values: the shape's body and curve, and the type's neck, bridge and headstock. */
export function newDesignValues(guitarType: GuitarType, shape: BodyShapeId) {
  const builtIn = BODY_SHAPES[shape];
  return {
    ...builtIn.body,
    ...TYPE_DEFAULTS[guitarType],
    guitarType,
    curve: builtIn.curve,
  };
}
