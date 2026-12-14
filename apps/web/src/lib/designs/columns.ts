import type { Tables, TablesInsert } from "@gb/db";
import {
  BRIDGE_DEFAULT,
  BRIDGE_SHAPES,
  type BridgeShape,
  bridgeOutlineIsValid,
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
  HEEL_GAP,
  HEEL_LENGTH,
  type HeadstockShape,
  headstockOutlineIsValid,
  isHeelStyle,
  isVeneerSpecies,
  NECK_DEFAULTS,
  type NeckDetails,
  PICKGUARD_HOME,
  PICKGUARD_OFFSET,
  PICKGUARD_ROTATION,
  VOLUTE_LENGTH,
  WOOD_SLOTS,
  type WoodSlot,
} from "@gb/geometry";
import type { DesignTrim, DesignWoods, PartShapes, StoredDesign } from "./types";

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

/** The columns of the trim slots and the pickguard's position (design-trim). */
export const TRIM_COLUMNS = [
  "rosette_part_id",
  "pickguard_part_id",
  "pickguard_offset_x_mm",
  "pickguard_offset_y_mm",
  "pickguard_rotation_deg",
  "no_pickguard",
  "no_back_strip",
] as const satisfies readonly (keyof DesignRow)[];

type TrimColumn = (typeof TRIM_COLUMNS)[number];

/** Both trim slots empty, the pickguard at its default place, a pickguard and a back strip. */
export const NO_TRIM: DesignTrim = {
  rosette: null,
  pickguard: null,
  position: PICKGUARD_HOME,
  noPickguard: false,
  noBackStrip: false,
};

const withinRange = (
  value: number | null | undefined,
  limit: { min: number; max: number },
): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= limit.min && value <= limit.max;

/** The trim of a row; a position out of range reads as the default place. */
export function rowTrim(row: Partial<Pick<DesignRow, TrimColumn>>): DesignTrim {
  const across = row.pickguard_offset_x_mm;
  const along = row.pickguard_offset_y_mm;
  const rotation = row.pickguard_rotation_deg;
  const position =
    withinRange(across, PICKGUARD_OFFSET) &&
    withinRange(along, PICKGUARD_OFFSET) &&
    withinRange(rotation, PICKGUARD_ROTATION)
      ? { across, along, rotation }
      : PICKGUARD_HOME;
  return {
    rosette: row.rosette_part_id ?? null,
    pickguard: row.pickguard_part_id ?? null,
    position,
    noPickguard: row.no_pickguard === true && !row.pickguard_part_id,
    noBackStrip: row.no_back_strip === true,
  };
}

/** The trim columns, for an insert or an update. */
export function trimColumns(trim: DesignTrim): Pick<DesignRow, TrimColumn> {
  return {
    rosette_part_id: trim.rosette,
    pickguard_part_id: trim.pickguard,
    pickguard_offset_x_mm: trim.position.across,
    pickguard_offset_y_mm: trim.position.along,
    pickguard_rotation_deg: trim.position.rotation,
    no_pickguard: trim.noPickguard,
    no_back_strip: trim.noBackStrip,
  };
}

/** True when two trims are the same. */
export function sameTrim(a: DesignTrim, b: DesignTrim): boolean {
  return JSON.stringify(trimColumns(a)) === JSON.stringify(trimColumns(b));
}

/** The columns of the heel, its cap, the volute and the headstock veneers (neck-details). */
export const NECK_COLUMNS = [
  "heel_style",
  "heel_length_mm",
  "heel_gap_mm",
  "volute",
  "volute_length_mm",
  "headstock_face_veneer",
  "headstock_back_veneer",
  "heel_cap",
] as const satisfies readonly (keyof DesignRow)[];

type NeckColumn = (typeof NECK_COLUMNS)[number];

