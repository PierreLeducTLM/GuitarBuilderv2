import type { WoodSlot } from "@gb/geometry";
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
