import { describe, expect, it } from "vitest";
import {
  curveIsValid,
  type DesignInput,
  LIMITS,
  RULE_FIELDS,
  validateDesign,
  withinLimit,
} from "./limits.ts";
import { BODY_SHAPES } from "./shapes.ts";
import { orchestra } from "./test-support/designs.ts";
import { DESIGN_FIELDS, type DesignField } from "./types.ts";

function input(overrides: Partial<Record<DesignField, number | null>> = {}): DesignInput {
  const d = orchestra();
  const values = Object.fromEntries(DESIGN_FIELDS.map((f) => [f, d[f]])) as Record<
    DesignField,
    number | null
  >;
  return { ...values, ...overrides };
}

const codes = (overrides: Partial<Record<DesignField, number | null>>) => {
  const result = validateDesign(input(overrides));
  return result.errors.map((e) => `${e.code}:${e.field}`);
};

describe("ranges", () => {
  it("matches the spec's ranges", () => {
    expect(LIMITS).toMatchObject({
      bodyLength: { min: 300, max: 600 },
      upperBoutWidth: { min: 180, max: 360 },
      waistWidth: { min: 150, max: 320 },
      lowerBoutWidth: { min: 250, max: 460 },
      depthNeck: { min: 60, max: 130 },
      depthTail: { min: 70, max: 140 },
      soundholeDiameter: { min: 50, max: 130 },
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
    });
  });

  it("accepts the defaults", () => {
    expect(validateDesign(input())).toEqual({ valid: true, values: input(), errors: [] });
  });

  describe.each(DESIGN_FIELDS)("%s", (field) => {
    const { min, max, integer } = LIMITS[field];
    const step = integer === true ? 1 : 0.1;
    const code = field === "fretCount" ? "wholeNumber" : "range";

    it("accepts both bounds", () => {
      expect(withinLimit(min, LIMITS[field])).toBe(true);
      expect(withinLimit(max, LIMITS[field])).toBe(true);
    });

    it("refuses values just outside, missing, NaN and infinity", () => {
      for (const value of [min - step, max + step, null, Number.NaN, Number.POSITIVE_INFINITY]) {
        expect(withinLimit(value, LIMITS[field])).toBe(false);
        expect(codes({ [field]: value })).toContain(`${code}:${field}`);
      }
    });

    it("reports the field's bounds", () => {
      const result = validateDesign(input({ [field]: null }));
      expect(result.errors).toContainEqual({ code, field, min, max });
    });
  });

  it("refuses a fractional fret count with the whole-number message", () => {
    expect(codes({ fretCount: 19.5 })).toEqual(["wholeNumber:fretCount"]);
  });

  it("refuses a body length of 250 and accepts 480", () => {
    expect(codes({ bodyLength: 250 })).toEqual(["range:bodyLength"]);
    expect(codes({ bodyLength: 480 })).toEqual([]);
  });

  it("refuses a bass compensation of 12", () => {
    expect(codes({ compBass: 12 })).toEqual(["range:compBass"]);
  });
});

