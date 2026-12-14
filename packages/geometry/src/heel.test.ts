import { describe, expect, it } from "vitest";
import {
  faceSetBack,
  HEEL_CAP_THICKNESS,
  HEEL_FACE,
  HEEL_FLARE_HEIGHT,
  heelFillet,
  heelFlare,
  heelSurface,
  NECK_SECTION_POWER,
  sectionPower,
  shaftSetBack,
} from "./heel.ts";
import type { HeelStyle } from "./neck-details.ts";

const surface = (style: HeelStyle, length = 50) =>
  heelSurface({
    style,
    length,
    shaftDepth: 18,
    capDepth: 90,
    halfWidth: () => 27,
    segments: 24,
  });

describe("the heel's shape (spec: neck-details, Heel on the Model)", () => {
  it("sizes the fillet from the heel's length, within the drop to the cap", () => {
    const owner = heelFillet(50, 72);
    expect(owner.radius).toBeCloseTo(27.5, 10);
    expect(owner.foot).toBeCloseTo(22.5, 10);
    const long = heelFillet(80, 72);
    expect(long.radius).toBeCloseTo(44, 10);
    expect(long.foot).toBeCloseTo(36, 10);
    // A shallow drop limits the fillet; the rest of the heel's length is the foot.
    expect(heelFillet(120, 32)).toEqual({ radius: 32, foot: 88 });
  });

  it("sets the neck's section back from its centre to its edges", () => {
    expect(shaftSetBack(18, 0)).toBe(0);
    expect(shaftSetBack(18, 1)).toBe(18);
    expect(shaftSetBack(18, 0.5)).toBeCloseTo(18 * (1 - Math.sqrt(0.75) ** NECK_SECTION_POWER), 10);
    expect(sectionPower(0)).toBe(NECK_SECTION_POWER);
    expect(sectionPower(1)).toBeLessThan(0.2);
  });

  it("gives each style its face in plan", () => {
    // Rounded: a rounded U; Pointed: a V; Square: flat, with rounded corners.
    expect(faceSetBack("rounded", 27, 1)).toBe(HEEL_FACE.rounded.depth);
    expect(faceSetBack("pointed", 27, 0.5)).toBeCloseTo(HEEL_FACE.pointed.depth / 2, 10);
    expect(faceSetBack("square", 27, 0.5)).toBe(0);
    expect(faceSetBack("square", 27, 1)).toBeCloseTo(HEEL_FACE.square.depth, 10);
    for (const style of ["rounded", "pointed", "square"] as const) {
      expect(faceSetBack(style, 27, 0)).toBe(0);
    }
  });

  it("follows the profile: the shaft, a quarter circle, then a straight face to the cap", () => {
    const h = surface("square");
    expect(h.start).toBe(-50);
    expect(h.radius).toBeCloseTo(27.5, 10);
    expect(h.foot).toBeCloseTo(22.5, 10);
    const centre = h.rows.map((row) => row[12] as readonly [number, number, number]);
    // The first section is the shaft's rounded section.
    const first = h.rows[0] ?? [];
    for (let k = 0; k <= 24; k++) {
      const a = (Math.PI * k) / 24;
      const [x, y, z] = first[k] ?? [0, 0, 0];
      expect(x).toBeCloseTo(27 * Math.cos(a), 10);
      expect(y).toBe(-50);
      expect(z).toBeCloseTo(-18 * Math.sin(a) ** NECK_SECTION_POWER, 10);
    }
    // The fillet's centre is outside the wood, at (−50, −(18 + 27.5)).
    for (const [, y, z] of centre) {
      if (y < -22.5 - 1e-9) expect(Math.hypot(y + 50, z + 45.5)).toBeCloseTo(27.5, 10);
      else expect(y).toBeCloseTo(-22.5, 10);
    }
    expect(centre.at(-1)?.[2]).toBeCloseTo(-90, 10);
  });

  it("closes the heel with flat sides, a cap and an end against the body", () => {
    const h = surface("rounded");
    for (const [edge, body] of h.side) {
      expect(body[1]).toBe(0);
      expect(body[2]).toBe(edge[2]);
      expect(edge[1]).toBeLessThanOrEqual(0);
    }
    // The sides drop from the fretboard to the cap.
    expect(h.side[0]?.[0][2]).toBeCloseTo(0, 10);
    expect(h.side.at(-1)?.[0][2]).toBeCloseTo(-90, 10);
    expect(h.cap.length).toBe(25 + 2);
    expect(h.cap.at(-1)?.[1]).toBe(0);
    expect(h.end.length).toBe(2 * h.side.length);
  });

  it("narrows a pointed heel and flares a square heel's foot at the cap", () => {
    const capWidth = (style: HeelStyle) =>
      Math.max(...(surface(style).rows.at(-1) ?? []).map(([x]) => x));
    expect(capWidth("square")).toBeCloseTo(27 + 3.5, 10);
    expect(capWidth("rounded")).toBeCloseTo(27 * (1 - HEEL_FACE.rounded.narrow), 10);
    expect(capWidth("pointed")).toBeCloseTo(27 * (1 - HEEL_FACE.pointed.narrow), 10);
  });

  it("keeps a square heel's sides straight, flaring just above a straight cap (Square heel's foot)", () => {
    expect(HEEL_CAP_THICKNESS).toBe(5);
    expect(HEEL_FLARE_HEIGHT).toBe(10);
    expect(HEEL_FACE.square.flare).toBe(3.5);
    expect(heelFlare("square", 15)).toBe(0);
    expect(heelFlare("square", 10)).toBeCloseTo(3.5 / 4, 10);
    expect(heelFlare("square", 5)).toBe(3.5);
    expect(heelFlare("square", 0)).toBe(3.5);
    expect(heelFlare("rounded", 0)).toBe(0);
    for (const row of surface("square").rows) {
      const [x, , z] = row[0] ?? [0, 0, 0];
      const above = z + 90;
      if (above >= 15) expect(x).toBeCloseTo(27, 10);
      else if (above <= 5) expect(x).toBeCloseTo(30.5, 10);
      else expect(x).toBeGreaterThan(27);
    }
  });

  it("starts the cap's band 5 mm above the heel's bottom", () => {
    for (const style of ["rounded", "pointed", "square"] as const) {
      const h = surface(style);
      const centre = h.rows.map((row) => row[12]?.[2] ?? 0);
      expect(centre[h.capRow]).toBeCloseTo(-85, 10);
      centre.forEach((z, i) => {
        if (i < h.capRow) expect(z).toBeGreaterThan(-85);
        else expect(z).toBeLessThanOrEqual(-85 + 1e-9);
      });
    }
  });
});
