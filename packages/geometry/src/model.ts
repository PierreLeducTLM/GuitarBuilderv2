import { type HeelSurface, heelSurface } from "./heel.ts";
import {
  PICKGUARD_HOME,
  type PickguardMotif,
  type PickguardPosition,
  placePickguard,
  polygonCentroid,
  type RosetteMotif,
  rosetteRing,
} from "./motif.ts";
import {
  bridgeCornerRadius,
  bridgeOutline,
  bridgeRect,
  bridgeShapeOf,
  type Fret,
  fretboard,
  fretboardWidthAt,
  headstock,
  headstockHalfWidth,
  nutPosition,
  saddleLine,
} from "./neck.ts";
import {
  NECK_DEFAULTS,
  VOLUTE_CREST_FLAT,
  VOLUTE_DEPTH,
  VOLUTE_TOWARDS_BODY,
  voluteWeight,
} from "./neck-details.ts";
import { outlineSpans, pointOnSpan } from "./outline.ts";
import { HEADSTOCK_FLARE } from "./shapes.ts";
import type { BridgeShape, CubicSpan, Design, Point } from "./types.ts";

/**
 * The 3D model of a steel-string design, described in numbers (spec: guitar-3d-view).
 * Coordinates are in mm in the plan's frame: x across (bass side negative), y along the
 * centreline from the body's neck end towards the tail, and z up from the top's plane.
 * The app turns this description into meshes; every placement is computed here.
 */

/** A point in model coordinates: [x, y, z] in mm. */
export type Vec3 = readonly [number, number, number];

/** Fixed construction of the model (spec: Construction of the Model). */
export const MODEL = {
  /** The back's rise at the centreline halfway along the body, in mm. */
  backArch: 4,
  /** Width of the binding around the top and the back. */
  bindingWidth: 2.2,
  /** Width of the black purfling line inside the top's binding. */
  purflingWidth: 1,
  fretboardThickness: 6,
  /** Radius of a fret's crown above the fretboard. */
  fretCrown: 1.1,
  /** Neck thickness with the fretboard, at the nut and at the body's neck end. */
  neckAtNut: 21,
  neckAtBody: 24,
  /** The heel starts this far before the body's neck end. */
  heelLength: 80,
  /** The neck's sides sit this far inside the fretboard's edges. */
  neckInset: 0.2,
  /** Points across a section of the neck and the heel, less one. */
  neckSegments: 24,
  /** How far before the nut the neck reaches under the headstock. */
  neckBehindNut: 10,
  headstockTilt: 14,
  headstockThickness: 14,
  /** Tuner posts, as fractions of the paddle beyond the flare, and their inset from the edge. */
  tunerSpread: [0.2, 0.45, 0.7],
  tunerInset: 13,
  /** Where a string leaves its post: off the post's centre towards the centreline, above the face. */
  postWrapOffset: 2.6,
  postWrapHeight: 12,
  nutDepth: 5,
  /** Top of the nut and of the strings in its slots, above the top's plane. */
  nutTop: 8,
  stringAtNut: 7.9,
  /** Distance of the outer strings from the nut's ends. */
  nutEdge: 3.6,
  bridgeHeight: 8.5,
  /** Beyond this distance from the centreline the bridge's wings slope down... */
  bridgeWingStart: 38,
  /** ...to this fraction of its height at the ends. */
  bridgeWingEnd: 0.55,
  /** A pyramid bridge's ends slope down to this fraction of its height (headstocks-bridges). */
  bridgePyramidEnd: 0.4,
  saddleWidth: 3,
  saddleTop: 11,
  /** Bridge pins sit this far behind the saddle. */
  pinOffset: 10,
  /** String radii, lowest string first; the four lowest are wound. */
  stringRadii: [0.66, 0.53, 0.41, 0.31, 0.2, 0.16],
  woundStrings: 4,
  /** Dots between fret n − 1 and fret n, and the double dot's distance from the centreline. */
  dotFrets: [3, 5, 7, 9, 15, 17],
  doubleDotFret: 12,
  doubleDotOffset: 9,
  dotRadius: 3,
  /** Rosette rings, as distances beyond the soundhole's radius. */
  rosette: [
    [6, 7, "purfling"],
    [7, 8, "binding"],
    [8, 13, "abalone"],
    [13, 14, "binding"],
    [14, 15, "purfling"],
    [19, 20, "purfling"],
  ],
  /** The pickguard follows the rosette at this distance beyond the soundhole's radius... */
  pickguardGap: 17,
  /** ...and stays at least this far inside the body's edge. */
  pickguardEdge: 8,
  /** Largest distance between successive points of the outline polyline. */
  outlineStep: 2,
} as const;

