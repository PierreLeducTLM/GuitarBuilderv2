import { readFileSync } from "node:fs";
import { join } from "node:path";
import { WOOD_SLOTS } from "@gb/geometry";
import { describe, expect, it } from "vitest";
import { PART_CATEGORIES, PART_LIMITS, SPECIES, WOOD_CATEGORIES } from "./catalog";
import { catalogFromMigration } from "./migrationCatalog";

const MIGRATION = join(__dirname, "../../../../../supabase/migrations/20261214120000_parts.sql");

const expected = {
  categories: [...PART_CATEGORIES],
  species: [...SPECIES],
  wood: [...WOOD_CATEGORIES],
  length: PART_LIMITS.length,
  width: PART_LIMITS.width,
  thickness: PART_LIMITS.thickness,
  notes: PART_LIMITS.notes,
  photos: PART_LIMITS.photos,
  fileSize: PART_LIMITS.fileSize,
  mediaTypes: [...PART_LIMITS.mediaTypes],
};

describe("parts catalogue", () => {
  const sql = readFileSync(MIGRATION, "utf8");

  it("is the same in the app and in the migration", () => {
    expect(catalogFromMigration(sql)).toEqual(expected);
  });

  it("notices a list or bound edited in the migration", () => {
    const edits: [string, string][] = [
      ["'strings', 'other')", "'strings', 'pickups', 'other')"],
      ["'ebony', 'other'", "'ebony', 'oak', 'other'"],
      ["width_mm <= 600", "width_mm <= 650"],
      ["cardinality(p_photos) <= 8", "cardinality(p_photos) <= 10"],
      ["false, 10485760", "false, 20971520"],
      ["'image/webp']", "'image/webp', 'image/heic']"],
    ];
    for (const [from, to] of edits) {
      expect(sql).toContain(from);
      expect(catalogFromMigration(sql.replace(from, to))).not.toEqual(expected);
    }
  });

  it("lists fifteen categories, seven of them wood, and nine species", () => {
    expect(PART_CATEGORIES).toHaveLength(15);
    expect(WOOD_CATEGORIES).toEqual(PART_CATEGORIES.slice(0, 7));
    expect(SPECIES).toHaveLength(9);
  });

  it("names the wood slots of a design after the wood categories, in order", () => {
    expect([...WOOD_CATEGORIES]).toEqual([...WOOD_SLOTS]);
  });
});
