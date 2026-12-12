import { DESIGN_FIELDS, type DesignCurve, type DesignField, type DesignValues } from "./types.ts";

export interface FieldLimit {
  readonly min: number;
  readonly max: number;
  /** Whole numbers only. */
  readonly integer?: boolean;
}

/**
 * The range of every input, inclusive. The position ranges are the widest the rules
 * between fields allow at the largest body; the rules then narrow them. The same
 * bounds are written in the `guitar_designs` migration, and a test compares them.
 */
export const LIMITS: Readonly<Record<DesignField, FieldLimit>> = {
  bodyLength: { min: 300, max: 600 },
  upperBoutWidth: { min: 180, max: 360 },
  waistWidth: { min: 150, max: 320 },
  lowerBoutWidth: { min: 250, max: 460 },
  upperBoutPosition: { min: 20, max: 540 },
  waistPosition: { min: 40, max: 560 },
  lowerBoutPosition: { min: 60, max: 580 },
  depthNeck: { min: 60, max: 130 },
  depthTail: { min: 70, max: 140 },
  soundholeDiameter: { min: 50, max: 130 },
  soundholePosition: { min: 25, max: 575 },
  scaleLength: { min: 500, max: 700 },
  bodyJoinFret: { min: 12, max: 14, integer: true },
  fretCount: { min: 17, max: 24, integer: true },
  nutWidth: { min: 38, max: 60 },
  fretboardWidth12: { min: 45, max: 75 },
  compTreble: { min: 0, max: 10 },
  compBass: { min: 0, max: 10 },
  saddleSpacing: { min: 45, max: 70 },
  headstockLength: { min: 120, max: 250 },
  headstockWidth: { min: 55, max: 110 },
};

/** The body join frets the designer offers. */
export const BODY_JOIN_FRETS: readonly number[] = [12, 13, 14];

/** The smallest distance between successive positions, and from the tail, in mm. */
export const POSITION_GAP = 20;

/** The bounds of every curve constant. */
export const CURVE_LIMIT: FieldLimit = { min: 0.05, max: 0.95 };

export type DesignError =
  | {
      readonly code: "range";
      readonly field: DesignField;
      readonly min: number;
      readonly max: number;
    }
  | {
      readonly code: "wholeNumber";
      readonly field: DesignField;
      readonly min: number;
      readonly max: number;
    }
  | { readonly code: "waistNarrower"; readonly field: "waistWidth" }
  | { readonly code: "positionsInOrder"; readonly field: "lowerBoutPosition" }
  | { readonly code: "tailAtLeastNeck"; readonly field: "depthTail" }
  | { readonly code: "soundholeOnBody"; readonly field: "soundholePosition" }
  | { readonly code: "fretCountAboveJoin"; readonly field: "fretCount" }
  | { readonly code: "fretboardAtLeastNut"; readonly field: "fretboardWidth12" }
  | { readonly code: "headstockAtLeastNut"; readonly field: "headstockWidth" };

/** Which fields each rule between fields marks invalid. */
export const RULE_FIELDS: Readonly<
  Record<Exclude<DesignError["code"], "range" | "wholeNumber">, readonly DesignField[]>
> = {
  waistNarrower: ["waistWidth"],
  positionsInOrder: ["upperBoutPosition", "waistPosition", "lowerBoutPosition"],
  tailAtLeastNeck: ["depthTail"],
  soundholeOnBody: ["soundholePosition"],
  fretCountAboveJoin: ["fretCount"],
  fretboardAtLeastNut: ["fretboardWidth12"],
  headstockAtLeastNut: ["headstockWidth"],
};

/** The inputs as parsed numbers; `null` is an empty or non-numeric entry. */
export type DesignInput = Readonly<Record<DesignField, number | null>>;

export type Validation =
  | { readonly valid: true; readonly values: DesignValues; readonly errors: readonly [] }
  | { readonly valid: false; readonly errors: readonly DesignError[] };

/** True when `value` is a finite number inside `limit`. */
export function withinLimit(value: number | null, limit: FieldLimit): value is number {
  if (value === null || !Number.isFinite(value)) return false;
  if (limit.integer === true && !Number.isInteger(value)) return false;
  return value >= limit.min && value <= limit.max;
}

