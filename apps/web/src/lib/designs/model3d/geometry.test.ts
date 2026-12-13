// @vitest-environment node
import {
  BODY_SHAPES,
  type Design,
  fretDistance,
  guitarModel,
  MODEL,
  NECK_DEFAULTS,
  type NeckDetails,
  newDesignValues,
  type PickguardMotif,
  type RosetteMotif,
} from "@gb/geometry";
import type { BufferGeometry } from "three";
import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  BODY_PARTS,
  buildGeometries,
  disposeGeometries,
  fretRods,
  neckPoint,
  PART_NAMES,
  photoRing,
  tracedPickguard,
} from "./geometry";

const orchestra = (o: Partial<Design> = {}): Design => ({
  ...newDesignValues("steel_string", "orchestra"),
  ...o,
});

function vertices(g: BufferGeometry): Vector3[] {
  const p = g.getAttribute("position");
  return Array.from({ length: p.count }, (_, i) => new Vector3(p.getX(i), p.getY(i), p.getZ(i)));
}

function averageNormal(g: BufferGeometry): Vector3 {
  const n = g.getAttribute("normal");
  const sum = new Vector3();
  for (let i = 0; i < n.count; i++) sum.add(new Vector3(n.getX(i), n.getY(i), n.getZ(i)));
  return sum.divideScalar(n.count);
}

