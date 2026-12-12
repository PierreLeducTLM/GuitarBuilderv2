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
}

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
};

/** Where the camera goes for a preset: far enough back to fit the part in the view. */
export function presetCamera(
  model: GuitarModel,
  preset: ViewPreset,
  fovDegrees: number,
  aspect: number,
): { position: Triple; target: Triple } {
  const { direction, frame } = PRESETS[preset];
  const { centre, size } = frame(model);
  const length = Math.hypot(...direction);
  const unit = direction.map((d) => d / length) as unknown as Triple;
  const half = Math.tan((fovDegrees * Math.PI) / 180 / 2);
  // Fit the size in height, and 55 % of it in width.
  const distance =
    Math.max(size / 2 / half, (size * 0.55) / 2 / half / Math.max(0.1, aspect)) * 1.08;
  return {
    target: centre,
    position: [
      centre[0] + unit[0] * distance,
      centre[1] + unit[1] * distance,
      centre[2] + unit[2] * distance,
    ],
  };
}
