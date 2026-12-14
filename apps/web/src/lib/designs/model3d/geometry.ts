import {
  type Design,
  type GuitarModel,
  guitarModel,
  MODEL,
  NECK_DEFAULTS,
  type NeckSection,
  type Point,
  PYRAMID_LENGTH,
  sectionPower,
  type Trim,
  type Vec3,
} from "@gb/geometry";
import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Matrix4,
  Path,
  Quaternion,
  RingGeometry,
  Shape,
  ShapeGeometry,
  ShapeUtils,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * The guitar's meshes, built from the model description of `@gb/geometry` (design
 * decision 2). Every number of the model is in mm in the plan's frame (x across, bass
 * side negative; y from the body's neck end towards the tail; z up from the top). Here
 * it becomes three.js's frame: X = x, Y = −y and Z = z, so the neck points up and the
 * top faces +Z, the bass side on the left as one faces the guitar.
 *
 * This module has no DOM: Vitest checks the geometry in Node.
 */

export const PART_NAMES = [
  "top",
  "soundholeEdge",
  "interior",
  "sides",
  "sideBindingTop",
  "sideBindingBottom",
  "back",
  "topBinding",
  "topPurfling",
  "backBinding",
  "rosettePurfling",
  "rosetteBinding",
  "rosetteAbalone",
  "rosettePhoto",
  "pickguard",
  "fretboard",
  "frets",
  "dots",
  "nut",
  "neck",
  "heelCap",
  "heelCapVeneer",
  "headstock",
  "headstockFace",
  "headstockBack",
  "tuners",
  "bridge",
  "saddle",
  "pins",
  "pinDots",
  "woundStrings",
  "plainStrings",
  "strapButton",
] as const;
export type PartName = (typeof PART_NAMES)[number];

/** The parts the Reflection lines check shows as a mirror: the top, back, sides and binding. */
export const BODY_PARTS: readonly PartName[] = [
  "top",
  "sides",
  "sideBindingTop",
  "sideBindingBottom",
  "back",
  "topBinding",
  "topPurfling",
  "backBinding",
];

export type GuitarGeometries = Record<PartName, BufferGeometry>;

/** Plan point and height to three.js: X = x, Y = −y, Z = z. */
const world = (x: number, y: number, z: number) => new Vector3(x, -y, z);
const v2 = ([x, y]: Point) => new Vector2(x, -y);

/** An indexed surface from rows of points (model frame), with u and v from the callback. */
function grid(
  rows: readonly (readonly Vec3[])[],
  uv: (row: number, column: number) => [number, number],
  flip = false,
): BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  const n = rows[0]?.length ?? 0;
  rows.forEach((row, i) => {
    row.forEach(([x, y, z], j) => {
      positions.push(x, -y, z);
      uvs.push(...uv(i, j));
    });
  });
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      if (flip) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A cylinder of radius r from a to b (three.js frame). */
function rod(a: Vector3, b: Vector3, r: number, segments: number): BufferGeometry {
  const direction = new Vector3().subVectors(b, a);
  const g = new CylinderGeometry(r, r, direction.length(), segments, 1);
  const rotation = new Quaternion().setFromUnitVectors(
    new Vector3(0, 1, 0),
    direction.clone().normalize(),
  );
  const middle = a.clone().addScaledVector(direction, 0.5);
  g.applyMatrix4(new Matrix4().compose(middle, rotation, new Vector3(1, 1, 1)));
  return g;
}

/** Merges parts that share a material into one geometry. */
function merge(parts: BufferGeometry[]): BufferGeometry {
  if (parts.length === 0) return new BufferGeometry();
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error("Cannot merge the guitar's geometries");
  return merged;
}

/** The closed outline moved inward by `distance` along its normals. */
function inset(loop: readonly Point[], distance: number): Point[] {
  const n = loop.length;
  return loop.map(([x, y], i) => {
    const a = loop[(i - 1 + n) % n] as Point;
    const b = loop[(i + 1) % n] as Point;
    // The loop runs anticlockwise in the plan (y down), so (ty, −tx) points outward.
    let nx = b[1] - a[1];
    let ny = -(b[0] - a[0]);
    const length = Math.hypot(nx, ny) || 1;
    nx /= length;
    ny /= length;
    return [x - nx * distance, y - ny * distance];
  });
}

