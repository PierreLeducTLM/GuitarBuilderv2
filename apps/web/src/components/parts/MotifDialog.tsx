"use client";

import {
  type Motif,
  NECK_SIDES,
  type NeckSide,
  OUTLINE_POINTS,
  PICKGUARD_LENGTH,
  type Point,
  ROSETTE_DIAMETER,
  smoothOutline,
  type TrimSlot,
  withinLimit,
} from "@gb/geometry";
import { Button, DialogFrame, SelectField, TextField } from "@gb/ui";
import { TriangleAlert } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { type KeyboardEvent, type MouseEvent, useEffect, useState } from "react";
import { parseEntry } from "@/lib/designs/form";
import {
  keyboardOutlinePoint,
  keyboardRosetteMark,
  NO_ROSETTE_MARKS,
  nextRosetteMark,
  nudge,
  pickguardMotif,
  type RosetteMarks,
  rosetteMarksOf,
  rosetteMotif,
  rosetteRadii,
} from "@/lib/parts/motif";
import type { PartPhoto } from "@/lib/parts/types";

export interface MotifDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The part's category: a rosette or a pickguard. */
  kind: TrimSlot;
  /** The part's photos, in order, with their signed links. */
  photos: readonly PartPhoto[];
  /** The marks already stored, if any. */
  motif: Motif | null;
  /** Stores the marks; resolves false on failure. */
  onSave: (motif: Motif) => Promise<boolean>;
  /** Clears the marks; resolves false on failure. */
  onRemove: () => Promise<boolean>;
}

const ROSETTE_MARKS = ["centre", "inner", "outer"] as const;

/** Where the "Neck" tag sits on the photo, for each neck side. */
const NECK_TAG: Record<NeckSide, string> = {
  top: "top-2 left-1/2 -translate-x-1/2",
  right: "right-2 top-1/2 -translate-y-1/2",
  bottom: "bottom-2 left-1/2 -translate-x-1/2",
  left: "left-2 top-1/2 -translate-y-1/2",
};

const svgPoints = (points: readonly Point[]) =>
  points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/**
 * design-trim: Preparing a Rosette Photo and Preparing a Pickguard Photo. The owner marks
 * one of the part's photos; the marks are kept in the photo's own pixels.
 */
