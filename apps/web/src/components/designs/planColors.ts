import type { ColorRole } from "@gb/ui/tokens";

/**
 * The colour token of each part of the plan drawing (design decision 7). Every stroke
 * and label is checked against the drawing's ground in both themes: labels at the text
 * level (4.5:1), strokes at the graphics level (3:1). The graticule is decorative.
 */
export const PLAN_GROUND: ColorRole = "panel";

export const PLAN_COLORS = {
  outline: { role: "amberInk", kind: "stroke", className: "stroke-amber-ink" },
  soundhole: { role: "fg", kind: "stroke", className: "stroke-fg" },
  fretboard: { role: "fgDim", kind: "stroke", className: "stroke-fg-dim" },
  frets: { role: "fgDim", kind: "stroke", className: "stroke-fg-dim" },
  nut: { role: "fg", kind: "stroke", className: "stroke-fg" },
  headstock: { role: "fgDim", kind: "stroke", className: "stroke-fg-dim" },
  bridge: { role: "fg", kind: "stroke", className: "stroke-fg" },
  saddle: { role: "tealInk", kind: "stroke", className: "stroke-teal-ink" },
  centreline: { role: "tealInk", kind: "stroke", className: "stroke-teal-ink" },
  dimension: { role: "fgDim", kind: "stroke", className: "stroke-fg-dim" },
  label: { role: "fg", kind: "text", className: "fill-fg" },
  warning: { role: "dangerInk", kind: "stroke", className: "stroke-danger-ink" },
} as const satisfies Record<
  string,
  { role: ColorRole; kind: "stroke" | "text"; className: string }
>;

export type PlanPart = keyof typeof PLAN_COLORS;
