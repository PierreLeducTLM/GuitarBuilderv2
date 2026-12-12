import { newDesignValues } from "../shapes.ts";
import type { BodyShapeId, Design, GuitarType } from "../types.ts";

/** A design at the defaults of its type and shape, with optional overrides. */
export function design(
  guitarType: GuitarType,
  shape: BodyShapeId,
  overrides: Partial<Design> = {},
): Design {
  return { ...newDesignValues(guitarType, shape), ...overrides };
}

export const classical = (o: Partial<Design> = {}) => design("classical", "classical", o);
export const orchestra = (o: Partial<Design> = {}) => design("steel_string", "orchestra", o);
export const dreadnought = (o: Partial<Design> = {}) => design("steel_string", "dreadnought", o);

/** Deterministic pseudo-random numbers in [0, 1) (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
