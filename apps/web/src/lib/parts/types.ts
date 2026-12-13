import type { Motif, TrimSlot, WoodSlot } from "@gb/geometry";
import type { Species } from "./catalog";
import type { StoredPart } from "./form";

/** A library card: the part and a signed link to its cover photo, if any. */
export interface PartSummary extends StoredPart {
  coverUrl: string | null;
}

/** A stored photo and its signed link (null when it could not be signed). */
export interface PartPhoto {
  name: string;
  url: string | null;
}

/** One of the user's wood panels, as the panel picker and summary show it. */
export interface PanelOption {
  id: string;
  name: string;
  targetThickness: number | null;
}

/** One of the user's wood parts, as the designer's Woods group needs it (design-woods). */
export interface WoodPart {
  id: string;
  name: string;
  category: WoodSlot;
  species: Species | null;
  length: number | null;
  width: number | null;
  thickness: number | null;
  pieces: 1 | 2;
  /** A signed link to the part's cover photo, or null without a photo (Part Photos on the Model). */
  photoUrl: string | null;
}

/**
 * One of the user's Rosette or Pickguard parts, as the designer's "Rosette and pickguard"
 * group needs it (design-trim): its marks, if prepared, and a signed link to the marked photo.
 */
export interface TrimPart {
  id: string;
  name: string;
  category: TrimSlot;
  motif: Motif | null;
  /** A signed link to the photo the marks were made on; null when not prepared. */
  photoUrl: string | null;
}
