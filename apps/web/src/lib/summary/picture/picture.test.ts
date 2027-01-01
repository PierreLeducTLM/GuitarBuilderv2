// @vitest-environment node
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { SUMMARY_LIMITS, type SummaryCards } from "@gb/db";
import { describe, expect, it } from "vitest";
import en from "../../../../messages/en.json";
import fr from "../../../../messages/fr.json";
import { type PossibleCard, possibleCards } from "../figures";
import { fullSource } from "../test/source";
import { drawCard } from "./draw";
import { pictureFonts } from "./fonts";
import { CONTENT_WIDTH, emphasise, GAPS, layoutCard, PICTURE, wrap } from "./layout";

const LONG =
  "L’épaisseur de la table détermine combien elle résonne à 197,7\u00a0Hz lorsqu’on la frappe, même légèrement. ";
const long = (length: number) => `${LONG.repeat(20).slice(0, length - 1)}é`;

/** Two summaries that hold every possible card, with the longest texts allowed or short ones. */
function summaries(locale: "en" | "fr", longest: boolean): SummaryCards[] {
  const possible = possibleCards(fullSource, locale, locale === "fr" ? fr : en);
  return [possible.slice(1, 8), [...possible.slice(0, 1), ...possible.slice(8)]].map((chosen) =>
    summary(chosen, longest),
  );
}

function summary(possible: PossibleCard[], longest: boolean): SummaryCards {
  const text = (length: number, short: string) => (longest ? long(length) : short);
  const first = possible[0];
  if (!first) throw new Error("no cards");
  return {
    cover: {
      title: text(SUMMARY_LIMITS.title, "An OM, as measured"),
      text: text(SUMMARY_LIMITS.coverText, "What the wood told me."),
      drawing: possible.find((card) => card.id === "body")?.drawing ?? first.drawing,
    },
    figures: possible.map((card) => ({
      id: card.id,
      figure: card.figure,
      title: text(SUMMARY_LIMITS.title, "Where the top lives"),
      text: text(
        SUMMARY_LIMITS.text,
        "The top is the engine of the guitar. This is the note it likes best.",
      ),
      box: text(SUMMARY_LIMITS.box, "The top settled at 197.7\u00a0Hz, not 182.3\u00a0Hz."),
      drawing: card.drawing,
    })),
    closing: {
      title: text(SUMMARY_LIMITS.title, "Ready to play"),
      text: text(SUMMARY_LIMITS.text, "Now it needs a player."),
    },
  };
}

describe("layoutCard", () => {
  it.each(["longest French text", "one endless word"])("keeps %s inside the card", async (kind) => {
    const fonts = await pictureFonts();
    const words = (length: number) =>
      kind === "one endless word" ? "W".repeat(length) : long(length);
    const layout = layoutCard(fonts, {
      figure: "W".repeat(SUMMARY_LIMITS.figure),
      title: words(SUMMARY_LIMITS.title),
      text: words(SUMMARY_LIMITS.text),
      box: words(SUMMARY_LIMITS.box),
    });
    const blocks = [layout.figure, layout.title, layout.text, layout.box];
    const used = blocks.reduce((sum, b) => sum + (b ? b.lines.length * b.lineHeight : 0), 0);
    const gaps =
      36 + GAPS.figure + GAPS.title + GAPS.text + GAPS.box + 2 * GAPS.boxPadding + 4 + GAPS.drawing;
    expect(used + gaps + 400 * layout.drawing).toBeLessThanOrEqual(
      PICTURE.height - 2 * PICTURE.padding,
    );
    expect(layout.drawing).toBeGreaterThanOrEqual(0.6);
    for (const line of layout.title.lines) {
      expect(fonts.width(line, "wordsBold", layout.title.size)).toBeLessThanOrEqual(CONTENT_WIDTH);
    }
  });

  it("keeps every word and drops what the fonts cannot draw", async () => {
    const fonts = await pictureFonts();
    expect(wrap(fonts, "Une table 🎸 d’épicéa", "words", 36, 200).join(" ")).toBe(
      "Une table d’épicéa",
    );
  });
});

describe("emphasise", () => {
  it("finds the figures of a sentence", () => {
    const figures = (line: string) =>
      emphasise(line)
        .filter((part) => part.figure)
        .map((part) => part.text);
    expect(figures("The top settled at 197.7\u00a0Hz, +2.00\u00a0st from the back.")).toEqual([
      "197.7\u00a0Hz",
      "+2.00\u00a0st",
    ]);
    expect(figures("No figure here.")).toEqual([]);
  });
});

describe("drawCard", () => {
  // SUMMARY_PICTURES=<folder> also writes the pictures there, to look at them.
  const folder = process.env.SUMMARY_PICTURES;
  it.each([
    ["en", false],
    ["fr", true],
  ] as const)("draws every kind of card in %s", { timeout: 60_000 }, async (locale, longest) => {
    for (const [part, cards] of summaries(locale, longest).entries()) {
      for (let index = 0; index < cards.figures.length + 2; index++) {
        const response = await drawCard(cards, index, longest ? "É".repeat(40) : "Maple Lane");
        const png = Buffer.from((await response?.arrayBuffer()) ?? new ArrayBuffer(0));
        expect(png.subarray(1, 4).toString()).toBe("PNG");
        expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
        if (folder) {
          await mkdir(folder, { recursive: true });
          await writeFile(join(folder, `${locale}-${part}${index}.png`), png);
        }
      }
      expect(await drawCard(cards, cards.figures.length + 2, "")).toBeNull();
    }
  });
});
