"use client";

import {
  type FieldLimit,
  PICKGUARD_OFFSET,
  PICKGUARD_ROTATION,
  TRIM_SLOTS,
  type TrimSlot,
} from "@gb/geometry";
import { SelectField, TextField } from "@gb/ui";
import { ChevronDown } from "lucide-react";
import type { Route } from "next";
import { useFormatter, useTranslations } from "next-intl";
import { GuardedLink } from "@/components/shell/NavigationGuard";
import type { TrimPart } from "@/lib/parts/types";

/** The pickguard position as typed (design-trim: Pickguard Position). */
export type PositionField = "across" | "along" | "rotation";
export type PositionInputs = Readonly<Record<PositionField, string>>;
export const POSITION_FIELDS: readonly PositionField[] = ["across", "along", "rotation"];
export const POSITION_LIMITS: Readonly<Record<PositionField, FieldLimit>> = {
  across: PICKGUARD_OFFSET,
  along: PICKGUARD_OFFSET,
  rotation: PICKGUARD_ROTATION,
};

/** The Pickguard choice's value for no pickguard at all (design-trim: No Pickguard). */
export const NO_PICKGUARD = "none";

export interface DesignTrimProps {
  /** The part chosen for each slot, or null for the default. */
  chosen: Readonly<Record<TrimSlot, string | null>>;
  /** The design has no pickguard. */
  noPickguard: boolean;
  parts: readonly TrimPart[];
  position: PositionInputs;
  /** The position fields out of range. */
  invalid: ReadonlySet<PositionField>;
  /** A part's id, null for the default, or `NO_PICKGUARD` for no pickguard. */
  onChange: (slot: TrimSlot, partId: string | null) => void;
  onPosition: (field: PositionField, value: string) => void;
}

const LINK =
  "w-fit text-sm font-medium text-amber-ink underline underline-offset-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-focus";

/** design-trim: Trim Section and Pickguard Position. */
export function DesignTrim({
  chosen,
  noPickguard,
  parts,
  position,
  invalid,
  onChange,
  onPosition,
}: DesignTrimProps) {
  const t = useTranslations("designs.trim");
  const tParts = useTranslations("parts");
  const tValidation = useTranslations("designs.validation");
  const format = useFormatter();

  const rangeText = (field: PositionField) => {
    const { min, max } = POSITION_LIMITS[field];
    const values = { field: t(field), min: format.number(min), max: format.number(max) };
    return field === "rotation" ? t("rangeDegrees", values) : tValidation("range", values);
  };

  return (
    <details
      open
      data-testid="design-trim"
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
        {TRIM_SLOTS.map((slot) => {
          const offered = parts.filter((part) => part.category === slot);
          const part = offered.find((p) => p.id === chosen[slot]) ?? null;
          const label = tParts(`category.${slot}`);
          const noParts = (
            <>
              <p className="text-sm text-fg-dim">{t("none")}</p>
              <GuardedLink href={"/parts" as Route} className={LINK}>
                {t("addParts")}
              </GuardedLink>
            </>
          );
          // The Pickguard choice is offered without parts too, for "None".
          if (offered.length === 0 && slot === "rosette") {
            return (
              <div key={slot} data-slot={slot} className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-fg">{label}</p>
                {noParts}
              </div>
            );
          }
          const prepared = Boolean(part?.motif && part.photoUrl);
          return (
            <div key={slot} data-slot={slot} className="flex flex-col gap-2">
              <SelectField
                label={label}
                value={slot === "pickguard" && noPickguard ? NO_PICKGUARD : (part?.id ?? "")}
                onChange={(event) => onChange(slot, event.target.value || null)}
                hint={slot === "pickguard" && noPickguard ? t("noPickguardHint") : undefined}
              >
                <option value="">{t("default")}</option>
                {slot === "pickguard" ? (
                  <option value={NO_PICKGUARD}>{t("noPickguard")}</option>
                ) : null}
                {offered.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SelectField>
              {offered.length === 0 ? noParts : null}
              {part ? (
                <div className="flex flex-col gap-1.5" data-testid={`trim-${slot}`}>
                  {prepared ? (
                    <p className="text-sm text-fg-dim">{t("shown")}</p>
                  ) : (
                    <p className="text-sm text-danger-ink">{t("notPrepared")}</p>
                  )}
                  <GuardedLink href={`/parts/${part.id}` as Route} className={LINK}>
                    {prepared
                      ? t("openPart", { name: part.name })
                      : t("prepare", { name: part.name })}
                  </GuardedLink>
                </div>
              ) : null}
              {slot === "pickguard" && part && prepared ? (
                <fieldset className="flex flex-col gap-3" data-testid="pickguard-position">
                  <legend className="mb-2 text-sm font-semibold text-fg">{t("position")}</legend>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {POSITION_FIELDS.map((field) => {
                      const { min, max } = POSITION_LIMITS[field];
                      return (
                        <TextField
                          key={field}
                          label={t(field)}
                          hint={t(`${field}Hint`)}
                          unit={field === "rotation" ? "°" : "mm"}
                          mono
                          type="number"
                          inputMode="decimal"
                          min={min}
                          max={max}
                          step="any"
                          value={position[field]}
                          onChange={(event) => onPosition(field, event.target.value)}
                          error={invalid.has(field) ? rangeText(field) : undefined}
                        />
                      );
                    })}
                  </div>
                </fieldset>
              ) : null}
            </div>
          );
        })}
      </div>
    </details>
  );
}
