// Sizes a card's texts before it is drawn, so that nothing is cut off or overlaps
// (build-summary-cards: Card Pictures, Long French text).
import type { Face, PictureFonts } from "./fonts";

export const PICTURE = { width: 1080, height: 1350, padding: 80 } as const;
export const CONTENT_WIDTH = PICTURE.width - 2 * PICTURE.padding;
/** The space a drawing is designed in; it shrinks as a whole when the texts are long. */
export const DRAWING = { width: CONTENT_WIDTH, height: 400 } as const;
const MIN_DRAWING_HEIGHT = 280;
const HEADER_HEIGHT = 36;

/** Breaks a text into lines no wider than `max` px; a longer word is broken too. */
export function wrap(
  fonts: PictureFonts,
  text: string,
  face: Face,
  size: number,
  max: number,
): string[] {
  const fits = (line: string) => fonts.width(line, face, size) <= max;
  const lines: string[] = [];
  for (const paragraph of fonts.drawable(text, face).split("\n")) {
    let line = "";
    for (const word of paragraph.split(/[ \t]+/).filter(Boolean)) {
      const longer = line ? `${line} ${word}` : word;
      if (fits(longer)) {
        line = longer;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const char of word) {
        if (line && !fits(line + char)) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

/** The largest size up to `size` at which the text fits in `max` px. */
export function fitSize(
  fonts: PictureFonts,
  text: string,
  face: Face,
  size: number,
  max: number,
): number {
  const width = fonts.width(text, face, size);
  return width <= max ? size : Math.floor((size * max * 10) / width) / 10;
}

export interface TextBlock {
  lines: string[];
  size: number;
  lineHeight: number;
}

export interface CardLayout {
  figure: TextBlock | null;
  title: TextBlock;
  text: TextBlock;
  box: TextBlock | null;
  /** Space above the title of a card without a figure. */
  lead: number;
  /** The drawing's scale, at most 1. */
  drawing: number;
}

export const GAPS = { figure: 40, title: 20, text: 20, box: 28, boxPadding: 24, drawing: 30 };

const block = (lines: string[], size: number, ratio: number): TextBlock => ({
  lines,
  size,
  lineHeight: Math.ceil(size * ratio),
});
const height = (b: TextBlock | null) => (b ? b.lines.length * b.lineHeight : 0);

export function layoutCard(
  fonts: PictureFonts,
  card: { figure?: string; title: string; text: string; box?: string },
): CardLayout {
  const figure = card.figure ? fonts.drawable(card.figure, "figuresBold") : "";
  const at = (scale: number): CardLayout & { free: number } => {
    const titleSize = (figure ? 66 : 92) * scale;
    const textSize = 36 * scale;
    const boxSize = 33 * scale;
    const layout = {
      figure: figure
        ? block([figure], fitSize(fonts, figure, "figuresBold", 124 * scale, CONTENT_WIDTH), 1.15)
        : null,
      title: block(wrap(fonts, card.title, "wordsBold", titleSize, CONTENT_WIDTH), titleSize, 1.12),
      text: block(wrap(fonts, card.text, "words", textSize, CONTENT_WIDTH), textSize, 1.38),
      box: card.box?.trim()
        ? block(
            wrap(
              fonts,
              card.box,
              // Bold is the wider face, and any part of the box may be emphasised.
              "wordsBold",
              boxSize,
              CONTENT_WIDTH - 2 * GAPS.boxPadding - 4,
            ),
            boxSize,
            1.4,
          )
        : null,
      lead: figure ? 0 : 130 * scale,
      drawing: 1,
    };
    const used =
      HEADER_HEIGHT +
      layout.lead +
      (layout.figure ? GAPS.figure + height(layout.figure) : 0) +
      GAPS.title +
      height(layout.title) +
      GAPS.text +
      height(layout.text) +
      (layout.box ? GAPS.box + 2 * GAPS.boxPadding + 4 + height(layout.box) : 0) +
      GAPS.drawing;
    return { ...layout, free: PICTURE.height - 2 * PICTURE.padding - used };
  };
  let scale = 1;
  let chosen = at(scale);
  while (chosen.free < MIN_DRAWING_HEIGHT && scale > 0.5) {
    scale -= 0.05;
    chosen = at(scale);
  }
  const { free, ...layout } = chosen;
  return { ...layout, drawing: Math.min(1, Math.max(0.1, free / DRAWING.height)) };
}

/** Splits a line into plain parts and figures, which the box shows in amber. */
export function emphasise(line: string): { text: string; figure: boolean }[] {
  const parts: { text: string; figure: boolean }[] = [];
  const figures = /[+−-]?\d+(?:[.,]\d+)*(?:\u00a0[^\s.,;:!?)»]+)?%?/gu;
  let end = 0;
  for (const match of line.matchAll(figures)) {
    if (match.index > end) parts.push({ text: line.slice(end, match.index), figure: false });
    parts.push({ text: match[0], figure: true });
    end = match.index + match[0].length;
  }
  if (end < line.length) parts.push({ text: line.slice(end), figure: false });
  return parts;
}
