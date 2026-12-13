import { outlinePolyline } from "../model.ts";
import { outlineSpans } from "../outline.ts";
import type { GrayImage } from "../trace.ts";
import type { Design, Point } from "../types.ts";
import { seeded } from "./designs.ts";

/** A white page on which lines are drawn with a round pen, for tracing tests. */
export class Sketch implements GrayImage {
  readonly data: Uint8ClampedArray;
  constructor(
    readonly width: number,
    readonly height: number,
    paper = 235,
  ) {
    this.data = new Uint8ClampedArray(width * height).fill(paper);
  }

  /** Paints a disc of `value` at (x, y). */
  dot(x: number, y: number, radius: number, value: number) {
    for (let j = Math.floor(y - radius); j <= Math.ceil(y + radius); j++) {
      for (let i = Math.floor(x - radius); i <= Math.ceil(x + radius); i++) {
        if (i < 0 || j < 0 || i >= this.width || j >= this.height) continue;
        if ((i - x) ** 2 + (j - y) ** 2 <= radius * radius) this.data[j * this.width + i] = value;
      }
    }
  }

  /** Draws a polyline in pixels with a pen `pen` pixels wide. */
  line(points: readonly Point[], pen: number, value = 40) {
    for (let k = 1; k < points.length; k++) {
      const [x0, y0] = points[k - 1] as Point;
      const [x1, y1] = points[k] as Point;
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
      for (let s = 0; s <= steps; s++) {
        this.dot(x0 + ((x1 - x0) * s) / steps, y0 + ((y1 - y0) * s) / steps, pen / 2, value);
      }
    }
  }

  /** Fills a rectangle (a dark table around the paper, for example). */
  fill(x0: number, y0: number, x1: number, y1: number, value: number) {
    for (let j = Math.max(0, y0); j < Math.min(this.height, y1); j++) {
      for (let i = Math.max(0, x0); i < Math.min(this.width, x1); i++)
        this.data[j * this.width + i] = value;
    }
  }

  /** Fills a closed polygon in pixels with `value` (a photographed dark part, for example). */
  polygon(points: readonly Point[], value: number) {
    const ys = points.map((p) => p[1]);
    for (
      let j = Math.max(0, Math.floor(Math.min(...ys)));
      j <= Math.min(this.height - 1, Math.ceil(Math.max(...ys)));
      j++
    ) {
      const y = j + 0.5;
      const xs: number[] = [];
      for (let k = 0, m = points.length - 1; k < points.length; m = k++) {
        const [x0, y0] = points[m] as Point;
        const [x1, y1] = points[k] as Point;
        if (y0 > y !== y1 > y) xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const from = Math.max(0, Math.ceil((xs[k] as number) - 0.5));
        const to = Math.min(this.width - 1, Math.floor((xs[k + 1] as number) - 0.5));
        for (let i = from; i <= to; i++) this.data[j * this.width + i] = value;
      }
    }
  }

  /** Adds ±amount of noise to every pixel. */
  noise(amount: number, seed = 1) {
    const random = seeded(seed);
    for (let i = 0; i < this.data.length; i++) {
      this.data[i] = (this.data[i] ?? 0) + (random() * 2 - 1) * amount;
    }
  }
}

export interface Placement {
  /** Pixels per mm. */
  readonly scale: number;
  /** The neck end, in pixels. */
  readonly neck: Point;
  /** Rotation of the centreline from straight down, in radians. */
  readonly angle?: number;
}

/** Plan coordinates (mm) to pixels. */
export function toPixels(placement: Placement, [x, y]: Point): Point {
  const angle = placement.angle ?? 0;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const px = x * placement.scale;
  const py = y * placement.scale;
  return [placement.neck[0] + px * cos - py * sin, placement.neck[1] + px * sin + py * cos];
}

/** The two halves of a design's outline, in pixels; `half` draws only one side. */
export function outlinePixels(design: Design, placement: Placement, half?: "right" | "left") {
  const side = outlinePolyline(outlineSpans(design), 1);
  const right = side.map((p) => toPixels(placement, [-p[0], p[1]]));
  const left = side.map((p) => toPixels(placement, p));
  if (half === "right") return [right];
  if (half === "left") return [left];
  return [right, left];
}

/** A circle in mm, centred on the centreline at `y`. */
export function circlePixels(placement: Placement, y: number, radius: number): Point[] {
  const points: Point[] = [];
  for (let k = 0; k <= 120; k++) {
    const a = (k / 120) * 2 * Math.PI;
    points.push(toPixels(placement, [radius * Math.cos(a), y + radius * Math.sin(a)]));
  }
  return points;
}

/**
 * The half outline of a belly bridge in mm, x across from the centreline and u from the
 * middle of its front edge: `width` wide, `depth` deep at the belly, its wings
 * `depth - belly` deep with corners rounded `corner` mm, densely sampled from the front
 * middle round the end to the back middle.
 */
export function bellyBridge({
  width = 152,
  depth = 35,
  belly = 10,
  corner = 6,
}: {
  width?: number;
  depth?: number;
  belly?: number;
  corner?: number;
} = {}): Point[] {
  const half = width / 2;
  const wing = depth - belly;
  const points: Point[] = [];
  for (let x = 0; x < half - corner; x += 0.5) points.push([x, 0]);
  for (let k = 0; k <= 20; k++) {
    const a = -Math.PI / 2 + (k / 20) * (Math.PI / 2);
    points.push([half - corner + corner * Math.cos(a), corner + corner * Math.sin(a)]);
  }
  for (let u = corner; u < wing - corner; u += 0.5) points.push([half, u]);
  for (let k = 0; k <= 20; k++) {
    const a = (k / 20) * (Math.PI / 2);
    points.push([half - corner + corner * Math.cos(a), wing - corner + corner * Math.sin(a)]);
  }
  // The belly: a smooth bump behind the saddle, `belly` deeper in the middle.
  const reach = 0.6 * half;
  for (let x = half - corner; x >= 0; x -= 0.5) {
    const t = Math.min(1, x / reach);
    points.push([x, wing + belly * (1 - t * t) ** 2]);
  }
  if ((points[points.length - 1] as Point)[0] !== 0) points.push([0, depth]);
  return points;
}

/** A half outline and its mirror as one closed polygon, from the front middle. */
export function mirrored(half: readonly Point[]): Point[] {
  return [
    ...half,
    ...[...half]
      .reverse()
      .slice(1, -1)
      .map(([x, u]): Point => [-x, u]),
  ];
}
