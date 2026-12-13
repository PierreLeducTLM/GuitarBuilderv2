"use client";

import { TraceMark } from "@gb/ui";
import { ArrowLeft } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { ModelView } from "@/components/designs/ModelView";
import type { StoryGuitar } from "@/lib/story/guitar";

export interface StoryGuitarViewerProps {
  token: string;
  name: string;
  guitar: StoryGuitar;
}

/**
 * build-story-sharing: Story 3D Viewer. The shared guitar in the designer's 3D viewer,
 * with its preset views, reset, reflection lines and full screen, and nothing else of the
 * design or of the app.
 */
export function StoryGuitarViewer({ token, name, guitar }: StoryGuitarViewerProps) {
  const t = useTranslations("story");
  const describedId = useId();
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-4 px-4 py-6 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex items-center gap-2 font-mono text-xs tracking-widest text-amber-ink uppercase">
            <TraceMark size={20} />
            {t("title")}
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
            {t("guitar.viewerTitle", { name })}
          </h1>
        </div>
        <Link
          href={`/story/${token}` as Route}
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-amber-ink underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t("guitar.back")}
        </Link>
      </header>
      <main className="flex flex-col gap-3">
        <p id={describedId} className="text-sm text-fg-dim">
          {t("guitar.described")}
        </p>
        <ModelView
          name={name}
          design={guitar.design}
          stale={false}
          woods={guitar.woods}
          trim={guitar.trim}
          describedBy={describedId}
        />
      </main>
    </div>
  );
}
