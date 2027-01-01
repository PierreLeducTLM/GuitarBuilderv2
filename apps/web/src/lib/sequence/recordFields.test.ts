// Conformance of the suggested values with the step-technical-record spec, whose text is
// parsed here, so the lists, the spec and both catalogs cannot drift apart.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import {
  formatRecordNumber,
  parseRecordNumber,
  RECORD_FIELDS,
  type RecordField,
  recordFieldsOf,
  STEP_RECORD_FIELDS,
} from "./recordFields";
import { STEP_KEYS } from "./template";

const openspec = (path: string) =>
  fileURLToPath(new URL(`../../../../../openspec/${path}`, import.meta.url));
const SPEC = "specs/step-technical-record/spec.md";
// Until its change is archived, the spec is the change's delta.
const specPath = [openspec(SPEC), openspec(`changes/step-technical-record/${SPEC}`)].find(
  existsSync,
);
const spec = readFileSync(specPath as string, "utf8");

interface SpecField {
  type: string;
  en: string;
  fr: string;
  unitEn: string | undefined;
  unitFr: string | undefined;
}

function specFields(): Record<string, SpecField> {
  const fields: Record<string, SpecField> = {};
  for (const line of spec.matchAll(/\*\* these are (.+?): (\w+ ".+)$/gm)) {
    const kind = line[1] as string;
    const units = kind.match(/^numbers in (?:"(.+)" \/ "(.+)"|(.+))$/);
    for (const field of (line[2] as string).matchAll(/(\w+) "([^"]+)" \/ "([^"]+)"/g)) {
      fields[field[1] as string] = {
        type: kind === "text" ? "text" : "number",
        en: field[2] as string,
        fr: field[3] as string,
        unitEn: units?.[1] ?? units?.[3],
        unitFr: units?.[2] ?? units?.[3],
      };
    }
  }
  return fields;
}

function specSteps(): Record<string, string[]> {
  const steps: Record<string, string[]> = {};
  for (const line of spec.matchAll(/\*\* they suggest: (.+)$/gm)) {
    for (const step of (line[1] as string).split("; ")) {
      const [key, fields] = step.split(": ") as [string, string];
      steps[key] = fields.split(", ");
    }
  }
  return steps;
}

describe("suggested values", () => {
  it("defines the spec's fields with their type, labels and units", () => {
    const units = (messages: typeof en, field: RecordField) =>
      field.unit ? messages.sequence.record.units[field.unit] : undefined;
    const ours = Object.fromEntries(
      Object.entries(RECORD_FIELDS).map(([key, field]: [string, RecordField]) => [
        key,
        {
          type: field.type,
          en: (en.sequence.record.fields as Record<string, string>)[key],
          fr: (fr.sequence.record.fields as Record<string, string>)[key],
          unitEn: units(en, field),
          unitFr: units(fr, field),
        },
      ]),
    );
    expect(Object.keys(ours)).toHaveLength(70);
    expect(ours).toEqual(specFields());
  });

  it("suggests the spec's values on each step, in order", () => {
    expect(STEP_RECORD_FIELDS).toEqual(specSteps());
    const lists = Object.values(STEP_RECORD_FIELDS);
    expect(lists).toHaveLength(108);
    expect(lists.flat()).toHaveLength(220);
  });

  it("suggests nothing on the steps the spec lists as such", () => {
    const listed = spec.match(/no suggested value is offered: (.+)$/m)?.[1]?.split(", ");
    expect(STEP_KEYS.filter((key) => recordFieldsOf(key).length === 0)).toEqual(listed);
  });

  it("still shows a recorded value that the step does not suggest, and no unknown one", () => {
    expect(recordFieldsOf("BindRod", { glue: "Hide", nonsense: 1 })).toEqual(["glue"]);
    expect(recordFieldsOf("FitLevelEars", { glue: "Hide" })).toEqual(["glue"]);
  });
});

describe("parseRecordNumber", () => {
  it.each([
    ["2,75", 2.75],
    ["2.75", 2.75],
    [" 182 ", 182],
    ["-1.5", -1.5],
    [",5", 0.5],
    ["2,", 2],
    ["0", 0],
    ["100000", 100_000],
  ])("reads %j", (text, value) => expect(parseRecordNumber(text)).toBe(value));

  it.each(["", "about 180", "1,2,3", "1e3", "-", ".", "2 mm", "100000.1", "Infinity"])(
    "refuses %j",
    (text) => expect(parseRecordNumber(text)).toBeNull(),
  );
});

describe("formatRecordNumber", () => {
  it("keeps every digit and uses the language's decimal separator", () => {
    expect(formatRecordNumber(2.75, "fr")).toBe("2,75");
    expect(formatRecordNumber(2.75, "en")).toBe("2.75");
    expect(formatRecordNumber(0.1, "en")).toBe("0.1");
    expect(formatRecordNumber(12345.6789, "en")).toBe("12345.6789");
  });

  it("writes numbers that can be read back", () => {
    for (const value of [-1.5, 0.05, 2.123456, 99999.9]) {
      for (const locale of ["en", "fr"]) {
        expect(parseRecordNumber(formatRecordNumber(value, locale))).toBe(value);
      }
    }
  });
});
