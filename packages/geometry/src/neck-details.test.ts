import { describe, expect, it } from "vitest";
import { guitarModel, MODEL } from "./model.ts";
import {
  HEEL_GAP,
  HEEL_LENGTH,
  HEEL_STYLES,
  isHeelStyle,
  isVeneerSpecies,
  NECK_DEFAULTS,
  type NeckDetails,
  VENEER_SPECIES,
  VOLUTE_CREST_FLAT,
  VOLUTE_LENGTH,
  VOLUTE_SMILE,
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
      heelCap: null,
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
    for (const s of m.neck) {
      expect(s.y).toBeLessThanOrEqual(-60);
      if (s.y >= m.nut.y) expect(s.depth).toBeCloseTo(s.thickness - MODEL.fretboardThickness, 10);
    }
    expect(m.neck.at(-1)?.y).toBe(-60);
    expect(m.heel.start).toBe(-60);
    // The heel's centreline only gets deeper from there.
    const centre = m.heel.rows.map((row) => row[MODEL.neckSegments / 2] as readonly number[]);
    const shaft = (m.neck.at(-1)?.thickness ?? 0) - MODEL.fretboardThickness;
    expect(centre[0]?.[2]).toBeCloseTo(-shaft, 10);
    for (let i = 1; i < centre.length; i++) {
      expect(centre[i]?.[2]).toBeLessThan(centre[i - 1]?.[2] ?? 0);
      expect(centre[i]?.[1]).toBeGreaterThanOrEqual((centre[i - 1]?.[1] ?? 0) - 1e-9);
    }
  });

  it("ends the heel at the body's depth less the gap (Heel gap)", () => {
    for (const [gap, depth] of [
      [0, 92],
      [30, 62],
    ] as const) {
      const m = model({ heelGap: gap });
      expect(m.heel.capDepth).toBe(depth);
      for (const [, , z] of m.heel.rows.at(-1) ?? []) expect(z).toBeCloseTo(-depth, 10);
    }
  });

  it("curves 27.5 mm into a straight face 22.5 mm before the body (Heel profile)", () => {
    const m = model({ heelLength: 50, heelGap: 2 });
    expect(m.heel.radius).toBeCloseTo(27.5, 10);
    expect(m.heel.foot).toBeCloseTo(22.5, 10);
    const centre = m.heel.rows.map((row) => row[MODEL.neckSegments / 2] as readonly number[]);
    const face = centre.filter(([, y]) => Math.abs((y ?? 0) + 22.5) < 1e-9);
    expect(face.length).toBeGreaterThan(5);
    expect(Math.min(...face.map(([, , z]) => z ?? 0))).toBeCloseTo(-90, 10);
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
      if (s.y >= m.nut.y + 26) expect(s.depth).toBeCloseTo(shaft, 10);
      if (s.y > m.nut.y - 14 && s.y < m.nut.y + 26) expect(s.depth).toBeGreaterThan(shaft);
    }
    // The rows reach behind the volute's end, under the headstock.
    expect(m.neck[0]?.y).toBeLessThanOrEqual(m.nut.y - 14);
    expect(voluteWeight(details({ volute: true, voluteLength: 40 }), m.nut.y - 14, m.nut.y)).toBe(
      0,
    );
    expect(plain.neck.every((s) => s.volute === 0 && s.flat === 0)).toBe(true);
  });

  it("rises in a concave curve to a crest at the nut (Concave rise)", () => {
    const d = details({ volute: true, voluteLength: 40 });
    const nutY = -300;
    expect(voluteWeight(d, nutY + 13, nutY)).toBeCloseTo(0.25, 10);
    // Concave: below the straight line from the crest to the shaft, steepest at the crest.
    for (const k of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      expect(voluteWeight(d, nutY + 26 * k, nutY)).toBeLessThan(1 - k);
    }
    const m = model({ volute: true, voluteLength: 40 });
    for (const row of m.neck.filter((s) => s.y > m.nut.y && s.y < m.nut.y + 26)) {
      expect(row.depth - (row.thickness - MODEL.fretboardThickness)).toBeCloseTo(
        5 * (1 - (row.y - m.nut.y) / 26) ** 2,
        10,
      );
    }
  });

  it("blends the volute from its crest into the headstock's back, flattening", () => {
    const m = model({ volute: true, voluteLength: 40 });
    const tilt = (MODEL.headstockTilt * Math.PI) / 180;
    const t = MODEL.headstockThickness;
    const headstockBack = (y: number) =>
      ((m.nut.y + t * Math.sin(tilt) - y) / Math.cos(tilt)) * Math.sin(tilt) + t * Math.cos(tilt);
    const behind = m.neck.filter((s) => s.y < m.nut.y);
    // Past the volute's reach the back lies just inside the headstock's, flat.
    const end = behind[0];
    if (!end) throw new Error("no rows behind the nut");
    expect(end.depth).toBeCloseTo(headstockBack(end.y) - 0.3, 10);
    expect(end.flat).toBe(1);
    expect(end.sideDepth).toBeCloseTo(end.depth, 10);
    const crest = m.neck.find((s) => s.y === m.nut.y);
    expect(VOLUTE_CREST_FLAT).toBe(0.85);
    expect(crest?.flat).toBe(0.85);
    expect(crest?.sideDepth).toBe(crest?.depth);
    for (const s of behind) {
      expect(s.depth).toBeLessThanOrEqual((crest?.depth ?? 0) + 1e-9);
      expect(s.flat).toBeGreaterThanOrEqual(0.85);
    }
  });

  it("ends the volute in a smile behind the nut: its centre meets the headstock first (Volute seen from the back)", () => {
    expect(VOLUTE_SMILE).toBe(0.4);
    const d = details({ volute: true, voluteLength: 40 });
    const nutY = -600;
    // 14 mm behind the nut: the sides blend over all 14 mm, the centre over 40 % of them.
    expect(voluteWeight(d, nutY - 14, nutY)).toBe(0);
    expect(voluteWeight(d, nutY - 14 * 0.4, nutY, 0)).toBe(0);
    expect(voluteWeight(d, nutY - 7, nutY)).toBeCloseTo(0.5, 10);
    expect(voluteWeight(d, nutY - 2.8, nutY, 0)).toBeCloseTo(0.5, 10);
    // Towards the body the weight is the same across.
    expect(voluteWeight(d, nutY + 10, nutY, 0)).toBe(voluteWeight(d, nutY + 10, nutY));
    // So behind the nut the back is deeper at its sides than at its centre.
    const m = model({ volute: true, voluteLength: 40 });
    const behind = m.neck.filter((s) => s.y < m.nut.y && s.y > m.nut.y - 14);
    expect(behind.length).toBeGreaterThan(0);
    for (const s of behind) expect(s.sideDepth).toBeGreaterThan(s.depth);
    for (const s of m.neck.filter((s) => s.y >= m.nut.y)) expect(s.sideDepth).toBe(s.depth);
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
