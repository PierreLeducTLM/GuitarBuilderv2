"use client";

import {
  BRIDGE_OUTLINE_WIDTH,
  type BridgeTraceFailure,
  type BridgeTraceResult,
  type HeadstockTraceResult,
  LIMITS,
  outlinePolyline,
  outlineSpans,
  type Point,
  type TraceFailure,
  type TraceResult,
  traceBridge,
  traceHeadstock,
  traceSketch,
  withinLimit,
} from "@gb/geometry";
import { Button, buttonClasses, DialogFrame, TextField } from "@gb/ui";
import { ImageUp, TriangleAlert } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type KeyboardEvent, type MouseEvent, useEffect, useId, useRef, useState } from "react";
import { parseEntry } from "@/lib/designs/form";
import { loadPhoto, type Photo, planToPhoto } from "@/lib/designs/trace/photo";

export type TraceDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
} & (
  | {
      /** A body (sketch-tracing: Trace Action), the default. */
      target?: "body";
      /** The design's body length: the default scale of the trace. */
      bodyLength: number;
      onUse: (result: TraceResult) => void;
    }
  | {
      /** A headstock (sketch-tracing: Tracing a Headstock). */
      target: "headstock";
      /** The design's headstock length: the default scale of the trace. */
      headstockLength: number;
      onUse: (result: HeadstockTraceResult) => void;
    }
  | {
      /** A bridge (sketch-tracing: Tracing a Bridge). */
      target: "bridge";
      /** The design's bridge width: the default scale of the trace. */
      bridgeWidth: number;
      onUse: (result: BridgeTraceResult) => void;
    }
);

type Mark = "neck" | "tail";
type Marks = Readonly<Record<Mark, Point | null>>;
type Result = TraceResult | HeadstockTraceResult | BridgeTraceResult;
type Status =
  | { kind: "idle" }
  | { kind: "tracing" }
  | { kind: "done"; result: Result }
  | { kind: "failed"; reason: TraceFailure | BridgeTraceFailure; depth?: number };

const NO_MARKS: Marks = { neck: null, tail: null };
/** A gap above this many mm shows the warning (sketch-tracing: Trace Result). */
export const GAP_WARNING = 3;
const RESULT_FIELDS = [
  "bodyLength",
  "upperBoutWidth",
  "waistWidth",
  "lowerBoutWidth",
  "upperBoutPosition",
  "waistPosition",
  "lowerBoutPosition",
] as const;

/** The values a result shows, by field. */
function resultValues(
  result: Result,
): [
  (
    | (typeof RESULT_FIELDS)[number]
    | "headstockLength"
    | "headstockWidth"
    | "bridgeWidth"
    | "bridgeDepth"
  ),
  number,
][] {
  if ("body" in result) return RESULT_FIELDS.map((field) => [field, result.body[field]]);
  if ("kept" in result) {
    return [
      ["bridgeWidth", result.width],
      ["bridgeDepth", result.depth],
    ];
  }
  return [
    ["headstockLength", result.length],
    ["headstockWidth", result.width],
  ];
}

const polyline = (points: readonly Point[]) =>
  points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/**
 * sketch-tracing: the "Trace a Sketch" dialog, from choosing a photo to using the result,
 * and its headstock and bridge modes, "Trace a Headstock" and "Trace a Bridge".
 */