describe("guitar meshes", () => {
  const design = orchestra();
  const model = guitarModel(design);
  const parts = buildGeometries(design);

  it("builds every part, free of NaN, with normals and UVs", () => {
    expect(Object.keys(parts).sort()).toEqual([...PART_NAMES].sort());
    // Without a rosette from a photo, its ring is empty; without a back veneer, so is it.
    expect(parts.rosettePhoto.getAttribute("position")).toBeUndefined();
    expect(parts.headstockBack.getAttribute("position")).toBeUndefined();
    for (const name of PART_NAMES.filter((p) => p !== "rosettePhoto" && p !== "headstockBack")) {
      const g = parts[name];
      const p = g.getAttribute("position");
      expect(p.count, name).toBeGreaterThan(0);
      expect(Array.from(p.array).every(Number.isFinite), name).toBe(true);
      expect(g.getAttribute("normal"), name).toBeDefined();
      expect(Array.from(g.getAttribute("normal").array).every(Number.isFinite), name).toBe(true);
      expect(g.getAttribute("uv"), name).toBeDefined();
    }
    expect(BODY_PARTS.every((p) => PART_NAMES.includes(p))).toBe(true);
  });

  it("puts the top's edge vertices on the outline or the soundhole, within 0.01 mm", () => {
    const { cy, r } = model.soundhole;
    for (const v of vertices(parts.top)) {
      expect(v.z).toBe(0);
      const y = -v.y;
      const onHole = Math.abs(Math.hypot(v.x, y - cy) - r) < 0.01;
      const onOutline = Math.abs(Math.abs(v.x) - model.halfWidthAt(y)) < 0.01;
      expect(onHole || onOutline, `${v.x}, ${y}`).toBe(true);
    }
    expect(averageNormal(parts.top).z).toBeCloseTo(1, 5);
  });

  it("takes the sides from the top's plane down to −depthAt(y)", () => {
    const B = MODEL.bindingWidth;
    let bottoms = 0;
    for (const v of vertices(parts.sideBindingBottom)) {
      const depth = model.depthAt(-v.y);
      const atBottom = Math.abs(v.z + depth) < 1e-3;
      const atBand = Math.abs(v.z + depth - B) < 1e-3;
      expect(atBottom || atBand).toBe(true);
      if (atBottom) bottoms++;
      expect(Math.abs(Math.abs(v.x) - model.halfWidthAt(-v.y))).toBeLessThan(0.01);
    }
    expect(bottoms).toBeGreaterThan(400);
    const top = vertices(parts.sideBindingTop).map((v) => v.z);
    expect(new Set(top.map((z) => Math.round(z * 1000) / 1000))).toEqual(new Set([0, -B]));
    const box = new Box3().setFromBufferAttribute(parts.sides.getAttribute("position") as never);
    expect(box.max.z).toBeCloseTo(-B, 5);
    expect(box.min.z).toBeCloseTo(-105 + B, 3);
  });

  it("points the sides outward and the back down", () => {
    // The sides around the lower bout face away from the centreline.
    const n = parts.sides.getAttribute("normal");
    const p = parts.sides.getAttribute("position");
    let outward = 0;
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getX(i)) > 100) outward += Math.sign(p.getX(i)) * n.getX(i) > 0 ? 1 : -1;
    }
    expect(outward).toBeGreaterThan(0);
    expect(averageNormal(parts.back).z).toBeLessThan(-0.9);
    expect(averageNormal(parts.topBinding).z).toBeCloseTo(1, 5);
    expect(averageNormal(parts.backBinding).z).toBeLessThan(-0.9);
  });

  it("arches the back by backZ", () => {
    for (const v of vertices(parts.back)) {
      expect(v.z).toBeCloseTo(model.backZ(v.x, -v.y), 3);
    }
    const lowest = Math.min(...vertices(parts.back).map((v) => v.z));
    expect(lowest).toBeLessThan(-model.depthAt(246) - 3.9);
  });

  it("lays fret n at d(n) from the nut, across the fretboard", () => {
    const rods = fretRods(model);
    expect(rods).toHaveLength(20);
    rods.forEach((g, i) => {
      const box = new Box3().setFromBufferAttribute(g.getAttribute("position") as never);
      const centre = box.getCenter(new Vector3());
      expect(-centre.y - model.nut.y).toBeCloseTo(fretDistance(645.2, i + 1), 3);
      expect(box.max.x).toBeCloseTo(model.frets[i]?.halfWidth ?? 0, 3);
      expect(centre.z).toBeCloseTo(MODEL.fretboardThickness, 5);
    });
    expect(parts.frets.getAttribute("position").count).toBe(
      rods.reduce((n, g) => n + g.getAttribute("position").count, 0),
    );
  });

  it("builds the fretboard 6 mm thick within its outline, and the nut at its face", () => {
    const fb = new Box3().setFromBufferAttribute(parts.fretboard.getAttribute("position") as never);
    expect(fb.min.z).toBeCloseTo(0, 5);
    expect(fb.max.z).toBeCloseTo(6, 5);
    expect(-fb.max.y).toBeCloseTo(model.nut.y, 3);
    expect(-fb.min.y).toBeCloseTo(model.fretboard.endY, 3);
    const nut = new Box3().setFromBufferAttribute(parts.nut.getAttribute("position") as never);
    expect(-nut.min.y).toBeCloseTo(model.nut.y, 3);
    expect(nut.max.x - nut.min.x).toBeCloseTo(44.5, 3);
  });

  it("tilts the headstock back from the nut", () => {
    const head = new Box3().setFromBufferAttribute(
      parts.headstock.getAttribute("position") as never,
    );
    const end = model.headstockPoint(0, 175, 0);
    expect(head.max.y).toBeCloseTo(-end[1], 0);
    expect(head.max.z).toBeLessThan(0.5);
    expect(head.min.z).toBeLessThan(end[2] - 13);
    // The face lies on the tilted plane: z = −(Y − nutY) × tan 14°, with Y = −y.
    const tan = Math.tan((14 * Math.PI) / 180);
    for (const v of vertices(parts.headstockFace)) {
      expect(v.z).toBeCloseTo(
        -(v.y + model.nut.y) * tan + 0.05 / Math.cos((14 * Math.PI) / 180),
        3,
      );
    }
  });

  it("runs the strings to their posts, and keeps the bridge on its footprint", () => {
    const bridge = new Box3().setFromBufferAttribute(
      parts.bridge.getAttribute("position") as never,
    );
    expect(bridge.min.x).toBeCloseTo(-76, 3);
    expect(bridge.max.x).toBeCloseTo(76, 3);
    expect(-bridge.max.y).toBeCloseTo(model.bridge.y, 3);
    expect(-bridge.min.y).toBeCloseTo(model.bridge.y + model.bridge.depth, 3);
    expect(bridge.max.z).toBeCloseTo(MODEL.bridgeHeight, 3);
    const wound = new Box3().setFromBufferAttribute(
      parts.woundStrings.getAttribute("position") as never,
    );
    const plain = new Box3().setFromBufferAttribute(
      parts.plainStrings.getAttribute("position") as never,
    );
    expect(wound.min.x).toBeLessThan(plain.min.x);
    expect(wound.max.y).toBeGreaterThan(-model.nut.y);
  });

  it("builds each bridge shape on the same footprint, with its own ends", () => {
    const H = MODEL.bridgeHeight;
    const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
    // The height of each shape's top at |x| from the centreline.
    const profiles = {
      belly: (x: number) => H * (1 - (1 - MODEL.bridgeWingEnd) * clamp01((x - 38) / 38)),
      rectangle: () => H,
      pyramid: (x: number) => H * (1 - (1 - MODEL.bridgePyramidEnd) * clamp01((x - 60) / 16)),
    } as const;
    for (const [bridgeShape, profile] of Object.entries(profiles)) {
      const g = buildGeometries(orchestra({ bridgeShape: bridgeShape as keyof typeof profiles }));
      const box = new Box3().setFromBufferAttribute(g.bridge.getAttribute("position") as never);
      expect(box.min.x).toBeCloseTo(-76, 3);
      expect(box.max.x).toBeCloseTo(76, 3);
      expect(box.max.z).toBeCloseTo(H, 3);
      // No vertex rises above the profile, and the top follows it out to the ends.
      const vs = vertices(g.bridge);
      for (const v of vs) expect(v.z).toBeLessThanOrEqual(profile(Math.abs(v.x)) + 1e-4);
      const ends = vs.filter((v) => Math.abs(v.x) > 66 && Math.abs(v.x) < 72);
      const closest = Math.max(...ends.map((v) => v.z / profile(Math.abs(v.x))));
      expect(closest).toBeGreaterThan(0.97);
      disposeGeometries(g);
    }
  });

  it("extrudes a traced bridge's outline, its wings sloping like a belly bridge (traced-bridge)", () => {
    const outline = {
      width: 160,
      depth: 30,
      points: [
        [0, 0],
        [1, 0],
        [1, 0.5],
        [0.5, 0.6],
        [0, 1],
      ] as [number, number][],
    };
    const design = orchestra({ bridgeShape: "traced", bridgeOutline: outline });
    const model = guitarModel(design);
    const g = buildGeometries(design);
    const box = new Box3().setFromBufferAttribute(g.bridge.getAttribute("position") as never);
    expect(box.min.x).toBeCloseTo(-80, 3);
    expect(box.max.x).toBeCloseTo(80, 3);
    expect(-box.max.y).toBeCloseTo(model.bridge.y, 3);
    expect(-box.min.y).toBeCloseTo(model.bridge.y + 30, 3);
    expect(box.max.z).toBeCloseTo(MODEL.bridgeHeight, 3);
    const wing = (x: number) =>
      MODEL.bridgeHeight *
      (1 - (1 - MODEL.bridgeWingEnd) * Math.min(1, Math.max(0, (x - 38) / 38)));
    for (const v of vertices(g.bridge)) expect(v.z).toBeLessThanOrEqual(wing(Math.abs(v.x)) + 1e-4);
    disposeGeometries(g);
  });

  it("shapes the heel by its style (neck-details)", () => {
    const at = (neckDetails: Partial<NeckDetails>) =>
      buildGeometries(orchestra({ neckDetails: { ...NECK_DEFAULTS, ...neckDetails } }));
    const model = guitarModel(orchestra());
    const cap = model.neck[model.neck.length - 1];
    if (!cap) throw new Error("no neck");
    // At the cap, halfway down its side: Square is the widest, Pointed the narrowest.
    const side = (style: NeckDetails["heelStyle"]) =>
      Math.abs(neckPoint(style, cap, Math.PI / 4)[0]);
    expect(side("square")).toBeGreaterThan(side("rounded"));
    expect(side("rounded")).toBeGreaterThan(side("pointed"));
    // Every style reaches the cap's depth at the centreline, and its edge stays at the top.
    for (const style of ["rounded", "pointed", "square"] as const) {
      expect(neckPoint(style, cap, Math.PI / 2)[2]).toBeCloseTo(-cap.depth, 10);
      expect(neckPoint(style, cap, 0)[2]).toBe(0);
      const g = at({ heelStyle: style });
      const box = new Box3().setFromBufferAttribute(g.heelCap.getAttribute("position") as never);
      expect(box.min.z).toBeCloseTo(-(92 - 2), 1);
      disposeGeometries(g);
    }
    // A shorter heel and no gap: the cap is the body's depth at the neck.
    const short = at({ heelLength: 60, heelGap: 0 });
    const capBox = new Box3().setFromBufferAttribute(
      short.heelCap.getAttribute("position") as never,
    );
    expect(capBox.min.z).toBeCloseTo(-92, 1);
    disposeGeometries(short);
  });

  it("carves a volute behind the nut, under the headstock's face (neck-details)", () => {
    const plain = new Box3().setFromBufferAttribute(parts.neck.getAttribute("position") as never);
    const g = buildGeometries(
      orchestra({ neckDetails: { ...NECK_DEFAULTS, volute: true, voluteLength: 40 } }),
    );
    const neckBox = new Box3().setFromBufferAttribute(g.neck.getAttribute("position") as never);
    // The neck reaches further behind the nut, and nothing rises above the tilted face.
    expect(neckBox.max.y).toBeGreaterThan(plain.max.y);
    const tan = Math.tan((14 * Math.PI) / 180);
    for (const v of vertices(g.neck)) {
      if (v.y > -model.nut.y) expect(v.z).toBeLessThanOrEqual(-(v.y + model.nut.y) * tan + 1e-4);
    }
    // At the nut, the back is 5 mm deeper than without a volute.
    const deepest = (geometry: BufferGeometry) =>
      Math.min(
        ...vertices(geometry)
          .filter((v) => Math.abs(v.y + model.nut.y) < 1e-3)
          .map((v) => v.z),
      );
    expect(deepest(g.neck) - deepest(parts.neck)).toBeCloseTo(-5, 3);
    disposeGeometries(g);
  });

  it("lays a back veneer on the headstock's back, facing away (neck-details)", () => {
    const g = buildGeometries(
      orchestra({ neckDetails: { ...NECK_DEFAULTS, backVeneer: "maple" } }),
    );
    const back = g.headstockBack;
    expect(back.getAttribute("position").count).toBeGreaterThan(0);
    expect(back.getAttribute("uv")).toBeDefined();
    const face = new Box3().setFromBufferAttribute(
      g.headstockFace.getAttribute("position") as never,
    );
    const box = new Box3().setFromBufferAttribute(back.getAttribute("position") as never);
    expect(box.min.x).toBeCloseTo(face.min.x, 3);
    expect(box.max.x).toBeCloseTo(face.max.x, 3);
    // Behind the face by the headstock's thickness, along the face's normal.
    const tilt = (14 * Math.PI) / 180;
    expect(averageNormal(back).z).toBeLessThan(-0.9);
    expect(averageNormal(back).y).toBeCloseTo(-Math.sin(tilt), 2);
    for (const v of vertices(back)) {
      const w = -(v.y + model.nut.y) * Math.sin(tilt) - v.z * Math.cos(tilt);
      expect(w).toBeCloseTo(MODEL.headstockThickness + 0.05, 3);
    }
    disposeGeometries(g);
  });

  it("builds the headstock of each shape", () => {
    for (const headstockShape of ["tapered", "crowned"] as const) {
      const g = buildGeometries(orchestra({ headstockShape }));
      const box = new Box3().setFromBufferAttribute(
        g.headstockFace.getAttribute("position") as never,
      );
      expect(box.max.x).toBeCloseTo(38, 1);
      for (const v of vertices(g.headstockFace)) expect(Number.isFinite(v.z)).toBe(true);
      disposeGeometries(g);
    }
  });

  it("follows every built-in steel-string shape", () => {
    for (const shape of ["orchestra", "dreadnought"] as const) {
      const d = { ...newDesignValues("steel_string", shape), curve: BODY_SHAPES[shape].curve };
      const g = buildGeometries(d);
      const box = new Box3().setFromBufferAttribute(g.top.getAttribute("position") as never);
      expect(-box.min.y).toBeCloseTo(d.bodyLength, 3);
      expect(box.max.x * 2).toBeCloseTo(d.lowerBoutWidth, 1);
      disposeGeometries(g);
    }
  });

  it("rebuilds the Orchestra defaults quickly", () => {
    const start = performance.now();
    const g = buildGeometries(design);
    const elapsed = performance.now() - start;
    disposeGeometries(g);
    // Reported rather than enforced: CI machines vary (task 5.2).
    console.info(`Rebuild of the Orchestra defaults: ${elapsed.toFixed(1)} ms`);
    expect(elapsed).toBeGreaterThan(0);
  });
});

