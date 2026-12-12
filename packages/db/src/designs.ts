/**
 * A design's stored curve constants (guitar-design: Body Outline Curve): for each of the
 * four spans, two handle lengths from 0.05 to 0.95. The database checks the shape with
 * `public.design_curve_is_valid`.
 */
export interface DesignCurve {
  shoulder: [number, number];
  upperWaist: [number, number];
  lowerWaist: [number, number];
  tail: [number, number];
}

/** The keys of a stored curve, in drawing order. */
export const DESIGN_CURVE_KEYS = ["shoulder", "upperWaist", "lowerWaist", "tail"] as const;
