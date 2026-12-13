import type { Tables, TablesUpdate } from "@gb/db";
import { type Motif, readMotif } from "@gb/geometry";
import {
  DIMENSIONS,
  type Dimension,
  isPartCategory,
  isSpecies,
  isWoodCategory,
  PART_LIMITS,
  type PartCategory,
  type Species,
} from "./catalog.ts";

/** A stored part (parts-inventory: Persisted Part Attributes). */
export interface StoredPart {
  id: string;
  ownerId: string;
  name: string;
  category: PartCategory;
  species: Species | null;
  length: number | null;
  width: number | null;
  thickness: number | null;
  pieces: 1 | 2;
  woodPanelId: string | null;
  notes: string | null;
  photos: string[];
  /** A Rosette or Pickguard part's marks for the 3D model, or null (design-trim). */
  motif: Motif | null;
  createdAt: string;
  updatedAt: string;
}

/** The values a valid set of inputs stands for. */
export type PartValues = Pick<
  StoredPart,
  "name" | "category" | "species" | Dimension | "pieces" | "woodPanelId" | "notes"
>;

/** The part page's inputs as typed. An empty species or panel means "not set". */
export interface PartInputs {
  name: string;
  category: PartCategory;
  species: Species | "";
  length: string;
  width: string;
  thickness: string;
  pieces: "1" | "2";
  woodPanelId: string;
  notes: string;
}

export type PartField = "name" | Dimension | "notes";
export type PartError =
  | { field: "name"; code: "required" }
  | { field: Dimension; code: "range" }
  | { field: "notes"; code: "tooLong" };

export type PartValidation =
  | { valid: true; values: PartValues; errors: [] }
  | { valid: false; errors: PartError[] };

export const PART_COLUMNS =
  "id, owner_id, name, category, species, length_mm, width_mm, thickness_mm, pieces, wood_panel_id, notes, photos, motif, created_at, updated_at";

/** A part from its row, or null when the row holds a value the app does not know. */
export function rowToPart(row: Tables<"parts">): StoredPart | null {
  if (!isPartCategory(row.category)) return null;
  if (row.species !== null && !isSpecies(row.species)) return null;
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    category: row.category,
    species: row.species,
    length: row.length_mm,
    width: row.width_mm,
    thickness: row.thickness_mm,
    pieces: row.pieces === 2 ? 2 : 1,
    woodPanelId: row.wood_panel_id,
    notes: row.notes,
    photos: row.photos,
    motif: row.motif == null ? null : readMotif(row.category, row.photos, row.motif),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** The inputs showing a stored part. */
export function inputsFromPart(part: PartValues): PartInputs {
  const text = (value: number | null) => (value === null ? "" : String(value));
  return {
    name: part.name,
    category: part.category,
    species: part.species ?? "",
    length: text(part.length),
    width: text(part.width),
    thickness: text(part.thickness),
    pieces: part.pieces === 2 ? "2" : "1",
    woodPanelId: part.woodPanelId ?? "",
    notes: part.notes ?? "",
  };
}

/** A dimension entry: null when empty, NaN when not a number. */
function parseDimension(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : Number.NaN;
}

/** Characters as the database counts them (code points). */
export function characterCount(text: string): number {
  return [...text].length;
}

/** parts-inventory: Part Inputs. Species and panel are dropped for a non-wood category. */
export function validatePart(inputs: PartInputs): PartValidation {
  const errors: PartError[] = [];
  const name = inputs.name.trim();
  if (name === "") errors.push({ field: "name", code: "required" });
  const dimensions = {} as Record<Dimension, number | null>;
  for (const field of DIMENSIONS) {
    const value = parseDimension(inputs[field]);
    const { min, max } = PART_LIMITS[field];
    if (value !== null && !(value >= min && value <= max)) errors.push({ field, code: "range" });
    dimensions[field] = value;
  }
  const notes = inputs.notes.trim();
  if (characterCount(notes) > PART_LIMITS.notes) errors.push({ field: "notes", code: "tooLong" });
  if (errors.length > 0) return { valid: false, errors };
  const wood = isWoodCategory(inputs.category);
  return {
    valid: true,
    errors: [],
    values: {
      name,
      category: inputs.category,
      species: wood && inputs.species !== "" ? inputs.species : null,
      ...dimensions,
      pieces: inputs.pieces === "2" ? 2 : 1,
      woodPanelId: wood && inputs.woodPanelId !== "" ? inputs.woodPanelId : null,
      notes: notes === "" ? null : notes,
    },
  };
}

/** True when two sets of values are the same part. */
export function sameValues(a: PartValues, b: PartValues): boolean {
  return (
    a.name === b.name &&
    a.category === b.category &&
    a.species === b.species &&
    a.length === b.length &&
    a.width === b.width &&
    a.thickness === b.thickness &&
    a.pieces === b.pieces &&
    a.woodPanelId === b.woodPanelId &&
    a.notes === b.notes
  );
}

/** The row columns of a part's values, for an update. */
export function valueColumns(values: PartValues): TablesUpdate<"parts"> {
  return {
    name: values.name,
    category: values.category,
    species: values.species,
    length_mm: values.length,
    width_mm: values.width,
    thickness_mm: values.thickness,
    pieces: values.pieces,
    wood_panel_id: values.woodPanelId,
    notes: values.notes,
  };
}
