// The possible cards of a build's summary and their figures (build-summary-cards:
// Possible Cards, Computed Figures). Everything a card states as a number is computed and
// written here, in the summary's language; the AI only names the figures it wants to use.
import {
  type GuitarType,
  type MeasurementRoles,
  type SpectrumRecord,
  type StepMeasurement,
  SUMMARY_LIMITS,
  type SummaryDrawing,
} from "@gb/db";
import { ringTimeMs, semitoneGap, type WoodInputs, woodProperties } from "@gb/dsp";
import { bodyAcoustics, outlinePath, roundHalfAway, type WoodSlot } from "@gb/geometry";
import { createTranslator } from "next-intl";
import type { AppLocale } from "@/i18n/config";
import type { Messages } from "@/i18n/messages";
import { storedToDesign } from "@/lib/designs/design";
import type { StoredDesign } from "@/lib/designs/types";
import type { Species } from "@/lib/parts/catalog";
import {
  formatRecordNumber,
  isRecordFieldKey,
  parseRecordNumber,
  RECORD_FIELDS,
  type RecordField,
  recordFieldsOf,
} from "@/lib/sequence/recordFields";
import { mergeStepState, stepState } from "@/lib/sequence/state";
import { displayGraph } from "@/lib/sequence/variant";

/** What a summary is made from. */
export interface SummarySource {
  guitarType: GuitarType | null;
  boboNeck: boolean;
  /** The build's stored step state. */
  sequenceState: unknown;
  design: StoredDesign | null;
  /** The wood panel linked to the part in the design's Top slot. */
  topPanel: WoodInputs | null;
  /** The species of the design's chosen wood parts. */
  woods: Partial<Record<WoodSlot, Species>>;
}

export interface FigureValue {
  /** The figure as the card shows it, with its unit: "197.7 Hz". */
  text: string;
  /** What it is, in English, for the AI. */
  meaning: string;
}

/** A card the AI may choose. */
export interface PossibleCard {
  id: string;
  /** What the card is about, in English, for the AI. */
  about: string;
  /** The headline. */
  figure: string;
  /** By name; names are unique over all the cards. */
  figures: Record<string, FigureValue>;
  drawing: SummaryDrawing;
}

/** The fewest cards a summary is written with (Too Little Data). */
export const MIN_CARDS = 3;
export const MAX_CARDS = 7;

/** Distance from an end to the still line of a free bar's first bending mode, over its length. */
const SUPPORT_FRACTION = 0.224;

/** Keeps a figure and its unit on one line; the card's emphasis relies on it too. */
const NBSP = "\u00a0";

const MAX_POINTS = 200;

/** A spectrum between two frequencies, in at most 200 points: the loudest of each stretch. */
export function reduceSpectrum(
  { frequencies, magnitudesDb }: SpectrumRecord,
  from: number,
  to: number,
): [number, number][] {
  const best = new Map<number, [number, number]>();
  frequencies.forEach((frequency, index) => {
    const level = magnitudesDb[index];
    if (level === undefined || !Number.isFinite(level) || frequency < from || frequency > to)
      return;
    const slot = Math.min(
      MAX_POINTS - 1,
      Math.floor(((frequency - from) / (to - from)) * MAX_POINTS),
    );
    const current = best.get(slot);
    if (!current || level > current[1]) best.set(slot, [frequency, level]);
  });
  return [...best.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, [f, level]]) => [roundHalfAway(f, 1), roundHalfAway(level, 1)]);
}

type RoleName = keyof MeasurementRoles;
type WithRoles = StepMeasurement & { roles: MeasurementRoles };

