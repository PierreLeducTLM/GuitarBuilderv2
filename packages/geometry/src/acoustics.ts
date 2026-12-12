import { outlineArea } from "./outline.ts";
import type { Design } from "./types.ts";

export interface BodyAcoustics {
  /** The air inside the body, litres: outline area × mean depth (guitar-builds: Build Design). */
  readonly airVolume: number;
  /** The sound hole's area, cm². */
  readonly soundholeArea: number;
}

/**
 * The body figures the simulator takes as V and A_h (guitar-simulator). The
 * depth is taken as changing linearly from the neck end to the tail, so the volume is
 * the outline area times the mean of the two depths.
 */
export function bodyAcoustics(design: Design): BodyAcoustics {
  const meanDepth = (design.depthNeck + design.depthTail) / 2;
  const radius = design.soundholeDiameter / 2;
  return {
    airVolume: (outlineArea(design) * meanDepth) / 1e6,
    soundholeArea: (Math.PI * radius * radius) / 100,
  };
}
