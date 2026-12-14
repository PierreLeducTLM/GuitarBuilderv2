import {
  type FieldLimit,
  HEEL_GAP,
  HEEL_LENGTH,
  type HeelStyle,
  type NeckDetails,
  type VeneerSpecies,
  VOLUTE_LENGTH,
  withinLimit,
} from "@gb/geometry";
import { parseEntry } from "./form";

/** The neck details' sizes, typed as text (neck-details: Neck Details Inputs). */
export const NECK_SIZE_FIELDS = ["heelLength", "heelGap", "voluteLength"] as const;
export type NeckSizeField = (typeof NECK_SIZE_FIELDS)[number];

export const NECK_SIZE_LIMITS: Readonly<Record<NeckSizeField, FieldLimit>> = {
  heelLength: HEEL_LENGTH,
  heelGap: HEEL_GAP,
  voluteLength: VOLUTE_LENGTH,
};

/** The neck details as the designer holds them: the sizes as typed. */
export interface NeckInputs {
  readonly heelStyle: HeelStyle;
  readonly heelLength: string;
  readonly heelGap: string;
  readonly volute: boolean;
  readonly voluteLength: string;
  readonly faceVeneer: VeneerSpecies | null;
  readonly backVeneer: VeneerSpecies | null;
  readonly heelCap: VeneerSpecies | null;
}

/** The inputs showing stored neck details. */
export function neckInputsOf(neck: NeckDetails): NeckInputs {
  return {
    ...neck,
    heelLength: String(neck.heelLength),
    heelGap: String(neck.heelGap),
    voluteLength: String(neck.voluteLength),
  };
}

/**
 * The sizes out of range. The volute's length counts only while the volute is on: it is
 * hidden otherwise.
 */
export function neckInvalid(inputs: NeckInputs): ReadonlySet<NeckSizeField> {
  return new Set(
    NECK_SIZE_FIELDS.filter(
      (field) =>
        (field !== "voluteLength" || inputs.volute) &&
        !withinLimit(parseEntry(inputs[field]), NECK_SIZE_LIMITS[field]),
    ),
  );
}

/** The neck details the inputs stand for; a size out of range keeps its last valid value. */
export function neckOf(inputs: NeckInputs, last: NeckDetails): NeckDetails {
  const size = (field: NeckSizeField) => {
    const value = parseEntry(inputs[field]);
    return withinLimit(value, NECK_SIZE_LIMITS[field]) ? Number(value) : last[field];
  };
  return {
    heelStyle: inputs.heelStyle,
    heelLength: size("heelLength"),
    heelGap: size("heelGap"),
    volute: inputs.volute,
    voluteLength: size("voluteLength"),
    faceVeneer: inputs.faceVeneer,
    backVeneer: inputs.backVeneer,
    heelCap: inputs.heelCap,
  };
}
