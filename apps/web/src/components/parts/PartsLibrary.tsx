"use client";

import { Button, Chip, Panel, SelectField } from "@gb/ui";
import { CircleAlert, ImageOff, Package, Plus } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PageBar } from "@/components/shell/PageBar";
import { PART_CATEGORIES, type PartCategory } from "@/lib/parts/catalog";
import type { PartSummary } from "@/lib/parts/types";
import { parentOf } from "@/lib/routes";
import { NewPartDialog } from "./NewPartDialog";
import { useDimensionText } from "./PartDimensions";

/** parts-inventory: Parts List, its loading, errors and empty state, and the Category Filter. */
export function PartsLibrary({ parts }: { parts: PartSummary[] | null }) {
  const t = useTranslations("parts");
  const tNav = useTranslations("nav");
  const tools = parentOf("parts");
  const [creating, setCreating] = useState(false);
  const [category, setCategory] = useState<PartCategory | "">("");
  const shown = parts?.filter((part) => category === "" || part.category === category) ?? [];

  return (
    <section aria-label={t("titlePlain")} className="flex flex-col gap-6">
      <PageBar
        title={parts ? t("title", { count: parts.length }) : t("titlePlain")}
        back={tools ? { href: tools.href, label: tNav(tools.id) } : undefined}
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => setCreating(true)}>
            {t("newPart")}
          </Button>
        }
      />

      {parts === null ? (
        <Panel
          role="alert"
          className="flex items-center gap-3 border-danger-ink bg-danger-soft text-danger-ink"
        >
          <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
          <p>{t("loadFailed")}</p>
        </Panel>
      ) : parts.length === 0 ? (
        <Panel padding="lg" className="flex flex-col items-center gap-3 py-12 text-center">
          <Package aria-hidden="true" className="size-10 text-fg-faint" />
          <p className="text-lg font-semibold text-fg">{t("empty")}</p>
          <p className="text-fg-dim">{t("emptyHint")}</p>
        </Panel>
      ) : (
        <>
          <SelectField
            label={t("filter.label")}
            value={category}
            onChange={(event) => setCategory(event.target.value as PartCategory | "")}
            fieldClassName="max-w-xs"
          >
            <option value="">{t("filter.all")}</option>
            {PART_CATEGORIES.map((code) => (
              <option key={code} value={code}>
                {t(`category.${code}`)}
              </option>
            ))}
          </SelectField>
          {shown.length === 0 ? (
            <p className="text-fg-dim">{t("filter.none")}</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {shown.map((part) => (
                <li key={part.id}>
                  <PartCard part={part} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <NewPartDialog open={creating} onOpenChange={setCreating} />
    </section>
  );
}

function PartCard({ part }: { part: PartSummary }) {
  const t = useTranslations("parts");
  const dimensions = useDimensionText()(part);
  return (
    <Link
      href={`/parts/${part.id}` as Route}
      className="flex min-h-24 items-center gap-4 rounded-2xl border border-line bg-panel p-4 transition-colors hover:border-line-strong hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-inset">
        {part.coverUrl ? (
          // biome-ignore lint/performance/noImgElement: signed links to private storage
          <img
            src={part.coverUrl}
            alt=""
            data-testid="part-cover"
            className="size-full object-cover"
          />
        ) : (
          <ImageOff
            role="img"
            aria-label={t("card.noPhoto")}
            className="size-6 text-fg-faint"
            data-testid="part-placeholder"
          />
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-2">
        <span className="text-lg font-semibold break-words text-fg">{part.name}</span>
        <span className="flex flex-wrap gap-1.5">
          <Chip>{t(`category.${part.category}`)}</Chip>
          {part.species ? <Chip>{t(`species.${part.species}`)}</Chip> : null}
        </span>
        {dimensions || part.pieces === 2 ? (
          <span className="flex flex-col font-mono text-sm text-fg-dim">
            {dimensions ? <span>{dimensions}</span> : null}
            {part.pieces === 2 ? <span>{t("card.pieces", { count: 2 })}</span> : null}
          </span>
        ) : null}
      </span>
    </Link>
  );
}
