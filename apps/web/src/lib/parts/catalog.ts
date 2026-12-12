// parts-inventory: Categories and Species, Part Inputs and Part Photo Limits. The same
// lists and bounds are in supabase/migrations/20261214120000_parts.sql; catalog.test.ts
// compares the two, so change both together.

/** The fifteen categories, in the order the filter and the dialog list them. */
export const PART_CATEGORIES = [
  "top",
  "back",
  "sides",
  "neck",
  "fretboard",
  "bridge",
  "binding",
  "tuners",
  "nut",
  "saddle",
  "pins",
  "pickguard",
  "rosette",
  "strings",
  "other",
] as const;
export type PartCategory = (typeof PART_CATEGORIES)[number];

/** The seven wood categories: the only ones with a species and a wood panel. */
export const WOOD_CATEGORIES = [
  "top",
  "back",
  "sides",
  "neck",
  "fretboard",
  "bridge",
  "binding",
] as const satisfies readonly PartCategory[];

/** The nine species, in the order the species choice lists them. */
export const SPECIES = [
  "spruce",
  "cedar",
  "mahogany",
  "rosewood",
  "maple",
  "koa",
  "walnut",
  "ebony",
  "other",
] as const;
export type Species = (typeof SPECIES)[number];

export const PART_LIMITS = {
  length: { min: 1, max: 1500 },
  width: { min: 1, max: 600 },
  thickness: { min: 0.1, max: 150 },
  notes: 2000,
  photos: 8,
  /** Bytes: 10 MB. */
  fileSize: 10 * 1024 * 1024,
  mediaTypes: ["image/jpeg", "image/png", "image/webp"],
} as const;

export type Dimension = "length" | "width" | "thickness";
export const DIMENSIONS: readonly Dimension[] = ["length", "width", "thickness"];

export function isPartCategory(value: unknown): value is PartCategory {
  return (PART_CATEGORIES as readonly unknown[]).includes(value);
}

export function isSpecies(value: unknown): value is Species {
  return (SPECIES as readonly unknown[]).includes(value);
}

export type WoodCategory = (typeof WOOD_CATEGORIES)[number];

export function isWoodCategory(category: PartCategory): category is WoodCategory {
  return (WOOD_CATEGORIES as readonly PartCategory[]).includes(category);
}
