"use client";

import { cx } from "@gb/ui";
import { useTranslations } from "next-intl";

/** The stage the model is drawn on; the messages take its place and size. */
export const STAGE_CLASSES =
  "relative h-[60vh] min-h-[360px] w-full overflow-hidden rounded-2xl border border-line bg-inset lg:h-[75vh]";

export function ModelMessage({
  messageKey,
}: {
  messageKey: "loading" | "unavailable" | "classical";
}) {
  const t = useTranslations("designs.view3d");
  return (
    <div
      className={cx(STAGE_CLASSES, "flex items-center justify-center p-6")}
      role={messageKey === "loading" ? "status" : undefined}
      data-testid={`model-${messageKey}`}
    >
      <p className="max-w-sm text-center text-sm text-fg-dim">{t(messageKey)}</p>
    </div>
  );
}
