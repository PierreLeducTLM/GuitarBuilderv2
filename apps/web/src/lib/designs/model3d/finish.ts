import { finish, type WoodFinish } from "@gb/ui/tokens";
import {
  CanvasTexture,
  Color,
  DoubleSide,
  LinearSRGBColorSpace,
  type Material,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from "three";
import { BODY_PARTS, type PartName } from "./geometry";

/**
 * The default finish (spec: Default Finish; design decision 4): procedural wood
 * textures drawn on canvases from the `finish` tokens, and the materials of every part.
 * A finish is created once per viewer and reused across rebuilds.
 */

export const MATERIAL_KEYS = [
  "spruce",
  "rosewoodBack",
  "rosewoodSide",
  "rosewoodFace",
  "mahogany",
  "ebony",
  "ivoroid",
  "purfling",
  "bone",
  "pearl",
  "abalone",
  "tortoise",
  "nickel",
  "chrome",
  "bronze",
  "steel",
  "interior",
  "endGrain",
] as const;
export type MaterialKey = (typeof MATERIAL_KEYS)[number];

/** The material of every part. */
export const PART_MATERIAL: Readonly<Record<PartName, MaterialKey>> = {
  top: "spruce",
  soundholeEdge: "endGrain",
  interior: "interior",
  sides: "rosewoodSide",
  sideBindingTop: "ivoroid",
  sideBindingBottom: "ivoroid",
  back: "rosewoodBack",
  topBinding: "ivoroid",
  topPurfling: "purfling",
  backBinding: "ivoroid",
  rosettePurfling: "purfling",
  rosetteBinding: "ivoroid",
  rosetteAbalone: "abalone",
  rosettePhoto: "abalone",
  pickguard: "tortoise",
  fretboard: "ebony",
  frets: "nickel",
  dots: "pearl",
  nut: "bone",
  neck: "mahogany",
  heelCap: "mahogany",
  // Shown only with a heel cap, in its species (neck-details: Heel Cap).
  heelCapVeneer: "mahogany",
  headstock: "mahogany",
  headstockFace: "rosewoodFace",
  // Shown only with a back veneer, in the veneer's species (neck-details).
  headstockBack: "mahogany",
  tuners: "chrome",
  bridge: "ebony",
  saddle: "bone",
  pins: "ebony",
  pinDots: "abalone",
  woundStrings: "bronze",
  plainStrings: "steel",
  strapButton: "ebony",
};

/** Makes a 2D canvas; the browser's by default, a stub in unit tests. */
export type CanvasFactory = (width: number, height: number) => HTMLCanvasElement;

export const browserCanvas: CanvasFactory = (width, height) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
};

/** "#RRGGBB" with an alpha, as a CSS colour for canvas gradients. */
export function withAlpha(hex: string, alpha: number): string {
  const channel = (i: number) => Number.parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `rgba(${channel(0)}, ${channel(1)}, ${channel(2)}, ${alpha})`;
}

/** Deterministic pseudo-random numbers (mulberry32), so the grain is the same every time. */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface GrainLines {
  color: string;
  count: number;
  minWidth: number;
  maxWidth: number;
  alpha: number;
}

export type Draw = (ctx: CanvasRenderingContext2D, width: number, height: number) => void;