describe("rules between fields", () => {
  it("wants the waist narrower than both bouts", () => {
    expect(codes({ upperBoutWidth: 286, waistWidth: 286 })).toEqual(["waistNarrower:waistWidth"]);
    expect(codes({ upperBoutWidth: 286, waistWidth: 290 })).toEqual(["waistNarrower:waistWidth"]);
    expect(codes({ lowerBoutWidth: 260, waistWidth: 260 })).toEqual(["waistNarrower:waistWidth"]);
    expect(codes({ upperBoutWidth: 286, waistWidth: 285.9 })).toEqual([]);
  });

  it("wants the positions in order and 20 mm apart", () => {
    const order = ["positionsInOrder:lowerBoutPosition"];
    expect(codes({ upperBoutPosition: 20, waistPosition: 40, lowerBoutPosition: 60 })).toEqual([]);
    expect(codes({ waistPosition: 95 + 19.9 })).toEqual(order);
    expect(codes({ lowerBoutPosition: 188 + 19.9 })).toEqual(order);
    expect(codes({ lowerBoutPosition: 492 - 19.9 })).toEqual(order);
    expect(codes({ lowerBoutPosition: 472 })).toEqual([]);
    expect(codes({ upperBoutPosition: 200, waistPosition: 150 })).toEqual(order);
    expect(RULE_FIELDS.positionsInOrder).toEqual([
      "upperBoutPosition",
      "waistPosition",
      "lowerBoutPosition",
    ]);
  });

  it("wants the soundhole on the body", () => {
    expect(codes({ soundholePosition: 40 })).toEqual(["soundholeOnBody:soundholePosition"]);
    expect(codes({ soundholePosition: 50 })).toEqual(["soundholeOnBody:soundholePosition"]);
    expect(codes({ soundholePosition: 50.1 })).toEqual([]);
    expect(codes({ soundholePosition: 442 })).toEqual(["soundholeOnBody:soundholePosition"]);
    expect(codes({ soundholePosition: 441.9 })).toEqual([]);
  });

  it("wants the fretboard at least as wide as the nut", () => {
    expect(codes({ nutWidth: 52, fretboardWidth12: 50 })).toEqual([
      "fretboardAtLeastNut:fretboardWidth12",
    ]);
    expect(codes({ nutWidth: 52, fretboardWidth12: 52 })).toEqual([]);
  });

  it("wants the headstock at least as wide as the nut", () => {
    expect(codes({ nutWidth: 58, headstockWidth: 56, fretboardWidth12: 60 })).toEqual([
      "headstockAtLeastNut:headstockWidth",
    ]);
    expect(codes({ nutWidth: 58, headstockWidth: 58, fretboardWidth12: 60 })).toEqual([]);
  });

  it("wants the tail at least as deep as the neck end", () => {
    expect(codes({ depthNeck: 100, depthTail: 95 })).toEqual(["tailAtLeastNeck:depthTail"]);
    expect(codes({ depthNeck: 100, depthTail: 99.9 })).toEqual(["tailAtLeastNeck:depthTail"]);
    expect(codes({ depthNeck: 100, depthTail: 100 })).toEqual([]);
    expect(codes({ depthNeck: 130, depthTail: 70 })).toEqual(["tailAtLeastNeck:depthTail"]);
    expect(codes({ depthNeck: null, depthTail: 70 })).toEqual(["range:depthNeck"]);
  });

  it("skips a rule while one of its fields is out of range", () => {
    expect(codes({ waistWidth: 300, upperBoutWidth: null })).toEqual(["range:upperBoutWidth"]);
  });
});

describe("curveIsValid", () => {
  const good = BODY_SHAPES.orchestra.curve;

  it("accepts the built-in curves and the bounds", () => {
    expect(curveIsValid(good)).toBe(true);
    expect(curveIsValid({ ...good, tail: [0.05, 0.95] })).toBe(true);
  });

  it("refuses wrong keys, lengths and values", () => {
    expect(curveIsValid(null)).toBe(false);
    expect(curveIsValid([])).toBe(false);
    expect(curveIsValid({ ...good, extra: [0.5, 0.5] })).toBe(false);
    const { tail: _, ...missing } = good;
    expect(curveIsValid(missing)).toBe(false);
    expect(curveIsValid({ ...good, tail: [0.5] })).toBe(false);
    expect(curveIsValid({ ...good, tail: [0.5, 0.5, 0.5] })).toBe(false);
    expect(curveIsValid({ ...good, tail: [0.049, 0.5] })).toBe(false);
    expect(curveIsValid({ ...good, tail: [0.5, 0.951] })).toBe(false);
    expect(curveIsValid({ ...good, tail: ["0.5", 0.5] })).toBe(false);
    expect(curveIsValid({ ...good, tail: 0.5 })).toBe(false);
  });
});
