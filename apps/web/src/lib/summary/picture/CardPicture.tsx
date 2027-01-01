import type { SummaryCards, SummaryDrawing } from "@gb/db";
import { Drawing, FAMILY, INK } from "./Drawing";
import type { Face, PictureFonts } from "./fonts";
import {
  CONTENT_WIDTH,
  emphasise,
  fitSize,
  GAPS,
  layoutCard,
  PICTURE,
  type TextBlock,
} from "./layout";

export interface ShownCard {
  figure?: string;
  title: string;
  text: string;
  box?: string;
  drawing: SummaryDrawing;
}

/** One card of a summary, by position: 0 is the cover. */
export function cardAt(cards: SummaryCards, index: number): ShownCard | null {
  const figure = cards.figures[index - 1];
  if (index === 0) return cards.cover;
  if (figure) return figure;
  if (index !== cards.figures.length + 1) return null;
  // The last card recalls the figures of the others.
  return {
    ...cards.closing,
    drawing: {
      type: "readouts" as const,
      values: cards.figures.map((card) => ({ label: "", text: card.figure })),
    },
  };
}

export const cardCount = (cards: SummaryCards) => cards.figures.length + 2;

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * A card as `next/og` draws it (build-summary-cards: Card Pictures). Only flex layout and
 * inline styles exist there; every line is placed as it was measured.
 */
export function CardPicture({
  cards,
  index,
  workshop,
  fonts,
}: {
  cards: SummaryCards;
  index: number;
  workshop: string;
  fonts: PictureFonts;
}) {
  const card = cardAt(cards, index);
  if (!card) return null;
  const layout = layoutCard(fonts, card);
  const name = fonts.drawable(workshop.toLocaleUpperCase(), "words");
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: PICTURE.width,
        height: PICTURE.height,
        padding: PICTURE.padding,
        backgroundColor: INK.ground,
        color: INK.fg,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          height: 36,
          color: INK.fgDim,
        }}
      >
        <div
          style={{
            display: "flex",
            whiteSpace: "nowrap",
            letterSpacing: 2,
            fontSize: fitSize(fonts, name, "words", 28, 660),
            ...FAMILY.words,
          }}
        >
          {name}
        </div>
        <div style={{ display: "flex", fontSize: 28, ...FAMILY.figures }}>
          {`${pad(index + 1)} / ${pad(cardCount(cards))}`}
        </div>
      </div>
      {layout.figure ? (
        <Lines block={layout.figure} face="figuresBold" color={INK.amber} top={GAPS.figure} />
      ) : null}
      <Lines block={layout.title} face="wordsBold" top={GAPS.title + layout.lead} />
      <Lines block={layout.text} face="words" top={GAPS.text} />
      {layout.box ? (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: CONTENT_WIDTH,
            marginTop: GAPS.box,
            padding: GAPS.boxPadding,
            border: `2px solid ${INK.line}`,
            borderRadius: 20,
            backgroundColor: INK.panel,
          }}
        >
          <Lines block={layout.box} face="words" top={0} figures />
        </div>
      ) : null}
      <div style={{ display: "flex", justifyContent: "center", marginTop: "auto" }}>
        <Drawing drawing={card.drawing} scale={layout.drawing} fonts={fonts} />
      </div>
    </div>
  );
}

function Lines({
  block,
  face,
  top,
  color = INK.fg,
  figures = false,
}: {
  block: TextBlock;
  face: Face;
  top: number;
  color?: string;
  /** Shows the figures of the text in amber. */
  figures?: boolean;
}) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: top }}>
      {block.lines.map((line, n) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: drawn once, never updated
          key={n}
          style={{
            display: "flex",
            height: block.lineHeight,
            alignItems: "center",
            whiteSpace: "pre",
            fontSize: block.size,
            color,
            ...FAMILY[face],
          }}
        >
          {(figures ? emphasise(line) : [{ text: line, figure: false }]).map((part, i) => (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: drawn once, never updated
              key={i}
              style={part.figure ? { color: INK.amber, fontWeight: 700 } : {}}
            >
              {part.text}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}
