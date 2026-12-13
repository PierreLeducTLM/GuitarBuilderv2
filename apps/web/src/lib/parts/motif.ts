import {
  type Motif,
  type NeckSide,
  OUTLINE_POINTS,
  type PickguardMotif,
  type Point,
  type RosetteMotif,
  readMotif,
  type TrimSlot,
} from "@gb/geometry";

/**
 * The marks of the "Prepare for the 3D model" dialog (design-trim: Preparing a Rosette
 * Photo, Preparing a Pickguard Photo), in the photo's pixels.
 */
export interface RosetteMarks {
  centre: Point | null;
  inner: Point | null;
  outer: Point | null;
}

export const NO_ROSETTE_MARKS: RosetteMarks = { centre: null, inner: null, outer: null };

/** The next rosette mark to place, or null when all three are placed. */
export function nextRosetteMark(marks: RosetteMarks): keyof RosetteMarks | null {
  if (!marks.centre) return "centre";
  if (!marks.inner) return "inner";
  if (!marks.outer) return "outer";
  return null;
}

const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Marks are stored to a tenth of a pixel. */
const tenth = (v: number) => Math.round(v * 10) / 10;

/** The rosette's inner and outer radii in pixels, once its marks are placed. */
export function rosetteRadii(marks: RosetteMarks): { inner: number; outer: number } | null {
  if (!marks.centre || !marks.inner || !marks.outer) return null;
  return {
    inner: tenth(distance(marks.centre, marks.inner)),
    outer: tenth(distance(marks.centre, marks.outer)),
  };
}

/** The rosette marks of a stored motif, the edges placed to the right of the centre. */
export function rosetteMarksOf(motif: RosetteMotif): RosetteMarks {
  const [cx, cy] = motif.centre;
  return { centre: [cx, cy], inner: [cx + motif.inner, cy], outer: [cx + motif.outer, cy] };
}

/**
 * Where Enter places the next mark without a pointer: the rosette's centre in the middle
 * of the photo, its edges a tenth and a fifth of the photo's shorter side to the right.
 */
export function keyboardRosetteMark(marks: RosetteMarks, size: Point): Point {
  const [w, h] = size;
  const centre = marks.centre ?? [w / 2, h / 2];
  const side = Math.min(w, h);
  if (!marks.centre) return centre;
  const reach = marks.inner ? side / 5 : side / 10;
  return [Math.min(w, centre[0] + reach), centre[1]];
}

/**
 * Where Enter places the next pickguard point without a pointer: around a circle in the
 * middle of the photo, an eighth of a turn apart, to be moved with the arrow keys.
 */
export function keyboardOutlinePoint(count: number, size: Point): Point {
  const [w, h] = size;
  const r = Math.min(w, h) / 4;
  const a = (count * Math.PI) / 4 - Math.PI / 2;
  return [tenth(w / 2 + r * Math.cos(a)), tenth(h / 2 + r * Math.sin(a))];
}

/** Moves a point by the arrow key's step, staying on the photo. */
export function nudge(point: Point, key: string, shift: boolean, size: Point): Point | null {
  const step = shift ? 10 : 1;
  const moves: Record<string, Point> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  };
  const move = moves[key];
  if (!move) return null;
  return [
    Math.min(size[0], Math.max(0, point[0] + move[0])),
    Math.min(size[1], Math.max(0, point[1] + move[1])),
  ];
}

/** The rosette motif the marks stand for, or null when it would not be stored. */
export function rosetteMotif(
  photo: string,
  photos: readonly string[],
  size: Point,
  marks: RosetteMarks,
  diameter: number | null,
  neck: NeckSide = "top",
): RosetteMotif | null {
  const radii = rosetteRadii(marks);
  if (!radii || !marks.centre || diameter === null) return null;
  const motif = {
    kind: "rosette" as const,
    photo,
    size: [size[0], size[1]] as Point,
    neck,
    centre: [tenth(marks.centre[0]), tenth(marks.centre[1])] as Point,
    inner: radii.inner,
    outer: radii.outer,
    diameter,
  };
  return readMotif("rosette", photos, motif) ? motif : null;
}

/** The pickguard motif the points stand for, or null when it would not be stored. */
export function pickguardMotif(
  photo: string,
  photos: readonly string[],
  size: Point,
  points: readonly Point[],
  length: number | null,
  neck: NeckSide = "top",
): PickguardMotif | null {
  if (length === null || points.length < OUTLINE_POINTS.min) return null;
  const motif = {
    kind: "pickguard" as const,
    photo,
    size: [size[0], size[1]] as Point,
    neck,
    outline: points.map(([x, y]): Point => [tenth(x), tenth(y)]),
    length,
  };
  return readMotif("pickguard", photos, motif) ? motif : null;
}

/** Whether a part of this category can be prepared for the 3D model. */
export function isTrimCategory(category: string): category is TrimSlot {
  return category === "rosette" || category === "pickguard";
}

/** The stored JSON of a motif. */
export function motifJson(motif: Motif) {
  return motif.kind === "rosette"
    ? {
        kind: motif.kind,
        photo: motif.photo,
        size: [...motif.size],
        neck: motif.neck,
        centre: [...motif.centre],
        inner: motif.inner,
        outer: motif.outer,
        diameter: motif.diameter,
      }
    : {
        kind: motif.kind,
        photo: motif.photo,
        size: [...motif.size],
        neck: motif.neck,
        outline: motif.outline.map(([x, y]) => [x, y]),
        length: motif.length,
      };
}
