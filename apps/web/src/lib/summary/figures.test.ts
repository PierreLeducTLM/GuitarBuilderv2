import { woodProperties } from "@gb/dsp";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import {
  MIN_CARDS,
  missingData,
  possibleCards,
  reduceSpectrum,
  type SummarySource,
} from "./figures";
import { emptySource, fullSource, fullSteps, measurement, spectrum, topPanel } from "./test/source";

const plain = (text: string | undefined) => text?.replaceAll("\u00a0", " ");
const english = (source: SummarySource) => possibleCards(source, "en", en);
const ids = (source: SummarySource) => english(source).map((card) => card.id);
const card = (source: SummarySource, id: string) => english(source).find((c) => c.id === id);
const texts = (source: SummarySource, id: string) =>
  Object.fromEntries(
    Object.entries(card(source, id)?.figures ?? {}).map(([name, { text }]) => [name, plain(text)]),
  );

describe("possibleCards", () => {
  it("offers every kind of card a complete build has", () => {
    expect(ids(fullSource)).toEqual([
      "topThickness",
      "tapTest",
      "topWood",
      "topResonance",
      "airResonance",
      "topAndBack",
      "topTuning",
      "ringTime",
      "body",
      "recorded_PlaneThickness_thicknessEdge",
      "recorded_PlaneThickness_added1",
    ]);
  });

  it("computes the figures, rounded as the spec says", () => {
    const wood = woodProperties(topPanel);
    expect(texts(fullSource, "topThickness")).toEqual({
      topMade: "2.70 mm",
      topCalculated: `${wood.targetThickness.toFixed(2)} mm`,
    });
    expect(texts(fullSource, "tapTest")).toEqual({
      sampleLength: "525.0 mm",
      supportDistance: "117.6 mm",
    });
    expect(texts(fullSource, "topWood")).toEqual({
      woodDensity: `${Math.round(wood.density)} kg/m³`,
      woodAlong: `${wood.eLong.toFixed(2)} GPa`,
      woodAcross: `${wood.eCross.toFixed(2)} GPa`,
    });
    expect(texts(fullSource, "topResonance")).toEqual({ topFrequency: "197.7 Hz" });
    expect(texts(fullSource, "airResonance")).toEqual({ airFrequency: "100.4 Hz" });
    expect(texts(fullSource, "topAndBack")).toEqual({
      backGap: "+2.00 st",
      gapTop: "197.7 Hz",
      gapBack: "221.9 Hz",
    });
    expect(plain(card(fullSource, "topTuning")?.figure)).toBe("182.3 → 197.7 Hz");
    expect(texts(fullSource, "ringTime")).toMatchObject({
      ringQ: "86",
      ringTime: "319 ms",
      ringQFirst: "52",
    });
    expect(texts(fullSource, "recorded_PlaneThickness_added1")).toEqual({
      recorded_PlaneThickness_added1: "7.5 %",
    });
    expect(Object.values(texts(fullSource, "body"))).toEqual([
      expect.stringMatching(/^\d+\.\d L$/),
      expect.stringMatching(/^\d+\.\d mm$/),
      expect.stringMatching(/^\d+\.\d mm$/),
      expect.stringMatching(/^\d+\.\d cm²$/),
    ]);
  });

  it("writes figures and labels in the summary's language", () => {
    const french = possibleCards(fullSource, "fr", fr);
    const gap = french.find((c) => c.id === "topAndBack");
    expect(plain(gap?.figure)).toBe("+2,00 st");
    expect(gap?.drawing).toMatchObject({ from: { label: "Table" }, to: { label: "Fond" } });
    expect(plain(french.find((c) => c.id.endsWith("added1"))?.figure)).toBe("7,5 %");
  });

  it("gives every figure its own name", () => {
    const names = english(fullSource).flatMap((c) => Object.keys(c.figures));
    expect(new Set(names).size).toBe(names.length);
  });

  it("offers no wood card without a panel, and keeps the recorded thickness", () => {
    const found = ids({ ...fullSource, topPanel: null });
    expect(found).not.toContain("topThickness");
    expect(found).not.toContain("tapTest");
    expect(found).not.toContain("topWood");
    expect(found).toContain("recorded_PlaneThickness_thicknessCentre");
  });

  it("offers no resonance card for older measurements", () => {
    const sequenceState = [{ ...fullSteps[1], measurements: [measurement(1), measurement(2)] }];
    expect(ids({ ...emptySource, sequenceState })).toEqual([]);
  });

  it("offers no tuning card, and one wave, with a single measurement", () => {
    const sequenceState = [{ ...fullSteps[1], measurements: [fullSteps[1]?.measurements[0]] }];
    const source = { ...emptySource, sequenceState };
    expect(ids(source)).toEqual(["topResonance", "airResonance", "topAndBack", "ringTime"]);
    expect(Object.keys(texts(source, "ringTime"))).toEqual(["ringQ", "ringTime"]);
    expect(card(source, "ringTime")?.drawing).toMatchObject({ waves: [{ q: 86 }] });
  });

  it("leaves out steps that do not apply to the variant", () => {
    const record = {
      values: {},
      others: [{ id: "a", name: "Depth", value: "9", unit: "mm" }],
      remarks: "",
    };
    const sequenceState = [
      {
        key: "CLGlueBOBO1",
        completed: false,
        notes: "",
        photos: [],
        measurements: [],
        record,
      },
    ];
    const on = ids({ ...emptySource, guitarType: "classical", boboNeck: true, sequenceState });
    const off = ids({ ...emptySource, guitarType: "classical", boboNeck: false, sequenceState });
    expect([on.length, off.length]).toEqual([1, 0]);
  });
});

describe("reduceSpectrum", () => {
  it("keeps the peaks in at most 200 points", () => {
    const points = reduceSpectrum(spectrum(197), 60, 900);
    expect(points.length).toBeLessThanOrEqual(200);
    expect(points.reduce((a, b) => (b[1] > a[1] ? b : a))[0]).toBe(197);
    expect(points.every(([f], i) => i === 0 || f > (points[i - 1]?.[0] ?? 0))).toBe(true);
  });
});

describe("missingData", () => {
  it("lists every kind for a new build", () => {
    const cards = english(emptySource);
    expect(cards.length).toBeLessThan(MIN_CARDS);
    expect(missingData(emptySource, cards)).toEqual(["records", "measurement", "design", "panel"]);
  });
  it("lists nothing for a complete one", () => {
    expect(missingData(fullSource, english(fullSource))).toEqual([]);
  });
});
