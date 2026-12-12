import type { WoodSlot } from "@gb/geometry";
import { finish, type WoodFinish, type WoodName } from "@gb/ui/tokens";
import {
  CanvasTexture,
  DoubleSide,
  type Material,
  MeshPhysicalMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from "three";
import type { Species } from "@/lib/parts/catalog";
import {
  browserCanvas,
  type CanvasFactory,
  type Draw,
  type GrainLines,
  grain,
  linearColor,
  random,
} from "./finish";
import type { PartName } from "./geometry";

/**
 * Woods on the Model (spec: design-woods; design decision 7): the species of a chosen
 * part replaces the default wood of its slot's meshes. Choices that would look like the
 * default keep the default material, so the approved look only changes on purpose.
 */

/** What the model needs to know of the part in a slot. */
export interface WoodChoice {
  readonly species: Species | null;
  readonly pieces: 1 | 2;
}
export type WoodChoices = Readonly<Partial<Record<WoodSlot, WoodChoice>>>;

/** The finish of each species; "Other wood" has none and keeps the default. */
export const SPECIES_WOOD: Readonly<Record<Species, WoodName | null>> = {
  spruce: "spruce",
  cedar: "cedar",
  mahogany: "mahogany",
  rosewood: "rosewood",
  maple: "maple",
  koa: "koa",
  walnut: "walnut",
  ebony: "ebony",
  other: null,
};

/** The default wood of each slot (guitar-3d-view: Default Finish). */
export type DefaultWood = "spruce" | "rosewood" | "mahogany" | "ebony" | "ivoroid";
export const SLOT_DEFAULT: Readonly<Record<WoodSlot, DefaultWood>> = {
  top: "spruce",
  back: "rosewood",
  sides: "rosewood",
  neck: "mahogany",
  fretboard: "ebony",
  bridge: "ebony",
  binding: "ivoroid",
};

/** The meshes each slot covers; the headstock face, pins and rosette keep their own. */
export const SLOT_PARTS: Readonly<Record<WoodSlot, readonly PartName[]>> = {
  top: ["top"],
  back: ["back"],
  sides: ["sides"],
  neck: ["neck", "heelCap", "headstock"],
  fretboard: ["fretboard"],
  bridge: ["bridge"],
  binding: ["topBinding", "backBinding", "sideBindingTop", "sideBindingBottom"],
};

/** The slot whose wood a mesh shows, if any. */
export function slotOf(part: PartName): WoodSlot | null {
  for (const [slot, parts] of Object.entries(SLOT_PARTS) as [WoodSlot, readonly PartName[]][]) {
    if (parts.includes(part)) return slot;
  }
  return null;
}

/** The wood a slot shows for a choice, or null when its default material stays. */
export function slotWood(slot: WoodSlot, choice: WoodChoice | undefined): WoodName | null {
  if (!choice?.species) return null;
  const wood = SPECIES_WOOD[choice.species];
  if (wood === null) return null;
  // The default top and back are bookmatched: a one-piece board of the same wood differs.
  const plate = slot === "top" || slot === "back";
  if (wood === SLOT_DEFAULT[slot] && (!plate || choice.pieces === 2)) return null;
  return wood;
}

/** Grain lines from a wood's grain colours: the first dark, the next lighter, any more figure. */
function grainLines(wood: WoodFinish): GrainLines[] {
  const [dark, light, ...figure] = wood.grain;
  return [
    { color: dark ?? wood.base[0], count: 220, minWidth: 1, maxWidth: 4, alpha: 0.5 },
    { color: light ?? wood.base[1], count: 90, minWidth: 1, maxWidth: 4, alpha: 0.3 },
    ...figure.map((color) => ({ color, count: 50, minWidth: 6, maxWidth: 18, alpha: 0.22 })),
  ];
}

/** Grain running around the body, for the sides. */
function sideGrain(wood: WoodFinish, seed: number): Draw {
  return (ctx, width, height) => {
    const rand = random(seed);
    ctx.fillStyle = wood.base[0];
    ctx.fillRect(0, 0, width, height);
    const [dark, light] = wood.grain;
    for (let i = 0; i < 260; i++) {
      const y0 = rand() * height;
      const amplitude = 6 + rand() * 12;
      const frequency = 1 + rand() * 4;
      const phase = rand() * 6;
      ctx.strokeStyle = (rand() < 0.7 ? dark : light) ?? wood.base[1];
      ctx.globalAlpha = 0.25 + rand() * 0.35;
      ctx.lineWidth = 1 + rand() * 3;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 16) {
        const y = y0 + amplitude * Math.sin((x / width) * Math.PI * frequency + phase);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
}

/** The ivoroid and black centre strip of a two-piece back. */
function centreStrip(draw: Draw): Draw {
  return (ctx, width, height) => {
    draw(ctx, width, height);
    const strip = 10;
    for (let y = 0; y < height; y += 8) {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = (Math.floor(y / 8) + i) % 2 ? finish.solid.ivoroid : finish.solid.purfling;
        ctx.fillRect(width / 2 - strip / 2 + i * (strip / 3), y, strip / 3, 8);
      }
    }
  };
}

interface TextureRecipe {
  size: [number, number];
  draw: Draw;
  repeat: boolean;
}

/** How a slot's texture is drawn for a wood; null for the plain binding. */
export function woodTexture(slot: WoodSlot, wood: WoodName, pieces: 1 | 2): TextureRecipe | null {
  const tokens = finish.wood[wood];
  const lines = grainLines(tokens);
  switch (slot) {
    case "top":
    case "back": {
      const board = grain(tokens, lines, { bookmatch: pieces === 2, wave: 14, seed: 101 });
      const draw = slot === "back" && pieces === 2 ? centreStrip(board) : board;
      return { size: [1024, 2048], draw, repeat: false };
    }
    case "sides":
      return { size: [2048, 256], draw: sideGrain(tokens, 103), repeat: false };
    case "neck":
      return {
        size: [512, 2048],
        draw: grain(tokens, lines, { bookmatch: false, wave: 6, seed: 107 }),
        repeat: false,
      };
    case "fretboard":
    case "bridge":
      return {
        size: [512, 2048],
        draw: grain(tokens, lines, { bookmatch: false, wave: 4, seed: 109 }),
        repeat: true,
      };
    case "binding":
      return null;
  }
}

/** The species materials of one viewer, made on first use and kept until disposed. */
export interface WoodMaterials {
  material(slot: WoodSlot, wood: WoodName, pieces: 1 | 2): Material;
  /** How many materials have been made, for tests. */
  readonly size: number;
  dispose(): void;
}

export function createWoodMaterials(canvas: CanvasFactory = browserCanvas): WoodMaterials {
  const materials = new Map<string, Material>();
  const textures: Texture[] = [];
  const gloss = { clearcoat: 1, clearcoatRoughness: 0.06, roughness: 0.55 };

  function make(slot: WoodSlot, wood: WoodName, pieces: 1 | 2): Material {
    const recipe = woodTexture(slot, wood, pieces);
    if (!recipe) {
      // A wooden binding: a plain strip in the wood's lighter base colour.
      return new MeshPhysicalMaterial({
        color: linearColor(finish.wood[wood].base[1]),
        ...gloss,
        roughness: 0.45,
        side: DoubleSide,
      });
    }
    const c = canvas(recipe.size[0], recipe.size[1]);
    const ctx = c.getContext("2d");
    if (ctx) recipe.draw(ctx, recipe.size[0], recipe.size[1]);
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    if (recipe.repeat) {
      map.wrapS = RepeatWrapping;
      map.wrapT = RepeatWrapping;
    }
    textures.push(map);
    switch (slot) {
      case "top":
        return new MeshPhysicalMaterial({ map, ...gloss });
      case "back":
      case "sides":
        return new MeshPhysicalMaterial({ map, ...gloss, side: DoubleSide });
      case "neck":
        return new MeshPhysicalMaterial({
          map,
          clearcoat: 0.5,
          clearcoatRoughness: 0.25,
          roughness: 0.55,
          side: DoubleSide,
        });
      default:
        return new MeshPhysicalMaterial({
          map,
          roughness: 0.4,
          clearcoat: 0.4,
          clearcoatRoughness: 0.2,
        });
    }
  }

  return {
    material(slot, wood, pieces) {
      const key = `${slot}:${wood}:${pieces}`;
      let material = materials.get(key);
      if (!material) {
        material = make(slot, wood, pieces);
        materials.set(key, material);
      }
      return material;
    },
    get size() {
      return materials.size;
    },
    dispose() {
      for (const material of materials.values()) material.dispose();
      for (const texture of textures) texture.dispose();
      materials.clear();
      textures.length = 0;
    },
  };
}
