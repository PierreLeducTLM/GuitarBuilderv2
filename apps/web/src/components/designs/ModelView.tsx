"use client";

import type { Design } from "@gb/geometry";
import { CircleAlert } from "lucide-react";
import { useTranslations } from "next-intl";
import { lazy, Suspense, useEffect, useState } from "react";
import type { ModelTrim, WoodChoices } from "@/lib/designs/model3d/woods";
import { ModelMessage } from "./ModelMessage";

/**
 * The viewer and three.js load only when the 3D view is chosen (design decision 3).
 * `React.lazy` behind a mounted check does what `next/dynamic` with `ssr: false` does,
 * without adding Next's loader to the designer's first load.
 */
const ModelViewer = lazy(() => import("./ModelViewer").then((m) => ({ default: m.ModelViewer })));

export interface ModelViewProps {
  name: string;
  /** The last valid design; the model keeps it while an input is invalid. */
  design: Design;
  /** True while an input is invalid. */
  stale: boolean;
  /** The woods chosen for the design's slots (design-woods). */
  woods?: WoodChoices;
  /** The rosette and pickguard from parts' photos (design-trim). */
  trim?: ModelTrim;
  /** The id of the readouts that describe the model. */
  describedBy: string;
}

/** guitar-3d-view: the 3D view in the designer, or why it cannot be shown. */
export function ModelView({ name, design, stale, woods, trim, describedBy }: ModelViewProps) {
  const t = useTranslations("designs.view3d");
  // WebGL exists only in the browser: the viewer starts after the first client render.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (design.guitarType !== "steel_string") return <ModelMessage messageKey="classical" />;
  const loading = <ModelMessage messageKey="loading" />;
  return (
    <div className="relative">
      {mounted ? (
        <Suspense fallback={loading}>
          <ModelViewer
            name={name}
            design={design}
            woods={woods}
            trim={trim}
            describedBy={describedBy}
          />
        </Suspense>
      ) : (
        loading
      )}
      {stale ? (
        <p
          role="status"
          className="absolute inset-x-2 top-2 flex items-center gap-2 rounded-xl border border-danger-ink bg-danger-soft px-3 py-2 text-sm text-danger-ink"
        >
          <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
          {t("invalid")}
        </p>
      ) : null}
    </div>
  );
}
