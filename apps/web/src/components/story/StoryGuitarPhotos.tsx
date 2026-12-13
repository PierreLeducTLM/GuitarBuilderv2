"use client";

import { buttonClasses, IconButton, Lightbox } from "@gb/ui";
import { ChevronLeft, ChevronRight, Rotate3d } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { ModelMessage } from "@/components/designs/ModelMessage";
import { supportsWebGL } from "@/lib/designs/model3d/support";
import type { StoryGuitar } from "@/lib/story/guitar";

/** The story's five views, in order (build-story-sharing: Story Guitar Photos). */
export const STORY_VIEWS = ["threeQuarter", "front", "back", "headstock", "playing"] as const;
type StoryView = (typeof STORY_VIEWS)[number];

/** The views shot landscape (4:3), the guitar lying as it is played; the others stand. */
const LANDSCAPE_VIEWS: readonly StoryView[] = ["playing"];

/** Renders the views; three.js loads only when the section is shown. */
export type ShootPhotos = (guitar: StoryGuitar) => Promise<string[]>;

const shootInBrowser: ShootPhotos = async (guitar) => {
  const { shootGuitar } = await import("@/lib/designs/model3d/shoot");
  return shootGuitar(guitar, STORY_VIEWS, LANDSCAPE_VIEWS);
};

type Photos =
  | { status: "preparing" }
  | { status: "unavailable" }
  | { status: "ready"; urls: readonly string[] };

export interface StoryGuitarPhotosProps {
  token: string;
  name: string;
  guitar: StoryGuitar;
  /** For tests: the renderer. */
  shoot?: ShootPhotos;
}

/**
 * build-story-sharing: Story Guitar Photos. Five views of the shared design rendered in
 * the visitor's browser, each opening full size, and the way to the Story 3D Viewer.
 */
export function StoryGuitarPhotos({
  token,
  name,
  guitar,
  shoot = shootInBrowser,
}: StoryGuitarPhotosProps) {
  const t = useTranslations("story.guitar");
  const tStory = useTranslations("story");
  const tViews = useTranslations("designs.view3d.presets");
  const titleId = useId();
  const [photos, setPhotos] = useState<Photos>({ status: "preparing" });
  const [viewing, setViewing] = useState<number | null>(null);

  useEffect(() => {
    if (!supportsWebGL()) {
      setPhotos({ status: "unavailable" });
      return;
    }
    let live = true;
    let made: readonly string[] = [];
    shoot(guitar).then(
      (urls) => {
        made = urls;
        if (live) setPhotos({ status: "ready", urls });
        else for (const url of urls) URL.revokeObjectURL(url);
      },
      () => {
        if (live) setPhotos({ status: "unavailable" });
      },
    );
    return () => {
      live = false;
      for (const url of made) URL.revokeObjectURL(url);
    };
  }, [guitar, shoot]);

  const label = (view: StoryView) => tViews(view);
  const count = STORY_VIEWS.length;
  const step = (offset: number) => setViewing((index) => ((index ?? 0) + offset + count) % count);
  const shown = photos.status === "ready" && viewing !== null ? photos.urls[viewing] : undefined;
  const shownView = viewing === null ? null : STORY_VIEWS[viewing];

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-2xl border border-line bg-panel p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="text-xl font-semibold text-fg">
          {t("title")}
        </h2>
        <Link
          href={`/story/${token}/guitar` as Route}
          className={buttonClasses({ variant: "secondary" })}
        >
          <Rotate3d aria-hidden="true" className="size-4" />
          {t("open")}
        </Link>
      </div>
      {photos.status === "unavailable" ? <ModelMessage messageKey="unavailable" /> : null}
      {photos.status === "preparing" ? (
        <p
          role="status"
          className="flex aspect-[5/2] items-center justify-center rounded-xl border border-line bg-inset text-sm text-fg-dim"
        >
          {t("preparing")}
        </p>
      ) : null}
      {photos.status === "ready" ? (
        <ul aria-label={t("photos")} className="grid grid-cols-2 gap-2 sm:grid-cols-6">
          {STORY_VIEWS.map((view, index) => (
            <li
              key={view}
              className={LANDSCAPE_VIEWS.includes(view) ? "@container col-span-2" : undefined}
              data-testid={`guitar-photo-${view}`}
            >
              <button
                type="button"
                onClick={() => setViewing(index)}
                aria-label={t("openPhoto", { view: label(view) })}
                className="flex w-full cursor-zoom-in flex-col overflow-hidden rounded-xl border border-line bg-inset focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {/* biome-ignore lint/performance/noImgElement: rendered in the browser as blob URLs */}
                <img
                  src={photos.urls[index]}
                  alt={t("alt", { name, view: label(view) })}
                  className={
                    LANDSCAPE_VIEWS.includes(view)
                      ? // On wide screens, as tall as a standing photo two cells (a gap and
                        // two borders) narrower: the captions line up.
                        "aspect-[4/3] w-full object-contain sm:aspect-auto sm:h-[calc((100cqw-0.75rem)*2/3)]"
                      : "aspect-[3/4] w-full object-contain"
                  }
                />
                <span className="border-t border-line px-2 py-1.5 text-center text-xs font-medium text-fg-dim">
                  {label(view)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {shown && shownView ? (
        <Lightbox
          open
          onOpenChange={(open) => !open && setViewing(null)}
          src={shown}
          alt={t("alt", { name, view: label(shownView) })}
          closeLabel={t("closeViewer")}
        >
          <IconButton
            label={tStory("previousPhoto")}
            variant="secondary"
            onClick={() => step(-1)}
            className="absolute top-1/2 left-3 -translate-y-1/2"
          >
            <ChevronLeft className="size-5" />
          </IconButton>
          <IconButton
            label={tStory("nextPhoto")}
            variant="secondary"
            onClick={() => step(1)}
            className="absolute top-1/2 right-3 -translate-y-1/2"
          >
            <ChevronRight className="size-5" />
          </IconButton>
          <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-panel px-3 py-1 font-mono text-sm text-fg">
            {tStory("photoPosition", { index: (viewing ?? 0) + 1, count })}
          </span>
        </Lightbox>
      ) : null}
    </section>
  );
}
