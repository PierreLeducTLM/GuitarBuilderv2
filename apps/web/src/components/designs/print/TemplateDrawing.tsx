"use client";

import type { BodyTemplate, Box, NeckTemplate, Point, Segment } from "@gb/geometry";
import { useFormatter, useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";

/**
 * design-outputs: Body Template and Neck Template. One drawing unit is one millimetre;
 * every line and label is in `currentColor`, so the colour comes from the element that
 * holds the SVG (the ink colour on screen, black on paper and in a downloaded file).
 */

/** Line widths and text size, mm. */
const LINE = 0.3;
const OUTLINE = 0.5;
const NUT = 0.6;
const DASH = "4 2";
const TEXT = 3.5;

const points = (list: readonly Point[]) => list.map(([x, y]) => `${x},${y}`).join(" ");

function Line({
  segment,
  width = LINE,
  dashed = false,
  part,
}: {
  segment: Segment;
  width?: number;
  dashed?: boolean;
  part?: string;
}) {
  return (
    <line
      x1={segment.from[0]}
      y1={segment.from[1]}
      x2={segment.to[0]}
      y2={segment.to[1]}
      strokeWidth={width}
      strokeDasharray={dashed ? DASH : undefined}
      data-part={part}
    />
  );
}

function Label({
  x,
  y,
  anchor = "start",
  rotate,
  children,
}: {
  x: number;
  y: number;
  anchor?: "start" | "end" | "middle";
  rotate?: number;
  children: ReactNode;
}) {
  return (
    <text
      x={rotate === undefined ? x : 0}
      y={rotate === undefined ? y : 0}
      transform={rotate === undefined ? undefined : `translate(${x} ${y}) rotate(${rotate})`}
      textAnchor={anchor}
      fontSize={TEXT}
      fill="currentColor"
      stroke="none"
    >
      {children}
    </text>
  );
}

/** The body: outline, centreline, soundhole, bridge, saddle, fretboard end and widths. */
export function BodyDrawing({ template }: { template: BodyTemplate }) {
  const t = useTranslations("designs.print.labels");
  const format = useFormatter();
  const clipId = useId();
  const { box } = template;
  const mm = (value: number) =>
    format.number(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const bridge = template.bridge;
  const saddleEnd = template.saddle.to;
  return (
    <g fill="none" stroke="currentColor" strokeLinejoin="round" data-template-drawing="body">
      {template.half ? (
        <defs>
          <clipPath id={clipId}>
            <rect x={0} y={box.y} width={box.x + box.width} height={box.height} />
          </clipPath>
        </defs>
      ) : null}
      <g clipPath={template.half ? `url(#${clipId})` : undefined}>
        <path d={template.outline} strokeWidth={OUTLINE} data-part="outline" />
        <Line segment={template.centreline} dashed part="centreline" />
        <circle
          cx={template.soundhole.cx}
          cy={template.soundhole.cy}
          r={template.soundhole.r}
          strokeWidth={LINE}
          data-part="soundhole"
        />
        <polygon
          points={points(template.fretboard)}
          strokeWidth={LINE}
          strokeDasharray={DASH}
          data-part="fretboard"
        />
        {template.bridgeOutline ? (
          <polygon points={points(template.bridgeOutline)} strokeWidth={LINE} data-part="bridge" />
        ) : (
          <rect
            x={bridge.x}
            y={bridge.y}
            width={bridge.width}
            height={bridge.height}
            rx={template.bridgeCorner}
            strokeWidth={LINE}
            data-part="bridge"
          />
        )}
        {template.bridgeLines.map((line) => (
          <Line key={`${line.from[0]}`} segment={line} part="bridge-ridge" />
        ))}
        <Line segment={template.saddle} width={NUT} part="saddle" />
        {template.stations.map((station) => (
          <Line key={station.which} segment={station.line} dashed part="station" />
        ))}
      </g>
      {template.stations.map((station) => (
        <Label
          key={station.which}
          x={(template.half ? 0 : station.line.from[0]) + 4}
          y={station.line.from[1] - 1.5}
        >
          {t(station.which, { value: mm(station.value) })}
        </Label>
      ))}
      <Label x={saddleEnd[0] + 2} y={saddleEnd[1] + 1.2}>
        {t("saddle")}
      </Label>
      {/* Along the centreline, on the treble side, reading downwards. */}
      <Label x={1.2} y={template.centreline.to[1] - 90} rotate={90}>
        {template.half ? t("flip") : t("centreline")}
      </Label>
    </g>
  );
}

/** The neck: fretboard, nut, numbered frets, headstock, centreline and the body's edge. */
export function NeckDrawing({ template }: { template: NeckTemplate }) {
  const t = useTranslations("designs.print.labels");
  const format = useFormatter();
  return (
    <g fill="none" stroke="currentColor" strokeLinejoin="round" data-template-drawing="neck">
      <polygon points={points(template.headstock)} strokeWidth={OUTLINE} data-part="headstock" />
      <polygon points={points(template.fretboard)} strokeWidth={OUTLINE} data-part="fretboard" />
      <Line segment={template.nut} width={NUT} part="nut" />
      {template.frets.map((fret) => (
        <Line key={fret.n} segment={fret.line} part="fret" />
      ))}
      <Line segment={template.centreline} dashed part="centreline" />
      <Line segment={template.neckEnd} dashed part="neck-end" />
      {template.frets.map((fret) => (
        <Label key={fret.n} x={fret.line.from[0] - 2} y={fret.line.from[1] + 1.2} anchor="end">
          {format.number(fret.n)}
        </Label>
      ))}
      <Label x={template.neckEnd.to[0] + 2} y={template.neckEnd.to[1] + 1.2}>
        {t("body")}
      </Label>
    </g>
  );
}

/** A box as a viewBox attribute. */
export const viewBox = (box: Box) => `${box.x} ${box.y} ${box.width} ${box.height}`;
