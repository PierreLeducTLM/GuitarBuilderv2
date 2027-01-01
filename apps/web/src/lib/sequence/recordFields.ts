// The suggested values of the technical record (step-technical-record: Suggested Value
// Fields, Suggested Values per Step). Labels and units live in the message catalogs under
// `sequence.record`. recordFields.test.ts checks all of it against the spec.
//
// Keys are permanent: stored records name them. A field whose meaning, type or unit must
// change gets a new key; a field no step suggests any more stays defined here.
import type { StepKey } from "./template";

export type RecordUnit = "mm" | "g" | "h" | "percent" | "celsius" | "degree" | "days" | "perCm";

export interface RecordField {
  type: "number" | "text";
  unit?: RecordUnit;
}

export const RECORD_FIELDS = {
  rodType: { type: "text" },
  material: { type: "text" },
  woodOrigin: { type: "text" },
  glue: { type: "text" },
  threadSize: { type: "text" },
  fretWire: { type: "text" },
  bracePattern: { type: "text" },
  bendMethod: { type: "text" },
  liningType: { type: "text" },
  compensation: { type: "text" },
  nutMaterial: { type: "text" },
  saddleMaterial: { type: "text" },
  grainFiller: { type: "text" },
  finishProduct: { type: "text" },
  buffingCompound: { type: "text" },
  tunerModel: { type: "text" },
  jointMethod: { type: "text" },
  stringSet: { type: "text" },
  tuning: { type: "text" },
  rodLength: { type: "number", unit: "mm" },
  rodDiameter: { type: "number", unit: "mm" },
  threadLength: { type: "number", unit: "mm" },
  length: { type: "number", unit: "mm" },
  width: { type: "number", unit: "mm" },
  height: { type: "number", unit: "mm" },
  depth: { type: "number", unit: "mm" },
  thickness: { type: "number", unit: "mm" },
  thicknessCentre: { type: "number", unit: "mm" },
  thicknessEdge: { type: "number", unit: "mm" },
  slotWidth: { type: "number", unit: "mm" },
  slotDepth: { type: "number", unit: "mm" },
  radius: { type: "number", unit: "mm" },
  widthNut: { type: "number", unit: "mm" },
  widthEnd: { type: "number", unit: "mm" },
  fretHeight: { type: "number", unit: "mm" },
  headThickness: { type: "number", unit: "mm" },
  soundHoleDiameter: { type: "number", unit: "mm" },
  reinforcementThickness: { type: "number", unit: "mm" },
  domeRadius: { type: "number", unit: "mm" },
  topRadius: { type: "number", unit: "mm" },
  backRadius: { type: "number", unit: "mm" },
  depthNeck: { type: "number", unit: "mm" },
  depthTail: { type: "number", unit: "mm" },
  holeDiameter: { type: "number", unit: "mm" },
  stringSpacing: { type: "number", unit: "mm" },
  wingThickness: { type: "number", unit: "mm" },
  neckDepth1: { type: "number", unit: "mm" },
  neckDepth9: { type: "number", unit: "mm" },
  planeAtBridge: { type: "number", unit: "mm" },
  saddleHeight: { type: "number", unit: "mm" },
  relief: { type: "number", unit: "mm" },
  actionBass: { type: "number", unit: "mm" },
  actionTreble: { type: "number", unit: "mm" },
  nutAction: { type: "number", unit: "mm" },
  compensationBass: { type: "number", unit: "mm" },
  compensationTreble: { type: "number", unit: "mm" },
  weight: { type: "number", unit: "g" },
  bracedWeight: { type: "number", unit: "g" },
  finishedWeight: { type: "number", unit: "g" },
  massAdded: { type: "number", unit: "g" },
  clampTime: { type: "number", unit: "h" },
  humidity: { type: "number", unit: "percent" },
  bendTemperature: { type: "number", unit: "celsius" },
  headAngle: { type: "number", unit: "degree" },
  neckAngle: { type: "number", unit: "degree" },
  curingTime: { type: "number", unit: "days" },
  grainCount: { type: "number", unit: "perCm" },
  laminationCount: { type: "number" },
  coatCount: { type: "number" },
  finalGrit: { type: "number" },
} as const satisfies Record<string, RecordField>;