export function TraceDialog(props: TraceDialogProps) {
  const { open, onOpenChange } = props;
  const mode = props.target ?? "body";
  const part = mode === "body" ? null : mode;
  const defaultLength =
    props.target === "headstock"
      ? props.headstockLength
      : props.target === "bridge"
        ? props.bridgeWidth
        : props.bodyLength;
  const limit =
    mode === "headstock"
      ? LIMITS.headstockLength
      : mode === "bridge"
        ? BRIDGE_OUTLINE_WIDTH
        : LIMITS.bodyLength;
  const lengthField =
    mode === "headstock" ? "headstockLength" : mode === "bridge" ? "bridgeWidth" : "bodyLength";
  const t = useTranslations("designs");
  /** The headstock and bridge modes' own wording, where it differs. */
  const say = (
    key:
      | "title"
      | "description"
      | "hint"
      | "photo"
      | "markNeck"
      | "markTail"
      | "neck"
      | "tail"
      | "use"
      | "legendFitted",
  ) => (part ? t(`trace.${part}.${key}`) : t(`trace.${key}`));
  const tDialog = useTranslations("dialog");
  const format = useFormatter();
  const inputId = useId();
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [loading, setLoading] = useState(false);
  const [unreadable, setUnreadable] = useState(false);
  const [marks, setMarks] = useState<Marks>(NO_MARKS);
  const [length, setLength] = useState(String(defaultLength));
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const urlRef = useRef<string | null>(null);

  // A new opening starts afresh, at the design's current length.
  useEffect(() => {
    if (!open) return;
    setMarks(NO_MARKS);
    setStatus({ kind: "idle" });
    setLength(String(defaultLength));
  }, [open, defaultLength]);

  // The photo's URL lives as long as the photo is shown.
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const parsedLength = parseEntry(length);
  const lengthValid = withinLimit(parsedLength, limit);
  const mm = (value: number) => format.number(value, { maximumFractionDigits: 1 });
  const traced = status.kind === "done" ? status.result : null;

  async function choose(file: File | undefined) {
    if (!file) return;
    setLoading(true);
    setUnreadable(false);
    const loaded = await loadPhoto(file);
    setLoading(false);
    if (!loaded) {
      setUnreadable(true);
      return;
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = loaded.url;
    setPhoto(loaded);
    setMarks(NO_MARKS);
    setStatus({ kind: "idle" });
  }

  function place(point: Point) {
    if (marks.neck && marks.tail) return;
    setMarks((before) => (before.neck ? { ...before, tail: point } : { ...before, neck: point }));
    setStatus({ kind: "idle" });
  }

  function onPhotoClick(event: MouseEvent<HTMLDivElement>) {
    if (!photo || (event.target as HTMLElement).closest("button")) return;
    const box = event.currentTarget.getBoundingClientRect();
    place([
      ((event.clientX - box.left) / box.width) * photo.width,
      ((event.clientY - box.top) / box.height) * photo.height,
    ]);
  }

  /** Without a pointer: Enter or Space places the next mark at the middle of the photo. */
  function onPhotoKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!photo || event.target !== event.currentTarget) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    place([photo.width / 2, photo.height / 2]);
  }

  function onMarkKey(mark: Mark, event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 10 : 1;
    const moves: Record<string, Point> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    const at = marks[mark];
    if (!move || !at || !photo) return;
    event.preventDefault();
    setMarks((before) => ({
      ...before,
      [mark]: [
        Math.min(photo.width, Math.max(0, at[0] + move[0])),
        Math.min(photo.height, Math.max(0, at[1] + move[1])),
      ],
    }));
    setStatus({ kind: "idle" });
  }

  function startOver() {
    setMarks(NO_MARKS);
    setStatus({ kind: "idle" });
  }

  async function trace() {
    if (!photo || !marks.neck || !marks.tail || !lengthValid) return;
    setStatus({ kind: "tracing" });
    // Let "Tracing…" paint before the work, which runs on this thread.
    await new Promise((resolve) => setTimeout(resolve, 20));
    const result =
      mode === "headstock"
        ? traceHeadstock(photo.image, marks.neck, marks.tail, parsedLength)
        : mode === "bridge"
          ? traceBridge(photo.image, marks.neck, marks.tail, parsedLength)
          : traceSketch(photo.image, marks.neck, marks.tail, parsedLength);
    setStatus(
      result.ok
        ? { kind: "done", result }
        : {
            kind: "failed",
            reason: result.reason,
            depth: "depth" in result ? result.depth : undefined,
          },
    );
  }

  /** Why the trace failed, in the mode's own words. */
  function failureMessage(reason: TraceFailure | BridgeTraceFailure, depth?: number) {
    if (reason === "depth") return t("trace.bridge.failure.depth", { depth: mm(depth ?? 0) });
    if (reason === "noWaist" || !part) return t(`trace.failure.${reason}`);
    return t(`trace.${part}.failure.${reason}`);
  }

  const prompt = !marks.neck ? say("markNeck") : !marks.tail ? say("markTail") : t("trace.marked");

  function use() {
    if (!traced) return;
    if (props.target === "headstock") {
      if ("length" in traced) props.onUse(traced);
    } else if (props.target === "bridge") {
      if ("kept" in traced) props.onUse(traced);
    } else if ("body" in traced) {
      props.onUse(traced);
    }
  }

  // The trace and the fitted (or kept) outline over the photo, both sides.
  const overlay = (() => {
    if (!traced || !marks.neck || !marks.tail || !photo) return null;
    const scale =
      "body" in traced ? traced.body.bodyLength : "kept" in traced ? traced.axis : traced.length;
    const toPhoto = planToPhoto(marks.neck, marks.tail, scale);
    const both = (side: readonly Point[]) => [
      polyline(side.map(toPhoto)),
      polyline(side.map(([x, y]) => toPhoto([-x, y]))),
    ];
    if ("body" in traced) {
      const fitted = outlinePolyline(outlineSpans({ ...traced.body, curve: traced.curve }), 2);
      return { traced: both(traced.profile), fitted: both(fitted) };
    }
    if ("kept" in traced) return { traced: both(traced.points), fitted: both(traced.kept) };
    const kept = traced.outline.map(([x, u]): Point => [(x * traced.width) / 2, u * traced.length]);
    return { traced: both(traced.points), fitted: both(kept) };
  })();

  const canTrace =
    photo !== null &&
    marks.neck !== null &&
    marks.tail !== null &&
    lengthValid &&
    status.kind !== "tracing";

  return (
    <DialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={say("title")}
      description={say("description")}
      closeLabel={tDialog("close")}
      size="xl"
      dismissOnOutsideClick={false}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            {tDialog("cancel")}
          </Button>
          {traced ? (
            <Button type="button" onClick={use}>
              {say("use")}
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-4" data-testid="trace-dialog">
        <div className="flex flex-wrap items-center gap-3">
          <input
            id={inputId}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              void choose(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <label
            htmlFor={inputId}
            className={buttonClasses({ variant: photo ? "secondary" : "primary" })}
          >
            <ImageUp aria-hidden="true" className="size-4" />
            {photo ? t("trace.chooseAnother") : t("trace.choose")}
          </label>
          {loading ? (
            <p role="status" className="text-sm text-fg-dim">
              {t("trace.loading")}
            </p>
          ) : null}
        </div>
        {!photo ? <p className="text-sm text-fg-dim">{say("hint")}</p> : null}
        {unreadable ? (
          <p role="alert" className="text-sm text-danger-ink">
            {t("trace.unreadable")}
          </p>
        ) : null}

        {photo ? (
          <>
            <p aria-live="polite" className="text-sm font-medium text-fg">
              {prompt}
            </p>
            {/* biome-ignore lint/a11y/useSemanticElements: a photo to tap on, with keyboard support */}
            <div
              role="button"
              tabIndex={0}
              aria-label={say("photo")}
              data-testid="trace-photo"
              onClick={onPhotoClick}
              onKeyDown={onPhotoKey}
              className="relative mx-auto w-full max-w-[min(100%,calc((100dvh-22rem)*var(--ratio)))] cursor-crosshair touch-manipulation overflow-hidden rounded-xl border border-line focus-visible:outline-2 focus-visible:outline-focus"
              style={{ ["--ratio" as string]: String(photo.width / photo.height) }}
            >
              {/* biome-ignore lint/performance/noImgElement: a local object URL, not an optimisable asset */}
              <img
                src={photo.url}
                alt=""
                width={photo.width}
                height={photo.height}
                className="block h-auto w-full select-none"
                draggable={false}
              />
              <svg
                aria-hidden="true"
                viewBox={`0 0 ${photo.width} ${photo.height}`}
                className="pointer-events-none absolute inset-0 size-full"
              >
                {marks.neck && marks.tail ? (
                  <line
                    x1={marks.neck[0]}
                    y1={marks.neck[1]}
                    x2={marks.tail[0]}
                    y2={marks.tail[1]}
                    className="stroke-teal-ink"
                    strokeWidth={1.5}
                    strokeDasharray="6 4"
                    vectorEffect="non-scaling-stroke"
                  />
                ) : null}
                {overlay
                  ? (["traced", "fitted"] as const).flatMap((kind) =>
                      overlay[kind].map((points, side) => (
                        <g key={`${kind}-${side === 0 ? "a" : "b"}`} data-overlay={kind}>
                          <polyline
                            points={points}
                            fill="none"
                            className="stroke-panel"
                            strokeWidth={5}
                            vectorEffect="non-scaling-stroke"
                          />
                          <polyline
                            points={points}
                            fill="none"
                            className={kind === "traced" ? "stroke-amber-ink" : "stroke-teal-ink"}
                            strokeWidth={2}
                            strokeDasharray={kind === "fitted" ? "8 5" : undefined}
                            vectorEffect="non-scaling-stroke"
                          />
                        </g>
                      )),
                    )
                  : null}
              </svg>
              {(["neck", "tail"] as const).map((mark) => {
                const at = marks[mark];
                if (!at) return null;
                return (
                  <button
                    key={mark}
                    type="button"
                    aria-label={say(mark)}
                    data-mark={mark}
                    onKeyDown={(event) => onMarkKey(mark, event)}
                    className="absolute flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-ink bg-panel/70 font-mono text-xs font-bold text-fg focus-visible:outline-2 focus-visible:outline-focus"
                    style={{
                      left: `${(at[0] / photo.width) * 100}%`,
                      top: `${(at[1] / photo.height) * 100}%`,
                    }}
                  >
                    {mark === "neck" ? "1" : "2"}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <TextField
                label={t(`fields.${lengthField}`)}
                type="number"
                inputMode="decimal"
                unit="mm"
                value={length}
                fieldClassName="w-48"
                onChange={(event) => {
                  setLength(event.target.value);
                  setStatus({ kind: "idle" });
                }}
                error={
                  lengthValid
                    ? undefined
                    : t("validation.range", {
                        field: t(`fields.${lengthField}`),
                        min: format.number(limit.min),
                        max: format.number(limit.max),
                      })
                }
              />
              <Button type="button" onClick={() => void trace()} disabled={!canTrace}>
                {status.kind === "tracing" ? t("trace.tracing") : t("trace.trace")}
              </Button>
              {marks.neck ? (
                <Button type="button" variant="secondary" onClick={startOver}>
                  {t("trace.startOver")}
                </Button>
              ) : null}
            </div>
          </>
        ) : null}

        {status.kind === "failed" ? (
          <p role="alert" className="flex items-start gap-1.5 text-sm text-danger-ink">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {failureMessage(status.reason, status.depth)}
          </p>
        ) : null}

        {traced ? (
          <section
            aria-label={t("trace.result")}
            className="flex flex-col gap-3"
            data-testid="trace-result"
          >
            <h3 className="text-base font-semibold text-fg">{t("trace.result")}</h3>
            <ul className="flex flex-wrap gap-4 text-sm">
              <li className="flex items-center gap-2 text-fg-dim">
                <span aria-hidden="true" className="h-0.5 w-6 bg-amber-ink" />
                {t("trace.legendTraced")}
              </li>
              <li className="flex items-center gap-2 text-fg-dim">
                <span aria-hidden="true" className="h-0.5 w-6 bg-teal-ink" />
                {say("legendFitted")}
              </li>
            </ul>
            <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-1 text-sm sm:grid-cols-[auto_auto_auto_auto]">
              {resultValues(traced).map(([field, value]) => (
                <div key={field} className="contents">
                  <dt className="text-fg-dim">{t(`fields.${field}`)}</dt>
                  <dd className="font-mono text-fg">{t("trace.value", { value: mm(value) })}</dd>
                </div>
              ))}
            </dl>
            <p className="font-mono text-sm text-fg">{t("trace.gap", { gap: mm(traced.gap) })}</p>
            {traced.sides === "half" ? (
              <p className="text-sm text-fg-dim">{t("trace.half")}</p>
            ) : null}
            {traced.gap > GAP_WARNING ? (
              <p role="status" className="flex items-start gap-1.5 text-sm text-danger-ink">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {part
                  ? t(`trace.${part}.gapWarning`, { gap: mm(traced.gap) })
                  : t("trace.gapWarning", { gap: mm(traced.gap) })}
              </p>
            ) : null}
          </section>
        ) : null}
      </div>
    </DialogFrame>
  );
}
