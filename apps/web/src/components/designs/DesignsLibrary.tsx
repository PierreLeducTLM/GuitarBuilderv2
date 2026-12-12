"use client";

import { roundHalfAway } from "@gb/geometry";
import { Button, Chip, Panel } from "@gb/ui";
import { CircleAlert, PencilRuler, Plus } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import type { DesignSummary } from "@/lib/designs/types";
import { NewDesignDialog } from "./NewDesignDialog";

/** guitar-design: Designs List, and its loading, errors and empty state. */
export function DesignsLibrary({ designs }: { designs: DesignSummary[] | null }) {
  const t = useTranslations("designs");
  const [creating, setCreating] = useState(false);

  return (
    <section aria-labelledby="designs-title" className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1
          id="designs-title"
          className="text-4xl font-semibold tracking-tight text-fg sm:text-5xl"
        >
          {designs ? t("title", { count: designs.length }) : t("titlePlain")}
        </h1>
        <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
          {t("newDesign")}
        </Button>
      </div>

      {designs === null ? (
        <Panel
          role="alert"
          className="flex items-center gap-3 border-danger-ink bg-danger-soft text-danger-ink"
        >
          <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
          <p>{t("loadFailed")}</p>
        </Panel>
      ) : designs.length === 0 ? (
        <Panel padding="lg" className="flex flex-col items-center gap-3 py-12 text-center">
          <PencilRuler aria-hidden="true" className="size-10 text-fg-faint" />
          <p className="text-lg font-semibold text-fg">{t("empty")}</p>
          <p className="text-fg-dim">{t("emptyHint")}</p>
        </Panel>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {designs.map((design) => (
            <li key={design.id}>
              <DesignCard design={design} />
            </li>
          ))}
        </ul>
      )}

      <NewDesignDialog open={creating} onOpenChange={setCreating} />
    </section>
  );
}

function DesignCard({ design }: { design: DesignSummary }) {
  const t = useTranslations("designs");
  const format = useFormatter();
  const mm = (value: number) =>
    format.number(roundHalfAway(value, 1), { maximumFractionDigits: 1 });
  return (
    <Link
      href={`/designs/${design.id}` as Route}
      className="flex min-h-24 items-center gap-4 rounded-2xl border border-line bg-panel p-4 transition-colors hover:border-line-strong hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <svg
        viewBox={design.outlineBox.join(" ")}
        aria-hidden="true"
        className="h-24 w-16 shrink-0"
        data-testid="design-outline"
      >
        <path
          d={design.outline}
          vectorEffect="non-scaling-stroke"
          className="fill-amber-soft stroke-amber-ink"
          strokeWidth={1.5}
        />
      </svg>
      <span className="flex min-w-0 flex-col gap-2">
        <span className="text-lg font-semibold break-words text-fg">{design.name}</span>
        <span className="flex flex-wrap gap-1.5">
          <Chip>{t(`guitarType.${design.guitarType}`)}</Chip>
          <Chip>{t(`shape.${design.bodyShape}`)}</Chip>
        </span>
        <span className="flex flex-col font-mono text-sm text-fg-dim">
          <span>
            {t("card.size", { length: mm(design.bodyLength), width: mm(design.lowerBoutWidth) })}
          </span>
          <span>{t("card.scale", { scale: mm(design.scaleLength) })}</span>
        </span>
      </span>
    </Link>
  );
}
