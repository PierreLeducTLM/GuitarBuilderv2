/** The `x >= min and x <= max` bounds written for each column of `guitar_designs`. */
export function migrationBounds(sql: string): Record<string, { min: number; max: number }> {
  const table = sql.slice(sql.indexOf("create table public.guitar_designs"));
  const bounds: Record<string, { min: number; max: number }> = {};
  const pattern =
    /^\s+(\w+) (?:double precision|smallint) not null check \(\1 >= (-?[\d.]+) and \1 <= (-?[\d.]+)\)/gm;
  for (const match of table.matchAll(pattern)) {
    const [, column, min, max] = match;
    if (column && min && max) bounds[column] = { min: Number(min), max: Number(max) };
  }
  return bounds;
}
