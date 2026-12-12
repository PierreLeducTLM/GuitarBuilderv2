"use client";

import { type Design, fretboard, roundHalfAway } from "@gb/geometry";
import { useFormatter, useTranslations } from "next-intl";

const one = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;
const two = { minimumFractionDigits: 2, maximumFractionDigits: 2 } as const;

/**
 * design-outputs: Printable Fret Table. The design's neck values, then every fret's
 * distance from the nut and from the previous fret, in mm with 2 decimals.
 */
export function FretSheetContent({ design, name }: { design: Design; name: string }) {
  const t = useTranslations("designs");
  const format = useFormatter();
  const mm = (value: number) =>
    t("print.values.mm", { value: format.number(roundHalfAway(value, 1), one) });
  const fret = (value: number) => format.number(roundHalfAway(value, 2), two);
  const values: [string, string][] = [
    [t("fields.scaleLength"), mm(design.scaleLength)],
    [t("fields.fretCount"), format.number(design.fretCount)],
    [t("fields.bodyJoinFret"), format.number(design.bodyJoinFret)],
    [t("fields.nutWidth"), mm(design.nutWidth)],
    [t("fields.fretboardWidth12"), mm(design.fretboardWidth12)],
    [
      t("print.values.compensation"),
      t("print.values.pair", {
        treble: format.number(roundHalfAway(design.compTreble, 1), one),
        bass: format.number(roundHalfAway(design.compBass, 1), one),
      }),
    ],
  ];
  return (
    <div className="flex flex-col gap-4" data-testid="fret-sheet">
      <header className="flex flex-col gap-1">
        <h2 className="text-xl font-semibold text-fg">{t("frets.title")}</h2>
        <p className="text-fg">
          {name} · {t(`guitarType.${design.guitarType}`)}
        </p>
      </header>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm print:grid-cols-2">
        {values.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 border-b border-line py-1">
            <dt className="text-fg-dim">{label}</dt>
            <dd className="font-mono font-bold whitespace-nowrap text-fg">{value}</dd>
          </div>
        ))}
      </dl>
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-line-strong text-left text-fg-dim">
            <th scope="col" className="py-1 pr-3 font-semibold">
              {t("frets.fret")}
            </th>
            <th scope="col" className="py-1 pr-3 text-right font-semibold">
              {t("frets.fromNut")}
            </th>
            <th scope="col" className="py-1 text-right font-semibold">
              {t("frets.fromPrevious")}
            </th>
          </tr>
        </thead>
        <tbody className="font-mono">
          {fretboard(design).frets.map((row) => (
            <tr key={row.n} className="border-b border-line">
              <th scope="row" className="py-1 pr-3 text-left font-normal text-fg-dim">
                {row.n}
              </th>
              <td className="py-1 pr-3 text-right text-fg">{fret(row.fromNut)}</td>
              <td className="py-1 text-right text-fg">{fret(row.fromPrevious)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