describe("rosette and pickguard from photos (design-trim)", () => {
  const design = orchestra();
  const rosette: RosetteMotif = {
    kind: "rosette",
    photo: "1700000000001_bcdefghi.png",
    size: [1000, 800],
    neck: "top",
    centre: [500, 400],
    inner: 360,
    outer: 400,
    diameter: 120,
  };
  const pickguard: PickguardMotif = {
    kind: "pickguard",
    photo: "1700000000000_abcdefgh.jpg",
    size: [100, 100],
    neck: "top",
    outline: [
      [10, 10],
      [90, 10],
      [90, 90],
      [10, 90],
    ],
    length: 30,
  };

  it("builds no pickguard when the design has none", () => {
    expect(buildGeometries(design).pickguard.getAttribute("position").count).toBeGreaterThan(0);
    for (const trim of [{ noPickguard: true }, { noPickguard: true, pickguard }]) {
      expect(buildGeometries(design, trim).pickguard.getAttribute("position")).toBeUndefined();
    }
  });
  const parts = buildGeometries(design, { rosette, pickguard });
  const uvs = (g: BufferGeometry) => {
    const uv = g.getAttribute("uv");
    return Array.from({ length: uv.count }, (_, i) => [uv.getX(i), uv.getY(i)] as const);
  };

  it("replaces the rings with one ring of the photo, 54 to 60 mm around the soundhole", () => {
    for (const ring of ["rosettePurfling", "rosetteBinding", "rosetteAbalone"] as const) {
      expect(parts[ring].getAttribute("position")).toBeUndefined();
    }
    const cy = design.soundholePosition;
    const radii = vertices(parts.rosettePhoto).map((v) => Math.hypot(v.x, v.y + cy));
    expect(Math.min(...radii)).toBeCloseTo(54, 4);
    expect(Math.max(...radii)).toBeCloseTo(60, 4);
  });

  it("maps the ring to the square of the rosette's diameter, the top towards the neck", () => {
    const g = photoRing(45, 60, 146);
    const points = vertices(g);
    uvs(g).forEach(([u, v], i) => {
      const p = points[i] as Vector3;
      expect(u).toBeCloseTo(0.5 + p.x / 120, 6);
      expect(v).toBeCloseTo(0.5 + (p.y + 146) / 120, 6);
    });
    expect(Math.max(...uvs(g).map(([, v]) => v))).toBeCloseTo(1, 6);
  });

  it("triangulates the traced pickguard facing up, with its photo coordinates", () => {
    const g = tracedPickguard(
      [
        [0, 0],
        [10, 0],
        [10, 10],
        [0, 10],
      ],
      [
        [0, 1],
        [1, 1],
        [1, 0],
        [0, 0],
      ],
    );
    expect(g.getIndex()?.count).toBe(6);
    expect(averageNormal(g).z).toBe(1);
    // The faces wind counterclockwise as seen from above.
    const index = g.getIndex()?.array ?? [];
    const p = vertices(g);
    const [a, b, c] = [0, 1, 2].map((k) => p[index[k] as number] as Vector3) as [
      Vector3,
      Vector3,
      Vector3,
    ];
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    expect(cross).toBeGreaterThan(0);
    expect(uvs(g)[2]).toEqual([1, 0]);
  });

  it("builds the traced pickguard on the top", () => {
    const placed = guitarModel(design, { pickguard });
    expect(parts.pickguard.getAttribute("position").count).toBe(placed.pickguard.length);
    for (const v of vertices(parts.pickguard)) expect(v.z).toBeCloseTo(0.1, 6);
  });
});
