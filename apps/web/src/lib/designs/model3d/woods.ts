import {
  type GuitarModel,
  neckTurn,
  type PickguardMotif,
  type PickguardPosition,
  type Point,
  type RosetteMotif,
  type TrimSlot,
  type WoodSlot,
} from "@gb/geometry";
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
  withAlpha,
} from "./finish";
import type { PartName } from "./geometry";
import { applyShellac } from "./shellac";

/**
 * Woods on the Model (spec: design-woods; design decision 7): the species of a chosen
 * part replaces the default wood of its slot's meshes. Choices that would look like the
 * default keep the default material, so the approved look only changes on purpose.
 */

/** What the model needs to know of the part in a slot. */
export interface WoodChoice {
  readonly species: Species | null;
  readonly pieces: 1 | 2;
  /** A link to the part's cover photo (Part Photos on the Model). */
  readonly photo?: string | null;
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
/** The default back's wood, drawn as a species when it has no centre strip (Back Centre Strip). */
export const DEFAULT_BACK_WOOD: WoodName = "rosewood";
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

/**
 * How a slot's texture is drawn for a wood; null for the plain binding. A two-piece back has
 * its centre strip unless `strip` is false (design-woods: Back Centre Strip).
 */
export function woodTexture(
  slot: WoodSlot,
  wood: WoodName,
  pieces: 1 | 2,
  strip = true,
): TextureRecipe | null {
  const tokens = finish.wood[wood];
  const lines = grainLines(tokens);
  switch (slot) {
    case "top":
    case "back": {
      const board = grain(tokens, lines, { bookmatch: pieces === 2, wave: 14, seed: 101 });
      const draw = slot === "back" && pieces === 2 && strip ? centreStrip(board) : board;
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

// ---------------------------------------------------------------------------
// Part Photos on the Model (design-woods; part-photos-on-model design decisions 2 to 4)
// ---------------------------------------------------------------------------

/** The slots whose surfaces show a part's photo; the others keep the species. */
export const PHOTO_SLOTS = ["top", "back", "sides"] as const;
export type PhotoSlot = (typeof PHOTO_SLOTS)[number];

export const isPhotoSlot = (slot: WoodSlot): slot is PhotoSlot =>
  (PHOTO_SLOTS as readonly WoodSlot[]).includes(slot);

/** The photo a slot shows for a choice, if any. */
export function slotPhoto(slot: WoodSlot, choice: WoodChoice | undefined): string | null {
  return isPhotoSlot(slot) && choice?.photo ? choice.photo : null;
}

/**
 * A surface in mm, as its texture maps it: `u` across the texture (left to right) and `v`
 * along it (bottom to top).
 */
export interface PhotoSurface {
  readonly u: number;
  readonly v: number;
}

/**
 * The surfaces the UVs of the model map to the unit square (geometry.ts): the top and the
 * back span 2 × the widest half-width by the body length, and the sides run once around
 * the outline by the depth at the tail.
 */
export function photoSurfaces(model: GuitarModel): Readonly<Record<PhotoSlot, PhotoSurface>> {
  const widest = Math.max(...model.side.map(([x]) => x));
  const loop = model.outline;
  let perimeter = 0;
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % loop.length] as Point;
    perimeter += Math.hypot(b[0] - a[0], b[1] - a[1]);
  });
  const plate = { u: 2 * widest, v: model.bodyLength };
  return {
    top: plate,
    back: plate,
    sides: { u: perimeter, v: model.depthAt(model.bodyLength) },
  };
}

/** The texture size of each photo slot, as its species texture. */
export const PHOTO_CANVAS: Readonly<Record<PhotoSlot, readonly [number, number]>> = {
  top: [1024, 2048],
  back: [1024, 2048],
  sides: [2048, 256],
};

/** Where a photo is drawn: a part of the canvas (fractions) and the size it stands for in mm. */
export interface PhotoRegion {
  readonly x: number;
  readonly width: number;
  readonly mm: PhotoSurface;
  readonly mirror: boolean;
}

/**
 * The regions of a slot's texture: the whole surface for one piece, or each half across
 * for two, the second mirrored (a bookmatch). The top and back are halved across the
 * body; the sides around the outline.
 */
export function photoRegions(surface: PhotoSurface, pieces: 1 | 2): PhotoRegion[] {
  if (pieces === 1) return [{ x: 0, width: 1, mm: surface, mirror: false }];
  const half = { u: surface.u / 2, v: surface.v };
  return [
    { x: 0, width: 0.5, mm: half, mirror: false },
    { x: 0.5, width: 0.5, mm: half, mirror: true },
  ];
}

/**
 * How a photo of `width` × `height` pixels covers a region of `mm`: turned a quarter turn
 * when its long side would lie across the region's long side (a board's grain runs along
 * its length), then the centred crop of the turned photo with the region's proportions.
 */
export function coverCrop(
  width: number,
  height: number,
  mm: PhotoSurface,
): { turn: boolean; x: number; y: number; width: number; height: number } {
  const landscape = width > height;
  const wide = mm.u > mm.v;
  const turn = width !== height && mm.u !== mm.v && landscape !== wide;
  const w = turn ? height : width;
  const h = turn ? width : height;
  const aspect = mm.u / mm.v;
  const cropWidth = w / h > aspect ? h * aspect : w;
  const cropHeight = w / h > aspect ? h : w / aspect;
  return {
    turn,
    x: (w - cropWidth) / 2,
    y: (h - cropHeight) / 2,
    width: cropWidth,
    height: cropHeight,
  };
}

/** A loaded photo: anything a canvas can draw, with its size in pixels. */
export type PhotoImage = CanvasImageSource & { readonly width: number; readonly height: number };
export type PhotoLoader = (url: string) => Promise<PhotoImage>;

/** Loads a photo for a WebGL texture: cross-origin without credentials, as signed links allow. */
export const browserPhoto: PhotoLoader = (url) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("The part photo could not be loaded"));
    image.src = url;
  });

