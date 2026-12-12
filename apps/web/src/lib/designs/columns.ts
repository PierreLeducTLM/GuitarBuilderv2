import type { Tables, TablesInsert } from "@gb/db";
import {
  BODY_SHAPE_IDS,
  type BodyShapeId,
  curveIsValid,
  DESIGN_FIELDS,
  type DesignCurve,
  type DesignField,
  type DesignValues,
  GUITAR_TYPES,
  type GuitarType,
} from "@gb/geometry";
import type { StoredDesign } from "./types";

type DesignRow = Tables<"guitar_designs">;

/** The column of each designer input in `public.guitar_designs`. */
export const FIELD_COLUMNS = {
  bodyLength: "body_length_mm",
  upperBoutWidth: "upper_bout_width_mm",
  waistWidth: "waist_width_mm",
  lowerBoutWidth: "lower_bout_width_mm",
  upperBoutPosition: "upper_bout_position_mm",
  waistPosition: "waist_position_mm",
  lowerBoutPosition: "lower_bout_position_mm",
  depthNeck: "depth_neck_mm",
  depthTail: "depth_tail_mm",
  soundholeDiameter: "soundhole_diameter_mm",
  soundholePosition: "soundhole_position_mm",
  scaleLength: "scale_length_mm",
  bodyJoinFret: "body_join_fret",
  fretCount: "fret_count",
  nutWidth: "nut_width_mm",
  fretboardWidth12: "fretboard_width_12_mm",
  compTreble: "comp_treble_mm",
  compBass: "comp_bass_mm",
  saddleSpacing: "saddle_spacing_mm",
  headstockLength: "headstock_length_mm",
  headstockWidth: "headstock_width_mm",
} as const satisfies Record<DesignField, keyof DesignRow>;

type ValueColumn = (typeof FIELD_COLUMNS)[DesignField];

/** Every column the designer reads, for `select`. */
export const DESIGN_COLUMNS = [
  "id",
  "owner_id",
  "name",
  "guitar_type",
  "body_shape",
  "curve",
  ...DESIGN_FIELDS.map((f) => FIELD_COLUMNS[f]),
  "created_at",
  "updated_at",
].join(", ");

export function isGuitarType(value: unknown): value is GuitarType {
  return (GUITAR_TYPES as readonly unknown[]).includes(value);
}

export function isBodyShape(value: unknown): value is BodyShapeId {
  return (BODY_SHAPE_IDS as readonly unknown[]).includes(value);
}

/** The designer values of a row. */
export function rowValues(row: Pick<DesignRow, ValueColumn>): DesignValues {
  return Object.fromEntries(DESIGN_FIELDS.map((f) => [f, row[FIELD_COLUMNS[f]]])) as Record<
    DesignField,
    number
  >;
}

/** The columns of designer values, for an insert or an update. */
export function valueColumns(values: DesignValues): Record<ValueColumn, number> {
  return Object.fromEntries(DESIGN_FIELDS.map((f) => [FIELD_COLUMNS[f], values[f]])) as Record<
    ValueColumn,
    number
  >;
}

/** A stored row as the designer reads it, or null when the row does not hold a valid design. */
export function rowToDesign(row: DesignRow): StoredDesign | null {
  if (!isGuitarType(row.guitar_type) || !isBodyShape(row.body_shape) || !curveIsValid(row.curve)) {
    return null;
  }
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    guitarType: row.guitar_type,
    bodyShape: row.body_shape,
    curve: row.curve as DesignCurve,
    values: rowValues(row),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** The insert for a new design or a copy (guitar-design: New Design Submission, Duplicate). */
export function designInsert(design: {
  name: string;
  guitarType: GuitarType;
  bodyShape: BodyShapeId;
  curve: DesignCurve;
  values: DesignValues;
}): TablesInsert<"guitar_designs"> {
  return {
    name: design.name,
    guitar_type: design.guitarType,
    body_shape: design.bodyShape,
    curve: curveJson(design.curve),
    ...valueColumns(design.values),
  };
}

/** A curve as stored JSON. */
export function curveJson(curve: DesignCurve) {
  return {
    shoulder: [...curve.shoulder],
    upperWaist: [...curve.upperWaist],
    lowerWaist: [...curve.lowerWaist],
    tail: [...curve.tail],
  };
}
