import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  HEEL_GAP,
  HEEL_LENGTH,
  HEEL_STYLES,
  NECK_DEFAULTS,
  VENEER_SPECIES,
  VOLUTE_LENGTH,
} from "@gb/geometry";
import { describe, expect, it } from "vitest";
import { designInsert, neckColumns, rowNeckDetails, sameNeckDetails } from "./columns";

const SQL = readFileSync(
  join(__dirname, "../../../../../supabase/migrations/20261221120000_neck_details.sql"),
  "utf8",
);

const range = (column: string) => {
  const m = SQL.match(new RegExp(`${column} >= (-?[\\d.]+) and ${column} <= (-?[\\d.]+)`));
  return m ? { min: Number(m[1]), max: Number(m[2]) } : null;
};
const listed = (column: string) => {
  const m = SQL.match(new RegExp(`check \\(${column} in\\s*\\(([^)]*)\\)`));
  return m?.[1]?.split(",").map((s) => s.trim().replace(/'/g, "")) ?? null;
};
const defaultOf = (column: string) =>
  SQL.match(new RegExp(`add column ${column} [\\w ]+? default ('?\\w+'?)`))?.[1];

describe("neck details (spec: neck-details)", () => {
  it("have the same ranges, styles, species and defaults in @gb/geometry and the migration", () => {
    expect(range("heel_length_mm")).toEqual(HEEL_LENGTH);
    expect(range("heel_gap_mm")).toEqual(HEEL_GAP);
    expect(range("volute_length_mm")).toEqual(VOLUTE_LENGTH);
    expect(listed("heel_style")).toEqual([...HEEL_STYLES]);
    expect(listed("headstock_face_veneer")).toEqual([...VENEER_SPECIES]);
    expect(listed("headstock_back_veneer")).toEqual([...VENEER_SPECIES]);
    expect(defaultOf("heel_style")).toBe(`'${NECK_DEFAULTS.heelStyle}'`);
    expect(defaultOf("heel_length_mm")).toBe(String(NECK_DEFAULTS.heelLength));
    expect(defaultOf("heel_gap_mm")).toBe(String(NECK_DEFAULTS.heelGap));
    expect(defaultOf("volute")).toBe(String(NECK_DEFAULTS.volute));
    expect(defaultOf("volute_length_mm")).toBe(String(NECK_DEFAULTS.voluteLength));
  });

  it("have the veneers' species for the heel cap in the migration (Heel Cap)", () => {
    const capSql = readFileSync(
      join(__dirname, "../../../../../supabase/migrations/20261226120000_heel_cap.sql"),
      "utf8",
    );
    const m = capSql.match(/check \(heel_cap in\s*\(([^)]*)\)/);
    expect(m?.[1]?.split(",").map((s) => s.trim().replace(/'/g, ""))).toEqual([...VENEER_SPECIES]);
    expect(NECK_DEFAULTS.heelCap).toBeNull();
  });

  it("read a row's values, and a value the server would refuse as its default", () => {
    const saved = {
      heel_style: "pointed",
      heel_length_mm: 60,
      heel_gap_mm: 0,
      volute: true,
      volute_length_mm: 40,
      headstock_face_veneer: "ebony",
      headstock_back_veneer: "walnut",
      heel_cap: "ebony",
    };
    const neck = rowNeckDetails(saved);
    expect(neck).toEqual({
      heelStyle: "pointed",
      heelLength: 60,
      heelGap: 0,
      volute: true,
      voluteLength: 40,
      faceVeneer: "ebony",
      backVeneer: "walnut",
      heelCap: "ebony",
    });
    expect(neckColumns(neck)).toEqual(saved);
    expect(
      rowNeckDetails({
        heel_style: "carved",
        heel_length_mm: 200,
        heel_gap_mm: Number.NaN,
        volute_length_mm: 10,
        headstock_face_veneer: "oak",
        heel_cap: "oak",
      }),
    ).toEqual(NECK_DEFAULTS);
    expect(rowNeckDetails({})).toEqual(NECK_DEFAULTS);
  });

  it("compare and copy them", () => {
    expect(sameNeckDetails(NECK_DEFAULTS, { ...NECK_DEFAULTS })).toBe(true);
    expect(sameNeckDetails(NECK_DEFAULTS, { ...NECK_DEFAULTS, heelStyle: "square" })).toBe(false);
    expect(sameNeckDetails(NECK_DEFAULTS, { ...NECK_DEFAULTS, backVeneer: "maple" })).toBe(false);
    expect(sameNeckDetails(NECK_DEFAULTS, { ...NECK_DEFAULTS, heelCap: "ebony" })).toBe(false);
  });

  it("go into a copy's insert", () => {
    const neck = { ...NECK_DEFAULTS, volute: true, faceVeneer: "koa" as const };
    const insert = designInsert({
      name: "Copy",
      guitarType: "steel_string",
      bodyShape: "orchestra",
      curve: {
        shoulder: [0.5, 0.5],
        upperWaist: [0.5, 0.5],
        lowerWaist: [0.5, 0.5],
        tail: [0.5, 0.5],
      },
      values: {} as never,
      neck,
    });
    expect(insert).toMatchObject({
      volute: true,
      headstock_face_veneer: "koa",
      heel_style: "rounded",
    });
  });
});