export type RosetteMaterial = "purfling" | "binding" | "abalone";

export interface NeckSection {
  readonly y: number;
  readonly halfWidth: number;
  /** Thickness of the neck with the fretboard: 21 at the nut to 24 at the body. */
  readonly thickness: number;
  /** 1 at the volute's crest, the nut, falling to 0 on either side (neck-details). */
  readonly volute: number;
  /**
   * How flat the section's back is, from 0 (the neck's rounded section) to 1: a volute's
   * back flattens from its crest into the headstock's flat back.
   */
  readonly flat: number;
  /**
   * Where the section's top is, below the top's plane (0 or less): behind the nut it
   * follows the headstock's tilted face down, so the neck stays under it.
   */
  readonly top: number;
  /** Depth of the neck's back below the top's plane at the centreline, heel included. */
  readonly depth: number;
  /**
   * The depth the back tends to at the section's sides, `depth` but behind the nut with a
   * volute, whose centre meets the headstock's back sooner than its sides: a smile.
   */
  readonly sideDepth: number;
}

export interface Tuner {
  /** −1 on the bass side, 1 on the treble side. */
  readonly side: -1 | 1;
  /** Distance from the centreline. */
  readonly x: number;
  /** Distance from the nut along the headstock's face. */
  readonly u: number;
}

export interface GuitarString {
  readonly radius: number;
  readonly wound: boolean;
  /** Bridge pin, saddle, nut and tuner post. */
  readonly points: readonly [Vec3, Vec3, Vec3, Vec3];
}

export interface GuitarModel {
  readonly bodyLength: number;
  /** One side of the outline, from the neck end to the tail end (x ≥ 0). */
  readonly side: readonly Point[];
  /** The closed outline: the right side down, then the left side back up, without repeats. */
  readonly outline: readonly Point[];
  readonly soundhole: { readonly cx: number; readonly cy: number; readonly r: number };
  readonly rosette: readonly {
    readonly inner: number;
    readonly outer: number;
    readonly material: RosetteMaterial;
  }[];
  /**
   * The pickguard's outline, on the treble side of the soundhole, or the traced one; empty
   * when the design has no pickguard.
   */
  readonly pickguard: readonly Point[];
  /** The rosette from a part's photo, in place of the rings (design-trim). */
  readonly photoRosette: { readonly inner: number; readonly outer: number } | null;
  /** Where each point of a traced pickguard is on its photo (design-trim). */
  readonly pickguardUv: readonly Point[] | null;
  readonly fretboard: {
    readonly corners: readonly [Point, Point, Point, Point];
    readonly endY: number;
  };
  readonly frets: readonly { readonly n: number; readonly y: number; readonly halfWidth: number }[];
  readonly dots: readonly Point[];
  /** The nut: its face towards the fretboard at y, its width across. */
  readonly nut: { readonly y: number; readonly width: number };
  /** The neck's sections, from under the headstock to where the heel starts. */
  readonly neck: readonly NeckSection[];
  /** The heel, from the neck's shaft to its cap (neck-details). */
  readonly heel: HeelSurface;
  readonly headstock: {
    /** The headstock's outline on its face: x across and u, the distance from the nut along the face. */
    readonly outline: readonly Point[];
    readonly pivot: Vec3;
    readonly tuners: readonly Tuner[];
  };
  readonly bridge: {
    readonly shape: BridgeShape;
    /** Corner radius of the footprint. */
    readonly cornerRadius: number;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly depth: number;
    /** A traced bridge's outline (traced-bridge), extruded in place of the footprint; else null. */
    readonly outline: readonly Point[] | null;
  };
  readonly saddle: { readonly from: Point; readonly to: Point };
  readonly pins: readonly Point[];
  readonly strings: readonly GuitarString[];
  readonly strapButton: Vec3;
  /** Depth of the sides at y: from the top's plane to the back's edge. */
  depthAt(y: number): number;
  /** Half-width of the outline at y. */
  halfWidthAt(y: number): number;
  /** z of the back's outer surface at (x, y), arched outward. */
  backZ(x: number, y: number): number;
  /** A point on the headstock: x across, u from the nut along the face, w above the face. */
  headstockPoint(x: number, u: number, w: number): Vec3;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * The outline's half-width at y, found on the span that covers y (y is monotonic on each),
 * and 0 at and beyond the body's ends.
 */
export function outlineHalfWidth(spans: readonly CubicSpan[], y: number): number {
  // At a span's end both neighbouring spans give the same point, and at the tail end
  // both give 0: `<` for `<=` is equivalent.
  // Stryker disable next-line EqualityOperator: equivalent, see above
  const span = spans.find((s) => y <= s[3][1]);
  if (!span || y <= 0) return 0;
  let lo = 0;
  let hi = 1;
  // Halving the parameter 60 times leaves an error far below a micrometre; one step
  // more or fewer, or `<=` for `<`, gives the same width (equivalent mutants).
  // Stryker disable next-line EqualityOperator: equivalent, see above
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    // Stryker disable next-line EqualityOperator: equivalent, see above
    if (pointOnSpan(span, mid)[1] < y) lo = mid;
    else hi = mid;
  }
  return Math.max(0, pointOnSpan(span, (lo + hi) / 2)[0]);
}