/** Grain running along the board's length, mirrored for a bookmatched pair. */
export function grain(
  wood: WoodFinish,
  lines: GrainLines[],
  options: { bookmatch: boolean; wave: number; seed: number },
): Draw {
  return (ctx, width, height) => {
    const rand = random(options.seed);
    const half = options.bookmatch ? width / 2 : width;
    const gradient = ctx.createLinearGradient(0, 0, half, 0);
    gradient.addColorStop(0, wood.base[0]);
    gradient.addColorStop(1, wood.base[1]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, half, height);
    for (const line of lines) {
      for (let i = 0; i < line.count; i++) {
        const x0 = rand() * half;
        const amplitude = options.wave * (0.4 + rand());
        const frequency = 1 + rand() * 3;
        const phase = rand() * 6;
        ctx.strokeStyle = line.color;
        ctx.globalAlpha = line.alpha * (0.4 + rand() * 0.6);
        ctx.lineWidth = line.minWidth + rand() * (line.maxWidth - line.minWidth);
        ctx.beginPath();
        for (let y = 0; y <= height; y += 16) {
          const x = x0 + amplitude * Math.sin((y / height) * Math.PI * frequency + phase);
          if (y === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    if (options.bookmatch) mirror(ctx, width, height);
  };
}

export function mirror(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const half = width / 2;
  ctx.save();
  ctx.translate(width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(ctx.canvas, 0, 0, half, height, 0, 0, half, height);
  ctx.restore();
}

const spruce: Draw = (ctx, width, height) => {
  const rand = random(11);
  const { base, grain: lines } = finish.wood.spruce;
  const [ring, silk] = lines as [string, string];
  const half = width / 2;
  const gradient = ctx.createLinearGradient(0, 0, half, 0);
  gradient.addColorStop(0, base[0]);
  gradient.addColorStop(1, base[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, half, height);
  // Straight, tight annual rings, closer towards the centre joint.
  ctx.fillStyle = ring;
  let x = 0;
  while (x < half) {
    ctx.globalAlpha = 0.18 + rand() * 0.22;
    ctx.fillRect(x, 0, 1 + rand() * 1.6, height);
    x += 3 + (x / half) * 6 * (0.6 + rand() * 0.8);
  }
  // Faint silk (medullary rays) across the grain.
  ctx.fillStyle = silk;
  for (let i = 0; i < 900; i++) {
    ctx.globalAlpha = 0.05 + rand() * 0.08;
    ctx.fillRect(rand() * half, rand() * height, 6 + rand() * 30, 2 + rand() * 3);
  }
  ctx.globalAlpha = 1;
  mirror(ctx, width, height);
};

const [rwDark, rwLight, rwFigure] = finish.wood.rosewood.grain as [string, string, string];
const rosewoodLines: GrainLines[] = [
  { color: rwDark, count: 260, minWidth: 1, maxWidth: 5, alpha: 0.55 },
  { color: rwLight, count: 120, minWidth: 1, maxWidth: 4, alpha: 0.35 },
  { color: rwFigure, count: 60, minWidth: 6, maxWidth: 18, alpha: 0.25 },
];

/** The back: bookmatched rosewood with a centre strip of ivoroid and black. */
const rosewoodBack: Draw = (ctx, width, height) => {
  grain(finish.wood.rosewood, rosewoodLines, { bookmatch: true, wave: 22, seed: 23 })(
    ctx,
    width,
    height,
  );
  const strip = 10;
  for (let y = 0; y < height; y += 8) {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = (Math.floor(y / 8) + i) % 2 ? finish.solid.ivoroid : finish.solid.purfling;
      ctx.fillRect(width / 2 - strip / 2 + i * (strip / 3), y, strip / 3, 8);
    }
  }
};

/** The sides: grain running around the body. */
const rosewoodSide: Draw = (ctx, width, height) => {
  const rand = random(31);
  ctx.fillStyle = finish.rosewoodSide;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 260; i++) {
    const y0 = rand() * height;
    const amplitude = 6 + rand() * 12;
    const frequency = 1 + rand() * 4;
    const phase = rand() * 6;
    ctx.strokeStyle = rand() < 0.7 ? rwDark : rwLight;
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

const [mDark, mLight] = finish.wood.mahogany.grain as [string, string];
const mahogany = grain(
  finish.wood.mahogany,
  [
    { color: mDark, count: 160, minWidth: 1, maxWidth: 3, alpha: 0.45 },
    { color: mLight, count: 40, minWidth: 8, maxWidth: 26, alpha: 0.22 },
  ],
  { bookmatch: false, wave: 6, seed: 41 },
);

const [eLight, eDark] = finish.wood.ebony.grain as [string, string];
const ebony = grain(
  finish.wood.ebony,
  [
    { color: eLight, count: 120, minWidth: 1, maxWidth: 3, alpha: 0.5 },
    { color: eDark, count: 60, minWidth: 2, maxWidth: 6, alpha: 0.6 },
  ],
  { bookmatch: false, wave: 4, seed: 53 },
);

const rosewoodFace = grain(finish.wood.rosewood, rosewoodLines, {
  bookmatch: false,
  wave: 22,
  seed: 61,
});

const tortoise: Draw = (ctx, width, height) => {
  const rand = random(71);
  ctx.fillStyle = finish.tortoise.base[0];
  ctx.fillRect(0, 0, width, height);
  const flame = finish.tortoise.grain[0] ?? finish.tortoise.base[1];
  for (let i = 0; i < 160; i++) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, withAlpha(flame, 0.55));
    g.addColorStop(1, withAlpha(flame, 0));
    ctx.save();
    ctx.translate(rand() * width, rand() * height);
    ctx.scale(20 + rand() * 60, 8 + rand() * 20);
    ctx.rotate(rand());
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
};

/** Evenly spaced black and white bands, the environment of the Reflection lines check. */
const stripes: Draw = (ctx, width, height) => {
  const bands = 24;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = finish.stripes[i % 2 ? 0 : 1];
    ctx.fillRect(0, (i * height) / bands, width, height / bands + 1);
  }
};

export const TEXTURES = {
  spruce: { size: [1024, 2048], draw: spruce, repeat: false },
  rosewoodBack: { size: [1024, 2048], draw: rosewoodBack, repeat: false },
  rosewoodSide: { size: [2048, 256], draw: rosewoodSide, repeat: false },
  rosewoodFace: { size: [512, 1024], draw: rosewoodFace, repeat: false },
  mahogany: { size: [512, 2048], draw: mahogany, repeat: false },
  ebony: { size: [512, 2048], draw: ebony, repeat: true },
  tortoise: { size: [512, 512], draw: tortoise, repeat: true },
  stripes: { size: [2048, 1024], draw: stripes, repeat: false },
} as const satisfies Record<string, { size: [number, number]; draw: Draw; repeat: boolean }>;
export type TextureKey = keyof typeof TEXTURES;

export function createTextures(canvas: CanvasFactory): Record<TextureKey, Texture> {
  const out = {} as Record<TextureKey, Texture>;
  for (const key of Object.keys(TEXTURES) as TextureKey[]) {
    const { size, draw, repeat } = TEXTURES[key];
    const c = canvas(size[0], size[1]);
    const ctx = c.getContext("2d");
    if (ctx) draw(ctx, size[0], size[1]);
    const texture = new CanvasTexture(c);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    if (repeat) {
      texture.wrapS = RepeatWrapping;
      texture.wrapT = RepeatWrapping;
    }
    out[key] = texture;
  }
  return out;
}

export function createMaterials(
  textures: Record<TextureKey, Texture>,
): Record<MaterialKey, Material> {
  const gloss = { clearcoat: 1, clearcoatRoughness: 0.06, roughness: 0.55 };
  const color = linearColor;
  return {
    spruce: new MeshPhysicalMaterial({ map: textures.spruce, ...gloss }),
    rosewoodBack: new MeshPhysicalMaterial({
      map: textures.rosewoodBack,
      ...gloss,
      side: DoubleSide,
    }),
    rosewoodSide: new MeshPhysicalMaterial({
      map: textures.rosewoodSide,
      ...gloss,
      side: DoubleSide,
    }),
    rosewoodFace: new MeshPhysicalMaterial({
      map: textures.rosewoodFace,
      ...gloss,
      clearcoatRoughness: 0.15,
    }),
    mahogany: new MeshPhysicalMaterial({
      map: textures.mahogany,
      clearcoat: 0.5,
      clearcoatRoughness: 0.25,
      roughness: 0.55,
      side: DoubleSide,
    }),
    ebony: new MeshPhysicalMaterial({
      map: textures.ebony,
      roughness: 0.4,
      clearcoat: 0.4,
      clearcoatRoughness: 0.2,
    }),
    ivoroid: new MeshPhysicalMaterial({
      color: color(finish.solid.ivoroid),
      ...gloss,
      roughness: 0.3,
      side: DoubleSide,
    }),
    purfling: new MeshPhysicalMaterial({
      color: color(finish.solid.purfling),
      roughness: 0.4,
      clearcoat: 1,
    }),
    bone: new MeshPhysicalMaterial({
      color: color(finish.solid.bone),
      roughness: 0.45,
      clearcoat: 0.4,
    }),
    pearl: new MeshPhysicalMaterial({
      color: color(finish.solid.pearl),
      roughness: 0.25,
      iridescence: 0.6,
      clearcoat: 1,
    }),
    abalone: new MeshPhysicalMaterial({
      color: color(finish.solid.abalone),
      roughness: 0.2,
      metalness: 0.3,
      iridescence: 1,
      iridescenceIOR: 1.6,
      iridescenceThicknessRange: [200, 900],
      clearcoat: 1,
    }),
    tortoise: new MeshPhysicalMaterial({
      map: textures.tortoise,
      roughness: 0.25,
      clearcoat: 1,
      transparent: true,
      opacity: 0.94,
    }),
    nickel: new MeshStandardMaterial({
      color: color(finish.solid.nickel),
      metalness: 1,
      roughness: 0.18,
    }),
    chrome: new MeshStandardMaterial({
      color: color(finish.solid.chrome),
      metalness: 1,
      roughness: 0.08,
    }),
    bronze: new MeshStandardMaterial({
      color: color(finish.solid.bronze),
      metalness: 1,
      roughness: 0.3,
    }),
    steel: new MeshStandardMaterial({
      color: color(finish.solid.steel),
      metalness: 1,
      roughness: 0.2,
    }),
    interior: new MeshStandardMaterial({
      color: color(finish.solid.interior),
      roughness: 0.95,
      side: DoubleSide,
      envMapIntensity: 0.12,
    }),
    endGrain: new MeshStandardMaterial({ color: color(finish.solid.endGrain), roughness: 0.8 }),
  };
}

/**
 * A plain colour of the finish, read as linear light. The approved look was rendered by
 * three.js r147, which read hex colours that way; current three.js reads them as sRGB,
 * which would make the metals, trim and abalone darker and more saturated than approved.
 * The procedural textures are sRGB in both, so they are not affected.
 */
export function linearColor(hex: string): Color {
  return new Color().setStyle(hex, LinearSRGBColorSpace);
}

/** The mirror of the Reflection lines check; its environment is set by the stage. */
export function createMirrorMaterial(): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color: linearColor(finish.stripes[1]),
    metalness: 1,
    roughness: 0.03,
    side: DoubleSide,
  });
}

/** Textures and materials of one viewer, created once and reused across rebuilds. */
export interface Finish {
  readonly textures: Record<TextureKey, Texture>;
  readonly materials: Record<MaterialKey, Material>;
  readonly mirror: MeshStandardMaterial;
  dispose(): void;
}

export function createFinish(canvas: CanvasFactory = browserCanvas): Finish {
  const textures = createTextures(canvas);
  const materials = createMaterials(textures);
  const mirror = createMirrorMaterial();
  return {
    textures,
    materials,
    mirror,
    dispose() {
      for (const t of Object.values(textures)) t.dispose();
      for (const m of Object.values(materials)) m.dispose();
      mirror.dispose();
    },
  };
}

/** The material a part shows: the mirror for the body while the reflection lines are on. */
export function partMaterial(f: Finish, part: PartName, reflection: boolean): Material {
  return reflection && BODY_PARTS.includes(part) ? f.mirror : f.materials[PART_MATERIAL[part]];
}
