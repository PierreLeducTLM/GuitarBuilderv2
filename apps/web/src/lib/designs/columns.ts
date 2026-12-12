import type { Tables, TablesInsert } from "@gb/db";
import {
  BRIDGE_DEFAULT,
  BRIDGE_SHAPES,
  type BridgeShape,
  curveIsValid,
  DESIGN_FIELDS,
  DESIGN_SHAPES,
  type DesignCurve,
  type DesignField,
  type DesignShape,
  type DesignValues,
  GUITAR_TYPES,
  type GuitarType,
  HEADSTOCK_SHAPES,
  type HeadstockShape,
  headstockOutlineIsValid,
  WOOD_SLOTS,
  type WoodSlot,
} from "@gb/geometry";
import type { DesignWoods, PartShapes, StoredDesign } from "./types";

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

/** The column of each wood slot (design-woods: Wood Slots). */
export const SLOT_COLUMNS = {
  top: "top_part_id",
  back: "back_part_id",
  sides: "sides_part_id",
  neck: "neck_part_id",
  fretboard: "fretboard_part_id",
  bridge: "bridge_part_id",
  binding: "binding_part_id",
} as const satisfies Record<WoodSlot, keyof DesignRow>;

type SlotColumn = (typeof SLOT_COLUMNS)[WoodSlot];

/** Every slot empty: the default woods. */
export const NO_WOODS: DesignWoods = Object.fromEntries(
  WOOD_SLOTS.map((slot) => [slot, null]),
) as Record<WoodSlot, null>;

/** The part chosen for each slot of a row. */
export function rowWoods(row: Pick<DesignRow, SlotColumn>): DesignWoods {
  return Object.fromEntries(
    WOOD_SLOTS.map((slot) => [slot, row[SLOT_COLUMNS[slot]] ?? null]),
  ) as Record<WoodSlot, string | null>;
}

/** The slot columns of a choice of woods, for an insert or an update. */
export function woodColumns(woods: DesignWoods): Record<SlotColumn, string | null> {
  return Object.fromEntries(WOOD_SLOTS.map((slot) => [SLOT_COLUMNS[slot], woods[slot]])) as Record<
    SlotColumn,
    string | null
  >;
}

/** True when two choices of woods are the same. */
export function sameWoods(a: DesignWoods, b: DesignWoods): boolean {
  return WOOD_SLOTS.every((slot) => a[slot] === b[slot]);
}

/** Every column the designer reads, for `select`. */
export const DESIGN_COLUMNS = [
  "id",
  "owner_id",
  "name",
  "guitar_type",
  "body_shape",
  "curve",
  "headstock_shape",
  "headstock_outline",
  "bridge_shape",
  ...DESIGN_FIELDS.map((f) => FIELD_COLUMNS[f]),
  ...WOOD_SLOTS.map((slot) => SLOT_COLUMNS[slot]),
  "created_at",
  "updated_at",
].join(", ");

export function isGuitarType(value: unknown): value is GuitarType {
  return (GUITAR_TYPES as readonly unknown[]).includes(value);
}

export function isDesignShape(value: unknown): value is DesignShape {
  return (DESIGN_SHAPES as readonly unknown[]).includes(value);
}

export function isHeadstockShape(value: unknown): value is HeadstockShape {
  return (HEADSTOCK_SHAPES as readonly unknown[]).includes(value);
}

export function isBridgeShape(value: unknown): value is BridgeShape {
  return (BRIDGE_SHAPES as readonly unknown[]).includes(value);
}

/** The shapes a new design of `guitarType` gets: a paddle, and the type's bridge. */
export function defaultShapes(guitarType: GuitarType): PartShapes {
  return {
    headstockShape: "paddle",
    headstockOutline: null,
    bridgeShape: BRIDGE_DEFAULT[guitarType],
  };
}

/** The part shapes of a row, or null when they are not valid. */
export function rowShapes(
  row: Pick<DesignRow, "headstock_shape" | "headstock_outline" | "bridge_shape">,
): PartShapes | null {
  if (!isHeadstockShape(row.headstock_shape) || !isBridgeShape(row.bridge_shape)) return null;
  const traced = row.headstock_shape === "traced";
  const outline = row.headstock_outline ?? null;
  if (traced !== (outline !== null)) return null;
  if (outline !== null && !headstockOutlineIsValid(outline)) return null;
  return {
    headstockShape: row.headstock_shape,
    headstockOutline: outline,
    bridgeShape: row.bridge_shape,
  };
}

/** The shape columns, for an insert or an update. */
export function shapeColumns(shapes: PartShapes) {
  return {
    headstock_shape: shapes.headstockShape,
    headstock_outline: shapes.headstockOutline
      ? shapes.headstockOutline.map(([x, u]) => [x, u])
      : null,
    bridge_shape: shapes.bridgeShape,
  };
}

/** True when two choices of shapes are the same. */
export function sameShapes(a: PartShapes, b: PartShapes): boolean {
  return JSON.stringify(shapeColumns(a)) === JSON.stringify(shapeColumns(b));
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
  const shapes = rowShapes(row);
  if (
    !isGuitarType(row.guitar_type) ||
    !isDesignShape(row.body_shape) ||
    !curveIsValid(row.curve) ||
    !shapes
  ) {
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
    woods: rowWoods(row),
    shapes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** The insert for a new design or a copy (guitar-design: New Design Submission, Duplicate). */
export function designInsert(design: {
  name: string;
  guitarType: GuitarType;
  bodyShape: DesignShape;
  curve: DesignCurve;
  values: DesignValues;
  woods?: DesignWoods;
  shapes?: PartShapes;
}): TablesInsert<"guitar_designs"> {
  return {
    name: design.name,
    guitar_type: design.guitarType,
    body_shape: design.bodyShape,
    curve: curveJson(design.curve),
    ...shapeColumns(design.shapes ?? defaultShapes(design.guitarType)),
    ...valueColumns(design.values),
    ...(design.woods ? woodColumns(design.woods) : {}),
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
