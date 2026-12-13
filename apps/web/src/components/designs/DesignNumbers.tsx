"use client";

import {
  type Design,
  type DesignWarning,
  fretboard,
  readouts,
  roundHalfAway,
  type TrimWarning,
} from "@gb/geometry";
import { Panel } from "@gb/ui";
import { TriangleAlert } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

const one = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;
const two = { minimumFractionDigits: 2, maximumFractionDigits: 2 } as const;

/** guitar-design: Derived Readouts. Lengths in mm and the area in cm², with 1 decimal. */
export function DesignReadouts({ design, id }: { design: Design; id: string }) {
  const t = useTranslations("designs.numbers");
  const format = useFormatter();
  const r = readouts(design);
  const mm = (value: number) => format.number(roundHalfAway(value, 1), one);
  const toLower = roundHalfAway(r.saddleToLowerBout, 1);
  const rows: [string, string][] = [
    [t("saddleFromNeckEnd"), t("mm", { value: mm(r.saddleFromNeckEnd) })],
    [t("saddleFromTail"), t("mm", { value: mm(r.saddleFromTail) })],
    [
      t("saddleToLowerBout"),
      toLower >= 0
        ? t("above", { value: format.number(toLower, one) })
        : t("below", { value: format.number(-toLower, one) }),
    ],
    [t("outlineArea"), t("cm2", { value: mm(r.outlineArea) })],
    [t("sideLength"), t("mm", { value: mm(r.sideLength) })],
    [t("overallLength"), t("mm", { value: mm(r.overallLength) })],
    [t("fretboardToSoundhole"), t("mm", { value: mm(r.fretboardToSoundhole) })],
  ];
  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3">
      <h2 id={`${id}-title`} className="text-lg font-semibold text-fg">
        {t("title")}
      </h2>
      <dl id={id} className="grid gap-x-4 gap-y-2 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
        {rows.map(([label, value]) => (
          // A length or area stays on one line; the sentence of "Saddle to lower bout" wraps.
          <div
            key={label}
            className="flex items-baseline justify-between gap-3 border-b border-line pb-2"
          >
            <dt className="text-sm text-fg-dim">{label}</dt>
            <dd
              className={`text-right font-mono font-bold text-fg ${label === t("saddleToLowerBout") ? "" : "whitespace-nowrap"}`}
              data-readout
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** guitar-design: Design Warnings. Nothing is shown while no warning holds. */
export function DesignWarnings({
  warnings,
}: {
  warnings: readonly (DesignWarning | TrimWarning)[];
}) {
  const t = useTranslations("designs.warnings");
  if (warnings.length === 0) return null;
  return (
    <Panel
      role="status"
      aria-label={t("title")}
      className="flex flex-col gap-2 border-danger-ink bg-danger-soft text-danger-ink"
    >
      <ul className="flex flex-col gap-1.5">
        {warnings.map((warning) => (
          <li key={warning} className="flex items-start gap-2">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>{t(warning)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** guitar-design: Fret Positions. Every fret with its distance from the nut and the previous fret. */
export function FretTable({ design }: { design: Design }) {
  const t = useTranslations("designs.frets");
  const format = useFormatter();
  const mm = (value: number) => format.number(roundHalfAway(value, 2), two);
  return (
    <section className="flex flex-col gap-3">
      <table className="w-full border-collapse text-sm">
        <caption className="mb-3 text-left text-lg font-semibold text-fg">{t("title")}</caption>
        <thead>
          <tr className="border-b border-line-strong text-left text-fg-dim">
            <th scope="col" className="py-2 pr-3 font-semibold">
              {t("fret")}
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">
              {t("fromNut")}
            </th>
            <th scope="col" className="py-2 text-right font-semibold">
              {t("fromPrevious")}
            </th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {fretboard(design).frets.map((fret) => (
            <tr key={fret.n} className="border-b border-line">
              <th scope="row" className="py-1.5 pr-3 text-left font-normal text-fg-dim">
                {fret.n}
              </th>
              <td className="py-1.5 pr-3 text-right text-fg">{mm(fret.fromNut)}</td>
              <td className="py-1.5 text-right text-fg">{mm(fret.fromPrevious)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
