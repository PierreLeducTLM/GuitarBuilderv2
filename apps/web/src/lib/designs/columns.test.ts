import type { Json } from "@gb/db";
import { describe, expect, it } from "vitest";
import { defaultShapes, rowShapes, sameShapes, shapeColumns } from "./columns";

const OUTLINE = [
  [0.7, 0.05],
  [1, 0.2],
  [0, 1],
];

const BRIDGE = {
  width: 160,
  depth: 30,
  points: [
    [0, 0],
    [1, 0.5],
    [0, 1],
  ],
};
/** A row with a paddle headstock and a belly bridge. */
const ROW = {
  headstock_shape: "paddle",
  headstock_outline: null as Json,
  bridge_shape: "belly",
  bridge_outline: null as Json,
};

describe("part shape columns", () => {
  it("gives a new design a paddle and its type's bridge", () => {
    expect(defaultShapes("steel_string")).toEqual({
      headstockShape: "paddle",
      headstockOutline: null,
      bridgeShape: "belly",
      bridgeOutline: null,
    });
    expect(defaultShapes("classical").bridgeShape).toBe("rectangle");
  });

  it("reads valid shapes, and a traced headstock with its outline", () => {
    expect(rowShapes({ ...ROW, headstock_shape: "crowned", bridge_shape: "pyramid" })).toEqual({
      headstockShape: "crowned",
      headstockOutline: null,
      bridgeShape: "pyramid",
      bridgeOutline: null,
    });
    expect(rowShapes({ ...ROW, headstock_shape: "traced", headstock_outline: OUTLINE })).toEqual({
      headstockShape: "traced",
      headstockOutline: OUTLINE,
      bridgeShape: "belly",
      bridgeOutline: null,
    });
  });

  it("reads a traced bridge with its outline", () => {
    expect(rowShapes({ ...ROW, bridge_shape: "traced", bridge_outline: BRIDGE })).toEqual({
      headstockShape: "paddle",
      headstockOutline: null,
      bridgeShape: "traced",
      bridgeOutline: BRIDGE,
    });
  });

  it("refuses rows that break the rules", () => {
    const bad = [
      { ...ROW, headstock_shape: "slotted" },
      { ...ROW, bridge_shape: "pinless" },
      { ...ROW, headstock_shape: "traced" },
      { ...ROW, headstock_outline: OUTLINE },
      { ...ROW, headstock_shape: "traced", headstock_outline: [[2, 1]] },
      { ...ROW, bridge_shape: "traced" },
      { ...ROW, bridge_outline: BRIDGE },
      { ...ROW, bridge_shape: "traced", bridge_outline: { ...BRIDGE, depth: 90 } },
    ];
    for (const row of bad) expect(rowShapes(row)).toBeNull();
  });

  it("writes and compares the columns", () => {
    const traced = {
      headstockShape: "traced",
      headstockOutline: OUTLINE as [number, number][],
      bridgeShape: "traced",
      bridgeOutline: BRIDGE as never,
    } as const;
    expect(shapeColumns(traced)).toEqual({
      headstock_shape: "traced",
      headstock_outline: OUTLINE,
      bridge_shape: "traced",
      bridge_outline: BRIDGE,
    });
    expect(sameShapes(traced, { ...traced, headstockOutline: [...OUTLINE] as never })).toBe(true);
    expect(sameShapes(traced, defaultShapes("classical"))).toBe(false);
  });
});
