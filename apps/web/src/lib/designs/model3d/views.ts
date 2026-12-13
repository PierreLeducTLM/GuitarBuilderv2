import type { GuitarModel } from "@gb/geometry";

/**
 * The preset views (spec: Preset Views), in three.js's frame (X = x, Y = −y, Z = z).
 * The Headstock and Bridge views look from the bass side, away from the mirror angle of
 * the key softbox, which would hide the wood on flat gloss parts (design decision 4).
 */
export const VIEW_PRESETS = [
  "front",
  "threeQuarter",
  "side",
  "back",
  "headstock",
  "bridge",
  "rosette",
  "playing",
] as const;
export type ViewPreset = (typeof VIEW_PRESETS)[number];

/** The view the 3D view opens on, and returns to on "Reset view". */
export const DEFAULT_VIEW: ViewPreset = "threeQuarter";

type Triple = readonly [number, number, number];

interface PresetDef {
  /** From the target towards the camera. */
  readonly direction: Triple;
  /** The part to frame: its centre and the length to fit in the view. */
  readonly frame: (m: GuitarModel) => { centre: Triple; size: number };
  /**
   * How the guitar is turned about the Z axis, in radians; 0 is upright, the neck up. The
   * direction and the frame are in the guitar's own frame, before the turn.
   */
  readonly roll?: number;
  /**
   * "tall" (the default) fits an upright guitar's length in height; "wide" fits a lying
   * guitar's length in width; "round" fits the size both ways, for the rosette.
   */
  readonly fit?: "tall" | "wide" | "round";
}

/** The Playing position's turn: the neck to the right and 12° up (view-presets design 3). */
export const PLAYING_ROLL = (-78 * Math.PI) / 180;

/** The rosette's outer radius: the rings, a rosette from a photo, or at least the soundhole. */
const rosetteRadius = (m: GuitarModel) =>
  Math.max(m.soundhole.r, ...m.rosette.map((ring) => ring.outer), m.photoRosette?.outer ?? 0);

/** How far the headstock reaches from the nut along its face, whatever its shape. */
const headstockReach = (m: GuitarModel) => Math.max(0, ...m.headstock.outline.map(([, u]) => u));

/** The whole instrument, from the tail to the end of the headstock. */
const whole = (z: number) => (m: GuitarModel) => {
  const tail = m.bodyLength;
  const head = m.headstockPoint(0, headstockReach(m), 0)[1];
  return { centre: [0, -(tail + head) / 2, z] as Triple, size: (tail - head) * 0.97 };
};

const PRESETS: Readonly<Record<ViewPreset, PresetDef>> = {
  front: { direction: [0, 0, 1], frame: whole(0) },
  threeQuarter: { direction: [0.62, -0.22, 0.75], frame: whole(-40) },
  side: { direction: [1, 0.08, 0.12], frame: whole(-50) },
  back: { direction: [-0.12, 0.05, -1], frame: whole(-60) },
  headstock: {
    direction: [-0.45, -0.15, 0.88],
    frame: (m) => {
      const reach = headstockReach(m);
      const [x, y, z] = m.headstockPoint(0, reach / 2, 0);
      return { centre: [x, -y, z - 20], size: reach * 1.5 };
    },
  },
  bridge: {
    direction: [-0.4, -0.55, 0.73],
    frame: (m) => ({
      centre: [0, -(m.bridge.y + m.bridge.depth / 2), 10],
      size: m.bridge.width * 2.2,
    }),
  },
  rosette: {
    direction: [0.18, -0.22, 1],
    frame: (m) => ({ centre: [0, -m.soundhole.cy, 0], size: rosetteRadius(m) * 2 * 1.3 }),
    fit: "round",
  },
  playing: {
    direction: [0.12, -0.1, 1],
    frame: whole(-20),
    roll: PLAYING_ROLL,
    fit: "wide",
  },
};

/** Where the camera goes for a preset: far enough back to fit the part in the view. */
export function presetCamera(
  model: GuitarModel,
  preset: ViewPreset,
  fovDegrees: number,
  aspect: number,
): { position: Triple; target: Triple; roll: number } {
  const { direction, frame, roll = 0, fit = "tall" } = PRESETS[preset];
  const { centre, size } = frame(model);
  const length = Math.hypot(...direction);
  const unit = direction.map((d) => d / length) as unknown as Triple;
  const half = Math.tan((fovDegrees * Math.PI) / 180 / 2);
  const across = half * Math.max(0.1, aspect);
  // Upright: fit the size in height and 55 % of it in width. Lying down: the size in width
  // and 45 % of it in height. Round: the size in both.
  const fits: Readonly<Record<typeof fit, readonly [number, number]>> = {
    tall: [0.55, 1],
    wide: [1, 0.45],
    round: [1, 1],
  };
  const [inWidth, inHeight] = fits[fit];
  const distance = Math.max((size * inHeight) / 2 / half, (size * inWidth) / 2 / across) * 1.08;
  const position: Triple = [
    centre[0] + unit[0] * distance,
    centre[1] + unit[1] * distance,
    centre[2] + unit[2] * distance,
  ];
  // The camera faces the turned guitar: both points turn with it about the Z axis.
  const turn = ([x, y, z]: Triple): Triple => [
    x * Math.cos(roll) - y * Math.sin(roll),
    x * Math.sin(roll) + y * Math.cos(roll),
    z,
  ];
  return { target: turn(centre), position: turn(position), roll };
}
