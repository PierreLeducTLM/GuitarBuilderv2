import type { FieldLimit } from "./limits.ts";

/**
 * The heel's style and sizes, the volute behind the nut and the headstock veneers of a
 * design (spec: neck-details). They show only on the 3D model. The same ranges and species
 * are checked by the database (20261221120000_neck_details.sql); a test compares the two.
 */

/** The heel's styles; "rounded" is the heel the model always had. */
export const HEEL_STYLES = ["rounded", "pointed", "square"] as const;
export type HeelStyle = (typeof HEEL_STYLES)[number];

/** The heel's length along the neck, ending at the body's neck end, in mm. */
export const HEEL_LENGTH: FieldLimit = { min: 40, max: 120 };
/** How far the heel's cap stops above the back, in mm. */
export const HEEL_GAP: FieldLimit = { min: 0, max: 40 };
/** The volute's length along the neck, in mm. */
export const VOLUTE_LENGTH: FieldLimit = { min: 20, max: 80 };
/** How much deeper the neck's back is at the nut with a volute, in mm. */
export const VOLUTE_DEPTH = 5;
/** The share of the volute's length on the body's side of the nut; the rest is behind it. */
export const VOLUTE_TOWARDS_BODY = 0.65;

/** The species a headstock veneer can be. */
export const VENEER_SPECIES = [
  "spruce",
  "cedar",
  "mahogany",
  "rosewood",
  "maple",
  "koa",
  "walnut",
  "ebony",
] as const;
export type VeneerSpecies = (typeof VENEER_SPECIES)[number];

export interface NeckDetails {
  readonly heelStyle: HeelStyle;
  readonly heelLength: number;
  readonly heelGap: number;
  readonly volute: boolean;
  /** Kept while the volute is off, so turning it on again restores it. */
  readonly voluteLength: number;
  /** Null for the default face veneer. */
  readonly faceVeneer: VeneerSpecies | null;
  /** Null for no back veneer. */
  readonly backVeneer: VeneerSpecies | null;
}

/** The look the model always had. */
export const NECK_DEFAULTS: NeckDetails = {
  heelStyle: "rounded",
  heelLength: 80,
  heelGap: 2,
  volute: false,
  voluteLength: 45,
  faceVeneer: null,
  backVeneer: null,
};

export const isHeelStyle = (value: unknown): value is HeelStyle =>
  (HEEL_STYLES as readonly unknown[]).includes(value);

export const isVeneerSpecies = (value: unknown): value is VeneerSpecies =>
  (VENEER_SPECIES as readonly unknown[]).includes(value);

const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * The heel's weight at `y` (mm from the body's neck end, negative towards the nut): 0
 * along the shaft, 1 at the body. A square heel drops more abruptly near the body.
 */
export function heelWeight(details: NeckDetails, y: number): number {
  const k = clamp01((y + details.heelLength) / details.heelLength);
  return details.heelStyle === "square" ? k * k : smooth(k);
}

/**
 * The volute's weight at `y`, with the nut at `nutY`: 1 at the nut, falling smoothly to 0
 * at 65 % of its length towards the body and 35 % towards the headstock; 0 without one.
 */
export function voluteWeight(details: NeckDetails, y: number, nutY: number): number {
  if (!details.volute) return 0;
  const reach =
    y >= nutY
      ? details.voluteLength * VOLUTE_TOWARDS_BODY
      : details.voluteLength * (1 - VOLUTE_TOWARDS_BODY);
  return 1 - smooth(clamp01(Math.abs(y - nutY) / reach));
}
