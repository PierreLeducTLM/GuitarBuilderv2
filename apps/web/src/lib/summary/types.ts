import type { SummaryCards } from "@gb/db";
import type { AppLocale } from "@/i18n/config";

/** A build's stored summary (build-summary-cards: Stored Summary). */
export interface StoredSummary {
  locale: AppLocale;
  workshop: string;
  post: string;
  cards: SummaryCards;
  writtenAt: string;
  /** Changes with every save: the pictures' version. */
  updatedAt: string;
}

/** Why a summary could not be written; the messages are `summary.errors.<code>`. */
export const WRITE_ERRORS = ["notConfigured", "limit", "tooLittle", "busy", "failed"] as const;
export type WriteError = (typeof WRITE_ERRORS)[number];

export type WriteAnswer = { summary: StoredSummary } | { error: WriteError };