/** One side of the outline as a polyline, at most `step` mm between points. */
export function outlinePolyline(
  spans: readonly [CubicSpan, ...CubicSpan[]],
  step: number,
): Point[] {
  const points: Point[] = [spans[0][0]];
  for (const span of spans) {
    // A cubic's speed is at most 3 × its longest control leg, so a piece of 1/pieces of
    // the parameter is never longer than the step.
    const polygon =
      Math.hypot(span[1][0] - span[0][0], span[1][1] - span[0][1]) +
      Math.hypot(span[2][0] - span[1][0], span[2][1] - span[1][1]) +
      Math.hypot(span[3][0] - span[2][0], span[3][1] - span[2][1]);
    const pieces = Math.max(1, Math.ceil((polygon / step) * 3));
    for (let k = 1; k <= pieces; k++) points.push(pointOnSpan(span, k / pieces));
  }
  return points;
}

function sampleQuadratic(from: Point, control: Point, to: Point, pieces: number): Point[] {
  const points: Point[] = [];
  for (let k = 1; k <= pieces; k++) {
    const t = k / pieces;
    const u = 1 - t;
    points.push([
      u * u * from[0] + 2 * u * t * control[0] + t * t * to[0],
      u * u * from[1] + 2 * u * t * control[1] + t * t * to[1],
    ]);
  }
  return points;
}

/**
 * The pickguard: an arc around the rosette on the treble side, closed by two curves, and
 * pulled in where it would come nearer the body's edge than `pickguardEdge`.
 */
function pickguardOutline(cy: number, r: number, halfWidthAt: (y: number) => number): Point[] {
  const R = r + MODEL.pickguardGap;
  const arcFrom = 0.15;
  const arcTo = 1.25;
  const arc: Point[] = [];
  for (let k = 0; k <= 24; k++) {
    const a = arcFrom + ((arcTo - arcFrom) * k) / 24;
    arc.push([R * Math.cos(a), cy + R * Math.sin(a)]);
  }
  const start = arc[0] as Point;
  const end = arc[arc.length - 1] as Point;
  const far: Point = [R + 52, cy + R * 0.55];
  return [
    ...arc,
    ...sampleQuadratic(end, [end[0] + 40, end[1] + 60], far, 16),
    ...sampleQuadratic(far, [R + 62, cy + 10], start, 16).slice(0, -1),
  ].map(([x, y]): Point => [Math.min(x, halfWidthAt(y) - MODEL.pickguardEdge), y]);
}

