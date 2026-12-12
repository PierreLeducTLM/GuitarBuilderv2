import type { Design } from "@gb/geometry";
import type { StoredDesign } from "./types";

/** The geometry's design from a stored one: its values, type, curve and shapes. */
export function storedToDesign(design: StoredDesign): Design {
  return {
    ...design.values,
    guitarType: design.guitarType,
    curve: design.curve,
    ...design.shapes,
  };
}
