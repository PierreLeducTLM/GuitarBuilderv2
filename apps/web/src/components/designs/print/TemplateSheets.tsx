"use client";

import {
  type Box,
  CALIBRATION_LENGTH,
  markOnTile,
  PAPER_SIZES,
  type Paper,
  SHEET_MARGIN,
  type Tiling,
} from "@gb/geometry";
import { useTranslations } from "next-intl";
import type { CSSProperties, ReactNode } from "react";
import { viewBox } from "./TemplateDrawing";

/** Half the length of a registration cross's arms, mm. */
export const CROSS_ARM = 5;

/** The CSS name of the landscape page (design decision 1). */
export const LANDSCAPE_PAGE = "gb-landscape";

/**
 * One printed sheet: exactly the paper's size (1 mm short, so rounding never spills onto a
 * blank page), with the 10 mm margin as padding. Hidden on screen; see `PrintOutputs`.
 */
export function Sheet({
  sheet,
  orientation,
  children,
  label,
}: {
  sheet: { width: number; height: number };
  orientation: "portrait" | "landscape";
  children: ReactNode;
  label?: string;
}) {
  const style: CSSProperties = {
    width: `${sheet.width}mm`,
    height: `${sheet.height - 1}mm`,
    padding: `${SHEET_MARGIN}mm`,
    page: orientation === "landscape" ? LANDSCAPE_PAGE : undefined,
  };
  return (
    <section
      className="gb-sheet relative box-border overflow-hidden text-fg"
      style={style}
      aria-label={label}
      data-sheet={orientation}
    >
      {children}
    </section>
  );
}

function Cross({ at }: { at: readonly [number, number] }) {
  const [x, y] = at;
  return (
    <g data-part="registration">
      <line x1={x - CROSS_ARM} y1={y} x2={x + CROSS_ARM} y2={y} />
      <line x1={x} y1={y - CROSS_ARM} x2={x} y2={y + CROSS_ARM} />
      <circle cx={x} cy={y} r={CROSS_ARM / 2} />
    </g>
  );
}

/** The 100 mm bar, with a tick every 10 mm. */
function CalibrationBar() {
  const t = useTranslations("designs.print.sheet");
  const ticks = Array.from({ length: CALIBRATION_LENGTH / 10 + 1 }, (_, i) => i * 10);
  return (
    <figure className="flex flex-col gap-1">
      <svg
        width={`${CALIBRATION_LENGTH + 1}mm`}
        height="8mm"
        viewBox={`-0.5 0 ${CALIBRATION_LENGTH + 1} 8`}
        stroke="currentColor"
        strokeWidth={0.3}
        data-testid="calibration-bar"
        aria-hidden="true"
      >
        <line x1={0} y1={4} x2={CALIBRATION_LENGTH} y2={4} strokeWidth={0.6} />
        {ticks.map((x) => (
          <line key={x} x1={x} y1={x % 50 === 0 ? 0 : 2} x2={x} y2={x % 50 === 0 ? 8 : 6} />
        ))}
      </svg>
      <figcaption className="text-sm">
        <strong>{t("calibration")}</strong> {t("calibrationHint")}
      </figcaption>
    </figure>
  );
}

export interface TemplateSheetsProps {
  title: string;
  name: string;
  paper: Paper;
  tiling: Tiling;
  /** The template's drawing, in mm. */
  drawing: ReactNode;
}

interface TemplateSheetsOptions extends TemplateSheetsProps {
  /** Makes the sheets' keys unique among the sheets of other templates. */
  keyPrefix: string;
}

/**
 * design-outputs: Template Sheets. A first sheet (title, design, paper, page count, page
 * map, calibration bar and instructions), then one sheet per page at 1:1.
 */
export function templateSheets({
  keyPrefix,
  title,
  name,
  paper,
  tiling,
  drawing,
}: TemplateSheetsOptions) {
  return [
    <CoverSheet
      key={`${keyPrefix}-cover`}
      title={title}
      name={name}
      paper={paper}
      tiling={tiling}
      drawing={drawing}
    />,
    ...tiling.tiles.map((tile, index) => (
      <TileSheet
        key={`${keyPrefix}-${tile.label}`}
        title={title}
        name={name}
        tiling={tiling}
        index={index}
        drawing={drawing}
      />
    )),
  ];
}

