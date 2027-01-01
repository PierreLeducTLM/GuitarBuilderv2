import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";

/** Words are set in Space Grotesk and figures in JetBrains Mono, as everywhere in the app. */
export type Face = "words" | "wordsBold" | "figures" | "figuresBold";

const FILES: Record<Face, { file: string; family: string; weight: 400 | 700 }> = {
  words: { file: "SpaceGrotesk-Regular.ttf", family: "Space Grotesk", weight: 400 },
  wordsBold: { file: "SpaceGrotesk-Bold.ttf", family: "Space Grotesk", weight: 700 },
  figures: { file: "JetBrainsMono-Regular.ttf", family: "JetBrains Mono", weight: 400 },
  figuresBold: { file: "JetBrainsMono-Bold.ttf", family: "JetBrains Mono", weight: 700 },
};

export interface PictureFonts {
  /** As `ImageResponse` takes them. */
  files: { name: string; data: Buffer; weight: 400 | 700; style: "normal" }[];
  /** The width of a text in px. */
  width: (text: string, face: Face, size: number) => number;
  /**
   * The text with only the characters its font can draw. `next/og` would fetch a font or a
   * picture from the internet for any other, an emoji for instance.
   */
  drawable: (text: string, face: Face) => string;
}

async function load(): Promise<PictureFonts> {
  const faces = Object.keys(FILES) as Face[];
  // The fonts of the PDF report (lib/wood/report-fonts.ts); the build
  // traces this folder, so the fonts are deployed with the route.
  const data = await Promise.all(
    faces.map((face) => readFile(join(process.cwd(), "public/fonts/pdf", FILES[face].file))),
  );
  const fonts = Object.fromEntries(
    faces.map((face, index) => [face, fontkit.create(data[index] as Buffer)]),
  ) as Record<Face, ReturnType<typeof fontkit.create>>;
  return {
    files: faces.map((face, index) => ({
      name: FILES[face].family,
      data: data[index] as Buffer,
      weight: FILES[face].weight,
      style: "normal" as const,
    })),
    width: (text, face, size) => {
      const font = fonts[face];
      let units = 0;
      for (const char of text) {
        units += font.glyphForCodePoint(char.codePointAt(0) ?? 0).advanceWidth;
      }
      return (units / font.unitsPerEm) * size;
    },
    drawable: (text, face) =>
      [...text]
        .filter(
          (char) => char === "\n" || fonts[face].hasGlyphForCodePoint(char.codePointAt(0) ?? 0),
        )
        .join(""),
  };
}

let loaded: Promise<PictureFonts> | null = null;

/** The pictures' fonts, read once per server process. */
export function pictureFonts(): Promise<PictureFonts> {
  loaded ??= load().catch((error) => {
    loaded = null;
    throw error;
  });
  return loaded;
}
