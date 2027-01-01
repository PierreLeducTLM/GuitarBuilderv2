"use client";

import { buttonClasses, Panel } from "@gb/ui";
import type { Route } from "next";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";
import { useBuild } from "./BuildProvider";

/** What the Overview says about a summary; null without one, "failed" when unreadable. */
export type SummaryGlance = { title: string; cards: number; writtenAt: string } | null | "failed";

/** build-summary-cards: Summary Section, on the build's Overview. */
export function TechnicalSummarySection({ summary }: { summary: SummaryGlance }) {
  const t = useTranslations("summary");
  const format = useFormatter();
  const { build, canEdit } = useBuild();
  const titleId = useId();
  const href = `/builds/${build.id}/summary` as Route;
  return (
    <Panel as="section" aria-labelledby={titleId} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="text-xl font-semibold text-fg">
          {t("section.title")}
        </h2>
        {summary || canEdit ? (
          <Link href={href} className={buttonClasses({ variant: "secondary" })}>
            {t(summary ? "section.open" : "section.create")}
          </Link>
        ) : null}
      </div>
      {summary === "failed" ? (
        <p role="alert" className="text-danger-ink">
          {t("errors.load")}
        </p>
      ) : summary ? (
        <div className="flex flex-col gap-1">
          <p className="font-semibold break-words text-fg">{summary.title}</p>
          <p className="text-sm text-fg-dim">
            {t("section.details", {
              count: summary.cards,
              date: format.dateTime(new Date(summary.writtenAt), "dateLong"),
            })}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="font-semibold text-fg">{t("section.none")}</p>
          {canEdit ? <p className="text-sm text-fg-dim">{t("section.noneHint")}</p> : null}
        </div>
      )}
    </Panel>
  );
}
