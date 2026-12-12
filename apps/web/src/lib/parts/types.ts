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
