import { describe, expect, it } from "vitest";
import { defaultShapes, rowShapes, sameShapes, shapeColumns } from "./columns";

const OUTLINE = [
  [0.7, 0.05],
  [1, 0.2],
  [0, 1],
];

describe("part shape columns", () => {
  it("gives a new design a paddle and its type's bridge", () => {
    expect(defaultShapes("steel_string")).toEqual({
      headstockShape: "paddle",
      headstockOutline: null,
      bridgeShape: "belly",
    });
    expect(defaultShapes("classical").bridgeShape).toBe("rectangle");
  });

  it("reads valid shapes, and a traced headstock with its outline", () => {
    expect(
      rowShapes({ headstock_shape: "crowned", headstock_outline: null, bridge_shape: "pyramid" }),
    ).toEqual({ headstockShape: "crowned", headstockOutline: null, bridgeShape: "pyramid" });
    expect(
      rowShapes({ headstock_shape: "traced", headstock_outline: OUTLINE, bridge_shape: "belly" }),
    ).toEqual({ headstockShape: "traced", headstockOutline: OUTLINE, bridgeShape: "belly" });
  });

  it("refuses rows that break the rules", () => {
    const bad = [
      { headstock_shape: "slotted", headstock_outline: null, bridge_shape: "belly" },
      { headstock_shape: "paddle", headstock_outline: null, bridge_shape: "pinless" },
      { headstock_shape: "traced", headstock_outline: null, bridge_shape: "belly" },
      { headstock_shape: "paddle", headstock_outline: OUTLINE, bridge_shape: "belly" },
      { headstock_shape: "traced", headstock_outline: [[2, 1]], bridge_shape: "belly" },
    ];
    for (const row of bad) expect(rowShapes(row)).toBeNull();
  });

  it("writes and compares the columns", () => {
    const traced = {
      headstockShape: "traced",
      headstockOutline: OUTLINE as [number, number][],
      bridgeShape: "rectangle",
    } as const;
    expect(shapeColumns(traced)).toEqual({
      headstock_shape: "traced",
      headstock_outline: OUTLINE,
      bridge_shape: "rectangle",
    });
    expect(sameShapes(traced, { ...traced, headstockOutline: [...OUTLINE] as never })).toBe(true);
    expect(sameShapes(traced, defaultShapes("classical"))).toBe(false);
  });
});