/** The neck details of a row; a value the server would refuse reads as its default. */
export function rowNeckDetails(row: Partial<Pick<DesignRow, NeckColumn>>): NeckDetails {
  const d = NECK_DEFAULTS;
  return {
    heelStyle: isHeelStyle(row.heel_style) ? row.heel_style : d.heelStyle,
    heelLength: withinRange(row.heel_length_mm, HEEL_LENGTH) ? row.heel_length_mm : d.heelLength,
    heelGap: withinRange(row.heel_gap_mm, HEEL_GAP) ? row.heel_gap_mm : d.heelGap,
    volute: row.volute === true,
    voluteLength: withinRange(row.volute_length_mm, VOLUTE_LENGTH)
      ? row.volute_length_mm
      : d.voluteLength,
    faceVeneer: isVeneerSpecies(row.headstock_face_veneer) ? row.headstock_face_veneer : null,
    backVeneer: isVeneerSpecies(row.headstock_back_veneer) ? row.headstock_back_veneer : null,
    heelCap: isVeneerSpecies(row.heel_cap) ? row.heel_cap : null,
  };
}

/** The neck detail columns, for an insert or an update. */
export function neckColumns(neck: NeckDetails): Pick<DesignRow, NeckColumn> {
  return {
    heel_style: neck.heelStyle,
    heel_length_mm: neck.heelLength,
    heel_gap_mm: neck.heelGap,
    volute: neck.volute,
    volute_length_mm: neck.voluteLength,
    headstock_face_veneer: neck.faceVeneer,
    headstock_back_veneer: neck.backVeneer,
    heel_cap: neck.heelCap,
  };
}

/** True when two choices of neck details are the same. */
export function sameNeckDetails(a: NeckDetails, b: NeckDetails): boolean {
  return JSON.stringify(neckColumns(a)) === JSON.stringify(neckColumns(b));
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
  "bridge_outline",
  ...DESIGN_FIELDS.map((f) => FIELD_COLUMNS[f]),
  ...WOOD_SLOTS.map((slot) => SLOT_COLUMNS[slot]),
  ...TRIM_COLUMNS,
  ...NECK_COLUMNS,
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
    bridgeOutline: null,
  };
}

/** The part shapes of a row, or null when they are not valid. */
export function rowShapes(
  row: Pick<DesignRow, "headstock_shape" | "headstock_outline" | "bridge_shape" | "bridge_outline">,
): PartShapes | null {
  if (!isHeadstockShape(row.headstock_shape) || !isBridgeShape(row.bridge_shape)) return null;
  const traced = row.headstock_shape === "traced";
  const outline = row.headstock_outline ?? null;
  if (traced !== (outline !== null)) return null;
  if (outline !== null && !headstockOutlineIsValid(outline)) return null;
  const bridge = row.bridge_outline ?? null;
  if ((row.bridge_shape === "traced") !== (bridge !== null)) return null;
  if (bridge !== null && !bridgeOutlineIsValid(bridge)) return null;
  return {
    headstockShape: row.headstock_shape,
    headstockOutline: outline,
    bridgeShape: row.bridge_shape,
    bridgeOutline: bridge,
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
    bridge_outline: shapes.bridgeOutline
      ? {
          width: shapes.bridgeOutline.width,
          depth: shapes.bridgeOutline.depth,
          points: shapes.bridgeOutline.points.map(([x, u]) => [x, u]),
        }
      : null,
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
    trim: rowTrim(row),
    shapes,
    neck: rowNeckDetails(row),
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
  trim?: DesignTrim;
  shapes?: PartShapes;
  neck?: NeckDetails;
}): TablesInsert<"guitar_designs"> {
  return {
    name: design.name,
    guitar_type: design.guitarType,
    body_shape: design.bodyShape,
    curve: curveJson(design.curve),
    ...shapeColumns(design.shapes ?? defaultShapes(design.guitarType)),
    ...valueColumns(design.values),
    ...(design.woods ? woodColumns(design.woods) : {}),
    ...(design.trim ? trimColumns(design.trim) : {}),
    ...(design.neck ? neckColumns(design.neck) : {}),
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
