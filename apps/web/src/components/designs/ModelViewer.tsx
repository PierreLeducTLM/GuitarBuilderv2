"use client";

import type { Design } from "@gb/geometry";
import { Button, cx, Switch } from "@gb/ui";
import { RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { createFinish, type Finish } from "@/lib/designs/model3d/finish";
import { createStage, type Stage } from "@/lib/designs/model3d/stage";
import { supportsWebGL } from "@/lib/designs/model3d/support";
import { DEFAULT_VIEW, VIEW_PRESETS, type ViewPreset } from "@/lib/designs/model3d/views";
import {
  createWoodMaterials,
  type ModelTrim,
  NO_MODEL_TRIM,
  type WoodChoices,
  type WoodMaterials,
} from "@/lib/designs/model3d/woods";
import { ModelMessage, STAGE_CLASSES } from "./ModelMessage";

export interface ModelViewerProps {
  name: string;
  design: Design;
  /** The woods chosen for the design's slots (design-woods). */
  woods?: WoodChoices;
  /** The rosette and pickguard from parts' photos (design-trim). */
  trim?: ModelTrim;
  describedBy: string;
}

const NO_WOODS: WoodChoices = {};

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

const reducedMotion = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * guitar-3d-view: the WebGL viewer (design decisions 3 to 6). It owns the stage and the
 * finish, rebuilds the guitar on every valid design with the camera kept, and renders
 * on demand. Loaded with `React.lazy` only when the 3D view is chosen.
 */
export function ModelViewer({
  name,
  design,
  woods = NO_WOODS,
  trim = NO_MODEL_TRIM,
  describedBy,
}: ModelViewerProps) {
  const t = useTranslations("designs.view3d");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Stage | null>(null);
  const designRef = useRef(design);
  designRef.current = design;
  const woodsRef = useRef(woods);
  woodsRef.current = woods;
  const trimRef = useRef(trim);
  trimRef.current = trim;
  /** The design the stage last built, so a render with the same design builds nothing. */
  const builtRef = useRef<Design | null>(null);
  const [supported] = useState(supportsWebGL);
  const [lost, setLost] = useState(false);
  const [preset, setPreset] = useState<ViewPreset | null>(DEFAULT_VIEW);
  const [reflection, setReflection] = useState(false);
  const reflectionRef = useRef(reflection);
  reflectionRef.current = reflection;

  // The stage and the finish live as long as the viewer.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!supported || !canvas) return;
    let finish: Finish | null = null;
    let woodMaterials: WoodMaterials | null = null;
    let stage: Stage | null = null;
    try {
      finish = createFinish();
      woodMaterials = createWoodMaterials();
      stage = createStage(canvas, {
        finish,
        woods: woodMaterials,
        reducedMotion: reducedMotion(),
      });
    } catch {
      finish?.dispose();
      woodMaterials?.dispose();
      setLost(true);
      return;
    }
    stageRef.current = stage;
    stage.setWoods(woodsRef.current);
    stage.setTrim(trimRef.current);
    stage.setDesign(designRef.current);
    builtRef.current = designRef.current;
    stage.setReflection(reflectionRef.current);
    const frame = frameRef.current;
    const resize = () => {
      if (frame) stage?.resize(frame.clientWidth, frame.clientHeight);
    };
    resize();
    stage.setView(DEFAULT_VIEW, true);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
    if (frame) observer?.observe(frame);
    // A drag or a zoom leaves the preset.
    const leavePreset = () => setPreset(null);
    stage.controls.addEventListener("start", leavePreset);
    // Mobile browsers drop the context of a background tab; three.js restores it.
    const onLost = (event: Event) => {
      event.preventDefault();
      setLost(true);
    };
    const onRestored = () => {
      setLost(false);
      stage?.setDesign(designRef.current);
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);
    return () => {
      observer?.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      stage?.controls.removeEventListener("start", leavePreset);
      stage?.dispose();
      finish?.dispose();
      woodMaterials?.dispose();
      stageRef.current = null;
      builtRef.current = null;
    };
  }, [supported]);

  // Every valid design rebuilds the model; the camera stays where it is.
  useEffect(() => {
    if (!stageRef.current || builtRef.current === design) return;
    stageRef.current.setDesign(design);
    builtRef.current = design;
  }, [design]);

  // A changed choice of woods repaints the model; the geometry and the camera stay.
  useEffect(() => {
    stageRef.current?.setWoods(woods);
  }, [woods]);

  // A changed rosette or pickguard rebuilds the model; the camera stays.
  const shownTrim = useRef(trim);
  useEffect(() => {
    if (shownTrim.current === trim) return;
    shownTrim.current = trim;
    stageRef.current?.setTrim(trim);
  }, [trim]);

  if (!supported) return <ModelMessage messageKey="unavailable" />;

  function choose(next: ViewPreset) {
    setPreset(next);
    stageRef.current?.setView(next);
  }

  function toggleReflection(on: boolean) {
    setReflection(on);
    stageRef.current?.setReflection(on);
  }

  function onKeyDown(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    setPreset(null);
    stageRef.current?.orbit(step[0], step[1]);
  }

  return (
    <div className="flex flex-col gap-3">
      <div ref={frameRef} className={STAGE_CLASSES}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={t("label", { name })}
          aria-describedby={describedBy}
          tabIndex={0}
          onKeyDown={onKeyDown}
          className="block size-full touch-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
          data-testid="design-model"
        />
        {lost ? (
          <div className="absolute inset-0 flex items-center justify-center bg-inset p-6">
            <p className="max-w-sm text-center text-sm text-fg-dim">{t("unavailable")}</p>
          </div>
        ) : null}
      </div>
      <p className="text-sm text-fg-dim">{t("hint")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <fieldset className="m-0 flex min-w-0 flex-wrap gap-1 rounded-xl border border-line bg-panel p-1">
          <legend className="sr-only">{t("views")}</legend>
          {VIEW_PRESETS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={preset === id}
              onClick={() => choose(id)}
              className={cx(
                "min-h-11 min-w-11 rounded-lg px-3 text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus",
                preset === id
                  ? "bg-selected font-bold text-fg"
                  : "font-medium text-fg-dim hover:bg-raised hover:text-fg",
              )}
            >
              {t(`presets.${id}`)}
            </button>
          ))}
        </fieldset>
        <Button
          variant="secondary"
          icon={<RotateCcw aria-hidden="true" className="size-4" />}
          onClick={() => choose(DEFAULT_VIEW)}
        >
          {t("reset")}
        </Button>
        <Switch
          label={t("reflection")}
          checked={reflection}
          onCheckedChange={toggleReflection}
          className="min-h-11"
        />
      </div>
    </div>
  );
}
