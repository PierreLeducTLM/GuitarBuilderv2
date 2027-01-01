// Reading a stored summary strictly: what a drawing holds ends up in a picture drawn on
// the server, so anything malformed is replaced rather than passed on.
import type {
  Json,
  SummaryCards,
  SummaryDrawing,
  SummaryFigureCard,
  SummaryValue,
  Tables,
} from "@gb/db";
import { isAppLocale } from "@/i18n/config";
import { isRecord } from "@/lib/sequence/state";
import type { StoredSummary } from "./types";

const str = (value: unknown) => (typeof value === "string" ? value : "");
const num = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const list = (value: unknown, max: number): unknown[] =>
  Array.isArray(value) ? value.slice(0, max) : [];
const present = <T>(value: T | null): value is T => value !== null;

const toValue = (value: unknown): SummaryValue | null =>
  isRecord(value) ? { label: str(value.label), text: str(value.text) } : null;

const NO_DRAWING: SummaryDrawing = { type: "readouts", values: [] };

export function toDrawing(value: unknown): SummaryDrawing {
  if (!isRecord(value)) return NO_DRAWING;
  switch (value.type) {
    case "spectrum": {
      const points = list(value.points, 200)
        .map((point): [number, number] | null => {
          const [f, level] = list(point, 2).map(num);
          return f != null && level != null ? [f, level] : null;
        })
        .filter(present);
      const marks = list(value.marks, 2)
        .map((mark) => {
          const at = isRecord(mark) ? num(mark.value) : null;
          return at !== null && isRecord(mark) ? { value: at, text: str(mark.text) } : null;
        })
        .filter(present);
      return { type: "spectrum", points, marks };
    }
    case "gap": {
      const from = toValue(value.from);
      const to = toValue(value.to);
      return from && to ? { type: "gap", from, to, gap: str(value.gap) } : NO_DRAWING;
    }
    case "decay":
      return {
        type: "decay",
        waves: list(value.waves, 2)
          .map((wave) => {
            const q = isRecord(wave) ? num(wave.q) : null;
            const shown = toValue(wave);
            return q !== null && shown ? { ...shown, q } : null;
          })
          .filter(present),
      };
    case "bars":
      return {
        type: "bars",
        bars: list(value.bars, 2)
          .map((bar) => {
            const size = isRecord(bar) ? num(bar.value) : null;
            const shown = toValue(bar);
            return size !== null && shown ? { ...shown, value: size } : null;
          })
          .filter(present),
      };
    case "support":
      return { type: "support", length: str(value.length), distance: str(value.distance) };
    case "outline": {
      const box = list(value.box, 4).map(num).filter(present);
      const [x, y, w, h] = box;
      const path = str(value.path);
      if (x === undefined || y === undefined || !w || !h || w < 0 || h < 0) return NO_DRAWING;
      if (!/^[MLCQZHV\d\s.,e-]{1,20000}$/i.test(path)) return NO_DRAWING;
      return { type: "outline", path, box: [x, y, w, h] };
    }
    case "readouts":
      return { type: "readouts", values: list(value.values, 4).map(toValue).filter(present) };
    default:
      return NO_DRAWING;
  }
}

export function toCards(value: Json): SummaryCards | null {
  if (!isRecord(value) || !isRecord(value.cover) || !isRecord(value.closing)) return null;
  const figures = list(value.figures, 7)
    .map((card): SummaryFigureCard | null =>
      isRecord(card)
        ? {
            id: str(card.id),
            figure: str(card.figure),
            title: str(card.title),
            text: str(card.text),
            box: str(card.box),
            drawing: toDrawing(card.drawing),
          }
        : null,
    )
    .filter(present);
  if (figures.length === 0) return null;
  return {
    cover: {
      title: str(value.cover.title),
      text: str(value.cover.text),
      drawing: toDrawing(value.cover.drawing),
    },
    figures,
    closing: { title: str(value.closing.title), text: str(value.closing.text) },
  };
}

export const SUMMARY_COLUMNS = "locale, workshop, post, cards, written_at, updated_at";

export function rowToSummary(
  row: Pick<
    Tables<"build_summaries">,
    "locale" | "workshop" | "post" | "cards" | "written_at" | "updated_at"
  >,
): StoredSummary | null {
  const cards = toCards(row.cards);
  if (!cards || !isAppLocale(row.locale)) return null;
  return {
    locale: row.locale,
    workshop: row.workshop,
    post: row.post,
    cards,
    writtenAt: row.written_at,
    updatedAt: row.updated_at,
  };
}