/**
 * Shows the bare wood drawn on a canvas as under blonde shellac (design-woods: Finished Look
 * of Part Photos). Does nothing where the pixels cannot be read.
 */
export function finishPhoto(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const data = ctx.getImageData?.(0, 0, width, height);
  if (!data?.data) return;
  applyShellac(data.data);
  ctx.putImageData(data, 0, 0);
}

/** Draws a photo over the regions of a canvas of `width` × `height` pixels. */
export function drawPhoto(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  image: PhotoImage,
  regions: readonly PhotoRegion[],
): void {
  for (const region of regions) {
    const left = region.x * width;
    const across = region.width * width;
    const crop = coverCrop(image.width, image.height, region.mm);
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, 0, across, height);
    ctx.clip();
    ctx.translate(left, 0);
    if (region.mirror) {
      ctx.translate(across, 0);
      ctx.scale(-1, 1);
    }
    // Crop space to the region, then the photo, turned if need be, to crop space.
    ctx.scale(across / crop.width, height / crop.height);
    ctx.translate(-crop.x, -crop.y);
    if (crop.turn) {
      ctx.translate(image.height, 0);
      ctx.rotate(Math.PI / 2);
    }
    ctx.drawImage(image, 0, 0);
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// The rosette and pickguard from parts' photos (design-trim, design decision 2)
// ---------------------------------------------------------------------------

/** A prepared rosette or pickguard chosen for the design, with a signed link to its photo. */
export interface TrimChoice<M extends RosetteMotif | PickguardMotif> {
  readonly motif: M;
  readonly photo: string;
}

/** What the model shows of the design's trim (design-trim). */
export interface ModelTrim {
  readonly rosette: TrimChoice<RosetteMotif> | null;
  readonly pickguard: TrimChoice<PickguardMotif> | null;
  readonly position: PickguardPosition;
  /** The design has no pickguard (design-trim: No Pickguard). */
  readonly noPickguard?: boolean;
  /** The two-piece back has no centre strip (design-woods: Back Centre Strip). */
  readonly noBackStrip?: boolean;
}

export const NO_MODEL_TRIM: ModelTrim = {
  rosette: null,
  pickguard: null,
  position: { across: 0, along: 0, rotation: 0 },
};

/** The side of a rosette's texture, in pixels. */
export const ROSETTE_CANVAS = 1024;
/** The longest side of a pickguard's texture, in pixels. */
export const PICKGUARD_CANVAS = 2048;

/** The share of a rosette's outer radius over which its photo fades into the top. */
export const ROSETTE_FADE = 0.06;

/**
 * Draws the square of a rosette photo around its marked centre, as wide as its outer
 * circle, turned so the photo's neck side is at the top. The marks are scaled from the
 * size they were made on to the photo as loaded. Outside the outer circle the texture is
 * clear, and the photo fades out over its last `ROSETTE_FADE`, so the top shows around it.
 */
export function drawRosette(
  ctx: CanvasRenderingContext2D,
  side: number,
  image: PhotoImage,
  motif: RosetteMotif,
): void {
  ctx.clearRect(0, 0, side, side);
  const sx = image.width / motif.size[0];
  const sy = image.height / motif.size[1];
  const [cx, cy] = motif.centre;
  const r = motif.outer;
  // Turned about the middle so the photo's neck side is at the top, towards the neck.
  ctx.save();
  ctx.translate(side / 2, side / 2);
  ctx.rotate((neckTurn(motif.neck) * Math.PI) / 180);
  ctx.drawImage(
    image,
    (cx - r) * sx,
    (cy - r) * sy,
    2 * r * sx,
    2 * r * sy,
    -side / 2,
    -side / 2,
    side,
    side,
  );
  ctx.restore();
  // Only the mask's alpha counts with destination-in; its colour is not seen.
  const half = side / 2;
  const fade = ctx.createRadialGradient(half, half, half * (1 - ROSETTE_FADE), half, half, half);
  const mask = finish.wood.spruce.base[1];
  fade.addColorStop(0, withAlpha(mask, 1));
  fade.addColorStop(1, withAlpha(mask, 0));
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, side, side);
  ctx.globalCompositeOperation = "source-over";
}

