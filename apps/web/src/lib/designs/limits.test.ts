import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CURVE_LIMIT, DESIGN_FIELDS, LIMITS } from "@gb/geometry";
import { describe, expect, it } from "vitest";
import { FIELD_COLUMNS } from "./columns";
import { migrationBounds } from "./migrationBounds";

const MIGRATIONS = join(__dirname, "../../../../../supabase/migrations");

function migration(): string {
  const file = readdirSync(MIGRATIONS).find((name) => name.endsWith("_guitar_designs.sql"));
  if (!file) throw new Error("the guitar_designs migration is missing");
  return readFileSync(join(MIGRATIONS, file), "utf8");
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

  it("notice a bound edited in the migration", () => {
    const edited = migration().replace("body_length_mm <= 600", "body_length_mm <= 650");
    expect(migrationBounds(edited).body_length_mm).toEqual({ min: 300, max: 650 });
    expect(migrationBounds(edited).body_length_mm).not.toEqual(LIMITS.bodyLength);
  });
});
