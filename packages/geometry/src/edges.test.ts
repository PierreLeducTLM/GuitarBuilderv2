// Edges the worked examples do not reach: rule wiring, exact warning boundaries, the
// mirrored outline path, the plan's frame and the identities of the built-in lists.
import { describe, expect, it } from "vitest";
import {
  BODY_JOIN_FRETS,
  BODY_SHAPE_IDS,
  BODY_SHAPES,
  curveIsValid,
  DESIGN_FIELDS,
  type DesignInput,
  fretboard,
  fretboardWidthAt,
  fretDistance,
  GUITAR_TYPES,
  LIMITS,
  nutPosition,
  outlinePath,
  outlineSpans,
  PLAN_MARGIN,
  plan,
  pointOnSpan,
  RULE_FIELDS,
  readouts,
  scaleLinePosition,
  sideLength,
  validateDesign,
  warnings,
  withinLimit,
} from "./index.ts";
import { classical, orchestra } from "./test-support/designs.ts";

const input = (overrides: Partial<Record<keyof DesignInput, number | null>> = {}): DesignInput => {
  const d = orchestra();
  return {
    ...(Object.fromEntries(DESIGN_FIELDS.map((f) => [f, d[f]])) as Record<
      keyof DesignInput,
      number
    >),
    ...overrides,
  };
};

describe("built-in lists", () => {
  it("name every shape, type and join fret", () => {
    expect(BODY_JOIN_FRETS).toEqual([12, 13, 14]);
    expect(GUITAR_TYPES).toEqual(["classical", "steel_string"]);
    for (const id of BODY_SHAPE_IDS) expect(BODY_SHAPES[id].id).toBe(id);
  });

  it("tie each rule to the fields it reads", () => {
    expect(RULE_FIELDS).toEqual({
      waistNarrower: ["waistWidth"],
      positionsInOrder: ["upperBoutPosition", "waistPosition", "lowerBoutPosition"],
      tailAtLeastNeck: ["depthTail"],
      soundholeOnBody: ["soundholePosition"],
      fretCountAboveJoin: ["fretCount"],
      fretboardAtLeastNut: ["fretboardWidth12"],
      headstockAtLeastNut: ["headstockWidth"],
    });
  });
});

describe("validateDesign", () => {
  it("is invalid whenever it reports an error", () => {
    const result = validateDesign(input({ bodyLength: 250 }));
    expect(result.valid).toBe(false);
  });

  it("checks the soundhole only when its three fields are in range", () => {
    for (const overrides of [
      { soundholePosition: null },
      { soundholeDiameter: null },
      { soundholeDiameter: 140 },
      { bodyLength: 700 },
    ]) {
      const result = validateDesign(input(overrides));
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.errors.map((e) => e.code)).toEqual(["range"]);
      }
    }
  });
});

describe("withinLimit", () => {
  it("refuses a missing value even where the range starts at 0", () => {
    expect(withinLimit(null, LIMITS.compTreble)).toBe(false);
    expect(withinLimit(0, LIMITS.compTreble)).toBe(true);
  });
});

describe("curveIsValid", () => {
  it("refuses other keys, even as many", () => {
    const { tail, ...rest } = orchestra().curve;
    expect(curveIsValid({ ...rest, other: tail })).toBe(false);
    expect(curveIsValid({ ...orchestra().curve, extra: [0.5, 0.5] })).toBe(false);
    expect(curveIsValid(orchestra().curve)).toBe(true);
  });
});

describe("fret table geometry", () => {
  it("places each fret below the nut at its width", () => {
    const d = orchestra();
    const nutY = nutPosition(d);
    const twelfth = fretboard(d).frets[11];
    expect(twelfth?.y).toBeCloseTo(nutY + fretDistance(d.scaleLength, 12), 9);
    expect(twelfth?.halfWidth).toBeCloseTo(57 / 2, 9);
    expect(fretboard(d).frets[0]?.halfWidth).toBeCloseTo(
      fretboardWidthAt(d, fretDistance(d.scaleLength, 1)) / 2,
      9,
    );
  });
});

