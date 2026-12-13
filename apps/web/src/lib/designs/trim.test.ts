import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  MOTIF_PHOTO_MAX,
  OUTLINE_POINTS,
  PICKGUARD_LENGTH,
  PICKGUARD_OFFSET,
  PICKGUARD_ROTATION,
  ROSETTE_DIAMETER,
  ROSETTE_EDGE_SLACK,
} from "@gb/geometry";
import { describe, expect, it } from "vitest";
import { NO_TRIM, rowTrim, sameTrim, TRIM_COLUMNS, trimColumns } from "./columns";

const MIGRATION = readFileSync(
  join(__dirname, "../../../../../supabase/migrations/20261219120000_design_trim.sql"),
  "utf8",
);

/** The `column >= min and column <= max` bounds of a column in the migration. */
function bound(column: string) {
  const match = MIGRATION.match(
    new RegExp(`check \\(${column} >= (-?[\\d.]+) and ${column} <= (-?[\\d.]+)\\)`),
  );
  return match ? { min: Number(match[1]), max: Number(match[2]) } : null;
}

/** The bounds of a motif number checked with `motif_number_is_valid`. */
function motifBound(key: string) {
  const match = MIGRATION.match(
    new RegExp(`motif_number_is_valid\\(p_motif -> '${key}', (-?[\\d.]+), (-?[\\d.]+)\\)`),
  );
  return match ? { min: Number(match[1]), max: Number(match[2]) } : null;
}

describe("trim limits", () => {
  it("are the same in @gb/geometry and in the migration", () => {
    expect(bound("pickguard_offset_x_mm")).toEqual(PICKGUARD_OFFSET);
    expect(bound("pickguard_offset_y_mm")).toEqual(PICKGUARD_OFFSET);
    expect(bound("pickguard_rotation_deg")).toEqual(PICKGUARD_ROTATION);
    expect(motifBound("diameter")).toEqual(ROSETTE_DIAMETER);
    expect(motifBound("length")).toEqual(PICKGUARD_LENGTH);
    expect(motifBound("outer")).toEqual({ min: 0, max: MOTIF_PHOTO_MAX });
    expect(MIGRATION).toContain(
      `jsonb_array_length(p_motif -> 'outline') between ${OUTLINE_POINTS.min} and ${OUTLINE_POINTS.max}`,
    );
    expect(MIGRATION).toContain(`cx - outer_radius >= -${ROSETTE_EDGE_SLACK} * width`);
  });
});

describe("trim columns", () => {
  const row = {
    rosette_part_id: "r1",
    pickguard_part_id: null,
    pickguard_offset_x_mm: 5,
    pickguard_offset_y_mm: -12.5,
    pickguard_rotation_deg: 15,
    no_pickguard: false,
    no_back_strip: true,
  };

  it("reads a row's trim", () => {
    expect(rowTrim(row)).toEqual({
      rosette: "r1",
      pickguard: null,
      position: { across: 5, along: -12.5, rotation: 15 },
      noPickguard: false,
      noBackStrip: true,
    });
    expect(rowTrim({})).toEqual(NO_TRIM);
    // design-woods: Back Centre Strip, kept by default.
    expect(NO_TRIM.noBackStrip).toBe(false);
    expect(sameTrim({ ...NO_TRIM, noBackStrip: true }, NO_TRIM)).toBe(false);
  });

  it("reads no pickguard, but never with a pickguard part", () => {
    expect(rowTrim({ ...row, no_pickguard: true }).noPickguard).toBe(true);
    expect(rowTrim({ ...row, no_pickguard: true, pickguard_part_id: "g1" }).noPickguard).toBe(
      false,
    );
    expect(trimColumns({ ...NO_TRIM, noPickguard: true }).no_pickguard).toBe(true);
    expect(sameTrim({ ...NO_TRIM, noPickguard: true }, NO_TRIM)).toBe(false);
  });

  it("reads a position out of range as the default place", () => {
    expect(rowTrim({ ...row, pickguard_rotation_deg: 200 }).position).toEqual(NO_TRIM.position);
  });

  it("writes and compares the columns", () => {
    expect(trimColumns(rowTrim(row))).toEqual(row);
    expect(Object.keys(trimColumns(NO_TRIM))).toEqual([...TRIM_COLUMNS]);
    expect(sameTrim(rowTrim(row), rowTrim({ ...row }))).toBe(true);
    expect(sameTrim(rowTrim(row), NO_TRIM)).toBe(false);
  });
});
