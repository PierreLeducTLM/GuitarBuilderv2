import type {
  BridgeOutline,
  BridgeShape,
  DesignCurve,
  DesignShape,
  DesignValues,
  GuitarType,
  HeadstockOutline,
  HeadstockShape,
  NeckDetails,
  PickguardPosition,
  WoodSlot,
} from "@gb/geometry";

/** The part chosen for each wood slot, or null for the default wood (design-woods). */
export type DesignWoods = Readonly<Record<WoodSlot, string | null>>;

/**
 * The rosette and pickguard parts chosen for a design, or null for the defaults, and the
 * pickguard's position (design-trim).
 */
export interface DesignTrim {
  readonly rosette: string | null;
  readonly pickguard: string | null;
  readonly position: PickguardPosition;
  /** No pickguard at all (design-trim: No Pickguard); the pickguard part is then null. */
  readonly noPickguard: boolean;
  /** No centre strip on a two-piece back (design-woods: Back Centre Strip). */
  readonly noBackStrip: boolean;
}

/** The headstock and bridge shapes of a design (guitar-design: Bridge and Headstock Shapes). */
export interface PartShapes {
  headstockShape: HeadstockShape;
  /** A traced headstock's outline; null unless the headstock shape is "traced". */
  headstockOutline: HeadstockOutline | null;
  bridgeShape: BridgeShape;
  /** A traced bridge (traced-bridge); null unless the bridge shape is "traced". */
  bridgeOutline: BridgeOutline | null;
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
  trim: DesignTrim;
  shapes: PartShapes;
  /** The heel, volute and headstock veneers (neck-details). */
  neck: NeckDetails;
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