describe("warning boundaries", () => {
  // Classical at 650/12: P = 325 exactly, bridge front 315, rear 343.
  it("warns when the bridge is level with the waist", () => {
    const d = orchestra();
    expect(
      warnings({ ...d, waistPosition: scaleLinePosition(d.scaleLength, d.bodyJoinFret) }),
    ).toContain("bridgeAboveWaist");
  });

  it("does not warn about the tail at exactly 30 mm, and does past it", () => {
    expect(warnings(classical({ bodyLength: 373 }))).not.toContain("bridgeNearTail");
    expect(warnings(classical({ bodyLength: 372.9 }))).toContain("bridgeNearTail");
  });

  it("does not warn when the soundhole just meets the fretboard end", () => {
    const d = classical();
    const end = fretboard(d).endPosition;
    const touching = { ...d, soundholePosition: end + d.soundholeDiameter / 2 };
    expect(readouts(touching).fretboardToSoundhole).toBe(0);
    expect(warnings(touching)).not.toContain("fretboardOverSoundhole");
  });

  it("warns when the soundhole's far edge meets the bridge", () => {
    expect(warnings(classical({ soundholePosition: 272 }))).toContain("soundholeReachesBridge");
    expect(warnings(classical({ soundholePosition: 271.9 }))).not.toContain(
      "soundholeReachesBridge",
    );
  });
});

describe("outline path", () => {
  it("returns along the mirrored spans from the tail to the neck end", () => {
    const spans = outlineSpans(orchestra());
    const d = outlinePath(orchestra());
    const numbers = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
    // M 0 0, four spans of three points, then four mirrored spans of three points.
    const mirrored = numbers.slice(2 + 4 * 6);
    const expected = [...spans]
      .reverse()
      .flatMap((s) => [-s[2][0], s[2][1], -s[1][0], s[1][1], -s[0][0], s[0][1]]);
    expect(mirrored).toHaveLength(expected.length);
    mirrored.forEach((value, i) => {
      expect(value).toBeCloseTo(expected[i] ?? Number.NaN, 3);
    });
    expect(d.endsWith("0 0 Z")).toBe(true);
  });
});

describe("side length", () => {
  it("matches a dense polyline within the tolerance of 0.001 mm per span", () => {
    const d = orchestra();
    let reference = 0;
    for (const span of outlineSpans(d)) {
      let previous = pointOnSpan(span, 0);
      const steps = 20_000;
      for (let i = 1; i <= steps; i++) {
        const point = pointOnSpan(span, i / steps);
        reference += Math.hypot(point[0] - previous[0], point[1] - previous[1]);
        previous = point;
      }
    }
    expect(Math.abs(sideLength(d) - reference)).toBeLessThan(0.004);
  });
});

describe("plan frame", () => {
  it("frames the Orchestra defaults with the margins around the widest part", () => {
    const d = orchestra();
    const drawing = plan(d);
    const halfWidest = 381 / 2;
    const lengthX = -halfWidest - 24;
    const topY = nutPosition(d) - d.headstockLength;
    const [x, y, width, height] = drawing.viewBox;
    expect(x).toBeCloseTo(lengthX - PLAN_MARGIN / 2, 9);
    expect(y).toBeCloseTo(topY - PLAN_MARGIN / 2, 9);
    expect(width).toBeCloseTo(halfWidest + PLAN_MARGIN - (lengthX - PLAN_MARGIN / 2), 9);
    expect(height).toBeCloseTo(d.bodyLength + PLAN_MARGIN / 2 - (topY - PLAN_MARGIN / 2), 9);
    expect(drawing.dimensions[0]?.label).toEqual([lengthX - 4, d.bodyLength / 2]);
  });
});
