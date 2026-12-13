"use client";

import {
  BODY_JOIN_FRETS,
  BODY_SHAPE_IDS,
  type BodyShapeId,
  BRIDGE_SHAPES,
  type BridgeShape,
  type DesignError,
  type DesignField,
  type DesignShape,
  HEADSTOCK_SHAPES,
  type HeadstockShape,
} from "@gb/geometry";
import { Button, SelectField, TextField } from "@gb/ui";
import { ChevronDown, ScanLine } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { FieldErrors, DesignInputs as Inputs } from "@/lib/designs/form";
import type { PartShapes } from "@/lib/designs/types";

/** The input groups and their fields (guitar-design: Body, Soundhole, Neck, Bridge, Headstock). */
export const INPUT_GROUPS = [
  {
    id: "body",
    fields: [
      "bodyLength",
      "upperBoutWidth",
      "waistWidth",
      "lowerBoutWidth",
      "upperBoutPosition",
      "waistPosition",
      "lowerBoutPosition",
      "depthNeck",
      "depthTail",
    ],
  },
  { id: "soundhole", fields: ["soundholeDiameter", "soundholePosition"] },
  {
    id: "neck",
    fields: ["scaleLength", "bodyJoinFret", "fretCount", "nutWidth", "fretboardWidth12"],
  },
  { id: "bridge", fields: ["compTreble", "compBass", "saddleSpacing"] },
  { id: "headstock", fields: ["headstockLength", "headstockWidth"] },
] as const satisfies readonly { id: string; fields: readonly DesignField[] }[];

export interface DesignInputsProps {
  inputs: Inputs;
  errors: FieldErrors;
  bodyShape: DesignShape;
  readOnly: boolean;
  onChange: (field: DesignField, value: string) => void;
  onShapeChange: (shape: BodyShapeId) => void;
  /** Opens the trace dialog (sketch-tracing: Trace Action); not offered when read-only. */
  onTrace?: () => void;
  /** The headstock and bridge shapes (guitar-design: Bridge and Headstock Inputs). */
  shapes: PartShapes;
  onHeadstockShapeChange: (shape: Exclude<HeadstockShape, "traced">) => void;
  onBridgeShapeChange: (shape: Exclude<BridgeShape, "traced">) => void;
  /** Opens the trace dialog for the headstock (sketch-tracing: Tracing a Headstock). */
  onTraceHeadstock?: () => void;
  /** Opens the trace dialog for the bridge (sketch-tracing: Tracing a Bridge). */
  onTraceBridge?: () => void;
  /** More inputs at the end of a group: the neck details (neck-details). */
  extras?: Partial<Record<(typeof INPUT_GROUPS)[number]["id"], ReactNode>>;
}

const WIDE = "sm:col-span-2 lg:col-span-1 xl:col-span-2";