export type RecordFieldKey = keyof typeof RECORD_FIELDS;

/** The values each step suggests, in display order. Steps left out suggest none. */
export const STEP_RECORD_FIELDS: Readonly<Partial<Record<StepKey, readonly RecordFieldKey[]>>> = {
  TrussRod: ["rodType"],
  MakeTrussNut: ["material"],
  MakeTrussBlock: ["material"],
  CutBendRod: ["rodLength", "rodDiameter"],
  ThreadRod: ["threadSize", "threadLength"],
  AssembleParts: ["weight"],
  Fretboard: ["woodOrigin"],
  ThicknessBlank: ["thickness"],
  CutFrets: ["slotWidth", "slotDepth"],
  RoutNut: ["width"],
  CLGlueBOBO1: ["glue", "clampTime"],
  Crown: ["radius"],
  TaperFret: ["widthNut", "widthEnd"],
  PressFrets: ["fretWire", "fretHeight", "glue"],
  Neck: ["woodOrigin"],
  SquareShaft: ["width", "thickness"],
  CLCutBOBO: ["thickness"],
  CutGlueHead: ["headAngle", "glue", "clampTime"],
  GlueHeel: ["glue", "clampTime"],
  CutTrussRod: ["slotWidth", "slotDepth"],
  CutNeckTenon: ["length", "width"],
  FitLevelEars: ["glue"],
  TaperThinHead: ["headThickness"],
  TopPanel: ["woodOrigin", "grainCount"],
  ReduceThickness: ["thickness", "weight"],
  TapTest: ["glue", "clampTime", "humidity"],
  InlayRosette: ["material", "slotDepth", "glue"],
  PlaneThickness: ["thicknessCentre", "thicknessEdge", "weight"],
  ReinforceSound: ["soundHoleDiameter", "reinforcementThickness"],
  FitGlueBraces: ["bracePattern", "domeRadius", "glue", "clampTime", "humidity", "bracedWeight"],
  BraceBridgePlate: ["woodOrigin"],
  SSCutBridge: ["material", "thickness"],
  CutBraceBlank: ["width", "height"],
  BendFalcate: ["bendMethod", "bendTemperature"],
  LaminateFalcate: ["laminationCount", "material", "glue", "clampTime"],
  GableBack: ["width", "height"],
  ShapeBase: ["domeRadius"],
  ShapeFitFan: ["width", "height"],
  SSShapeBridge: ["length", "width", "thickness"],
  BackPanel: ["woodOrigin", "grainCount"],
  PlaneThickness2: ["thickness", "weight"],
  JoinPanels: ["glue", "clampTime", "humidity"],
  PlaneTargetThickness: ["thicknessCentre", "thicknessEdge", "weight"],
  GlueShapeBackStrip: ["material", "width", "glue"],
  FitGlueBracesBack: ["domeRadius", "glue", "clampTime", "humidity", "bracedWeight"],
  SidesBindings: ["woodOrigin"],
  PlaneThickness3: ["thickness"],
  TrimBindings: ["width", "thickness"],
  CutSideProfile: ["depthNeck", "depthTail"],
  ThinCutaway: ["thickness"],
  BendSides: ["bendMethod", "bendTemperature"],
  ApplyPurfling: ["material", "glue"],
  BendBindings: ["bendMethod", "bendTemperature"],
  EndBlockLinings: ["material"],
  CutLiningBlanks: ["width", "height"],
  FabricateHeadBlock: ["material", "glue", "weight"],
  ShapeTailBlock: ["material", "weight"],
  KerfBendLinings: ["liningType"],
  Bridge: ["woodOrigin"],
  FabricateBridge: ["length", "width", "thickness"],
  DrillBridgePin: ["holeDiameter", "stringSpacing"],
  ShapeBridgeWings: ["wingThickness"],
  PolishBridge: ["weight"],
  RadiusBottom: ["domeRadius"],
  FabricateCLBridge: ["length", "width", "thickness"],
  DrillStringHoles: ["holeDiameter", "stringSpacing"],
  RoutChannels: ["slotWidth", "slotDepth"],
  GlueTieBlock: ["material", "glue"],
  ShapeBridgeWings2: ["wingThickness"],
  ProfilePolish: ["weight"],
  MachineCompensated: ["compensation"],
  ShapeMarkString: ["stringSpacing"],
  NutSaddle: ["nutMaterial", "saddleMaterial"],
  ShapeSaddleBlank: ["thickness", "radius"],
  AssembleNeckRod: ["glue", "clampTime", "humidity"],
  CLFitHeadLaminate: ["material", "thickness", "glue"],
  CLDrillTuners: ["holeDiameter", "slotWidth"],
  CarveNeck: ["neckDepth1", "neckDepth9"],
  FitGlueHeadCap: ["material", "thickness", "glue"],
  FitGlueFretsMarkers: ["material", "glue"],
  SandGrainFinish: ["finalGrit", "grainFiller", "finishProduct", "coatCount"],
  BuffNeckFitTuners: ["buffingCompound", "tunerModel", "weight"],
  BOBOFitLoose: ["width", "thickness"],
  BOBOGlueLosen: ["glue", "clampTime"],
  MakeHeelCap: ["material", "thickness"],
  SandGrainBody: ["finalGrit", "grainFiller", "finishProduct", "coatCount", "curingTime"],
  BuffBody: ["finalGrit", "buffingCompound"],
  FixNeckBody: ["jointMethod", "neckAngle", "glue"],
  SSFitHeel: ["material", "thickness", "glue"],
  SSCutHeelTuners: ["holeDiameter"],
  PreFitNeck: ["neckAngle", "planeAtBridge"],
  MakeBoltBar: ["material", "threadSize"],
  RoutHeelMortise: ["depth"],
  GlueTopBack: ["glue", "clampTime"],
  MakeMassBlocks: ["material", "weight"],
  GlueMassBlocks: ["glue", "clampTime"],
  DomeSides: ["topRadius", "backRadius"],
  FitGlueHeadTail: ["glue", "clampTime"],
  GlueBackPanel: ["glue", "clampTime", "humidity"],
  GlueTopPanel: ["glue", "clampTime", "humidity"],
  BindBody: ["material", "glue", "weight"],
  FitNutSaddle: ["stringSpacing", "saddleHeight"],
  StringGuitar: ["stringSet", "tuning"],
  SetRelief: ["relief"],
  SetAction: ["actionBass", "actionTreble", "nutAction"],
  SetIntonation: ["compensationBass", "compensationTreble"],
  TunePlay: ["finishedWeight"],
  OptimiseAcoustic: ["massAdded"],
};

export function isRecordFieldKey(key: string): key is RecordFieldKey {
  return Object.hasOwn(RECORD_FIELDS, key);
}

/** The fields a step shows: those it suggests, then any other field it has a value for. */
export function recordFieldsOf(
  key: StepKey,
  values: Readonly<Record<string, unknown>> = {},
): RecordFieldKey[] {
  const suggested = STEP_RECORD_FIELDS[key] ?? [];
  const others = Object.keys(values)
    .filter(isRecordFieldKey)
    .filter((field) => !suggested.includes(field));
  return [...suggested, ...others];
}

/** Largest number a value may hold, in either direction. */
const NUMBER_LIMIT = 100_000;

/** A typed number, with a decimal comma or point; null when it is not one or out of limits. */
export function parseRecordNumber(text: string): number | null {
  const trimmed = text.trim();
  if (!/^-?(\d+([.,]\d*)?|[.,]\d+)$/.test(trimmed)) return null;
  const value = Number(trimmed.replace(",", "."));
  return Math.abs(value) <= NUMBER_LIMIT ? value : null;
}

/** A stored number as its field shows it: every digit, the language's decimal separator. */
export function formatRecordNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { useGrouping: false, maximumFractionDigits: 20 }).format(
    value,
  );
}
