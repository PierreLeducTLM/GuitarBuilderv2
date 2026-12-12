// @vitest-environment node

import { newDesignValues } from "@gb/geometry";
import { finish } from "@gb/ui/tokens";
import {
  LinearSRGBColorSpace,
  Mesh,
  type MeshPhysicalMaterial,
  type MeshStandardMaterial,
} from "three";
import { describe, expect, it, vi } from "vitest";
import {
  type CanvasFactory,
  createFinish,
  MATERIAL_KEYS,
  PART_MATERIAL,
  partMaterial,
  TEXTURES,
  withAlpha,
} from "./finish";
import { BODY_PARTS, buildGeometries, disposeGeometries, PART_NAMES } from "./geometry";

/** A canvas without a 2D context, as in Node: textures are made, nothing is drawn. */
function stubCanvas(): { factory: CanvasFactory; made: number } {
  const counter = { made: 0 };
  const factory: CanvasFactory = (width, height) => {
    counter.made++;
    return { width, height, getContext: () => null } as unknown as HTMLCanvasElement;
  };
  return {
    factory,
    get made() {
      return counter.made;
    },
  };
}

describe("default finish", () => {
  it("gives every part a material of the finish", () => {
    expect(Object.keys(PART_MATERIAL).sort()).toEqual([...PART_NAMES].sort());
    const used = new Set(Object.values(PART_MATERIAL));
    expect([...used].sort()).toEqual([...MATERIAL_KEYS].sort());
    const f = createFinish(stubCanvas().factory);
    for (const key of MATERIAL_KEYS) expect(f.materials[key], key).toBeDefined();
    f.dispose();
  });

  it("follows the spec's woods and materials", () => {
    expect(PART_MATERIAL.top).toBe("spruce");
    expect(PART_MATERIAL.back).toBe("rosewoodBack");
    expect(PART_MATERIAL.sides).toBe("rosewoodSide");
    expect(PART_MATERIAL.neck).toBe("mahogany");
    expect(["fretboard", "bridge", "pins"].map((p) => PART_MATERIAL[p as "pins"])).toEqual([
      "ebony",
      "ebony",
      "ebony",
    ]);
    expect([PART_MATERIAL.nut, PART_MATERIAL.saddle]).toEqual(["bone", "bone"]);
    expect(PART_MATERIAL.topBinding).toBe("ivoroid");
    expect(PART_MATERIAL.pickguard).toBe("tortoise");
    expect(PART_MATERIAL.frets).toBe("nickel");
    expect(PART_MATERIAL.tuners).toBe("chrome");
    expect(PART_MATERIAL.woundStrings).toBe("bronze");
    expect(PART_MATERIAL.plainStrings).toBe("steel");
    expect(PART_MATERIAL.headstockFace).toBe("rosewoodFace");
    expect(PART_MATERIAL.rosetteAbalone).toBe("abalone");
  });

  it("takes the colours from the finish tokens", () => {
    const f = createFinish(stubCanvas().factory);
    const bone = f.materials.bone as MeshPhysicalMaterial;
    // Read as linear light, as in the approved prototype (see linearColor).
    expect(`#${bone.color.getHexString(LinearSRGBColorSpace).toUpperCase()}`).toBe(
      finish.solid.bone,
    );
    const chrome = f.materials.chrome as MeshStandardMaterial;
    expect(`#${chrome.color.getHexString(LinearSRGBColorSpace).toUpperCase()}`).toBe(
      finish.solid.chrome,
    );
    expect(chrome.metalness).toBe(1);
    expect((f.materials.spruce as MeshPhysicalMaterial).clearcoat).toBe(1);
    expect((f.materials.abalone as MeshPhysicalMaterial).iridescence).toBe(1);
    expect(withAlpha("#B05418", 0.55)).toBe("rgba(176, 84, 24, 0.55)");
    f.dispose();
  });

  it("creates each texture once, and reuses the finish across rebuilds", () => {
    const canvas = stubCanvas();
    const f = createFinish(canvas.factory);
    expect(canvas.made).toBe(Object.keys(TEXTURES).length);
    const design = newDesignValues("steel_string", "orchestra");
    for (let round = 0; round < 2; round++) {
      const parts = buildGeometries(design);
      const meshes = PART_NAMES.map(
        (name) => new Mesh(parts[name], f.materials[PART_MATERIAL[name]]),
      );
      expect(meshes.every((m) => m.material)).toBe(true);
      disposeGeometries(parts);
    }
    expect(canvas.made).toBe(Object.keys(TEXTURES).length);
    const disposed = vi.fn();
    for (const t of Object.values(f.textures)) t.addEventListener("dispose", disposed);
    f.dispose();
    expect(disposed).toHaveBeenCalledTimes(Object.keys(TEXTURES).length);
  });

  it("shows only the body as a mirror", () => {
    expect([...BODY_PARTS].sort()).toEqual(
      [
        "back",
        "sideBindingBottom",
        "sideBindingTop",
        "sides",
        "top",
        "topBinding",
        "topPurfling",
        "backBinding",
      ].sort(),
    );
    const f = createFinish(stubCanvas().factory);
    for (const part of PART_NAMES) {
      const body = BODY_PARTS.includes(part);
      expect(partMaterial(f, part, true) === f.mirror, part).toBe(body);
      expect(partMaterial(f, part, false)).toBe(f.materials[PART_MATERIAL[part]]);
    }
    expect(f.mirror.metalness).toBe(1);
    expect(f.mirror.roughness).toBeLessThan(0.1);
    f.dispose();
  });
});