/**
 * Validates every input against its range, then the rules between fields
 * (spec: Body, Soundhole, Neck, Bridge and Headstock Inputs). A rule is checked only
 * when every field it reads is in range, so each error has one cause.
 */
export function validateDesign(input: DesignInput): Validation {
  const errors: DesignError[] = [];
  const ok = new Set<DesignField>();
  for (const field of DESIGN_FIELDS) {
    const limit = LIMITS[field];
    if (withinLimit(input[field], limit)) {
      ok.add(field);
    } else {
      errors.push({
        code: field === "fretCount" ? "wholeNumber" : "range",
        field,
        min: limit.min,
        max: limit.max,
      } as DesignError);
    }
  }
  const all = (...fields: DesignField[]) => fields.every((f) => ok.has(f));
  const v = (field: DesignField) => input[field] as number;

  if (
    all("waistWidth", "upperBoutWidth", "lowerBoutWidth") &&
    !(v("waistWidth") < v("upperBoutWidth") && v("waistWidth") < v("lowerBoutWidth"))
  ) {
    errors.push({ code: "waistNarrower", field: "waistWidth" });
  }
  if (
    all("upperBoutPosition", "waistPosition", "lowerBoutPosition", "bodyLength") &&
    !positionsInOrder(
      v("upperBoutPosition"),
      v("waistPosition"),
      v("lowerBoutPosition"),
      v("bodyLength"),
    )
  ) {
    errors.push({ code: "positionsInOrder", field: "lowerBoutPosition" });
  }
  if (all("depthNeck", "depthTail") && !(v("depthTail") >= v("depthNeck"))) {
    errors.push({ code: "tailAtLeastNeck", field: "depthTail" });
  }
  if (all("soundholePosition", "soundholeDiameter", "bodyLength")) {
    const half = v("soundholeDiameter") / 2;
    if (!(v("soundholePosition") - half > 0 && v("soundholePosition") + half < v("bodyLength"))) {
      errors.push({ code: "soundholeOnBody", field: "soundholePosition" });
    }
  }
  // Stryker disable all: unreachable while the ranges hold (fret count from 17, join fret
  // at most 14); kept because the spec states the rule and the database enforces it.
  if (all("fretCount", "bodyJoinFret") && !(v("fretCount") > v("bodyJoinFret"))) {
    errors.push({ code: "fretCountAboveJoin", field: "fretCount" });
  }
  // Stryker restore all
  if (all("fretboardWidth12", "nutWidth") && !(v("fretboardWidth12") >= v("nutWidth"))) {
    errors.push({ code: "fretboardAtLeastNut", field: "fretboardWidth12" });
  }
  if (all("headstockWidth", "nutWidth") && !(v("headstockWidth") >= v("nutWidth"))) {
    errors.push({ code: "headstockAtLeastNut", field: "headstockWidth" });
  }

  if (errors.length > 0) return { valid: false, errors };
  return { valid: true, values: input as DesignValues, errors: [] };
}

function positionsInOrder(upper: number, waist: number, lower: number, length: number): boolean {
  return (
    // Stryker disable next-line ConditionalExpression,EqualityOperator: the rule runs only
    // when upperBoutPosition is in range, and its range starts at POSITION_GAP.
    upper >= POSITION_GAP &&
    waist - upper >= POSITION_GAP &&
    lower - waist >= POSITION_GAP &&
    length - lower >= POSITION_GAP
  );
}

/** True when the curve has exactly the four spans, each two constants from 0.05 to 0.95. */
export function curveIsValid(curve: unknown): curve is DesignCurve {
  if (typeof curve !== "object" || curve === null || Array.isArray(curve)) return false;
  const keys = Object.keys(curve).sort();
  const expected = ["lowerWaist", "shoulder", "tail", "upperWaist"];
  if (keys.length !== expected.length || keys.some((k, i) => k !== expected[i])) return false;
  return Object.values(curve).every(
    (pair) =>
      Array.isArray(pair) &&
      pair.length === 2 &&
      pair.every((n) => typeof n === "number" && withinLimit(n, CURVE_LIMIT)),
  );
}
