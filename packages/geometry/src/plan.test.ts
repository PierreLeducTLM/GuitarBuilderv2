import { describe, expect, it } from "vitest";
import { bridgeRect, fretboard, headstock, saddleLine } from "./neck.ts";
import { outlinePath } from "./outline.ts";
import { plan } from "./plan.ts";
import { readouts, warnings } from "./readouts.ts";
import { orchestra } from "./test-support/designs.ts";

describe("plan", () => {
  const d = orchestra();
  const p = plan(d);

  it("draws the parts from the geometry functions", () => {
    expect(p.outline).toBe(outlinePath(d));
    expect(p.soundhole).toEqual({ cx: 0, cy: 146, r: 50 });
    expect(p.fretboard).toEqual(fretboard(d).corners);
    expect(p.frets).toHaveLength(20);
    expect(p.bridge).toEqual(bridgeRect(d));
    expect(p.saddle).toEqual(saddleLine(d));
    expect(p.headstock).toEqual(headstock(d));
    expect(p.bridgeShape).toBe("belly");
    expect(p.bridgeCorner).toBe(8);
    expect(p.bridgeLines).toEqual([]);
  });

  it("draws the chosen headstock and a pyramid bridge's ridges", () => {
    const crowned = orchestra({ headstockShape: "crowned", bridgeShape: "pyramid" });
    const q = plan(crowned);
    expect(q.headstock).toEqual(headstock(crowned));
    expect(q.bridgeShape).toBe("pyramid");
    expect(q.bridgeLines).toHaveLength(2);
    // The centreline starts at the crown's tip.
    expect(q.centreline.from[1]).toBeCloseTo(-357.8 - 175, 1);
  });

  it("runs the nut across the fretboard's top and the centreline from headstock to tail", () => {
    const [left, right] = fretboard(d).corners;
    expect(p.nut).toEqual({ from: left, to: right });
    expect(p.centreline.from[1]).toBeCloseTo(-357.8 - 175, 1);
    expect(p.centreline.to).toEqual([0, 492]);
  });

  it("labels 492 along the body and 286, 238, 381 across it", () => {
    expect(p.dimensions.map((dim) => [dim.which, dim.value])).toEqual([
      ["bodyLength", 492],
      ["upperBoutWidth", 286],
      ["waistWidth", 238],
      ["lowerBoutWidth", 381],
    ]);
    const [length, upper, waist, lower] = p.dimensions;
    expect(length?.line.from[1]).toBe(0);
    expect(length?.line.to[1]).toBe(492);
    expect(upper?.line).toEqual({ from: [-143, 95], to: [143, 95] });
    expect(waist?.line).toEqual({ from: [-119, 188], to: [119, 188] });
    expect(lower?.line).toEqual({ from: [-190.5, 352], to: [190.5, 352] });
    expect(lower?.label).toEqual([196.5, 352]);
    expect(length?.label[0]).toBeLessThan(-190.5);
  });

  it("frames everything in the view box", () => {
    const [x, y, w, h] = p.viewBox;
    expect(x).toBeLessThan(p.dimensions[0]?.label[0] ?? Number.NaN);
    expect(y).toBeLessThan(p.centreline.from[1]);
    expect(y + h).toBeGreaterThan(492);
    expect(x + w).toBeGreaterThan(196.5 + 30);
  });
});

describe("Depths do not change the plan", () => {
  it("draws the same plan and readouts at any valid depth", () => {
    const deep = orchestra({ depthNeck: 130, depthTail: 140 });
    expect(plan(deep)).toEqual(plan(orchestra()));
    expect(readouts(deep)).toEqual(readouts(orchestra()));
    expect(warnings(deep)).toEqual(warnings(orchestra()));
  });
});