/** The size of a pickguard's texture: the photo's, at most `PICKGUARD_CANVAS` on its long side. */
export function pickguardCanvasSize(width: number, height: number): [number, number] {
  const scale = Math.min(1, PICKGUARD_CANVAS / Math.max(width, height, 1));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}

/** The species and photo materials of one viewer, made on first use and kept until disposed. */
export interface WoodMaterials {
  /** A two-piece back has its centre strip unless `strip` is false (Back Centre Strip). */
  material(slot: WoodSlot, wood: WoodName, pieces: 1 | 2, strip?: boolean): Material;
  /**
   * The material of a part's photo on a slot, or null while it loads or when it cannot be
   * loaded; `onReady` is called once it can be shown. A two-piece back has its centre strip
   * unless `strip` is false.
   */
  photoMaterial(
    slot: PhotoSlot,
    url: string,
    pieces: 1 | 2,
    surface: PhotoSurface,
    onReady: () => void,
    strip?: boolean,
  ): Material | null;
  /**
   * The material of a rosette or pickguard from a part's photo (design-trim), or null while
   * the photo loads or when it cannot be loaded; `onReady` is called once it can be shown.
   */
  trimMaterial(
    kind: TrimSlot,
    url: string,
    motif: RosetteMotif | PickguardMotif,
    onReady: () => void,
  ): Material | null;
  /** A headstock veneer's material: the species' straight grain (neck-details). */
  veneer(wood: WoodName): Material;
  /** How many materials have been made, for tests. */
  readonly size: number;
  dispose(): void;
}

type PhotoState =
  | { status: "loading"; waiting: Set<() => void> }
  | { status: "ready"; image: PhotoImage }
  | { status: "failed" };

