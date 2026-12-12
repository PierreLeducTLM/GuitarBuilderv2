import type { CubicSpan, Design, Point } from "./types.ts";

type OutlineDesign = Pick<
  Design,
  | "bodyLength"
  | "upperBoutWidth"
  | "waistWidth"
  | "lowerBoutWidth"
  | "upperBoutPosition"
  | "waistPosition"
  | "lowerBoutPosition"
  | "curve"
>;

/**
 * The four cubic spans of the outline's right side (x ≥ 0), from the neck end N through
 * the upper bout U, the waist W and the lower bout B to the tail end T
 * (spec: Body Outline Curve). The left side is the mirror image.
 */
export function outlineSpans(
  design: OutlineDesign,
): readonly [CubicSpan, CubicSpan, CubicSpan, CubicSpan] {
  const L = design.bodyLength;
  const xu = design.upperBoutWidth / 2;
  const xw = design.waistWidth / 2;
  const xl = design.lowerBoutWidth / 2;
  const yu = design.upperBoutPosition;
  const yw = design.waistPosition;
  const yl = design.lowerBoutPosition;
  const [a, b] = design.curve.shoulder;
  const [c, d] = design.curve.upperWaist;
  const [e, f] = design.curve.lowerWaist;
  const [g, h] = design.curve.tail;
  const N: Point = [0, 0];
  const U: Point = [xu, yu];
  const W: Point = [xw, yw];
  const B: Point = [xl, yl];
  const T: Point = [0, L];
  return [
    [N, [a * xu, 0], [xu, yu - b * yu], U],
    [U, [xu, yu + c * (yw - yu)], [xw, yw - d * (yw - yu)], W],
    [W, [xw, yw + e * (yl - yw)], [xl, yl - f * (yl - yw)], B],
    [B, [xl, yl + g * (L - yl)], [h * xl, L], T],
  ];
}

/** The point of a cubic span at parameter t in [0, 1]. */
export function pointOnSpan(span: CubicSpan, t: number): Point {
  const u = 1 - t;
  const k0 = u * u * u;
  const k1 = 3 * u * u * t;
  const k2 = 3 * u * t * t;
  const k3 = t * t * t;
  return [
    k0 * span[0][0] + k1 * span[1][0] + k2 * span[2][0] + k3 * span[3][0],
    k0 * span[0][1] + k1 * span[1][1] + k2 * span[2][1] + k3 * span[3][1],
  ];
}

function derivative(span: CubicSpan, t: number): Point {
  const u = 1 - t;
  const k0 = 3 * u * u;
  const k1 = 6 * u * t;
  const k2 = 3 * t * t;
  return [
    k0 * (span[1][0] - span[0][0]) +
      k1 * (span[2][0] - span[1][0]) +
      k2 * (span[3][0] - span[2][0]),
    k0 * (span[1][1] - span[0][1]) +
      k1 * (span[2][1] - span[1][1]) +
      k2 * (span[3][1] - span[2][1]),
  ];
}

/** Three-point Gauss-Legendre nodes and weights on [0, 1]: exact for polynomials up to degree 5. */
const GAUSS_3: readonly (readonly [number, number])[] = [
  [0.5 - Math.sqrt(15) / 10, 5 / 18],
  [0.5, 8 / 18],
  [0.5 + Math.sqrt(15) / 10, 5 / 18],
];

/**
 * The area enclosed by the outline, in mm². By Green's theorem it is twice the integral
 * of x dy along one side; on a cubic span x(t)·y'(t) has degree 5, so the
 * three-point Gauss-Legendre rule gives it exactly.
 */
export function outlineArea(design: OutlineDesign): number {
  let half = 0;
  for (const span of outlineSpans(design)) {
    for (const [t, w] of GAUSS_3) {
      half += w * pointOnSpan(span, t)[0] * derivative(span, t)[1];
    }
  }
  return 2 * half;
}

/** Five-point Gauss-Legendre on [0, 1], used for arc length estimates. */
const GAUSS_5: readonly (readonly [number, number])[] = (() => {
  const nodes: [number, number][] = [
    [0, 128 / 225],
    [Math.sqrt(5 - 2 * Math.sqrt(10 / 7)) / 3, (322 + 13 * Math.sqrt(70)) / 900],
    [Math.sqrt(5 + 2 * Math.sqrt(10 / 7)) / 3, (322 - 13 * Math.sqrt(70)) / 900],
  ];
  return nodes.flatMap(([x, w]): [number, number][] =>
    x === 0
      ? [[0.5, w / 2]]
      : [
          [0.5 - x / 2, w / 2],
          [0.5 + x / 2, w / 2],
        ],
  );
})();

function arcEstimate(span: CubicSpan, t0: number, t1: number): number {
  let sum = 0;
  for (const [t, w] of GAUSS_5) {
    const [dx, dy] = derivative(span, t0 + (t1 - t0) * t);
    sum += w * Math.hypot(dx, dy);
  }
  return sum * (t1 - t0);
}

/** Arc length tolerance per span, in mm (design decision 3). */
const ARC_TOLERANCE = 0.001;

function arcLength(
  span: CubicSpan,
  t0: number,
  t1: number,
  whole: number,
  tolerance: number,
  depth: number,
): number {
  const mid = (t0 + t1) / 2;
  const left = arcEstimate(span, t0, mid);
  const right = arcEstimate(span, mid, t1);
  if (Math.abs(left + right - whole) < tolerance || depth >= 30) return left + right;
  return (
    arcLength(span, t0, mid, left, tolerance / 2, depth + 1) +
    arcLength(span, mid, t1, right, tolerance / 2, depth + 1)
  );
}

/** The length of the outline along one side, from the neck end to the tail end, in mm. */
export function sideLength(design: OutlineDesign): number {
  let total = 0;
  for (const span of outlineSpans(design)) {
    total += arcLength(span, 0, 1, arcEstimate(span, 0, 1), ARC_TOLERANCE, 0);
  }
  return total;
}

const n = (value: number) => Number(value.toFixed(3)).toString();
const pt = (p: Point) => `${n(p[0])} ${n(p[1])}`;

/** The closed outline as an SVG path in plan coordinates (mm, y down from the neck end). */
export function outlinePath(design: OutlineDesign): string {
  const spans = outlineSpans(design);
  let d = "M 0 0";
  for (const s of spans) d += ` C ${pt(s[1])} ${pt(s[2])} ${pt(s[3])}`;
  for (const s of [...spans].reverse()) {
    d += ` C ${pt([-s[2][0], s[2][1]])} ${pt([-s[1][0], s[1][1]])} ${pt([-s[0][0], s[0][1]])}`;
  }
  return `${d} Z`;
}