function CoverSheet({ title, name, paper, tiling, drawing }: TemplateSheetsProps) {
  const t = useTranslations("designs.print");
  const first = tiling.tiles[0]?.area;
  const last = tiling.tiles.at(-1)?.area;
  if (!first || !last) return null;
  const all: Box = {
    x: first.x,
    y: first.y,
    width: last.x + last.width - first.x,
    height: last.y + last.height - first.y,
  };
  // The page labels are sized to the map, which is shown much smaller than 1:1.
  const labelSize = Math.max(all.width, all.height) / 18;
  return (
    <Sheet sheet={PAPER_SIZES[paper]} orientation="portrait" label={title}>
      <div className="flex h-full flex-col gap-4">
        <header className="flex flex-col gap-1">
          <h2 className="text-2xl font-semibold">{title}</h2>
          <p className="text-lg">{name}</p>
          <p className="text-sm">
            {t("sheet.paper", {
              paper: t(`papers.${paper}`),
              orientation: t(`orientation.${tiling.orientation}`),
            })}
          </p>
          <p className="text-sm font-semibold" data-testid="page-count">
            {t("pages", {
              count: tiling.tiles.length,
              columns: tiling.columns,
              rows: tiling.rows,
            })}
          </p>
        </header>
        <figure className="flex min-h-0 flex-1 flex-col gap-1">
          <figcaption className="text-sm font-semibold">{t("sheet.map")}</figcaption>
          <svg
            viewBox={viewBox(all)}
            className="h-full max-h-[150mm] w-full"
            preserveAspectRatio="xMidYMin meet"
            aria-hidden="true"
          >
            {/* The drawing's lines are scaled down with it; keep them visible. */}
            <g strokeWidth={Math.max(all.width, all.height) / 300}>{drawing}</g>
            {tiling.tiles.map((tile) => (
              <g key={tile.label}>
                <rect
                  x={tile.area.x}
                  y={tile.area.y}
                  width={tile.area.width}
                  height={tile.area.height}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={labelSize / 8}
                  strokeDasharray={`${labelSize / 2} ${labelSize / 4}`}
                />
                <text
                  x={tile.area.x + tile.area.width / 2}
                  y={tile.area.y + tile.area.height / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={labelSize}
                  fontWeight="bold"
                  fill="currentColor"
                >
                  {tile.label}
                </text>
              </g>
            ))}
          </svg>
        </figure>
        <CalibrationBar />
        <p className="text-sm">{t("instructions")}</p>
        {tiling.tiles.length > 1 ? <p className="text-sm">{t("sheet.assembly")}</p> : null}
      </div>
    </Sheet>
  );
}

function TileSheet({
  title,
  name,
  tiling,
  index,
  drawing,
}: Omit<TemplateSheetsProps, "paper"> & { index: number }) {
  const t = useTranslations("designs.print.sheet");
  const tile = tiling.tiles[index];
  if (!tile) return null;
  const { area } = tile;
  const total = tiling.tiles.length;
  return (
    <Sheet sheet={tiling.sheet} orientation={tiling.orientation} label={tile.label}>
      <svg
        width={`${area.width}mm`}
        height={`${area.height}mm`}
        viewBox={viewBox(area)}
        className="block"
        aria-hidden="true"
        data-tile={tile.label}
      >
        {drawing}
        <g fill="none" stroke="currentColor" strokeWidth={0.25}>
          {tiling.marks
            .filter((mark) => markOnTile(mark, tile, CROSS_ARM))
            .map((mark) => (
              <Cross key={`${mark[0]},${mark[1]}`} at={mark} />
            ))}
        </g>
      </svg>
      <p
        className="absolute bg-panel px-1 text-xs"
        style={{ left: `${SHEET_MARGIN}mm`, top: `${SHEET_MARGIN}mm` }}
        data-testid="tile-label"
      >
        <strong>{tile.label}</strong> · {t("label", { page: index + 1, total, title, name })}
      </p>
    </Sheet>
  );
}
