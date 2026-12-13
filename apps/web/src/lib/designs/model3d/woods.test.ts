// @vitest-environment node
import { WOOD_SLOTS } from "@gb/geometry";
import { finish } from "@gb/ui/tokens";
import { describe, expect, it } from "vitest";
import { SPECIES } from "@/lib/parts/catalog";
import type { CanvasFactory } from "./finish";
import { PART_NAMES } from "./geometry";
import {
  createWoodMaterials,
  SLOT_PARTS,
  SPECIES_WOOD,
  slotOf,
  slotWood,
  woodTexture,
} from "./woods";

/** A 2D context that records what is drawn. */
function recorder() {
  const calls: string[] = [];
  const fills: string[] = [];
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get(target, key) {
      if (key === "canvas") return {};
      if (key in target) return target[key];
      if (key === "createLinearGradient" || key === "createRadialGradient") {
        return () => ({ addColorStop() {} });
      }
      return (..._args: unknown[]) => {
        calls.push(String(key));
      };
    },
    set(target, key, value) {
      target[key] = value;
      if (key === "fillStyle") fills.push(String(value));
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, fills };
}

describe("Woods on the Model", () => {
  it("covers the slots' meshes and leaves the face, pins and rosette alone", () => {
    expect(Object.keys(SLOT_PARTS)).toEqual([...WOOD_SLOTS]);
    expect(SLOT_PARTS.neck).toEqual(["neck", "heelCap", "headstock"]);
    for (const part of SLOT_PARTS.binding) expect(slotOf(part)).toBe("binding");
    for (const part of [
      "headstockFace",
      "headstockBack",
      "pins",
      "rosetteBinding",
      "nut",
      "saddle",
    ] as const) {
      expect(slotOf(part)).toBeNull();
    }
    const covered = Object.values(SLOT_PARTS).flat();
    for (const part of covered) expect(PART_NAMES).toContain(part);
  });

  it("gives every species but Other wood a finish", () => {
    expect(Object.keys(SPECIES_WOOD)).toEqual([...SPECIES]);
    for (const species of SPECIES) {
      const wood = SPECIES_WOOD[species];
      if (species === "other") expect(wood).toBeNull();
      else expect(wood && finish.wood[wood]).toBeTruthy();
    }
  });

  it("keeps the default material when the choice would look the same", () => {
    expect(slotWood("top", undefined)).toBeNull();
    expect(slotWood("top", { species: null, pieces: 2 })).toBeNull();
    expect(slotWood("top", { species: "other", pieces: 2 })).toBeNull();
    expect(slotWood("top", { species: "spruce", pieces: 2 })).toBeNull();
    expect(slotWood("back", { species: "rosewood", pieces: 2 })).toBeNull();
    expect(slotWood("sides", { species: "rosewood", pieces: 1 })).toBeNull();
    expect(slotWood("neck", { species: "mahogany", pieces: 1 })).toBeNull();
    expect(slotWood("fretboard", { species: "ebony", pieces: 1 })).toBeNull();
    expect(slotWood("bridge", { species: "ebony", pieces: 1 })).toBeNull();
  });

  it("shows a different wood, and a one-piece plate of the default wood", () => {
    expect(slotWood("top", { species: "cedar", pieces: 2 })).toBe("cedar");
    expect(slotWood("top", { species: "spruce", pieces: 1 })).toBe("spruce");
    expect(slotWood("back", { species: "maple", pieces: 1 })).toBe("maple");
    expect(slotWood("binding", { species: "maple", pieces: 1 })).toBe("maple");
    expect(slotWood("neck", { species: "walnut", pieces: 2 })).toBe("walnut");
  });

  it("bookmatches a two-piece top or back only, with the strip on the back", () => {
    for (const [slot, pieces, mirrored] of [
      ["top", 2, true],
      ["top", 1, false],
      ["back", 2, true],
      ["back", 1, false],
    ] as const) {
      const recipe = woodTexture(slot, "koa", pieces);
      const { ctx, calls, fills } = recorder();
      recipe?.draw(ctx, 64, 64);
      expect({ slot, pieces, mirrored: calls.includes("drawImage") }).toEqual({
        slot,
        pieces,
        mirrored,
      });
      const strip = fills.includes(finish.solid.ivoroid);
      expect({ slot, pieces, strip }).toEqual({
        slot,
        pieces,
        strip: slot === "back" && pieces === 2,
      });
    }
    expect(woodTexture("binding", "maple", 1)).toBeNull();
    expect(woodTexture("fretboard", "walnut", 1)?.repeat).toBe(true);
    expect(woodTexture("sides", "maple", 2)?.size).toEqual([2048, 256]);
  });

  it("draws a two-piece back without its strip when the design has none", () => {
    const { ctx, calls, fills } = recorder();
    woodTexture("back", "koa", 2, false)?.draw(ctx, 64, 64);
    expect(calls.includes("drawImage")).toBe(true);
    expect(fills.includes(finish.solid.ivoroid)).toBe(false);
  });

  it("keeps a back with and without its strip apart", () => {
    const canvas: CanvasFactory = (width, height) =>
      ({ width, height, getContext: () => null }) as unknown as HTMLCanvasElement;
    const woods = createWoodMaterials(canvas);
    const striped = woods.material("back", "koa", 2);
    const plain = woods.material("back", "koa", 2, false);
    expect(plain).not.toBe(striped);
    expect(woods.material("back", "koa", 2, false)).toBe(plain);
    expect(woods.material("back", "koa", 2, true)).toBe(striped);
  });

  it("makes each material once and disposes of them", () => {
    let made = 0;
    const canvas: CanvasFactory = (width, height) => {
      made++;
      return { width, height, getContext: () => null } as unknown as HTMLCanvasElement;
    };
    const woods = createWoodMaterials(canvas);
    const a = woods.material("top", "cedar", 2);
    expect(woods.material("top", "cedar", 2)).toBe(a);
    expect(woods.material("top", "cedar", 1)).not.toBe(a);
    woods.material("binding", "maple", 1);
    expect(woods.size).toBe(3);
    expect(made).toBe(2);
    woods.dispose();
    expect(woods.size).toBe(0);
  });

  it("makes one straight-grain veneer per species, apart from the slots (neck-details)", () => {
    const canvas: CanvasFactory = (width, height) =>
      ({ width, height, getContext: () => null }) as unknown as HTMLCanvasElement;
    const woods = createWoodMaterials(canvas);
    const ebony = woods.veneer("ebony");
    expect(woods.veneer("ebony")).toBe(ebony);
    expect(woods.veneer("maple")).not.toBe(ebony);
    expect(woods.material("fretboard", "ebony", 1)).not.toBe(ebony);
    expect(woods.size).toBe(3);
    woods.dispose();
  });
});
