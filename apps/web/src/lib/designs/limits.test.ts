import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BODY_SHAPES, CURVE_LIMIT, DESIGN_FIELDS, LIMITS } from "@gb/geometry";
import { describe, expect, it } from "vitest";
import { FIELD_COLUMNS } from "./columns";
import { migrationBounds } from "./migrationBounds";

const MIGRATIONS = join(__dirname, "../../../../../supabase/migrations");

/** Every migration of the guitar designs table, in the order they are applied. */
function migration(): string {
  const files = readdirSync(MIGRATIONS)
    .filter((name) => /_guitar_designs?(_\w+)?\.sql$/.test(name))
    .sort();
  if (!files.some((name) => name.endsWith("_guitar_designs.sql"))) {
    throw new Error("the guitar_designs migration is missing");
  }
  return files.map((name) => readFileSync(join(MIGRATIONS, name), "utf8")).join("\n");
}

describe("design limits", () => {
  it("are the same in @gb/geometry and in the migration", () => {
    const expected = Object.fromEntries(
      DESIGN_FIELDS.map((f) => [FIELD_COLUMNS[f], { min: LIMITS[f].min, max: LIMITS[f].max }]),
    );
    expect(migrationBounds(migration())).toEqual(expected);
  });

  it("keep the curve constants between the same bounds", () => {
    const sql = migration();
    expect(sql).toContain(`>= ${CURVE_LIMIT.min}`);
    expect(sql).toContain(`<= ${CURVE_LIMIT.max}`);
  });

  it("read the depth checks added by a later migration", () => {
    expect(migrationBounds(migration())).toMatchObject({
      depth_neck_mm: { min: 60, max: 130 },
      depth_tail_mm: { min: 70, max: 140 },
    });
  });

  it("backfill stored designs with each shape's default depths", () => {
    const sql = migration();
    const neck = sql.match(/set depth_neck_mm = case body_shape (.*) end,/)?.[1];
    const tail = sql.match(/depth_tail_mm = case body_shape (.*) end;/)?.[1];
    const expected = (key: "depthNeck" | "depthTail") =>
      `when 'classical' then ${BODY_SHAPES.classical.body[key]} when 'orchestra' then ${BODY_SHAPES.orchestra.body[key]} else ${BODY_SHAPES.dreadnought.body[key]}`;
    expect(neck).toBe(expected("depthNeck"));
    expect(tail).toBe(expected("depthTail"));
  });

  it("notice a bound edited in the migration", () => {
    const edited = migration().replace("body_length_mm <= 600", "body_length_mm <= 650");
    expect(migrationBounds(edited).body_length_mm).toEqual({ min: 300, max: 650 });
    expect(migrationBounds(edited).body_length_mm).not.toEqual(LIMITS.bodyLength);
  });
});
