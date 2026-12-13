import { describe, expect, it } from "vitest";
import { guitarModel } from "./model.ts";
import {
  bridgeCornerRadius,
  bridgeOutline,
  bridgeOutlineIsValid,
  bridgeRect,
  bridgeShapeOf,
  onBridge,
} from "./neck.ts";
import { plan } from "./plan.ts";
import { warnings } from "./readouts.ts";
import { bodyTemplate } from "./templates.ts";
import { orchestra } from "./test-support/designs.ts";
import type { BridgeOutline, Point } from "./types.ts";
import { woodNeed } from "./woods.ts";

/** A traced bridge 160 × 30 mm with a point at 0.5 of the half width and 0.6 of the depth. */
const TRACED: BridgeOutline = {
  width: 160,
  depth: 30,
  points: [
    [0, 0],
    [1, 0],
    [1, 0.5],
    [0.5, 0.6],
    [0, 1],
  ],
};
/** A traced rectangle 152 × 18 mm. */
const SHALLOW: BridgeOutline = {
  width: 152,
  depth: 18,
  points: [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ],
};
const traced = (outline: BridgeOutline = TRACED, values = {}) =>
  orchestra({ bridgeShape: "traced", bridgeOutline: outline, ...values });

describe("Traced Bridge Storage: the outline's rules", () => {
  it("accepts a valid outline", () => {
    expect(bridgeOutlineIsValid(TRACED)).toBe(true);
    expect(bridgeOutlineIsValid(SHALLOW)).toBe(true);
  });

  it.each([
    ["no outline", null],
    ["an array", [[0, 0]]],
    ["a width of 90", { ...TRACED, width: 90 }],
    ["a width of 221", { ...TRACED, width: 221 }],
    ["a depth of 14", { ...TRACED, depth: 14 }],
    ["a depth of 90", { ...TRACED, depth: 90 }],
    [
      "2 points",
      {
        ...TRACED,
        points: [
          [0, 0],
          [0, 1],
        ],
      },
    ],
    ["97 points", { ...TRACED, points: [[0, 0], ...Array(95).fill([0.5, 0.5]), [0, 1]] }],
    [
      "a point outside 0 to 1",
      {
        ...TRACED,
        points: [
          [0, 0],
          [1.2, 0.5],
          [0, 1],
        ],
      },
    ],
    [
      "a NaN",
      {
        ...TRACED,
        points: [
          [0, 0],
          [Number.NaN, 0.5],
          [0, 1],
        ],
      },
    ],
    [
      "a first point off the centreline",
      {
        ...TRACED,
        points: [
          [0.1, 0],
          [1, 0.5],
          [0, 1],
        ],
      },
    ],
    [
      "a last point off the centreline",
      {
        ...TRACED,
        points: [
          [0, 0],
          [1, 0.5],
          [0.2, 1],
        ],
      },
    ],
    ["a missing width", { depth: 30, points: TRACED.points }],
  ])("refuses %s", (_, outline) => {
    expect(bridgeOutlineIsValid(outline)).toBe(false);
  });
});

describe("Traced Bridge", () => {
  it("places the outline: foremost point 10 mm nearer the neck than the scale line", () => {
    const design = traced();
    expect(bridgeShapeOf(design)).toBe("traced");
    const rect = bridgeRect(design);
    expect(rect.x).toBe(-80);
    expect(rect.width).toBe(160);
    expect(rect.y).toBeCloseTo(277.4, 1);
    expect(rect.y + rect.height).toBeCloseTo(307.4, 1);
    const polygon = bridgeOutline(design) as readonly Point[];
    // The point at (0.5, 0.6), on both sides, 40 mm from the centreline and 295.4 from the neck end.
    for (const sign of [1, -1]) {
      const point = polygon.find(
        ([x, y]) => Math.abs(x - sign * 40) < 1e-9 && Math.abs(y - 295.4) < 0.05,
      );
      expect(point).toBeDefined();
    }
    // Closed by its mirror: the ends on the centreline appear once.
    expect(polygon).toHaveLength(2 * TRACED.points.length - 2);
    expect(bridgeCornerRadius(design)).toBe(0);
  });

  it("falls back to the guitar type's bridge without a valid outline", () => {
    const design = orchestra({ bridgeShape: "traced", bridgeOutline: null });
    expect(bridgeShapeOf(design)).toBe("belly");
    expect(bridgeOutline(design)).toBeNull();
    expect(bridgeRect(design).width).toBe(152);
  });

  it("is null for the generic shapes", () => {
    expect(bridgeOutline(orchestra())).toBeNull();
    expect(bridgeOutline(orchestra({ bridgeShape: "pyramid", bridgeOutline: TRACED }))).toBeNull();
  });

  it("is drawn by the plan, the body template and the model", () => {
    const design = traced();
    const polygon = bridgeOutline(design);
    expect(plan(design).bridgeOutline).toEqual(polygon);
    expect(plan(design).bridgeShape).toBe("traced");
    expect(bodyTemplate(design).bridgeOutline).toEqual(polygon);
    expect(guitarModel(design).bridge.outline).toEqual(polygon);
    expect(guitarModel(design).bridge.width).toBe(160);
    expect(plan(orchestra()).bridgeOutline).toBeNull();
  });

  it("sizes the bridge wood from the traced bridge (Wood size)", () => {
    const need = woodNeed(traced(), "bridge", 1);
    expect(need.length).toBe(160);
    expect(need.width).toBe(30);
  });

  it("tells whether a point is on the bridge", () => {
    const design = traced();
    expect(onBridge(design, [0, 290])).toBe(true);
    expect(onBridge(design, [70, 300])).toBe(false);
    expect(onBridge(orchestra(), [0, 290])).toBe(true);
    expect(onBridge(orchestra(), [0, 320])).toBe(false);
  });
});

describe("Design Warnings: the saddle on the bridge", () => {
  it("holds when an end of the saddle is behind a shallow traced bridge", () => {
    const design = traced(SHALLOW, { compBass: 9 });
    expect(warnings(design)).toContain("saddleOffBridge");
  });

  it("does not hold with the saddle on the bridge", () => {
    expect(warnings(traced(SHALLOW, { compBass: 7 }))).not.toContain("saddleOffBridge");
    expect(warnings(orchestra())).not.toContain("saddleOffBridge");
    expect(warnings(orchestra({ compBass: 10, compTreble: 10 }))).not.toContain("saddleOffBridge");
  });

  it("uses a traced bridge's depth for the tail warning", () => {
    const deep = { ...SHALLOW, depth: 80 };
    expect(warnings(traced(deep, { bodyLength: 380 }))).toContain("bridgeNearTail");
    expect(warnings(traced(SHALLOW, { bodyLength: 380 }))).not.toContain("bridgeNearTail");
  });
});