/** A flat strip between two closed loops of the same length, at a height given per point. */
function ring(
  outer: readonly Point[],
  inner: readonly Point[],
  z: (x: number, y: number) => number,
  facing: 1 | -1,
): BufferGeometry {
  const positions: number[] = [];
  const index: number[] = [];
  const n = outer.length;
  for (let i = 0; i < n; i++) {
    const [ox, oy] = outer[i] as Point;
    const [ix, iy] = inner[i] as Point;
    positions.push(ox, -oy, z(ox, oy), ix, -iy, z(ix, iy));
  }
  for (let i = 0; i < n; i++) {
    const a = 2 * i;
    const b = 2 * ((i + 1) % n);
    if (facing === 1) index.push(a, a + 1, b, b, a + 1, b + 1);
    else index.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute(
    "uv",
    new Float32BufferAttribute(new Array((positions.length / 3) * 2).fill(0), 2),
  );
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** UVs from positions: u = X / su + ou, v = Y / sv + ov. */
function planarUv(g: BufferGeometry, su: number, sv: number, ou = 0, ov = 0): BufferGeometry {
  const p = g.getAttribute("position");
  const uv: number[] = [];
  for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / su + ou, p.getY(i) / sv + ov);
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  return g;
}

/**
 * The ring of a rosette from a photo, around the soundhole at y = cy, slightly above the
 * top. Its UVs map the square of side 2 × outer around the soundhole's centre to the unit
 * square, v increasing towards the neck.
 */
export function photoRing(inner: number, outer: number, cy: number): BufferGeometry {
  const g = new RingGeometry(Math.max(0, inner), Math.max(inner, outer), 128, 2);
  const side = 2 * Math.max(outer, 1e-6);
  planarUv(g, side, side, 0.5, 0.5);
  g.translate(0, -cy, 0.09);
  return g;
}

/**
 * A traced pickguard: its outline triangulated as it is, each point with its place on
 * the photo, facing up (design-trim).
 */
export function tracedPickguard(outline: readonly Point[], uv: readonly Point[]): BufferGeometry {
  const contour = outline.map(([x, y]) => new Vector2(x, -y));
  const triangles = ShapeUtils.triangulateShape(contour, []);
  const g = new BufferGeometry();
  g.setAttribute(
    "position",
    new Float32BufferAttribute(
      contour.flatMap((p) => [p.x, p.y, 0]),
      3,
    ),
  );
  g.setAttribute(
    "normal",
    new Float32BufferAttribute(
      contour.flatMap(() => [0, 0, 1]),
      3,
    ),
  );
  g.setAttribute("uv", new Float32BufferAttribute(uv.flat(), 2));
  // Each face counterclockwise as seen from above, so it looks up.
  g.setIndex(
    triangles.flatMap((triangle) => {
      const [a, b, c] = triangle as [number, number, number];
      const [pa, pb, pc] = [contour[a], contour[b], contour[c]] as [Vector2, Vector2, Vector2];
      const turn = (pb.x - pa.x) * (pc.y - pa.y) - (pb.y - pa.y) * (pc.x - pa.x);
      return turn < 0 ? [a, c, b] : [a, b, c];
    }),
  );
  return g;
}

/** An extrusion of `shape` from z0 to z1 with a rounded edge that stays inside the shape. */
function slab(shape: Shape, z0: number, z1: number, bevel: number, size = bevel): ExtrudeGeometry {
  const g = new ExtrudeGeometry(shape, {
    depth: z1 - z0 - 2 * bevel,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: size,
    bevelOffset: -size,
    bevelSegments: 3,
    curveSegments: 12,
  });
  g.translate(0, 0, z0 + bevel);
  return g;
}

function body(model: GuitarModel) {
  const L = model.bodyLength;
  const loop = model.outline;
  const n = loop.length;
  const widest = Math.max(...model.side.map(([x]) => x));
  const { cy, r } = model.soundhole;

  // Top: flat at z = 0, with the soundhole cut out.
  const topShape = new Shape(loop.map(v2));
  const hole = new Path();
  hole.absarc(0, -cy, r, 0, Math.PI * 2, true);
  topShape.holes.push(hole);
  const top = planarUv(new ShapeGeometry(topShape, 48), 2 * widest, -L, 0.5, 0);

  // The top's thickness, seen in the soundhole, and the dark inside of the body.
  const soundholeEdge = new CylinderGeometry(r, r, 3, 96, 1, true);
  soundholeEdge.rotateX(Math.PI / 2);
  soundholeEdge.translate(0, -cy, -1.5);
  const interior = new CircleGeometry(r + 60, 64);
  interior.translate(0, -cy, -model.depthAt(cy) + 6);

  // Sides: three bands around the outline, from the top's plane down to −depthAt(y).
  const perimeter = [0];
  for (let i = 1; i <= n; i++) {
    const a = loop[i - 1] as Point;
    const b = loop[i % n] as Point;
    perimeter.push((perimeter[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = perimeter[n] ?? 1;
  const band = (upper: (depth: number) => number, lower: (depth: number) => number) => {
    const rows: Vec3[][] = [];
    for (let i = 0; i <= n; i++) {
      const [x, y] = loop[i % n] as Point;
      const depth = model.depthAt(y);
      rows.push([
        [x, y, upper(depth)],
        [x, y, lower(depth)],
      ]);
    }
    return grid(rows, (i, j) => [(perimeter[i] ?? 0) / total, j]);
  };
  const B = MODEL.bindingWidth;
  const sides = band(
    () => -B,
    (d) => -d + B,
  );
  const sideBindingTop = band(
    () => 0,
    () => -B,
  );
  const sideBindingBottom = band(
    (d) => -d + B,
    (d) => -d,
  );

  // Back: a grid across each outline row, arched outward by backZ.
  const columns = 32;
  const backRows = model.side.map(([w, y]) =>
    Array.from({ length: columns + 1 }, (_, j): Vec3 => {
      const x = (-1 + (2 * j) / columns) * w;
      return [x, y, model.backZ(x, y)];
    }),
  );
  const back = grid(
    backRows,
    (i, j) => {
      const [w, y] = model.side[i] as Point;
      return [((-1 + (2 * j) / columns) * w) / (2 * widest) + 0.5, y / L];
    },
    true,
  );

  // Binding and purfling on the top, and binding on the back, inset from the edge.
  const bindingEdge = inset(loop, B);
  const topBinding = ring(loop, bindingEdge, () => 0.05, 1);
  const topPurfling = ring(bindingEdge, inset(loop, B + MODEL.purflingWidth), () => 0.05, 1);
  const backBinding = ring(loop, bindingEdge, (x, y) => model.backZ(x, y) - 0.05, -1);

  // Rosette rings and the pickguard.
  const rings = (material: string) =>
    merge(
      model.rosette
        .filter((ringSpec) => ringSpec.material === material)
        .map((ringSpec) => {
          const g = new RingGeometry(ringSpec.inner, ringSpec.outer, 96);
          g.translate(0, -cy, 0.08);
          return g;
        }),
    );
  // A rosette from a part's photo: one ring, its texture the square of the rosette's outer
  // diameter around the soundhole, the photo's top towards the neck (design-trim).
  const rosettePhoto = model.photoRosette
    ? photoRing(model.photoRosette.inner, model.photoRosette.outer, cy)
    : new BufferGeometry();
  // No outline: the design has no pickguard (design-trim: No Pickguard).
  const pickguard =
    model.pickguard.length === 0
      ? new BufferGeometry()
      : model.pickguardUv
        ? tracedPickguard(model.pickguard, model.pickguardUv)
        : planarUv(new ShapeGeometry(new Shape(model.pickguard.map(v2)), 32), 120, 120);
  pickguard.translate(0, 0, 0.1);

  const strapButton = new CylinderGeometry(4, 6, 10, 24);
  const [sx, sy, sz] = model.strapButton;
  strapButton.translate(sx, -(sy + 4), sz);

  return {
    top,
    soundholeEdge,
    interior,
    sides,
    sideBindingTop,
    sideBindingBottom,
    back,
    topBinding,
    topPurfling,
    backBinding,
    rosettePurfling: rings("purfling"),
    rosetteBinding: rings("binding"),
    rosetteAbalone: rings("abalone"),
    rosettePhoto,
    pickguard,
    strapButton,
  };
}

/** The fret wires: one rod per fret, lying on the fretboard at y = d(n) from the nut. */
export function fretRods(model: GuitarModel): BufferGeometry[] {
  const z = MODEL.fretboardThickness;
  return model.frets.map((f) =>
    rod(world(-f.halfWidth, f.y, z), world(f.halfWidth, f.y, z), MODEL.fretCrown, 8),
  );
}

/**
 * A point of a neck section at `angle` (0 to π, treble edge to bass edge through the back),
 * in three.js's frame: a rounded section from the section's top down to its depth.
 */
export function neckPoint(s: NeckSection, angle: number): Vec3 {
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  // Deeper towards the sides behind a volute, so its end is a smile seen from the back.
  const depth = s.depth + (s.sideDepth - s.depth) * cos * cos;
  return [s.halfWidth * cos, -s.y, s.top - (depth + s.top) * sin ** sectionPower(s.flat)];
}

/** A grid's UVs from its points' places, so the wood's grain keeps its scale. */
function placedGrid(
  rows: readonly (readonly Vec3[])[],
  uv: (point: Vec3) => [number, number],
): BufferGeometry {
  return grid(rows, (i, j) => uv(rows[i]?.[j] ?? [0, 0, 0]));
}

/**
 * The neck's back and the heel (neck-details): the shaft's sections, then the heel's swept
 * along its profile, with its flat sides, its cap and its end against the body. With a
 * back veneer over a volute, a tab over the volute is the veneer's; with a heel cap, the
 * heel's bottom band and its bottom face are the cap's (Heel Cap).
 */
function neckAndHeel(model: GuitarModel, veneerVolute: boolean, heelCap: boolean) {
  const K = MODEL.neckSegments;
  const sections = model.neck.map((s) =>
    Array.from({ length: K + 1 }, (_, k): Vec3 => {
      const [x, , z] = neckPoint(s, (Math.PI * k) / K);
      return [x, s.y, z];
    }),
  );
  const rows = [...sections, ...model.heel.rows.slice(1)];
  // Along the neck, v follows the length of the back's centreline.
  const along: number[] = [0];
  for (let i = 1; i < rows.length; i++) {
    const [, y0, z0] = rows[i - 1]?.[K / 2] ?? [0, 0, 0];
    const [, y1, z1] = rows[i]?.[K / 2] ?? [0, 0, 0];
    along.push((along[i - 1] ?? 0) + Math.hypot(y1 - y0, z1 - z0));
  }
  const length = along[along.length - 1] || 1;
  // With a heel cap, the neck's wood stops at the cap's band, which starts at its own row.
  const capAt = sections.length - 1 + model.heel.capRow;
  const neckRows = heelCap ? rows.slice(0, capAt + 1) : rows;
  const back = grid(neckRows, (i, k) => [k / K, (along[i] ?? 0) / length]);
  const panel = model.heel.side.map(([edge, body]) => [edge, body]);
  const sideUv = ([, y, z]: Vec3): [number, number] => [z / 60, -y / length];
  const panels = (part: Vec3[][]) => [
    placedGrid(part, sideUv),
    placedGrid(
      part.map((row) => row.map(([x, y, z]): Vec3 => [-x, y, z])),
      sideUv,
    ),
  ];
  const sides = panels(heelCap ? panel.slice(0, model.heel.capRow + 1) : panel);

  // The cap faces the back: built mirrored, then turned half a turn about the neck's axis.
  const cap = new ShapeGeometry(new Shape(model.heel.cap.map(([x, y]) => new Vector2(-x, -y))), 1);
  cap.rotateY(Math.PI);
  cap.translate(0, 0, -model.heel.capDepth);
  const end = new ShapeGeometry(new Shape(model.heel.end.map(([x, z]) => new Vector2(x, z))), 1);
  end.rotateX(Math.PI / 2);
  for (const g of [cap, end]) planarUv(g, 60, 60, 0.5, 0.5);

  const volute = veneerVolute ? voluteVeneer(model) : null;
  if (!heelCap) {
    return {
      neck: merge([back, ...sides]),
      heelCap: merge([cap, end]),
      heelCapVeneer: new BufferGeometry(),
      volute,
    };
  }
  // The cap's band, its sides and its bottom, in the cap's species.
  const veneerUv = ([x, y, z]: Vec3): [number, number] => [x / 90 + 0.5, (z - y) / 200];
  const band = placedGrid(rows.slice(capAt), veneerUv);
  const capSides = panels(panel.slice(model.heel.capRow)).map((g) => {
    const p = g.getAttribute("position");
    const uv = Array.from({ length: p.count }, (_, i) =>
      veneerUv([p.getX(i), -p.getY(i), p.getZ(i)]),
    ).flat();
    g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    return g;
  });
  planarUv(cap, 90, 200, 0.5, 0);
  return {
    neck: merge([back, ...sides]),
    heelCap: end,
    heelCapVeneer: merge([band, ...capSides, cap]),
    volute,
  };
}

/**
 * The back veneer over a volute (neck-details design: The back veneer covers the volute): a
 * tab laid just over the neck's back, from under the headstock to the crest at the nut. It
 * leaves the volute's sides in the neck's wood and ends in a rounded tab.
 */
export const VOLUTE_TAB = {
  /** The tab leaves this angle of the section uncovered at each edge. */
  edge: (9 * Math.PI) / 180,
  /** The radius of its corners, mm. */
  corner: 4,
  /** How much further its end reaches at the centre than at its sides, mm: a smile. */
  bulge: 8,
  /** How far it lies over the neck: the veneer's lip at the crest, mm. */
  lift: 0.3,
} as const;

function voluteVeneer(model: GuitarModel): BufferGeometry {
  const nutY = model.nut.y;
  const under = model.neck.filter((s) => s.y <= nutY);
  const first = under[0];
  if (!first) return new BufferGeometry();
  // The neck's section at y, between its rows.
  const at = (y: number): NeckSection => {
    const i = Math.max(
      1,
      under.findIndex((s) => s.y >= y),
    );
    const a = under[i - 1] ?? first;
    const b = under[i] ?? a;
    const k = b.y > a.y ? Math.min(1, Math.max(0, (y - a.y) / (b.y - a.y))) : 0;
    const mix = (p: number, q: number) => p + (q - p) * k;
    return {
      ...a,
      y,
      halfWidth: mix(a.halfWidth, b.halfWidth),
      depth: mix(a.depth, b.depth),
      sideDepth: mix(a.sideDepth, b.sideDepth),
      top: mix(a.top, b.top),
    };
  };
  const { edge, corner, bulge, lift } = VOLUTE_TAB;
  const columns = 24;
  const steps = 16;
  const reach = Math.cos(edge);
  const rows = Array.from({ length: steps + 1 }, (_, i) =>
    Array.from({ length: columns + 1 }, (_, j): Vec3 => {
      const angle = edge + ((Math.PI - 2 * edge) * j) / columns;
      const c = Math.cos(angle) / reach;
      const width = at(nutY).halfWidth * reach;
      const u = Math.abs(c) * width - (width - corner);
      const rounded = u > 0 ? corner - Math.sqrt(Math.max(0, corner * corner - u * u)) : 0;
      const end = nutY - bulge * c * c - rounded;
      const y = first.y + ((end - first.y) * i) / steps;
      const s = at(y);
      const [x, , z] = neckPoint(
        {
          ...s,
          halfWidth: s.halfWidth + lift,
          depth: s.depth + lift,
          sideDepth: s.sideDepth + lift,
        },
        angle,
      );
      return [x, y, z];
    }),
  );
  return placedGrid(rows, ([x, y]) => [x / 90 + 0.5, (nutY - y) / 200]);
}

function neck(model: GuitarModel, veneerVolute: boolean, heelCap: boolean) {
  const [c0, c1, c2, c3] = model.fretboard.corners;
  const fretboard = planarUv(
    slab(new Shape([c0, c1, c2, c3].map(v2)), 0, MODEL.fretboardThickness, 0.6),
    70,
    460,
  );
  const dots = merge(
    model.dots.map(([x, y]) => {
      const g = new CircleGeometry(MODEL.dotRadius, 32);
      g.translate(x, -y, MODEL.fretboardThickness + 0.02);
      return g;
    }),
  );
  const nut = new BoxGeometry(model.nut.width, MODEL.nutDepth, MODEL.nutTop);
  nut.translate(0, -(model.nut.y - MODEL.nutDepth / 2), MODEL.nutTop / 2);
  const { neck: back, volute, ...heel } = neckAndHeel(model, veneerVolute, heelCap);
  return {
    parts: { fretboard, frets: merge(fretRods(model)), dots, nut, neck: back, ...heel },
    volute,
  };
}

function headstock(model: GuitarModel, backVeneer: boolean) {
  // Built on the face's own frame (x across, u from the nut, w above the face), then
  // turned back by the tilt about the nut.
  const tilt = (MODEL.headstockTilt * Math.PI) / 180;
  const toWorld = new Matrix4()
    .makeTranslation(0, -model.headstock.pivot[1], 0)
    .multiply(new Matrix4().makeRotationX(-tilt));
  const paddle = new Shape(model.headstock.outline.map(([x, u]) => new Vector2(x, u)));
  const block = planarUv(slab(paddle, -MODEL.headstockThickness, 0, 1.2), 90, 200);
  block.applyMatrix4(toWorld);
  const face = planarUv(new ShapeGeometry(paddle, 8), 90, 200, 0.5, 0);
  face.translate(0, 0, 0.05);
  face.applyMatrix4(toWorld);
  // The back veneer (neck-details): the paddle again, just behind the back and facing it.
  // Built mirrored, then turned half a turn about the u axis, so it lies on the outline.
  let back = new BufferGeometry();
  if (backVeneer) {
    const mirrored = new Shape(model.headstock.outline.map(([x, u]) => new Vector2(-x, u)));
    back = planarUv(new ShapeGeometry(mirrored, 8), 90, 200, 0.5, 0);
    back.rotateY(Math.PI);
    back.translate(0, 0, -MODEL.headstockThickness - 0.05);
    back.applyMatrix4(toWorld);
  }

  const hardware: BufferGeometry[] = [];
  const along = (g: BufferGeometry, x: number, u: number, w: number) => {
    g.translate(x, u, w);
    hardware.push(g);
  };
  for (const t of model.headstock.tuners) {
    const bushing = new CylinderGeometry(4.6, 5, 2.5, 24);
    bushing.rotateX(Math.PI / 2);
    along(bushing, t.x, t.u, 1.25);
    const post = new CylinderGeometry(3, 3, 13, 20);
    post.rotateX(Math.PI / 2);
    along(post, t.x, t.u, 2.5 + 6.5);
    const housing = new BoxGeometry(14, 13, 11);
    along(housing, t.x + t.side * 3, t.u, -MODEL.headstockThickness - 6.5);
    const shaft = new CylinderGeometry(1.6, 1.6, 16, 12);
    shaft.rotateZ(Math.PI / 2);
    along(shaft, t.x + t.side * 16, t.u, -MODEL.headstockThickness - 6.5);
    const button = new SphereGeometry(10, 24, 16);
    button.scale(0.35, 1, 0.8);
    along(button, t.x + t.side * 26, t.u, -MODEL.headstockThickness - 6.5);
  }
  const tuners = merge(hardware);
  tuners.applyMatrix4(toWorld);
  return { headstock: block, headstockFace: face, headstockBack: back, tuners };
}

function bridge(model: GuitarModel) {
  const { x, y, width, depth, shape: kind, cornerRadius: rr } = model.bridge;
  // A rounded rectangle in three.js's frame (Y = −y), from the front edge to the back.
  const shape = new Shape();
  const top = -y;
  const bottom = -(y + depth);
  // Straight edges in 4 mm steps, so the sloping wings have vertices to bend.
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4));
    for (let k = 1; k <= steps; k++) {
      shape.lineTo(x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps);
    }
  };
  // traced-bridge: points closer than 1 mm to the last one kept are dropped, so the
  // bevel cannot spike on a tiny zigzag.
  const traced = model.bridge.outline?.filter(
    (point, i, all) =>
      i === 0 ||
      Math.hypot(point[0] - (all[i - 1] as Point)[0], point[1] - (all[i - 1] as Point)[1]) >= 1,
  );
  if (traced && traced.length >= 3) {
    // The traced outline, its edges in 4 mm steps too.
    const first = traced[0] as Point;
    shape.moveTo(first[0], -first[1]);
    traced.forEach((point, i) => {
      const next = traced[(i + 1) % traced.length] as Point;
      line(point[0], -point[1], next[0], -next[1]);
    });
  } else {
    shape.moveTo(x + rr, top);
    line(x + rr, top, x + width - rr, top);
    shape.quadraticCurveTo(x + width, top, x + width, top - rr);
    shape.lineTo(x + width, bottom + rr);
    shape.quadraticCurveTo(x + width, bottom, x + width - rr, bottom);
    line(x + width - rr, bottom, x + rr, bottom);
    shape.quadraticCurveTo(x, bottom, x, bottom + rr);
    shape.lineTo(x, top - rr);
    shape.quadraticCurveTo(x, top, x + rr, top);
  }
  const block = slab(shape, 0, MODEL.bridgeHeight, 1.5, 2.5);
  // A belly bridge's wings slope down beyond the saddle's reach, and a traced bridge's
  // too; a pyramid bridge's ends slope down over their last PYRAMID_LENGTH; a rectangle
  // stays flat.
  const p = block.getAttribute("position");
  const reach = MODEL.bridgeWingStart;
  const half = width / 2;
  for (let i = 0; i < p.count; i++) {
    const from = Math.abs(p.getX(i));
    if (kind === "belly" || kind === "traced") {
      const wing = Math.min(1, Math.max(0, (from - reach) / reach));
      p.setZ(i, p.getZ(i) * (1 - (1 - MODEL.bridgeWingEnd) * wing));
    } else if (kind === "pyramid") {
      const ramp = Math.min(1, Math.max(0, (from - (half - PYRAMID_LENGTH)) / PYRAMID_LENGTH));
      p.setZ(i, p.getZ(i) * (1 - (1 - MODEL.bridgePyramidEnd) * ramp));
    }
  }
  block.computeVertexNormals();
  planarUv(block, 160, 60);

  const { from, to } = model.saddle;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) + 16;
  const saddleBase = MODEL.bridgeHeight - 3.5;
  const saddle = new BoxGeometry(length, MODEL.saddleWidth, MODEL.saddleTop - saddleBase);
  saddle.rotateZ(-Math.atan2(to[1] - from[1], to[0] - from[0]));
  saddle.translate(
    (from[0] + to[0]) / 2,
    -(from[1] + to[1]) / 2,
    (saddleBase + MODEL.saddleTop) / 2,
  );

  const pins = merge(
    model.pins.map(([px, py]) => {
      const g = new CylinderGeometry(2.9, 2.6, 2.5, 20);
      g.rotateX(Math.PI / 2);
      g.translate(px, -py, MODEL.bridgeHeight + 0.75);
      return g;
    }),
  );
  const pinDots = merge(
    model.pins.map(([px, py]) => {
      const g = new CircleGeometry(1.1, 16);
      g.translate(px, -py, MODEL.bridgeHeight + 2.02);
      return g;
    }),
  );

  const strings = (wound: boolean) =>
    merge(
      model.strings
        .filter((s) => s.wound === wound)
        .flatMap((s) =>
          s.points.slice(1).map((b, i) => {
            const a = s.points[i] as Vec3;
            return rod(world(...a), world(...b), s.radius, 6);
          }),
        ),
    );

  return {
    bridge: block,
    saddle,
    pins,
    pinDots,
    woundStrings: strings(true),
    plainStrings: strings(false),
  };
}

/**
 * Every part's geometry for a design (steel-string), in three.js's frame, with a rosette
 * and a pickguard from parts' photos when given (design-trim).
 */
export function buildGeometries(design: Design, trim: Trim = {}): GuitarGeometries {
  const model = guitarModel(design, trim);
  const details = design.neckDetails ?? NECK_DEFAULTS;
  const veneer = details.backVeneer !== null;
  const { parts, volute } = neck(model, veneer && details.volute, details.heelCap !== null);
  const head = headstock(model, veneer);
  // The back veneer runs over the volute up to its crest (Headstock Veneers on the Model).
  if (volute) head.headstockBack = merge([head.headstockBack, volute]);
  return { ...body(model), ...parts, ...head, ...bridge(model) };
}

export function disposeGeometries(geometries: GuitarGeometries): void {
  for (const name of PART_NAMES) geometries[name].dispose();
}
