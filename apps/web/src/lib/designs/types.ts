import type {
  BridgeShape,
  DesignCurve,
  DesignShape,
  DesignValues,
  GuitarType,
  HeadstockOutline,
  HeadstockShape,
  WoodSlot,
} from "@gb/geometry";

/** The part chosen for each wood slot, or null for the default wood (design-woods). */
export type DesignWoods = Readonly<Record<WoodSlot, string | null>>;

/** The headstock and bridge shapes of a design (guitar-design: Bridge and Headstock Shapes). */
export interface PartShapes {
  headstockShape: HeadstockShape;
  /** A traced headstock's outline; null unless the headstock shape is "traced". */
  headstockOutline: HeadstockOutline | null;
  bridgeShape: BridgeShape;
}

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
  shapes: PartShapes;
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
