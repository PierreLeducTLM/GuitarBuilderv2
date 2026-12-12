"use client";

import {
  type Box,
  bodyTemplate,
  type Design,
  neckTemplate,
  PAPER_SIZES,
  type Paper,
  type Tiling,
  tileSheets,
} from "@gb/geometry";
import { Button, Panel, SegmentedControl } from "@gb/ui";
import { Download, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { PageBar } from "@/components/shell/PageBar";
import type { StoredDesign } from "@/lib/designs/types";
import { fullSizeSvg, saveFile, svgFileName } from "./download";
import { FretSheetContent } from "./FretSheet";
import { initialPaper, rememberPaper } from "./paper";
import { BodyDrawing, NeckDrawing, viewBox } from "./TemplateDrawing";
import { LANDSCAPE_PAGE, Sheet, templateSheets } from "./TemplateSheets";

type Output = "fretTable" | "bodyTemplate" | "neckTemplate";
const OUTPUTS: readonly Output[] = ["fretTable", "bodyTemplate", "neckTemplate"];

/** The design the outputs draw: the stored values, type, curve and shapes. */
export function storedToDesign(design: StoredDesign): Design {
  return {
    ...design.values,
    guitarType: design.guitarType,
    curve: design.curve,
    ...design.shapes,
  };
}

/**
 * The page's print rules: the paper's size with no margin (each sheet pads itself),
 * a named landscape page, and a page break before every sheet but the first.
 */
function pageRules(paper: Paper): string {
  const { width, height } = PAPER_SIZES[paper];
  return [
    `@page { size: ${width}mm ${height}mm; margin: 0; }`,
    `@page ${LANDSCAPE_PAGE} { size: ${height}mm ${width}mm; margin: 0; }`,
    "@media print { .gb-sheet + .gb-sheet { break-before: page; } }",
  ].join("\n");
}

/**
 * design-outputs: Print Page. On screen: the options, the fret table and a preview of each
 * template. In print: only the sheets of the checked outputs.
 */
export function PrintOutputs({ design }: { design: StoredDesign }) {
  const t = useTranslations("designs.print");
  const outputsId = useId();
  const [paper, setPaper] = useState<Paper>("a4");
  useEffect(() => setPaper(initialPaper()), []);
  const [half, setHalf] = useState(false);
  const [included, setIncluded] = useState<ReadonlySet<Output>>(() => new Set(OUTPUTS));

  const shape = useMemo(() => storedToDesign(design), [design]);
  const body = useMemo(() => bodyTemplate(shape, { half }), [shape, half]);
  const neck = useMemo(() => neckTemplate(shape), [shape]);
  const bodyTiling = useMemo(() => tileSheets(body.box, paper), [body, paper]);
  const neckTiling = useMemo(() => tileSheets(neck.box, paper), [neck, paper]);

  const choosePaper = (next: Paper) => {
    setPaper(next);
    rememberPaper(next);
  };
  const toggle = (output: Output, on: boolean) =>
    setIncluded((current) => {
      const next = new Set(current);
      if (on) next.add(output);
      else next.delete(output);
      return next;
    });

  const sheets: ReactNode[] = [];
  if (included.has("fretTable")) {
    sheets.push(
      <Sheet key="frets" sheet={PAPER_SIZES[paper]} orientation="portrait">
        <FretSheetContent design={shape} name={design.name} />
      </Sheet>,
    );
  }
  if (included.has("bodyTemplate")) {
    sheets.push(
      ...templateSheets({
        title: t("bodyTemplate"),
        name: design.name,
        paper,
        tiling: bodyTiling,
        drawing: <BodyDrawing template={body} />,
        keyPrefix: "body",
      }),
    );
  }
  if (included.has("neckTemplate")) {
    sheets.push(
      ...templateSheets({
        title: t("neckTemplate"),
        name: design.name,
        paper,
        tiling: neckTiling,
        drawing: <NeckDrawing template={neck} />,
        keyPrefix: "neck",
      }),
    );
  }

  return (
    <>
      <style>{pageRules(paper)}</style>
      <div className="flex flex-col gap-6 print:hidden" data-testid="print-screen">
        <PageBar
          title={t("title")}
          back={{ href: `/designs/${design.id}`, label: design.name }}
          actions={
            <Button
              icon={<Printer className="size-4" />}
              disabled={included.size === 0}
              onClick={() => window.print()}
            >
              {t("print")}
            </Button>
          }
        >
          <p className="text-fg-dim">{design.name}</p>
        </PageBar>

        <Panel className="flex flex-col gap-5">
          <h2 className="sr-only">{t("options")}</h2>
          <div className="flex flex-wrap items-start gap-x-8 gap-y-5">
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-fg">{t("paper")}</span>
              <SegmentedControl
                label={t("paper")}
                value={paper}
                onChange={choosePaper}
                options={[
                  { value: "a4", label: t("papers.a4") },
                  { value: "letter", label: t("papers.letter") },
                ]}
              />
            </div>
            <fieldset className="flex flex-col gap-1" aria-labelledby={outputsId}>
              <legend id={outputsId} className="mb-1 text-sm font-semibold text-fg">
                {t("outputs")}
              </legend>
              {OUTPUTS.map((output) => (
                <label
                  key={output}
                  className="flex min-h-11 cursor-pointer items-center gap-3 text-[0.9375rem] text-fg"
                >
                  <input
                    type="checkbox"
                    checked={included.has(output)}
                    onChange={(event) => toggle(output, event.target.checked)}
                    className="size-5 shrink-0 accent-amber"
                  />
                  {t(output)}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-fg">{t("bodyHalf")}</span>
              <SegmentedControl
                label={t("bodyHalf")}
                value={half ? "half" : "whole"}
                onChange={(value) => setHalf(value === "half")}
                options={[
                  { value: "whole", label: t("whole") },
                  { value: "half", label: t("half") },
                ]}
              />
            </div>
          </div>
          <p className="rounded-xl border border-line bg-inset px-4 py-3 text-sm text-fg">
            {t("instructions")}
          </p>
        </Panel>

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel className="lg:row-span-2">
            <FretSheetContent design={shape} name={design.name} />
          </Panel>
          <TemplatePreview
            kind="body"
            title={t("bodyTemplate")}
            name={design.name}
            box={body.box}
            tiling={bodyTiling}
            paper={paper}
          >
            <BodyDrawing template={body} />
          </TemplatePreview>
          <TemplatePreview
            kind="neck"
            title={t("neckTemplate")}
            name={design.name}
            box={neck.box}
            tiling={neckTiling}
            paper={paper}
          >
            <NeckDrawing template={neck} />
          </TemplatePreview>
        </div>
      </div>
      {/* The printed sheets; hidden from assistive technology, which reads the screen. */}
      <div className="hidden print:block" aria-hidden="true" data-testid="print-sheets">
        {sheets}
      </div>
    </>
  );
}

function TemplatePreview({
  kind,
  title,
  name,
  box,
  tiling,
  paper,
  children,
}: {
  kind: "body" | "neck";
  title: string;
  name: string;
  box: Box;
  tiling: Tiling;
  paper: Paper;
  children: ReactNode;
}) {
  const t = useTranslations("designs.print");
  const svg = useRef<SVGSVGElement>(null);
  const titleId = useId();
  const pages = t("pages", {
    count: tiling.tiles.length,
    columns: tiling.columns,
    rows: tiling.rows,
  });
  const download = () => {
    if (!svg.current) return;
    saveFile(fullSizeSvg(svg.current, box), svgFileName(name, kind), "image/svg+xml");
  };
  return (
    <Panel className="flex flex-col gap-3" aria-labelledby={titleId} role="region">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id={titleId} className="text-lg font-semibold text-fg">
            {title}
          </h2>
          <p className="text-sm text-fg-dim" data-testid={`${kind}-pages`}>
            {t("summary", {
              pages,
              paper: t(`papers.${paper}`),
              orientation: t(`orientation.${tiling.orientation}`),
            })}
          </p>
        </div>
        <Button variant="secondary" icon={<Download className="size-4" />} onClick={download}>
          {t("download")}
        </Button>
      </div>
      <svg
        ref={svg}
        viewBox={viewBox(box)}
        role="img"
        aria-label={t("preview", {
          title,
          name,
          width: Math.round(box.width),
          height: Math.round(box.height),
        })}
        className="mx-auto block max-h-[70vh] w-full text-fg"
        data-testid={`${kind}-template`}
      >
        {children}
      </svg>
    </Panel>
  );
}
