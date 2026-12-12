import type { DesignCurve, DesignShape, DesignValues, GuitarType, WoodSlot } from "@gb/geometry";

/** The part chosen for each wood slot, or null for the default wood (design-woods). */
export type DesignWoods = Readonly<Record<WoodSlot, string | null>>;

/** A design as stored, read by the designer (guitar-design: Persisted Design Attributes). */
export interface StoredDesign {
  id: string;
  ownerId: string;
  name: string;
  guitarType: GuitarType;
  bodyShape: DesignShape;
  curve: DesignCurve;
  values: DesignValues;
  woods: DesignWoods;
  createdAt: string;
  updatedAt: string;
}

/** A library card: what the card shows and what its outline thumbnail needs. */
export interface DesignSummary {
  id: string;
  name: string;
  guitarType: GuitarType;
  bodyShape: DesignShape;
  bodyLength: number;
  lowerBoutWidth: number;
  scaleLength: number;
  /** The body outline as an SVG path in mm, and its view box. */
  outline: string;
  outlineBox: readonly [number, number, number, number];
  updatedAt: string;
}
