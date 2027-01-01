// JSON shapes of public.build_summaries.cards (build-summary-cards: Stored Summary). The
// database checks the texts' lengths and the total size
// (supabase/migrations/20270102120000_build_summaries.sql).

/** A labelled value of a drawing; the text is ready to show in the summary's language. */
export interface SummaryValue {
  label: string;
  text: string;
}

/** What a card's drawing shows: the build's data as it was when the summary was written. */
export type SummaryDrawing =
  | {
      type: "spectrum";
      /** [frequency in Hz, level in dB], ascending, at most 200. */
      points: [number, number][];
      /** Resonances to mark; `value` in Hz. The last one is the card's figure. */
      marks: { value: number; text: string }[];
    }
  | { type: "gap"; from: SummaryValue; to: SummaryValue; gap: string }
  /** One ring-down per decay Q, in order of recording. */
  | { type: "decay"; waves: (SummaryValue & { q: number })[] }
  /** Values drawn to the same scale. */
  | { type: "bars"; bars: (SummaryValue & { value: number })[] }
  | { type: "support"; length: string; distance: string }
  /** An outline as an SVG path in mm, and its view box. */
  | { type: "outline"; path: string; box: [number, number, number, number] }
  | { type: "readouts"; values: SummaryValue[] };

export interface SummaryFigureCard {
  /** The kind of card, unique in a summary. */
  id: string;
  /** The headline figure. */
  figure: string;
  title: string;
  text: string;
  /** The boxed comparison; may be empty. */
  box: string;
  drawing: SummaryDrawing;
}

export interface SummaryCards {
  cover: { title: string; text: string; drawing: SummaryDrawing };
  figures: SummaryFigureCard[];
  closing: { title: string; text: string };
}

/** Longest texts, in characters, as the database checks them. */
export const SUMMARY_LIMITS = {
  title: 60,
  coverText: 160,
  text: 220,
  box: 160,
  figure: 24,
  post: 1500,
  workshop: 40,
} as const;
