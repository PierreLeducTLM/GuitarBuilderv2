"use client";

import { SegmentedControl } from "@gb/ui";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

export type DesignView = "plan" | "3d";

/**
 * guitar-3d-view: Plan and 3D Switch. The view lives in `?view=3d`. It is written with
 * `history.replaceState`, which the App Router keeps in step with `useSearchParams`: no
 * history entry, no server round trip, and the design's state is left alone.
 */
export function useDesignView(): [DesignView, (view: DesignView) => void] {
  const pathname = usePathname();
  const params = useSearchParams();
  const fromAddress: DesignView = params.get("view") === "3d" ? "3d" : "plan";
  // Local state answers the click at once; the address follows, and wins when it changes.
  const [view, setLocal] = useState<DesignView>(fromAddress);
  useEffect(() => setLocal(fromAddress), [fromAddress]);
  const setView = (next: DesignView) => {
    if (next === view) return;
    setLocal(next);
    const query = new URLSearchParams(params.toString());
    if (next === "3d") query.set("view", "3d");
    else query.delete("view");
    const search = query.toString();
    window.history.replaceState(
      window.history.state,
      "",
      `${pathname}${search ? `?${search}` : ""}`,
    );
  };
  return [view, setView];
}

export function ViewSwitch({
  value,
  onChange,
}: {
  value: DesignView;
  onChange: (view: DesignView) => void;
}) {
  const t = useTranslations("designs.view");
  return (
    <SegmentedControl
      label={t("label")}
      value={value}
      onChange={onChange}
      options={[
        { value: "plan", label: t("plan") },
        { value: "3d", label: t("model") },
      ]}
      className="self-start"
    />
  );
}