/**
 * The rosette and pickguard from parts' photos (spec: design-trim), each only once its
 * photo is ready to show. Without them the model has the default rosette and pickguard.
 */
export interface Trim {
  readonly rosette?: RosetteMotif | null;
  readonly pickguard?: PickguardMotif | null;
  readonly position?: PickguardPosition;
  /** The design has no pickguard (design-trim: No Pickguard). */
  readonly noPickguard?: boolean;
}

/** Builds the model description of a design (spec: guitar-3d-view, design-trim). */
export function guitarModel(design: Design, trim: Trim = {}): GuitarModel {
  const L = design.bodyLength;
  const spans = outlineSpans(design);
  const side = outlinePolyline(spans, MODEL.outlineStep);
  const outline: Point[] = [
    ...side,
    ...side
      .slice(1, -1)
      .reverse()
      .map(([x, y]): Point => [-x, y]),
  ];
  const depthAt = (y: number) =>
    design.depthNeck + (design.depthTail - design.depthNeck) * clamp01(y / L);
  const halfWidthAt = (y: number) => outlineHalfWidth(spans, y);
  const backZ = (x: number, y: number) => {
    const w = halfWidthAt(y);
    const across = w > 0 ? Math.min(1, (x / w) ** 2) : 1;
    return -(depthAt(y) + MODEL.backArch * (1 - across) * Math.sin(Math.PI * clamp01(y / L)));
  };

  const board = fretboard(design);
  const nutY = nutPosition(design);
  // Dots sit between frets 2 and 3 at the lowest, so both frets exist when n ≤ the fret count.
  const fretY = (n: number) => (board.frets[n - 1] as Fret).y;
  const between = (n: number) => (fretY(n - 1) + fretY(n)) / 2;
  const dots: Point[] = MODEL.dotFrets
    .filter((n) => n <= design.fretCount)
    .map((n): Point => [0, between(n)]);
  if (MODEL.doubleDotFret <= design.fretCount) {
    const y = between(MODEL.doubleDotFret);
    dots.push([-MODEL.doubleDotOffset, y], [MODEL.doubleDotOffset, y]);
  }
  // Along the neck; the sort is stable, so the double dot stays bass side first.
  dots.sort((a, b) => a[1] - b[1]);

  // Neck: below the top's plane, from under the headstock to the heel's start and, with a
  // volute, deeper about the nut (neck-details). Then the heel, from the shaft to its cap.
  const details = design.neckDetails ?? NECK_DEFAULTS;
  const tilt = (MODEL.headstockTilt * Math.PI) / 180;
  const behindVolute = details.volute
    ? details.voluteLength * (1 - VOLUTE_TOWARDS_BODY) + MODEL.neckBehindNut / 5
    : 0;
  const neck: NeckSection[] = [];
  const from = nutY - Math.max(MODEL.neckBehindNut, behindVolute);
  // A row at the nut itself and at the heel's start; rows about 2.5 mm apart behind the
  // nut, 4 mm along the shaft.
  const heelStart = Math.max(nutY, -details.heelLength);
  const span = (a: number, b: number, step: number) => {
    const count = Math.max(1, Math.ceil((b - a) / step));
    return Array.from({ length: count }, (_, i) => a + ((b - a) * i) / count);
  };
  const ys = [
    ...(from < nutY ? span(from, nutY, 2.5) : []),
    ...(heelStart > nutY ? span(nutY, heelStart, 4) : []),
    heelStart,
  ];
  const thicknessAt = (y: number) =>
    MODEL.neckAtNut + (MODEL.neckAtBody - MODEL.neckAtNut) * clamp01((y - nutY) / -nutY);
  const halfWidth = (y: number) =>
    fretboardWidthAt(design, Math.max(0, y - nutY)) / 2 - MODEL.neckInset;
  // The headstock's back below the top's plane at y, behind the nut.
  const headstockBack = (y: number) => {
    const u = (nutY + MODEL.headstockThickness * Math.sin(tilt) - y) / Math.cos(tilt);
    return u * Math.sin(tilt) + MODEL.headstockThickness * Math.cos(tilt);
  };
  const crest = thicknessAt(nutY) - MODEL.fretboardThickness + VOLUTE_DEPTH;
  for (const y of ys) {
    const thickness = thicknessAt(y);
    const shaft = thickness - MODEL.fretboardThickness;
    const volute = voluteWeight(details, y, nutY);
    // Behind the nut, a volute blends from its crest into the headstock's back, just inside
    // it: sooner at its centre than at its sides.
    const behind = details.volute && y < nutY;
    const blend = (w: number) => crest * w + (headstockBack(y) - 0.3) * (1 - w);
    const depth = behind ? blend(voluteWeight(details, y, nutY, 0)) : shaft + VOLUTE_DEPTH * volute;
    const flat = !details.volute
      ? 0
      : y < nutY
        ? 1 - (1 - VOLUTE_CREST_FLAT) * volute
        : VOLUTE_CREST_FLAT * volute;
    neck.push({
      y,
      halfWidth: halfWidth(y),
      thickness,
      volute,
      flat,
      top: y < nutY ? -(nutY - y) * Math.tan(tilt) : 0,
      depth,
      sideDepth: behind ? blend(volute) : depth,
    });
  }
  const heel = heelSurface({
    style: details.heelStyle,
    length: -heelStart,
    shaftDepth: thicknessAt(heelStart) - MODEL.fretboardThickness,
    capDepth: depthAt(0) - details.heelGap,
    halfWidth,
    segments: MODEL.neckSegments,
  });

  // Headstock: the plan's headstock laid on a face tilted back about the nut.
  const pivot: Vec3 = [0, nutY, 0];
  const headstockPoint = (x: number, u: number, w: number): Vec3 => [
    x,
    nutY - u * Math.cos(tilt) - w * Math.sin(tilt),
    -u * Math.sin(tilt) + w * Math.cos(tilt),
  ];
  const paddle = headstock(design).map(([x, y]): Point => [x, nutY - y]);
  const reach = design.headstockLength - HEADSTOCK_FLARE;
  const tuners: Tuner[] = [];
  for (const s of [-1, 1] as const) {
    for (const f of MODEL.tunerSpread) {
      const u = HEADSTOCK_FLARE + reach * f;
      // Inset from the edge, and never past the middle of a narrow headstock's half.
      const half = headstockHalfWidth(design, u);
      tuners.push({ side: s, x: s * Math.max(half - MODEL.tunerInset, half / 2), u });
    }
  }

  // Bridge, saddle, pins and strings; string 0 is the lowest, on the bass side.
  const bridge = bridgeRect(design);
  const saddle = saddleLine(design);
  const count = MODEL.stringRadii.length;
  const pins: Point[] = [];
  const strings: GuitarString[] = MODEL.stringRadii.map((radius, i) => {
    const t = i / (count - 1);
    const sx = saddle.from[0] + (saddle.to[0] - saddle.from[0]) * t;
    const sy = saddle.from[1] + (saddle.to[1] - saddle.from[1]) * t;
    const nx = -(design.nutWidth / 2 - MODEL.nutEdge) + (design.nutWidth - 2 * MODEL.nutEdge) * t;
    pins.push([sx, sy + MODEL.pinOffset]);
    // Bass strings go to the bass posts nearest the nut first; treble strings the other way.
    const tuner = i < count / 2 ? tuners[i] : tuners[MODEL.tunerSpread.length + (count - 1 - i)];
    const post = tuner as Tuner;
    return {
      radius,
      wound: i < MODEL.woundStrings,
      points: [
        [sx, sy + MODEL.pinOffset, MODEL.bridgeHeight],
        [sx, sy, MODEL.saddleTop],
        [nx, nutY, MODEL.stringAtNut],
        headstockPoint(post.x - post.side * MODEL.postWrapOffset, post.u, MODEL.postWrapHeight),
      ],
    };
  });

  const soundhole = { cx: 0, cy: design.soundholePosition, r: design.soundholeDiameter / 2 };
  const defaultPickguard = pickguardOutline(soundhole.cy, soundhole.r, halfWidthAt);
  const traced =
    trim.pickguard && !trim.noPickguard
      ? placePickguard(
          trim.pickguard,
          trim.position ?? PICKGUARD_HOME,
          polygonCentroid(defaultPickguard),
        )
      : null;
  return {
    bodyLength: L,
    side,
    outline,
    soundhole,
    rosette: trim.rosette
      ? []
      : MODEL.rosette.map(([a, b, material]) => ({
          inner: soundhole.r + a,
          outer: soundhole.r + b,
          material,
        })),
    pickguard: trim.noPickguard ? [] : traced ? traced.outline : defaultPickguard,
    photoRosette: trim.rosette ? rosetteRing(trim.rosette, soundhole.r) : null,
    pickguardUv: traced ? traced.uv : null,
    fretboard: { corners: board.corners, endY: board.endPosition },
    frets: board.frets.map((f) => ({ n: f.n, y: f.y, halfWidth: f.halfWidth })),
    dots,
    nut: { y: nutY, width: design.nutWidth },
    neck,
    heel,
    headstock: { outline: paddle, pivot, tuners },
    bridge: {
      shape: bridgeShapeOf(design),
      cornerRadius: bridgeCornerRadius(design),
      x: bridge.x,
      y: bridge.y,
      width: bridge.width,
      depth: bridge.height,
      outline: bridgeOutline(design),
    },
    saddle,
    pins,
    strings,
    strapButton: [0, L, -depthAt(L) / 2],
    depthAt,
    halfWidthAt,
    backZ,
    headstockPoint,
  };
}

