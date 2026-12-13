"use client";

import {
  checkFit,
  type Design,
  type FitProblem,
  WOOD_SLOTS,
  type WoodNeed,
  type WoodSlot,
  woodNeed,
} from "@gb/geometry";
import { Chip, SelectField, Switch } from "@gb/ui";
import { ChevronDown } from "lucide-react";
import type { Route } from "next";
import { useFormatter, useTranslations } from "next-intl";
import { Fragment } from "react";
import { GuardedLink } from "@/components/shell/NavigationGuard";
import { isPhotoSlot, SLOT_DEFAULT, SPECIES_WOOD } from "@/lib/designs/model3d/woods";
import type { DesignWoods as Woods } from "@/lib/designs/types";
import type { WoodPart } from "@/lib/parts/types";

export interface DesignWoodsProps {
  /** The last valid design: the needs follow it. */
  design: Design;
  woods: Woods;
  parts: readonly WoodPart[];
  onChange: (slot: WoodSlot, partId: string | null) => void;
  /** Whether a two-piece back has its centre strip (Back Centre Strip). */
  backStrip: boolean;
  onBackStrip: (on: boolean) => void;
}

const LINK =
  "w-fit text-sm font-medium text-amber-ink underline underline-offset-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-focus";

/** Numbers to 0.1 mm; a pair to 0.01 mm where 0.1 would show two different values as equal. */
function useMillimetres() {
  const format = useFormatter();
  const one = (value: number, digits = 1) =>
    format.number(value, { maximumFractionDigits: digits, useGrouping: false });
  const pair = (a: number, b: number): [string, string] =>
    one(a) === one(b) && a !== b ? [one(a, 2), one(b, 2)] : [one(a), one(b)];
  return { one, pair };
}

/** design-woods: Woods Section, Wood Needs and Fit Check, Back Centre Strip. */
export function DesignWoods({
  design,
  woods,
  parts,
  onChange,
  backStrip,
  onBackStrip,
}: DesignWoodsProps) {
  const t = useTranslations("designs.woods");
  const tParts = useTranslations("parts");
  const mm = useMillimetres();

  const needText = (need: WoodNeed, slot: WoodSlot) => {
    if (need.width === null) {
      return t("needBinding", { length: mm.one(need.length), thickness: mm.one(need.thickness) });
    }
    const size = [need.length, need.width, need.thickness].map((v) => mm.one(v)).join(" × ");
    return slot !== "fretboard" && slot !== "bridge" && slot !== "binding" && need.pieces === 2
      ? t("needPieces", { size })
      : t("need", { size });
  };

  const problemText = (problem: FitProblem) => {
    if (problem.kind === "unknown") return t(`unknown.${problem.dimension}`);
    const [value, need] = mm.pair(problem.value, problem.need);
    return t(`small.${problem.dimension}`, { value, need });
  };

  // A one-piece back has no strip to remove.
  const back = parts.find((part) => part.category === "back" && part.id === woods.back);
  const onePieceBack = back?.pieces === 1;
  const stripSwitch = (
    <Switch
      label={t("backStrip")}
      description={t(onePieceBack ? "backStripOnePiece" : "backStripHint")}
      checked={backStrip && !onePieceBack}
      disabled={onePieceBack}
      onCheckedChange={onBackStrip}
    />
  );

  return (
    <details
      open
      data-testid="design-woods"
      className="group rounded-2xl border border-line bg-panel [&_summary::-webkit-details-marker]:hidden"
    >
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 text-base font-semibold text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <h2>{t("title")}</h2>
        <ChevronDown
          aria-hidden="true"
          className="size-5 text-fg-dim transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="flex flex-col gap-5 px-4 pt-1 pb-4">
        <p className="text-sm text-fg-dim">{t("hint")}</p>
        {WOOD_SLOTS.map((slot) =>
          slot === "back" ? (
            <Fragment key={slot}>
              {slotChoice(slot)}
              {stripSwitch}
            </Fragment>
          ) : (
            slotChoice(slot)
          ),
        )}
      </div>
    </details>
  );

  function slotChoice(slot: WoodSlot) {
    const offered = parts.filter((part) => part.category === slot);
    const chosen = offered.find((part) => part.id === woods[slot]) ?? null;
    const label = tParts(`category.${slot}`);
    if (offered.length === 0) {
      return (
        <div key={slot} data-slot={slot} className="flex flex-col gap-1">
          <p className="text-sm font-semibold text-fg">{label}</p>
          <p className="text-sm text-fg-dim">{t("none")}</p>
          <GuardedLink href={"/parts" as Route} className={LINK}>
            {t("addParts")}
          </GuardedLink>
        </div>
      );
    }
    const need = chosen ? woodNeed(design, slot, chosen.pieces) : null;
    const fit = chosen && need ? checkFit(need, chosen) : null;
    const shownPhoto = Boolean(chosen?.photoUrl) && isPhotoSlot(slot);
    const shownDefault =
      chosen && !shownPhoto && (!chosen.species || !SPECIES_WOOD[chosen.species]);
    return (
      <div key={slot} data-slot={slot} className="flex flex-col gap-2">
        <SelectField
          label={label}
          value={chosen?.id ?? ""}
          onChange={(event) => onChange(slot, event.target.value || null)}
        >
          <option value="">{t("default", { wood: t(`defaultWood.${SLOT_DEFAULT[slot]}`) })}</option>
          {offered.map((part) => (
            <option key={part.id} value={part.id}>
              {part.species
                ? t("option", { name: part.name, species: tParts(`species.${part.species}`) })
                : part.name}
            </option>
          ))}
        </SelectField>
        {chosen && need && fit ? (
          <div className="flex flex-col gap-1.5" data-testid={`fit-${slot}`}>
            <p className="font-mono text-sm text-fg-dim">{needText(need, slot)}</p>
            {fit.fits ? (
              <Chip tone="done" className="w-fit">
                {t("fits")}
              </Chip>
            ) : (
              <ul className="flex flex-col gap-1 text-sm text-danger-ink">
                {fit.problems.map((problem) => (
                  <li key={problem.dimension}>{problemText(problem)}</li>
                ))}
              </ul>
            )}
            {shownPhoto ? <p className="text-sm text-fg-dim">{t("shownPhoto")}</p> : null}
            {shownDefault ? <p className="text-sm text-fg-dim">{t("shownDefault")}</p> : null}
            <GuardedLink href={`/parts/${chosen.id}` as Route} className={LINK}>
              {t("openPart", { name: chosen.name })}
            </GuardedLink>
          </div>
        ) : null}
      </div>
    );
  }
}
