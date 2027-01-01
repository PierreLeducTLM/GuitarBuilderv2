export type {
  CompositeTypes,
  Database,
  Enums,
  Json,
  Tables,
  TablesInsert,
  TablesUpdate,
} from "./database.types.ts";
export { DESIGN_CURVE_KEYS, type DesignCurve } from "./designs.ts";
export { PART_PHOTOS_BUCKET, partPhotoPath } from "./parts.ts";
export {
  type BodyRole,
  type GuitarType,
  guitarTypes,
  type MeasurementRoles,
  type SpectrumRecord,
  STEP_PHOTOS_BUCKET,
  type StepChange,
  type StepEntry,
  type StepMeasurement,
  type StepPhoto,
  type StepRecord,
  type StepRecordOther,
  stepPhotoPath,
  toGuitarType,
} from "./steps.ts";
export {
  SUMMARY_LIMITS,
  type SummaryCards,
  type SummaryDrawing,
  type SummaryFigureCard,
  type SummaryValue,
} from "./summary.ts";
export {
  WOOD_SPECTRUM_KEYS,
  type WoodPanelSpectra,
  type WoodSpectrumKey,
} from "./wood.ts";

/** The two roles of user-auth. A missing or unreadable profile counts as `user`. */
export const appRoles = ["user", "admin"] as const;
export type AppRole = (typeof appRoles)[number];

export function toAppRole(value: unknown): AppRole {
  return value === "admin" ? "admin" : "user";
}
