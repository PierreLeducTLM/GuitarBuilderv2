import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * "Design tokens only": app code takes every colour from `@gb/ui` tokens (the theme
 * roles, or the `finish` group for the 3D view) and never writes one of its own.
 */
const SRC = fileURLToPath(new URL("..", import.meta.url));

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.(tsx?|css)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const RAW_COLOUR = [
  // "#a1b2c3" in a string, or a hex value after a CSS property.
  /["'`]#[0-9a-fA-F]{3,8}\b/,
  /:\s*[^;{]*#[0-9a-fA-F]{3,8}\b/,
  // 0xa1b2c3, as three.js takes colours.
  /\b0x[0-9a-fA-F]{6}\b/,
  // rgb(10, ...) or hsl(200 ...) with literal numbers.
  /\b(?:rgb|hsl)a?\(\s*\d/,
];

function rawColours(text: string): string[] {
  return text.split("\n").filter((line) => RAW_COLOUR.some((re) => re.test(line)));
}

describe("raw colours", () => {
  it("finds them in the forms the check looks for", () => {
    expect(rawColours('const a = "#FFB23E";')).toHaveLength(1);
    expect(rawColours("  color: #fff;")).toHaveLength(1);
    expect(rawColours("new Color(0xfff3e0)")).toHaveLength(1);
    expect(rawColours("fill: rgba(5, 7, 9, 0.7)")).toHaveLength(1);
    expect(rawColours("#main { display: grid }")).toHaveLength(0);
    expect(rawColours("color(themes.light.fg); a = (a + 0x6d2b79f5) >>> 0")).toHaveLength(0);
  });

  it("are absent from the app's code", () => {
    const found = sources(SRC).flatMap((file) =>
      rawColours(readFileSync(file, "utf8")).map(
        (line) => `${relative(SRC, file)}: ${line.trim()}`,
      ),
    );
    expect(found).toEqual([]);
  });
});
