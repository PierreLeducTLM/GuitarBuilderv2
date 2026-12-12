/** Reads the parts migration's lists and bounds (parts-inventory), for catalog.test.ts. */

/** The quoted codes of a `<column> in (...)` list in the migration. */
function codes(sql: string, pattern: RegExp): string[] {
  const list = sql.match(pattern)?.[1] ?? "";
  return [...list.matchAll(/'([a-z_]+)'/g)].map((match) => match[1] ?? "");
}

/** What the catalogue reads from the migration, to compare with the app's lists. */
export function catalogFromMigration(sql: string) {
  const bound = (column: string) => {
    const match = sql.match(
      new RegExp(
        `${column} double precision check \\(${column} >= ([\\d.]+) and ${column} <= ([\\d.]+)\\)`,
      ),
    );
    return match ? { min: Number(match[1]), max: Number(match[2]) } : null;
  };
  return {
    categories: codes(sql, /category text not null check \(category in \(([^)]*)\)\)/),
    species: codes(sql, /species text check \(species in \(([^)]*)\)\)/),
    wood: codes(sql, /constraint parts_wood_fields check \(\s*category in \(([^)]*)\)/),
    length: bound("length_mm"),
    width: bound("width_mm"),
    thickness: bound("thickness_mm"),
    notes: Number(sql.match(/char_length\(notes\) <= (\d+)/)?.[1]),
    photos: Number(sql.match(/cardinality\(p_photos\) <= (\d+)/)?.[1]),
    fileSize: Number(sql.match(/'part-photos', 'part-photos', false, (\d+)/)?.[1]),
    mediaTypes: [
      ...(sql.match(/false, \d+,\s*array\[([^\]]*)\]/)?.[1] ?? "").matchAll(/'([^']+)'/g),
    ].map((match) => match[1] ?? ""),
  };
}