export function createWoodMaterials(
  canvas: CanvasFactory = browserCanvas,
  loadPhoto: PhotoLoader = browserPhoto,
): WoodMaterials {
  const materials = new Map<string, Material>();
  const photos = new Map<string, PhotoState>();
  /** One photo material per slot, photo and pieces, drawn for one surface size. */
  const photoMaterials = new Map<string, { size: string; material: Material; map: Texture }>();
  const textures: Texture[] = [];
  const gloss = { clearcoat: 1, clearcoatRoughness: 0.06, roughness: 0.55 };
  let disposed = false;

  /** The photo at `url`, loaded once; null until it is ready. */
  function photo(url: string, onReady: () => void): PhotoImage | null {
    const state = photos.get(url);
    if (state?.status === "ready") return state.image;
    if (state?.status === "failed") return null;
    if (state) {
      state.waiting.add(onReady);
      return null;
    }
    const waiting = new Set([onReady]);
    photos.set(url, { status: "loading", waiting });
    loadPhoto(url).then(
      (image) => {
        if (disposed) return;
        photos.set(url, { status: "ready", image });
        for (const ready of waiting) ready();
      },
      () => {
        if (!disposed) photos.set(url, { status: "failed" });
      },
    );
    return null;
  }

  function slotMaterial(slot: PhotoSlot, map: Texture): Material {
    return slot === "top"
      ? new MeshPhysicalMaterial({ map, ...gloss })
      : new MeshPhysicalMaterial({ map, ...gloss, side: DoubleSide });
  }

  function makePhoto(
    slot: PhotoSlot,
    image: PhotoImage,
    pieces: 1 | 2,
    surface: PhotoSurface,
    strip: boolean,
  ): { material: Material; map: Texture } {
    const [width, height] = PHOTO_CANVAS[slot];
    const c = canvas(width, height);
    const ctx = c.getContext("2d");
    if (ctx) {
      const draw: Draw = (context, w, h) =>
        drawPhoto(context, w, h, image, photoRegions(surface, pieces));
      // The finish first, so the back's centre strip keeps its own colours.
      const finished: Draw = (context, w, h) => {
        draw(context, w, h);
        finishPhoto(context, w, h);
      };
      (slot === "back" && pieces === 2 && strip ? centreStrip(finished) : finished)(
        ctx,
        width,
        height,
      );
    }
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    return { material: slotMaterial(slot, map), map };
  }

  function makeTrim(
    image: PhotoImage,
    motif: RosetteMotif | PickguardMotif,
  ): { material: Material; map: Texture } {
    const [width, height] =
      motif.kind === "rosette"
        ? [ROSETTE_CANVAS, ROSETTE_CANVAS]
        : pickguardCanvasSize(image.width, image.height);
    const c = canvas(width, height);
    const ctx = c.getContext("2d");
    if (ctx) {
      if (motif.kind === "rosette") drawRosette(ctx, width, image, motif);
      else ctx.drawImage(image, 0, 0, width, height);
    }
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = 8;
    const material =
      motif.kind === "rosette"
        ? new MeshPhysicalMaterial({
            map,
            ...gloss,
            transparent: true,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          })
        : new MeshPhysicalMaterial({
            map,
            roughness: 0.35,
            clearcoat: 0.6,
            clearcoatRoughness: 0.1,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2,
          });
    return { material, map };
  }

  function make(slot: WoodSlot, wood: WoodName, pieces: 1 | 2, strip = true): Material {
    const recipe = woodTexture(slot, wood, pieces, strip);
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
    material(slot, wood, pieces, strip = true) {
      const key = `${slot}:${wood}:${pieces}${strip ? "" : ":plain"}`;
      let material = materials.get(key);
      if (!material) {
        material = make(slot, wood, pieces, strip);
        materials.set(key, material);
      }
      return material;
    },
    veneer(wood) {
      const key = `veneer:${wood}`;
      let material = materials.get(key);
      if (!material) {
        // The fretboard's straight, repeating grain and satin finish suit a thin veneer.
        material = make("fretboard", wood, 1);
        materials.set(key, material);
      }
      return material;
    },
    photoMaterial(slot, url, pieces, surface, onReady, strip = true) {
      const image = photo(url, onReady);
      if (!image) return null;
      // A resized design redraws the photo and lets the previous drawing go.
      const key = `${slot}:${pieces}${strip ? "" : ":plain"}:${url}`;
      const size = `${surface.u.toFixed(1)}x${surface.v.toFixed(1)}`;
      const made = photoMaterials.get(key);
      if (made?.size === size) return made.material;
      made?.material.dispose();
      made?.map.dispose();
      const next = { size, ...makePhoto(slot, image, pieces, surface, strip) };
      photoMaterials.set(key, next);
      return next.material;
    },
    trimMaterial(kind, url, motif, onReady) {
      const image = photo(url, onReady);
      if (!image) return null;
      // A rosette's texture depends on its marks; a pickguard's is the photo as it is.
      const key =
        motif.kind === "rosette"
          ? `${kind}:${url}:${motif.size.join("x")}:${motif.centre.join(",")}:${motif.outer}:${motif.neck}`
          : `${kind}:${url}`;
      const made = photoMaterials.get(key);
      if (made) return made.material;
      const next = { size: "", ...makeTrim(image, motif) };
      photoMaterials.set(key, next);
      return next.material;
    },
    get size() {
      return materials.size + photoMaterials.size;
    },
    dispose() {
      disposed = true;
      for (const material of materials.values()) material.dispose();
      for (const texture of textures) texture.dispose();
      for (const { material, map } of photoMaterials.values()) {
        material.dispose();
        map.dispose();
      }
      materials.clear();
      photoMaterials.clear();
      photos.clear();
      textures.length = 0;
    },
  };
}
