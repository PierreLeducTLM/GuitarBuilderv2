import { guitarModel, type Trim } from "./model.ts";
import { rosetteScale } from "./motif.ts";
import type { Design, Point } from "./types.ts";

/** The warnings about a design's rosette and pickguard (spec: design-trim, Trim Warnings). */
export type TrimWarning =
  | "pickguardPastEdge"
  | "pickguardOverSoundhole"
  | "pickguardOverRosette"
  | "rosetteInsideSoundhole";

/** How far, in mm, the rosette's inner edge may lie inside the sound hole. */
export const ROSETTE_TOLERANCE = 0.5;

/** Whether p is inside the closed polygon (even-odd rule). */
export function insidePolygon(p: Point, polygon: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i] as Point;
    const [xj, yj] = polygon[j] as Point;
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** The distance from p to the segment ab. */
function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length2 = dx * dx + dy * dy;
  const t =
    length2 > 0 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length2)) : 0;
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Whether the closed polygon reaches inside the circle of centre c and radius r. */
export function polygonMeetsCircle(polygon: readonly Point[], c: Point, r: number): boolean {
  if (polygon.length === 0) return false;
  if (insidePolygon(c, polygon)) return true;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i] as Point;
    const b = polygon[(i + 1) % polygon.length] as Point;
    if (segmentDistance(c, a, b) < r) return true;
  }
  return false;
}

/** The trim warnings that hold, in the spec's order. */
export function trimWarnings(design: Design, trim: Trim): TrimWarning[] {
  if (!trim.rosette && !trim.pickguard) return [];
  const model = guitarModel(design, trim);
  const { cx, cy, r } = model.soundhole;
  const found: TrimWarning[] = [];
  if (trim.pickguard && !trim.noPickguard) {
    const pickguard = model.pickguard;
    if (pickguard.some((p) => !insidePolygon(p, model.outline))) found.push("pickguardPastEdge");
    if (polygonMeetsCircle(pickguard, [cx, cy], r)) found.push("pickguardOverSoundhole");
    if (trim.rosette && polygonMeetsCircle(pickguard, [cx, cy], trim.rosette.diameter / 2)) {
      found.push("pickguardOverRosette");
    }
  }
  if (trim.rosette && trim.rosette.inner * rosetteScale(trim.rosette) < r - ROSETTE_TOLERANCE) {
    found.push("rosetteInsideSoundhole");
  }
  return found;
}
