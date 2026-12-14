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
  /** The heel cap's species (Heel Cap); null for none. */
  readonly heelCap: VeneerSpecies | null;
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
  heelCap: null,
};

export const isHeelStyle = (value: unknown): value is HeelStyle =>
  (HEEL_STYLES as readonly unknown[]).includes(value);

export const isVeneerSpecies = (value: unknown): value is VeneerSpecies =>
  (VENEER_SPECIES as readonly unknown[]).includes(value);

const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * How flat the neck's back is at the volute's crest, from 0 (rounded) to 1: nearly flat, so
 * the ridge spans the neck's back. It rounds again towards the body and flattens fully into
 * the headstock's back behind the nut.
 */
export const VOLUTE_CREST_FLAT = 0.85;

/**
 * Behind the nut, the share of the volute's blend into the headstock's back that its centre
 * takes: the centre meets the headstock's back sooner than its sides, so that seen from the
 * back the volute's end is a smile.
 */
export const VOLUTE_SMILE = 0.4;

/**
 * The volute's weight at `y`, with the nut at `nutY` (Volute on the Model): 1 at its crest,
 * the nut. Towards the body it falls as (1 − k)² over 65 % of its length, a concave rise
 * from the shaft that is steepest at the crest; behind the nut it falls smoothly to 0 over
 * the rest at the section's sides (`across` 1), and over VOLUTE_SMILE of it at its centre
 * (`across` 0), where the neck's back has blended into the headstock's. 0 without a volute.
 */
export function voluteWeight(details: NeckDetails, y: number, nutY: number, across = 1): number {
  if (!details.volute) return 0;
  if (y >= nutY) {
    const k = clamp01((y - nutY) / (details.voluteLength * VOLUTE_TOWARDS_BODY));
    return (1 - k) ** 2;
  }
  const share = VOLUTE_SMILE + (1 - VOLUTE_SMILE) * across * across;
  const k = clamp01((nutY - y) / (details.voluteLength * (1 - VOLUTE_TOWARDS_BODY) * share));
  return 1 - smooth(k);
}