export function MotifDialog({
  open,
  onOpenChange,
  kind,
  photos,
  motif,
  onSave,
  onRemove,
}: MotifDialogProps) {
  const t = useTranslations("parts.motif");
  const tDialog = useTranslations("dialog");
  const format = useFormatter();
  const usable = photos.filter((photo) => photo.url);
  const names = photos.map((photo) => photo.name);
  const initialPhoto =
    (motif && usable.some((photo) => photo.name === motif.photo) ? motif.photo : null) ??
    usable[0]?.name ??
    null;

  const [photoName, setPhotoName] = useState<string | null>(initialPhoto);
  const [size, setSize] = useState<Point | null>(null);
  const [marks, setMarks] = useState<RosetteMarks>(NO_ROSETTE_MARKS);
  const [points, setPoints] = useState<Point[]>([]);
  const [entry, setEntry] = useState("");
  const [neck, setNeck] = useState<NeckSide>(motif?.neck ?? "top");
  const [busy, setBusy] = useState<null | "save" | "remove">(null);
  const [failed, setFailed] = useState(false);

  // A new opening starts from the stored marks, or afresh on the cover.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only on opening
  useEffect(() => {
    if (!open) return;
    setPhotoName(initialPhoto);
    setSize(null);
    setMarks(NO_ROSETTE_MARKS);
    setPoints([]);
    setFailed(false);
    setNeck(motif?.neck ?? "top");
    setEntry(motif ? String(motif.kind === "rosette" ? motif.diameter : motif.length) : "");
  }, [open]);

  const photo = usable.find((p) => p.name === photoName) ?? null;
  const limit = kind === "rosette" ? ROSETTE_DIAMETER : PICKGUARD_LENGTH;
  const parsed = parseEntry(entry);
  const entryValid = withinLimit(parsed, limit);
  const value = entryValid ? Number(parsed) : null;
  const mm = (v: number) => format.number(v, { maximumFractionDigits: 1 });

  /** The photo has loaded: its size, and the stored marks when they were made on it. */
  function loaded(width: number, height: number) {
    setSize([width, height]);
    if (!motif || motif.photo !== photoName) return;
    const sx = width / motif.size[0];
    const sy = height / motif.size[1];
    const scale = ([x, y]: Point): Point => [x * sx, y * sy];
    if (motif.kind === "rosette") {
      const stored = rosetteMarksOf(motif);
      setMarks({
        centre: stored.centre && scale(stored.centre),
        inner: stored.inner && scale(stored.inner),
        outer: stored.outer && scale(stored.outer),
      });
    } else {
      setPoints(motif.outline.map(scale));
    }
  }

  function choosePhoto(name: string) {
    if (name === photoName) return;
    setPhotoName(name);
    setSize(null);
    setMarks(NO_ROSETTE_MARKS);
    setPoints([]);
  }

  function place(point: Point) {
    if (kind === "rosette") {
      const next = nextRosetteMark(marks);
      if (next) setMarks((before) => ({ ...before, [next]: point }));
    } else if (points.length < OUTLINE_POINTS.max) {
      setPoints((before) => [...before, point]);
    }
  }

  function onPhotoClick(event: MouseEvent<HTMLDivElement>) {
    if (!size || (event.target as HTMLElement).closest("button")) return;
    const box = event.currentTarget.getBoundingClientRect();
    place([
      ((event.clientX - box.left) / box.width) * size[0],
      ((event.clientY - box.top) / box.height) * size[1],
    ]);
  }

  /** Without a pointer: Enter or Space places the next mark, to be moved with the arrows. */
  function onPhotoKey(event: KeyboardEvent<HTMLDivElement>) {
    if (!size || event.target !== event.currentTarget) return;
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    place(
      kind === "rosette"
        ? keyboardRosetteMark(marks, size)
        : keyboardOutlinePoint(points.length, size),
    );
  }

  function onRosetteMarkKey(mark: keyof RosetteMarks, event: KeyboardEvent<HTMLButtonElement>) {
    const at = marks[mark];
    if (!at || !size) return;
    const moved = nudge(at, event.key, event.shiftKey, size);
    if (!moved) return;
    event.preventDefault();
    setMarks((before) => ({ ...before, [mark]: moved }));
  }

  function onPointKey(index: number, event: KeyboardEvent<HTMLButtonElement>) {
    const at = points[index];
    if (!at || !size) return;
    const moved = nudge(at, event.key, event.shiftKey, size);
    if (!moved) return;
    event.preventDefault();
    setPoints((before) => before.map((p, i) => (i === index ? moved : p)));
  }

  const built: Motif | null =
    photo && size
      ? kind === "rosette"
        ? rosetteMotif(photo.name, names, size, marks, value, neck)
        : pickguardMotif(photo.name, names, size, points, value, neck)
      : null;

  const radii = rosetteRadii(marks);
  const complete = kind === "rosette" ? radii !== null : points.length >= OUTLINE_POINTS.min;
  const badMarks = complete && value !== null && !built;

  const prompt = (() => {
    if (kind === "pickguard") {
      return points.length < OUTLINE_POINTS.min ? t("pickguard.prompt") : t("pickguard.entry");
    }
    const next = nextRosetteMark(marks);
    return next ? t(`rosette.mark.${next}`) : t("rosette.entry");
  })();

  async function save() {
    if (!built || busy) return;
    setBusy("save");
    setFailed(false);
    const ok = await onSave(built);
    setBusy(null);
    if (ok) onOpenChange(false);
    else setFailed(true);
  }

  async function remove() {
    if (busy) return;
    setBusy("remove");
    setFailed(false);
    const ok = await onRemove();
    setBusy(null);
    if (ok) onOpenChange(false);
    else setFailed(true);
  }

  const markButton =
    "absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-ink bg-panel/70 font-mono font-bold text-fg focus-visible:outline-2 focus-visible:outline-focus";

  return (
    <DialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={t("title")}
      description={t(`${kind}.description`)}
      closeLabel={tDialog("close")}
      size="xl"
      dismissOnOutsideClick={false}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            {tDialog("cancel")}
          </Button>
          {motif ? (
            <Button
              type="button"
              variant="secondary"
              disabled={busy !== null}
              onClick={() => void remove()}
            >
              {busy === "remove" ? t("removing") : t("remove")}
            </Button>
          ) : null}
          <Button type="button" disabled={!built || busy !== null} onClick={() => void save()}>
            {busy === "save" ? t("saving") : t("save")}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4" data-testid="motif-dialog">
        {usable.length > 1 ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold text-fg-dim">{t("photo")}</legend>
            <div className="flex flex-wrap gap-2">
              {photos.map((p, index) =>
                p.url ? (
                  <button
                    key={p.name}
                    type="button"
                    aria-pressed={p.name === photoName}
                    aria-label={t("photoNumber", { index: index + 1 })}
                    onClick={() => choosePhoto(p.name)}
                    className="size-16 overflow-hidden rounded-lg border-2 border-line aria-pressed:border-amber-ink focus-visible:outline-2 focus-visible:outline-focus"
                  >
                    {/* biome-ignore lint/performance/noImgElement: signed links to private storage */}
                    <img src={p.url} alt="" className="size-full object-cover" />
                  </button>
                ) : null,
              )}
            </div>
          </fieldset>
        ) : null}

        {photo ? (
          <>
            <p className="text-sm text-fg-dim">{t("straight")}</p>
            <SelectField
              label={t("neck.label")}
              hint={t("neck.hint")}
              value={neck}
              onChange={(event) => setNeck(event.target.value as NeckSide)}
            >
              {NECK_SIDES.map((side) => (
                <option key={side} value={side}>
                  {t(`neck.side.${side}`)}
                </option>
              ))}
            </SelectField>
            <p aria-live="polite" className="text-sm font-medium text-fg">
              {prompt}
            </p>
            {/* biome-ignore lint/a11y/useSemanticElements: a photo to tap on, with keyboard support */}
            <div
              role="button"
              tabIndex={0}
              aria-label={t(`${kind}.photoLabel`)}
              data-testid="motif-photo"
              onClick={onPhotoClick}
              onKeyDown={onPhotoKey}
              className="relative mx-auto w-full max-w-[min(100%,calc((100dvh-24rem)*var(--ratio)))] cursor-crosshair touch-manipulation overflow-hidden rounded-xl border border-line focus-visible:outline-2 focus-visible:outline-focus"
              style={{ ["--ratio" as string]: String(size ? size[0] / size[1] : 1) }}
            >
              {/* biome-ignore lint/performance/noImgElement: signed links to private storage */}
              <img
                key={photo.name}
                src={photo.url ?? undefined}
                alt=""
                className="block h-auto w-full select-none"
                draggable={false}
                onLoad={(event) =>
                  loaded(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)
                }
              />
              {size ? (
                <svg
                  aria-hidden="true"
                  viewBox={`0 0 ${size[0]} ${size[1]}`}
                  className="pointer-events-none absolute inset-0 size-full"
                >
                  {kind === "rosette" && marks.centre
                    ? (["inner", "outer"] as const).map((edge) => {
                        const at = marks[edge];
                        if (!at || !marks.centre) return null;
                        const r = Math.hypot(at[0] - marks.centre[0], at[1] - marks.centre[1]);
                        return (
                          <g key={edge} data-overlay={edge}>
                            <circle
                              cx={marks.centre[0]}
                              cy={marks.centre[1]}
                              r={r}
                              fill="none"
                              className="stroke-panel"
                              strokeWidth={5}
                              vectorEffect="non-scaling-stroke"
                            />
                            <circle
                              cx={marks.centre[0]}
                              cy={marks.centre[1]}
                              r={r}
                              fill="none"
                              className={edge === "inner" ? "stroke-teal-ink" : "stroke-amber-ink"}
                              strokeWidth={2}
                              vectorEffect="non-scaling-stroke"
                            />
                          </g>
                        );
                      })
                    : null}
                  {kind === "pickguard" && points.length >= 2 ? (
                    <g data-overlay="outline">
                      <polygon
                        points={svgPoints(
                          points.length >= OUTLINE_POINTS.min ? smoothOutline(points) : points,
                        )}
                        fill="none"
                        className="stroke-panel"
                        strokeWidth={5}
                        vectorEffect="non-scaling-stroke"
                      />
                      <polygon
                        points={svgPoints(
                          points.length >= OUTLINE_POINTS.min ? smoothOutline(points) : points,
                        )}
                        fill="none"
                        className="stroke-amber-ink"
                        strokeWidth={2}
                        vectorEffect="non-scaling-stroke"
                      />
                    </g>
                  ) : null}
                </svg>
              ) : null}
              {size ? (
                <span
                  aria-hidden="true"
                  data-testid="motif-neck"
                  className={`pointer-events-none absolute rounded-md bg-panel/80 px-2 py-0.5 font-mono text-xs font-bold text-fg ${NECK_TAG[neck]}`}
                >
                  {t("neck.tag")}
                </span>
              ) : null}
              {size && kind === "rosette"
                ? ROSETTE_MARKS.map((mark, index) => {
                    const at = marks[mark];
                    if (!at) return null;
                    return (
                      <button
                        key={mark}
                        type="button"
                        aria-label={t(`rosette.label.${mark}`)}
                        data-mark={mark}
                        onKeyDown={(event) => onRosetteMarkKey(mark, event)}
                        className={`${markButton} size-7 text-xs`}
                        style={{
                          left: `${(at[0] / size[0]) * 100}%`,
                          top: `${(at[1] / size[1]) * 100}%`,
                        }}
                      >
                        {index + 1}
                      </button>
                    );
                  })
                : null}
              {size && kind === "pickguard"
                ? points.map((at, index) => (
                    <button
                      // biome-ignore lint/suspicious/noArrayIndexKey: points are kept in click order
                      key={index}
                      type="button"
                      aria-label={t("pickguard.point", { index: index + 1 })}
                      data-mark="point"
                      onKeyDown={(event) => onPointKey(index, event)}
                      className={`${markButton} size-4`}
                      style={{
                        left: `${(at[0] / size[0]) * 100}%`,
                        top: `${(at[1] / size[1]) * 100}%`,
                      }}
                    />
                  ))
                : null}
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <TextField
                label={t(`${kind}.field`)}
                type="number"
                inputMode="decimal"
                unit="mm"
                mono
                value={entry}
                fieldClassName="w-48"
                onChange={(event) => setEntry(event.target.value)}
                error={
                  entry.trim() === "" || entryValid
                    ? undefined
                    : t("range", {
                        field: t(`${kind}.field`),
                        min: format.number(limit.min),
                        max: format.number(limit.max),
                      })
                }
              />
              {kind === "pickguard" ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={points.length === 0}
                  onClick={() => setPoints((before) => before.slice(0, -1))}
                >
                  {t("pickguard.undo")}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="secondary"
                disabled={kind === "rosette" ? !marks.centre : points.length === 0}
                onClick={() => {
                  setMarks(NO_ROSETTE_MARKS);
                  setPoints([]);
                }}
              >
                {t("startOver")}
              </Button>
            </div>

            {kind === "pickguard" ? (
              <p className="font-mono text-sm text-fg" data-testid="motif-count">
                {t("pickguard.count", { count: points.length })}
              </p>
            ) : null}
            {kind === "rosette" && radii && value !== null && radii.outer > 0 ? (
              <p className="font-mono text-sm text-fg" data-testid="motif-inner">
                {t("rosette.inner", { value: mm((value * radii.inner) / radii.outer) })}
              </p>
            ) : null}
            {badMarks ? (
              <p role="alert" className="flex items-start gap-1.5 text-sm text-danger-ink">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                {t(`${kind}.bad`)}
              </p>
            ) : null}
          </>
        ) : (
          <p className="text-sm text-fg-dim">{t("noPhoto")}</p>
        )}

        {failed ? (
          <p role="alert" className="text-sm text-danger-ink">
            {t("failed")}
          </p>
        ) : null}
      </div>
    </DialogFrame>
  );
}
