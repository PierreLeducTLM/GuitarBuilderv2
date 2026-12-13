"use client";

import { type Design, type DesignWarning, type Point, plan } from "@gb/geometry";
import { cx } from "@gb/ui";
import { CircleAlert } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";
import { PLAN_COLORS, type PlanPart } from "./planColors";

export interface PlanDrawingProps {
  name: string;
  design: Design;
  warnings: readonly DesignWarning[];
  /** True while an input is invalid: the drawing is the last valid one. */
  stale: boolean;
  /** The id of the readouts that describe the drawing. */
  describedBy: string;
}

const points = (list: readonly Point[]) => list.map(([x, y]) => `${x},${y}`).join(" ");
const stroke = (part: PlanPart, warned = false) =>
  cx("fill-none", warned ? PLAN_COLORS.warning.className : PLAN_COLORS[part].className);

/** Which parts each warning tints. */
const TINTS: Record<DesignWarning, readonly PlanPart[]> = {
  bridgeAboveWaist: ["bridge"],
  bridgeNearTail: ["bridge"],
  fretboardOverSoundhole: ["fretboard", "soundhole"],
  soundholeReachesBridge: ["soundhole", "bridge"],
  saddleOffBridge: ["bridge", "saddle"],
};

/** guitar-design: Plan Drawing. The front view to scale, in mm, headstock at the top. */
export function PlanDrawing({ name, design, warnings, stale, describedBy }: PlanDrawingProps) {
  const t = useTranslations("designs");
  const format = useFormatter();
  const gridId = useId();
  const p = plan(design);
  const warned = (part: PlanPart) => warnings.some((w) => TINTS[w].includes(part));
  const [x, y, w, h] = p.viewBox;
  const label = (value: number) => format.number(value, { maximumFractionDigits: 1 });

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="sr-only">{t("plan.title")}</figcaption>
      <div className="relative rounded-2xl border border-line bg-panel p-2">
        <svg
          viewBox={`${x} ${y} ${w} ${h}`}
          role="img"
          aria-label={t("plan.label", { name })}
          aria-describedby={describedBy}
          className={cx("mx-auto block max-h-[75vh] w-full", stale && "opacity-50")}
          data-testid="design-plan"
        >
          <defs>
            <pattern id={gridId} width="50" height="50" patternUnits="userSpaceOnUse">
              <path d="M 50 0 L 0 0 0 50" className="fill-none stroke-grid" strokeWidth={1} />
            </pattern>
          </defs>
          <rect x={x} y={y} width={w} height={h} fill={`url(#${gridId})`} />
          <g strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round">
            <polygon
              points={points(p.headstock)}
              className={stroke("headstock")}
              vectorEffect="non-scaling-stroke"
              data-part="headstock"
            />
            <polygon
              points={points(p.fretboard)}
              className={stroke("fretboard", warned("fretboard"))}
              vectorEffect="non-scaling-stroke"
              data-part="fretboard"
            />
            <g className={stroke("frets")} strokeWidth={1}>
              {p.frets.map((fret) => (
                <line
                  key={fret.n}
                  x1={-fret.halfWidth}
                  x2={fret.halfWidth}
                  y1={fret.y}
                  y2={fret.y}
                  vectorEffect="non-scaling-stroke"
                  data-part="fret"
                />
              ))}
            </g>
            <line
              x1={p.nut.from[0]}
              y1={p.nut.from[1]}
              x2={p.nut.to[0]}
              y2={p.nut.to[1]}
              className={stroke("nut")}
              strokeWidth={3}
              vectorEffect="non-scaling-stroke"
              data-part="nut"
            />
            <path
              d={p.outline}
              className={stroke("outline")}
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
              data-part="outline"
            />
            <circle
              cx={p.soundhole.cx}
              cy={p.soundhole.cy}
              r={p.soundhole.r}
              className={stroke("soundhole", warned("soundhole"))}
              vectorEffect="non-scaling-stroke"
              data-part="soundhole"
            />
            {p.bridgeOutline ? (
              <polygon
                points={points(p.bridgeOutline)}
                className={stroke("bridge", warned("bridge"))}
                vectorEffect="non-scaling-stroke"
                data-part="bridge"
                data-shape={p.bridgeShape}
              />
            ) : (
              <rect
                x={p.bridge.x}
                y={p.bridge.y}
                width={p.bridge.width}
                height={p.bridge.height}
                rx={p.bridgeCorner}
                className={stroke("bridge", warned("bridge"))}
                vectorEffect="non-scaling-stroke"
                data-part="bridge"
                data-shape={p.bridgeShape}
              />
            )}
            {p.bridgeLines.map((ridge) => (
              <line
                key={ridge.from[0]}
                x1={ridge.from[0]}
                y1={ridge.from[1]}
                x2={ridge.to[0]}
                y2={ridge.to[1]}
                className={stroke("bridge", warned("bridge"))}
                vectorEffect="non-scaling-stroke"
                data-part="bridge-ridge"
              />
            ))}
            <line
              x1={p.saddle.from[0]}
              y1={p.saddle.from[1]}
              x2={p.saddle.to[0]}
              y2={p.saddle.to[1]}
              className={stroke("saddle", warned("saddle"))}
              strokeWidth={2.5}
              vectorEffect="non-scaling-stroke"
              data-part="saddle"
            />
            <line
              x1={p.centreline.from[0]}
              y1={p.centreline.from[1]}
              x2={p.centreline.to[0]}
              y2={p.centreline.to[1]}
              className={stroke("centreline")}
              strokeWidth={1}
              strokeDasharray="8 5"
              vectorEffect="non-scaling-stroke"
              data-part="centreline"
            />
          </g>
          <g className="font-mono" fontSize={14}>
            {p.dimensions.map((dimension) => (
              <g key={dimension.which} data-dimension={dimension.which}>
                <line
                  x1={dimension.line.from[0]}
                  y1={dimension.line.from[1]}
                  x2={dimension.line.to[0]}
                  y2={dimension.line.to[1]}
                  className={stroke("dimension")}
                  strokeWidth={1}
                  strokeDasharray={dimension.which === "bodyLength" ? undefined : "2 4"}
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={dimension.label[0]}
                  y={dimension.label[1]}
                  className={PLAN_COLORS.label.className}
                  textAnchor={dimension.which === "bodyLength" ? "middle" : "start"}
                  dominantBaseline="middle"
                  transform={
                    dimension.which === "bodyLength"
                      ? `rotate(-90 ${dimension.label[0]} ${dimension.label[1]})`
                      : undefined
                  }
                >
                  {label(dimension.value)}
                </text>
              </g>
            ))}
          </g>
        </svg>
        {stale ? (
          <p
            role="status"
            className="absolute inset-x-2 top-2 flex items-center gap-2 rounded-xl border border-danger-ink bg-danger-soft px-3 py-2 text-sm text-danger-ink"
          >
            <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
            {t("plan.invalid")}
          </p>
        ) : null}
      </div>
    </figure>
  );
}