/** The five input groups, each collapsible, with units, ranges and messages. */
export function DesignInputs({
  inputs,
  errors,
  bodyShape,
  readOnly,
  onChange,
  onShapeChange,
  onTrace,
  shapes,
  onHeadstockShapeChange,
  onBridgeShapeChange,
  onTraceHeadstock,
  onTraceBridge,
  extras,
}: DesignInputsProps) {
  const t = useTranslations("designs");
  const format = useFormatter();

  const message = (error: DesignError): string => {
    switch (error.code) {
      case "range":
      case "wholeNumber":
        return t(`validation.${error.code}`, {
          field: t(`fields.${error.field}`),
          min: format.number(error.min),
          max: format.number(error.max),
        });
      default:
        return t(`validation.${error.code}`);
    }
  };

  const field = (name: DesignField): ReactNode => {
    const shown = errors.messages[name];
    const error = shown ? shown.map(message).join(" ") : undefined;
    const invalid = errors.invalid.has(name) ? true : undefined;
    if (name === "bodyJoinFret") {
      return (
        <SelectField
          key={name}
          label={t(`fields.${name}`)}
          value={inputs[name]}
          disabled={readOnly}
          error={error}
          onChange={(event) => onChange(name, event.target.value)}
        >
          {BODY_JOIN_FRETS.map((fret) => (
            <option key={fret} value={String(fret)}>
              {fret}
            </option>
          ))}
        </SelectField>
      );
    }
    const whole = name === "fretCount";
    return (
      <TextField
        key={name}
        label={t(`fields.${name}`)}
        type="number"
        inputMode={whole ? "numeric" : "decimal"}
        step={whole ? 1 : 0.1}
        unit={whole ? undefined : "mm"}
        mono
        value={inputs[name]}
        readOnly={readOnly}
        error={error}
        aria-invalid={invalid}
        data-field={name}
        onChange={(event) => onChange(name, event.target.value)}
      />
    );
  };

  return (
    <div className="flex flex-col gap-3">
      {INPUT_GROUPS.map((group) => (
        <details
          key={group.id}
          open
          className="group rounded-2xl border border-line bg-panel [&_summary::-webkit-details-marker]:hidden"
        >
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 text-base font-semibold text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <h2>{t(`groups.${group.id}`)}</h2>
            <ChevronDown
              aria-hidden="true"
              className="size-5 text-fg-dim transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="grid gap-4 px-4 pt-1 pb-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {group.id === "body" ? (
              <SelectField
                label={t("fields.bodyShape")}
                value={bodyShape}
                disabled={readOnly}
                fieldClassName={WIDE}
                onChange={(event) => onShapeChange(event.target.value as BodyShapeId)}
              >
                {/* "Traced" is listed only while the design is traced (sketch-tracing). */}
                {(bodyShape === "traced"
                  ? [...BODY_SHAPE_IDS, "traced" as const]
                  : BODY_SHAPE_IDS
                ).map((shape) => (
                  <option key={shape} value={shape} disabled={shape === "traced"}>
                    {t(`shape.${shape}`)}
                  </option>
                ))}
              </SelectField>
            ) : null}
            {group.id === "body" && onTrace && !readOnly ? (
              <Button
                type="button"
                variant="secondary"
                className={`w-fit ${WIDE}`}
                onClick={onTrace}
              >
                <ScanLine aria-hidden="true" className="size-4" />
                {t("trace.open")}
              </Button>
            ) : null}
            {group.id === "bridge" ? (
              <SelectField
                label={t("fields.bridgeShape")}
                value={shapes.bridgeShape}
                disabled={readOnly}
                fieldClassName={WIDE}
                onChange={(event) =>
                  onBridgeShapeChange(event.target.value as Exclude<BridgeShape, "traced">)
                }
              >
                {/* "Traced" is listed only while the bridge is traced (traced-bridge). */}
                {BRIDGE_SHAPES.filter(
                  (shape) => shape !== "traced" || shapes.bridgeShape === "traced",
                ).map((shape) => (
                  <option key={shape} value={shape} disabled={shape === "traced"}>
                    {t(`bridgeShape.${shape}`)}
                  </option>
                ))}
              </SelectField>
            ) : null}
            {group.id === "bridge" && shapes.bridgeShape === "traced" && shapes.bridgeOutline ? (
              <p className={`text-sm text-fg-dim ${WIDE}`} data-testid="traced-bridge-size">
                {t("tracedBridge", {
                  width: format.number(shapes.bridgeOutline.width, { maximumFractionDigits: 1 }),
                  depth: format.number(shapes.bridgeOutline.depth, { maximumFractionDigits: 1 }),
                })}
              </p>
            ) : null}
            {group.id === "bridge" && onTraceBridge && !readOnly ? (
              <Button
                type="button"
                variant="secondary"
                className={`w-fit ${WIDE}`}
                onClick={onTraceBridge}
              >
                <ScanLine aria-hidden="true" className="size-4" />
                {t("trace.bridge.open")}
              </Button>
            ) : null}
            {group.id === "headstock" ? (
              <SelectField
                label={t("fields.headstockShape")}
                value={shapes.headstockShape}
                disabled={readOnly}
                fieldClassName={WIDE}
                onChange={(event) =>
                  onHeadstockShapeChange(event.target.value as Exclude<HeadstockShape, "traced">)
                }
              >
                {/* "Traced" is listed only while the headstock is traced. */}
                {HEADSTOCK_SHAPES.filter(
                  (shape) => shape !== "traced" || shapes.headstockShape === "traced",
                ).map((shape) => (
                  <option key={shape} value={shape} disabled={shape === "traced"}>
                    {t(`headstockShape.${shape}`)}
                  </option>
                ))}
              </SelectField>
            ) : null}
            {group.id === "headstock" && onTraceHeadstock && !readOnly ? (
              <Button
                type="button"
                variant="secondary"
                className={`w-fit ${WIDE}`}
                onClick={onTraceHeadstock}
              >
                <ScanLine aria-hidden="true" className="size-4" />
                {t("trace.headstock.open")}
              </Button>
            ) : null}
            {group.fields.map(field)}
            {extras?.[group.id] ?? null}
            {group.id === "body" ? (
              <p className={`text-sm text-fg-dim ${WIDE}`}>
                {t("hints.positions")} {t("hints.depths")}
              </p>
            ) : null}
          </div>
        </details>
      ))}
    </div>
  );
}