export function possibleCards(
  source: SummarySource,
  locale: AppLocale,
  messages: Messages,
): PossibleCard[] {
  const tCard = createTranslator({ locale, messages, namespace: "summary.cards" });
  const tRecord = createTranslator({ locale, messages, namespace: "sequence.record" });
  const tSteps = createTranslator({ locale, messages, namespace: "steps" });
  const number = (value: number, decimals: number, signed = false) =>
    new Intl.NumberFormat(locale, {
      useGrouping: false,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      signDisplay: signed ? "always" : "auto",
    }).format(roundHalfAway(value, decimals));
  const withUnit = (value: string, unit: string) => `${value}${NBSP}${unit}`;
  const hz = (value: number) => withUnit(number(value, 1), "Hz");

  const { steps } = displayGraph(source);
  const states = mergeStepState(source.sequenceState);
  const cards: PossibleCard[] = [];

  // The wood panel of the top.
  const madeThickness = states.PlaneThickness?.record?.values.thicknessCentre;
  const comparesThickness = source.topPanel !== null && typeof madeThickness === "number";
  if (source.topPanel) {
    const panel = source.topPanel;
    const wood = woodProperties(panel);
    if (typeof madeThickness === "number") {
      // Two decimals, like the calculated one, and any further decimal that was entered.
      const entered = String(madeThickness).split(".")[1]?.length ?? 0;
      const made = withUnit(number(madeThickness, Math.max(2, entered)), "mm");
      const calculated = withUnit(number(wood.targetThickness, 2), "mm");
      cards.push({
        id: "topThickness",
        about:
          "The thickness of the top: calculated from this piece's own weight, size and tap tones, and as made.",
        figure: made,
        figures: {
          topMade: { text: made, meaning: "thickness of the top at its centre, as made" },
          topCalculated: {
            text: calculated,
            meaning: "thickness calculated for this piece of wood",
          },
        },
        drawing: {
          type: "bars",
          bars: [
            { label: tCard("calculated"), text: calculated, value: wood.targetThickness },
            { label: tCard("made"), text: made, value: madeThickness },
          ],
        },
      });
    }
    const length = withUnit(number(panel.lengthMm, 1), "mm");
    const distance = withUnit(number(SUPPORT_FRACTION * panel.lengthMm, 1), "mm");
    cards.push({
      id: "tapTest",
      about:
        "How the top's wood is tap-tested before use: it rests on two supports placed where it does not move when it rings.",
      figure: distance,
      figures: {
        sampleLength: { text: length, meaning: "length of the piece of wood" },
        supportDistance: { text: distance, meaning: "distance from each end to its support" },
      },
      drawing: { type: "support", length, distance },
    });
    const density = withUnit(number(wood.density, 0), "kg/m³");
    const along = withUnit(number(wood.eLong, 2), "GPa");
    const across = withUnit(number(wood.eCross, 2), "GPa");
    cards.push({
      id: "topWood",
      about: "The top's wood: how heavy it is and how stiff it is along and across the grain.",
      figure: density,
      figures: {
        woodDensity: { text: density, meaning: "density of the wood" },
        woodAlong: { text: along, meaning: "stiffness along the grain (Young's modulus)" },
        woodAcross: { text: across, meaning: "stiffness across the grain (Young's modulus)" },
      },
      drawing: {
        type: "readouts",
        values: [
          { label: tCard("density"), text: density },
          { label: tCard("along"), text: along },
          { label: tCard("across"), text: across },
        ],
      },
    });
  }

  // The resonances of the assembled guitar, in order of recording.
  const measurements = steps
    .flatMap((step) => stepState(states, step.key).measurements)
    .filter((m): m is WithRoles => m.roles !== undefined)
    .sort((a, b) => a.timestamp - b.timestamp);
  const having = (role: RoleName) => measurements.filter((m) => m.roles[role]);
  const spectrumOf = (
    measurement: WithRoles,
    marks: { value: number; text: string }[],
  ): SummaryDrawing => {
    const values = marks.map((mark) => mark.value);
    return {
      type: "spectrum",
      points: reduceSpectrum(
        measurement.spectrum,
        Math.min(60, 0.8 * Math.min(...values)),
        Math.max(320, 1.25 * Math.max(...values)),
      ),
      marks: marks.map((mark) => ({ ...mark, value: roundHalfAway(mark.value, 1) })),
    };
  };

  const resonance = (role: "top" | "air", about: string, meaning: string) => {
    const last = having(role).at(-1);
    const value = last?.roles[role]?.frequency;
    if (!last || value === undefined) return;
    cards.push({
      id: `${role}Resonance`,
      about,
      figure: hz(value),
      figures: { [`${role}Frequency`]: { text: hz(value), meaning } },
      drawing: spectrumOf(last, [{ value, text: hz(value) }]),
    });
  };
  resonance(
    "top",
    "The main resonance of the soundboard, measured by tapping the assembled guitar.",
    "main resonance of the soundboard",
  );
  resonance(
    "air",
    "The resonance of the air inside the body, measured by tapping the assembled guitar. It supports the low notes.",
    "resonance of the air in the body",
  );

  const both = having("top")
    .filter((m) => m.roles.back)
    .at(-1)?.roles;
  if (both?.top && both.back) {
    const gap = withUnit(
      number(semitoneGap(both.top.frequency, both.back.frequency), 2, true),
      "st",
    );
    const top = hz(both.top.frequency);
    const back = hz(both.back.frequency);
    cards.push({
      id: "topAndBack",
      about:
        "The interval between the resonances of the top and the back. When they are on the same note they can take energy from each other.",
      figure: gap,
      figures: {
        backGap: { text: gap, meaning: "interval from the top up to the back, in semitones" },
        gapTop: { text: top, meaning: "resonance of the top in the same measurement" },
        gapBack: { text: back, meaning: "resonance of the back in the same measurement" },
      },
      drawing: {
        type: "gap",
        from: { label: tCard("top"), text: top },
        to: { label: tCard("back"), text: back },
        gap,
      },
    });
  }

  const tops = having("top");
  const first = tops[0];
  const last = tops.at(-1);
  if (first?.roles.top && last?.roles.top && first !== last) {
    const before = first.roles.top.frequency;
    const after = last.roles.top.frequency;
    cards.push({
      id: "topTuning",
      about:
        "How the resonance of the soundboard moved between the first and the last measurement of the build.",
      figure: withUnit(`${number(before, 1)} → ${number(after, 1)}`, "Hz"),
      figures: {
        tuningFirst: { text: hz(before), meaning: "resonance of the top, first measurement" },
        tuningLast: { text: hz(after), meaning: "resonance of the top, last measurement" },
      },
      drawing: spectrumOf(last, [
        { value: before, text: hz(before) },
        { value: after, text: hz(after) },
      ]),
    });
  }

  const ringing = tops.flatMap((m) => {
    const q = m.roles.top?.decayQ;
    const frequency = m.roles.top?.frequency;
    return typeof q === "number" && frequency ? [{ q, ms: ringTimeMs(q, frequency) }] : [];
  });
  const ringLast = ringing.at(-1);
  if (ringLast) {
    const ringFirst = ringing.length > 1 ? ringing[0] : undefined;
    const text = (ring: { q: number; ms: number }) => ({
      q: number(ring.q, 0),
      ms: withUnit(number(ring.ms, 0), "ms"),
    });
    const now = text(ringLast);
    const then = ringFirst ? text(ringFirst) : null;
    const wave = (label: string, q: number, shown: { q: string; ms: string }) => ({
      label,
      text: `Q${NBSP}${shown.q} · ${shown.ms}`,
      q: roundHalfAway(q, 1),
    });
    cards.push({
      id: "ringTime",
      about:
        "How long the top rings after a tap. Q says how slowly the vibration fades; the ring time is how long it takes to drop twenty decibels.",
      figure: `Q${NBSP}${now.q}`,
      figures: {
        ringQ: { text: now.q, meaning: "Q of the top, last measurement (a plain number)" },
        ringTime: { text: now.ms, meaning: "ring time of the top, last measurement" },
        ...(then
          ? {
              ringQFirst: {
                text: then.q,
                meaning: "Q of the top, first measurement (a plain number)",
              },
              ringTimeFirst: { text: then.ms, meaning: "ring time of the top, first measurement" },
            }
          : {}),
      },
      drawing: {
        type: "decay",
        waves: [
          ...(ringFirst && then ? [wave(tCard("first"), ringFirst.q, then)] : []),
          wave(tCard("last"), ringLast.q, now),
        ],
      },
    });
  }

  // The design.
  if (source.design) {
    const design = storedToDesign(source.design);
    const acoustics = bodyAcoustics(design);
    const length = withUnit(number(design.bodyLength, 1), "mm");
    const width = withUnit(number(design.lowerBoutWidth, 1), "mm");
    const volume = withUnit(number(acoustics.airVolume, 1), "L");
    const hole = withUnit(number(acoustics.soundholeArea, 1), "cm²");
    const half = Math.max(design.upperBoutWidth, design.lowerBoutWidth) / 2;
    cards.push({
      id: "body",
      about: "The body's size, the air it holds and the size of its sound hole, from the design.",
      figure: volume,
      figures: {
        bodyVolume: { text: volume, meaning: "volume of air in the body" },
        bodyLength: { text: length, meaning: "length of the body" },
        bodyWidth: { text: width, meaning: "width of the lower bout, the widest part" },
        bodyHole: { text: hole, meaning: "area of the sound hole" },
      },
      drawing: {
        type: "outline",
        path: outlinePath(design),
        box: [
          -roundHalfAway(half, 1),
          0,
          roundHalfAway(2 * half, 1),
          roundHalfAway(design.bodyLength, 1),
        ],
      },
    });
  }

  // Every other number in a technical record.
  for (const { key } of steps) {
    const record = stepState(states, key).record;
    if (!record) continue;
    const add = (name: string, label: string, text: string) => {
      const figure = [...text].length <= SUMMARY_LIMITS.figure ? text : null;
      if (!figure) return;
      const id = `recorded_${key}_${name}`;
      cards.push({
        id,
        about: `A value recorded at the step "${tSteps(key)}": ${label}.`,
        figure,
        figures: { [id]: { text: figure, meaning: label } },
        drawing: {
          type: "readouts",
          values: [
            { label: [...label].slice(0, 80).join(""), text: figure },
            { label: tSteps(key), text: "" },
          ],
        },
      });
    };
    for (const field of recordFieldsOf(key, record.values)) {
      const value = record.values[field];
      if (typeof value !== "number" || !isRecordFieldKey(field)) continue;
      if (comparesThickness && key === "PlaneThickness" && field === "thicknessCentre") continue;
      const spec: RecordField = RECORD_FIELDS[field];
      const shown = formatRecordNumber(value, locale);
      add(
        field,
        tRecord(`fields.${field}`),
        spec.unit ? withUnit(shown, tRecord(`units.${spec.unit}`)) : shown,
      );
    }
    record.others.forEach((other, index) => {
      if (parseRecordNumber(other.value) === null) return;
      const shown = other.value.trim().replace(/[.,]/, locale === "fr" ? "," : ".");
      add(`added${index + 1}`, other.name, other.unit ? withUnit(shown, other.unit) : shown);
    });
  }
  return cards;
}

/** The kinds of data a build lacks, to suggest what to record (Too Little Data). */
export function missingData(source: SummarySource, cards: readonly PossibleCard[]) {
  const has = (test: (id: string) => boolean) => cards.some((card) => test(card.id));
  return [
    ...(has((id) => id.startsWith("recorded_") || id === "topThickness")
      ? []
      : (["records"] as const)),
    ...(has((id) => id === "topResonance" || id === "airResonance")
      ? []
      : (["measurement"] as const)),
    ...(source.design ? [] : (["design"] as const)),
    ...(source.topPanel ? [] : (["panel"] as const)),
  ];
}
export type MissingData = ReturnType<typeof missingData>[number];
