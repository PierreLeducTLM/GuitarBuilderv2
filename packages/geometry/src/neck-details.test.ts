import { describe, expect, it } from "vitest";
import { guitarModel, MODEL } from "./model.ts";
import {
  HEEL_GAP,
  HEEL_LENGTH,
  HEEL_STYLES,
  heelWeight,
  isHeelStyle,
  isVeneerSpecies,
  NECK_DEFAULTS,
  type NeckDetails,
  VENEER_SPECIES,
  VOLUTE_LENGTH,
  voluteWeight,
} from "./neck-details.ts";
import { orchestra } from "./test-support/designs.ts";

const details = (over: Partial<NeckDetails>): NeckDetails => ({ ...NECK_DEFAULTS, ...over });
const model = (over: Partial<NeckDetails>) =>
  guitarModel({ ...orchestra(), neckDetails: details(over) });

describe("neck details (spec: neck-details)", () => {
  it("has the inputs' choices, ranges and defaults", () => {
    expect(HEEL_STYLES).toEqual(["rounded", "pointed", "square"]);
    expect(HEEL_LENGTH).toEqual({ min: 40, max: 120 });
    expect(HEEL_GAP).toEqual({ min: 0, max: 40 });
    expect(VOLUTE_LENGTH).toEqual({ min: 20, max: 80 });
    expect([...VENEER_SPECIES].sort()).toEqual(
      ["cedar", "ebony", "koa", "mahogany", "maple", "rosewood", "spruce", "walnut"].sort(),
    );
    expect(NECK_DEFAULTS).toEqual({
      heelStyle: "rounded",
      heelLength: 80,
      heelGap: 2,
      volute: false,
      voluteLength: 45,
      faceVeneer: null,
      backVeneer: null,
    });
    expect(isHeelStyle("pointed")).toBe(true);
    expect(isHeelStyle("carved")).toBe(false);
    expect(isVeneerSpecies("ebony")).toBe(true);
    expect(isVeneerSpecies("oak")).toBe(false);
  });

  it("keeps the model's neck as it was with the defaults", () => {
    const a = guitarModel(orchestra());
    const b = model({});
    expect(b.neck).toEqual(a.neck);
    expect(a.neck[0]?.y).toBeCloseTo(a.nut.y - MODEL.neckBehindNut, 10);
    expect(a.neck.some((s) => s.y === a.nut.y)).toBe(true);
  });

  it("keeps the shaft's depth until the heel's length before the body (Heel length)", () => {
    const m = model({ heelLength: 60 });
    for (const s of m.neck.filter((r) => r.y >= m.nut.y)) {
      const shaft = s.thickness - MODEL.fretboardThickness;
      if (s.y <= -60) expect(s.depth).toBeCloseTo(shaft, 10);
      else expect(s.depth).toBeGreaterThan(shaft);
    }
  });

  it("ends the heel at the body's depth less the gap (Heel gap)", () => {
    const m = model({ heelGap: 0 });
    expect(m.neck[m.neck.length - 1]?.depth).toBe(92);
    expect(model({ heelGap: 30 }).neck.at(-1)?.depth).toBe(62);
  });

  it("drops a square heel more abruptly than a rounded one", () => {
    const rounded = details({});
    const square = details({ heelStyle: "square" });
    expect(heelWeight(rounded, -40)).toBeCloseTo(0.5, 10);
    expect(heelWeight(square, -40)).toBeCloseTo(0.25, 10);
    expect(heelWeight(square, 0)).toBe(1);
    expect(heelWeight(square, -80)).toBe(0);
    expect(heelWeight(details({ heelStyle: "pointed" }), -40)).toBeCloseTo(0.5, 10);
  });

  it("deepens the neck 5 mm at the nut, back to the shaft 26 mm from it (Volute)", () => {
    const m = model({ volute: true, voluteLength: 40 });
    const plain = model({});
    const at = (y: number) => {
      const s = m.neck.find((r) => Math.abs(r.y - y) < 1e-9);
      if (!s) throw new Error(`no row at ${y}`);
      return s;
    };
    const nut = at(m.nut.y);
    expect(nut.volute).toBe(1);
    expect(nut.depth - (nut.thickness - MODEL.fretboardThickness)).toBeCloseTo(5, 10);
    for (const s of m.neck) {
      const shaft = s.thickness - MODEL.fretboardThickness;
      if (s.y >= m.nut.y + 26 && s.heel === 0) expect(s.depth).toBeCloseTo(shaft, 10);
      if (s.y > m.nut.y - 14 && s.y < m.nut.y + 26) expect(s.depth).toBeGreaterThan(shaft);
    }
    // The rows reach behind the volute's end, under the headstock.
    expect(m.neck[0]?.y).toBeLessThanOrEqual(m.nut.y - 14);
    expect(voluteWeight(details({ volute: true, voluteLength: 40 }), m.nut.y - 14, m.nut.y)).toBe(
      0,
    );
    expect(plain.neck.every((s) => s.volute === 0)).toBe(true);
  });

  it("keeps the neck's top under the headstock's tilted face behind the nut", () => {
    const m = model({ volute: true, voluteLength: 80 });
    const tan = Math.tan((MODEL.headstockTilt * Math.PI) / 180);
    for (const s of m.neck) {
      if (s.y >= m.nut.y) expect(s.top).toBe(0);
      else expect(s.top).toBeCloseTo(-(m.nut.y - s.y) * tan, 10);
    }
  });
});