/** The angle, in degrees, between two directions. */
function angleBetween(a: Point, b: Point): number {
  const cross = a[0] * b[1] - a[1] * b[0];
  const dot = a[0] * b[0] + a[1] * b[1];
  return (Math.abs(Math.atan2(cross, dot)) * 180) / Math.PI;
}

function startDirection(span: CubicSpan): Point {
  return [span[1][0] - span[0][0], span[1][1] - span[0][1]];
}

function endDirection(span: CubicSpan): Point {
  return [span[3][0] - span[2][0], span[3][1] - span[2][1]];
}

export interface OutlineJoint {
  readonly point: "neckEnd" | "upperBout" | "waist" | "lowerBout" | "tailEnd";
  /** Angle between the outline's directions on the two sides of the point, in degrees. */
  readonly bend: number;
  /** Angle between the outline's direction and the centreline at the point, in degrees. */
  readonly toCentreline: number;
}

/**
 * The outline's direction on both sides of its five points (spec: Reflection Lines Check).
 * At the neck end and the tail end, the other side is the mirrored left half.
 */
export function outlineJoints(spans: readonly CubicSpan[]): OutlineJoint[] {
  const [s0, s1, s2, s3] = spans as [CubicSpan, CubicSpan, CubicSpan, CubicSpan];
  const mirror = ([x, y]: Point): Point => [-x, y];
  const along: Point = [0, 1];
  const joint = (point: OutlineJoint["point"], before: Point, after: Point): OutlineJoint => ({
    point,
    bend: angleBetween(before, after),
    toCentreline: Math.min(angleBetween(after, along), angleBetween(after, [0, -1])),
  });
  const n = startDirection(s0);
  const t = endDirection(s3);
  return [
    // Left half arrives at N going right-to-left mirrored: its direction is −mirror(n).
    joint("neckEnd", [-mirror(n)[0], -mirror(n)[1]], n),
    joint("upperBout", endDirection(s0), startDirection(s1)),
    joint("waist", endDirection(s1), startDirection(s2)),
    joint("lowerBout", endDirection(s2), startDirection(s3)),
    joint("tailEnd", t, [-mirror(t)[0], -mirror(t)[1]]),
  ];
}

/**
 * True when the outline has no corner (spec: Smooth joints in the outline): the direction
 * is the same on both sides of every point, along the centreline at the upper bout, the
 * waist and the lower bout, and square to it at the neck end and the tail end.
 */
export function outlineIsSmooth(spans: readonly CubicSpan[], tolerance = 0.01): boolean {
  return outlineJoints(spans).every((j) => {
    const end = j.point === "neckEnd" || j.point === "tailEnd";
    return j.bend < tolerance && Math.abs(j.toCentreline - (end ? 90 : 0)) < tolerance;
  });
}
