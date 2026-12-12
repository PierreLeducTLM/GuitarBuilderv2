import { describe, expect, it } from "vitest";
import { curveIsValid, validateDesign } from "./limits.ts";
import {
  BODY_SHAPE_IDS,
  BODY_SHAPES,
  GUITAR_TYPES,
  newDesignValues,
  SUGGESTED_SHAPE,
  TYPE_DEFAULTS,
} from "./shapes.ts";

describe("Built-in Body Shapes", () => {
  it("lists the three shapes in order", () => {
    expect(BODY_SHAPE_IDS).toEqual(["classical", "orchestra", "dreadnought"]);
  });

  it("gives the Classical defaults", () => {
    expect(BODY_SHAPES.classical.body).toEqual({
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
    });
  });

  it("gives the Orchestra defaults", () => {
    expect(BODY_SHAPES.orchestra.body).toEqual({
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
    });
  });

  it("gives the Dreadnought defaults", () => {
    expect(BODY_SHAPES.dreadnought.body).toEqual({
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
    });
  });
});

describe("Body Outline Curve constants", () => {
  it.each([
    ["classical", [0.74, 0.6, 0.55, 0.45, 0.46, 0.6, 0.64, 0.7]],
    ["orchestra", [0.78, 0.62, 0.55, 0.45, 0.46, 0.6, 0.64, 0.72]],
    ["dreadnought", [0.9, 0.68, 0.55, 0.45, 0.46, 0.6, 0.66, 0.76]],
  ] as const)("%s has a to h = %j", (id, constants) => {
    const { shoulder, upperWaist, lowerWaist, tail } = BODY_SHAPES[id].curve;
    expect([...shoulder, ...upperWaist, ...lowerWaist, ...tail]).toEqual(constants);
    expect(curveIsValid(BODY_SHAPES[id].curve)).toBe(true);
  });
});

describe("Guitar Type Defaults", () => {
  it("gives the classical defaults", () => {
    expect(TYPE_DEFAULTS.classical).toEqual({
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
    });
  });

  it("gives the steel-string defaults", () => {
    expect(TYPE_DEFAULTS.steel_string).toEqual({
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
    });
  });

  it("suggests Classical for classical and Orchestra for steel-string", () => {
    expect(SUGGESTED_SHAPE).toEqual({ classical: "classical", steel_string: "orchestra" });
  });
});

describe("newDesignValues", () => {
  it("joins the shape's body and curve with the type's neck values", () => {
    const values = newDesignValues("steel_string", "orchestra");
    expect(values).toMatchObject({ ...BODY_SHAPES.orchestra.body, ...TYPE_DEFAULTS.steel_string });
    expect(values.curve).toEqual(BODY_SHAPES.orchestra.curve);
    expect(values.guitarType).toBe("steel_string");
  });

  it("is valid for every type and shape", () => {
    for (const type of GUITAR_TYPES) {
      for (const shape of BODY_SHAPE_IDS) {
        expect(validateDesign(newDesignValues(type, shape)).valid).toBe(true);
      }
    }
  });
});
