// @vitest-environment node

import type { PickguardMotif, RosetteMotif } from "@gb/geometry";
import { BODY_SHAPES, type Design, guitarModel, newDesignValues, sideLength } from "@gb/geometry";
import { finish } from "@gb/ui/tokens";
import { describe, expect, it, vi } from "vitest";
import type { CanvasFactory } from "./finish";
import {
  coverCrop,
  createWoodMaterials,
  drawPhoto,
  drawRosette,
  PHOTO_SLOTS,
  type PhotoImage,
  PICKGUARD_CANVAS,
  photoRegions,
  photoSurfaces,
  pickguardCanvasSize,
  ROSETTE_CANVAS,
  ROSETTE_FADE,
  slotPhoto,
} from "./woods";

const orchestra: Design = {
  ...newDesignValues("steel_string", "orchestra"),
  guitarType: "steel_string",
  curve: BODY_SHAPES.orchestra.curve,
};

/** A 2D context that records each call with its arguments, and the fill colours. */
function recorder() {
  const calls: [string, ...unknown[]][] = [];
  const fills: string[] = [];
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args: unknown[]) => {
        calls.push([String(key), ...args]);
        if (key === "createRadialGradient") {
          return { addColorStop: (...stop: unknown[]) => calls.push(["addColorStop", ...stop]) };
        }
      };
    },
    set(target, key, value) {
      target[key] = value;
      if (key === "fillStyle") fills.push(String(value));
      return true;
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls, fills };
}

const image = (width: number, height: number) => ({ width, height }) as unknown as PhotoImage;
const names = (calls: [string, ...unknown[]][]) => calls.map(([name]) => name);

describe("Part Photos on the Model", () => {
  it("shows photos on the top, back and sides only", () => {
    expect([...PHOTO_SLOTS]).toEqual(["top", "back", "sides"]);
    const choice = { species: "spruce" as const, pieces: 2 as const, photo: "https://p/1.jpg" };
    expect(slotPhoto("top", choice)).toBe("https://p/1.jpg");
    expect(slotPhoto("sides", choice)).toBe("https://p/1.jpg");
    expect(slotPhoto("neck", choice)).toBeNull();
    expect(slotPhoto("fretboard", choice)).toBeNull();
    expect(slotPhoto("top", { ...choice, photo: null })).toBeNull();
    expect(slotPhoto("top", undefined)).toBeNull();
  });

  it("measures the surfaces the textures stand for", () => {
    const surfaces = photoSurfaces(guitarModel(orchestra));
    expect(surfaces.top.u).toBeCloseTo(orchestra.lowerBoutWidth, 6);
    expect(surfaces.top.v).toBe(orchestra.bodyLength);
    expect(surfaces.back).toEqual(surfaces.top);
    // Once around the outline: both sides of the body.
    expect(surfaces.sides.u).toBeCloseTo(2 * sideLength(orchestra), 0);
    expect(surfaces.sides.v).toBeCloseTo(orchestra.depthTail, 6);
  });

  it("covers the whole surface for one piece and bookmatches two", () => {
    const surface = { u: 381, v: 492 };
    expect(photoRegions(surface, 1)).toEqual([{ x: 0, width: 1, mm: surface, mirror: false }]);
    expect(photoRegions(surface, 2)).toEqual([
      { x: 0, width: 0.5, mm: { u: 190.5, v: 492 }, mirror: false },
      { x: 0.5, width: 0.5, mm: { u: 190.5, v: 492 }, mirror: true },
    ]);
  });

  it("turns a photo so its long side runs along the board, then crops it to cover", () => {
    // A landscape photo of a top half (190.5 across, 492 along): turned, then cropped
    // along its length to the half's proportions.
    const top = coverCrop(4000, 1000, { u: 190.5, v: 492 });
    expect(top.turn).toBe(true);
    expect(top.width).toBe(1000);
    expect(top.height).toBeCloseTo((1000 * 492) / 190.5, 6);
    expect(top.x).toBe(0);
    expect(top.y).toBeCloseTo((4000 - top.height) / 2, 6);
    // A portrait photo for a long side strip is turned too; a landscape one is not.
    expect(coverCrop(600, 3000, { u: 1498, v: 105 }).turn).toBe(true);
    const side = coverCrop(3000, 600, { u: 1498, v: 105 });
    expect(side.turn).toBe(false);
    // Narrower than the strip's proportions: its full width, cropped in height.
    expect(side.width).toBe(3000);
    expect(side.height).toBeCloseTo((3000 * 105) / 1498, 6);
    expect(side.y).toBeCloseTo((600 - side.height) / 2, 6);
    // Wider than the region: the photo is cropped across instead.
    const wide = coverCrop(3000, 100, { u: 1498, v: 105 });
    expect(wide.height).toBe(100);
    expect(wide.width).toBeCloseTo((100 * 1498) / 105, 6);
    expect(wide.x).toBeCloseTo((3000 - wide.width) / 2, 6);
    // A square photo is never turned.
    expect(coverCrop(1000, 1000, { u: 190.5, v: 492 }).turn).toBe(false);
  });

  it("draws the photo in each region, mirrored on the second half", () => {
    const { ctx, calls } = recorder();
    drawPhoto(ctx, 1024, 2048, image(1000, 3000), photoRegions({ u: 381, v: 492 }, 2));
    expect(names(calls).filter((name) => name === "drawImage")).toHaveLength(2);
    expect(calls.filter(([name]) => name === "rect")).toEqual([
      ["rect", 0, 0, 512, 2048],
      ["rect", 512, 0, 512, 2048],
    ]);
    const mirrors = calls.filter(([name, x, y]) => name === "scale" && x === -1 && y === 1);
    expect(mirrors).toHaveLength(1);
    expect(names(calls)).not.toContain("rotate");
    // Each region is drawn inside save/restore, so the clip and transform do not leak.
    expect(names(calls).filter((name) => name === "save")).toHaveLength(2);
    expect(names(calls).filter((name) => name === "restore")).toHaveLength(2);
  });

  it("turns a landscape photo of a top", () => {
    const { ctx, calls } = recorder();
    drawPhoto(ctx, 1024, 2048, image(3000, 1000), photoRegions({ u: 381, v: 492 }, 1));
    expect(calls).toContainEqual(["rotate", Math.PI / 2]);
    expect(calls).toContainEqual(["translate", 1000, 0]);
  });
});

/** A loader whose photos load when the test says so. */
function deferredLoader() {
  const pending = new Map<string, { resolve: (image: PhotoImage) => void; reject: () => void }>();
  const load = vi.fn(
    (url: string) =>
      new Promise<PhotoImage>((resolve, reject) => {
        pending.set(url, { resolve, reject: () => reject(new Error("failed")) });
      }),
  );
  return { load, pending };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("Photo materials", () => {
  const surface = { u: 381, v: 492 };

  function setup() {
    const contexts: ReturnType<typeof recorder>[] = [];
    const canvas: CanvasFactory = (width, height) => {
      const recorded = recorder();
      contexts.push(recorded);
      return { width, height, getContext: () => recorded.ctx } as unknown as HTMLCanvasElement;
    };
    const loader = deferredLoader();
    const woods = createWoodMaterials(canvas, loader.load);
    return { woods, loader, contexts };
  }

  it("shows nothing until the photo loads, then calls back once ready", async () => {
    const { woods, loader } = setup();
    const ready = vi.fn();
    expect(woods.photoMaterial("top", "https://p/a.jpg", 2, surface, ready)).toBeNull();
    // A second slot waiting for the same photo does not load it again.
    expect(woods.photoMaterial("back", "https://p/a.jpg", 2, surface, ready)).toBeNull();
    expect(loader.load).toHaveBeenCalledTimes(1);
    loader.pending.get("https://p/a.jpg")?.resolve(image(1000, 3000));
    await flush();
    expect(ready).toHaveBeenCalledTimes(1);
    const material = woods.photoMaterial("top", "https://p/a.jpg", 2, surface, ready);
    expect(material).not.toBeNull();
    expect(woods.photoMaterial("top", "https://p/a.jpg", 2, surface, ready)).toBe(material);
    expect(woods.size).toBe(1);
  });

  it("keeps the centre strip on a two-piece back", async () => {
    const { woods, loader, contexts } = setup();
    woods.photoMaterial("back", "https://p/b.jpg", 2, surface, () => {});
    loader.pending.get("https://p/b.jpg")?.resolve(image(1000, 3000));
    await flush();
    woods.photoMaterial("back", "https://p/b.jpg", 2, surface, () => {});
    expect(contexts.at(-1)?.fills).toContain(finish.solid.ivoroid);
    woods.photoMaterial("top", "https://p/b.jpg", 2, surface, () => {});
    expect(contexts.at(-1)?.fills).not.toContain(finish.solid.ivoroid);
    // Back Centre Strip: a design without one draws the bookmatched photo alone.
    const plain = woods.photoMaterial("back", "https://p/b.jpg", 2, surface, () => {}, false);
    expect(contexts.at(-1)?.fills).not.toContain(finish.solid.ivoroid);
    expect(woods.photoMaterial("back", "https://p/b.jpg", 2, surface, () => {}, false)).toBe(plain);
  });

  it("shows the photo under blonde shellac, before the centre strip", async () => {
    const pixels = new Uint8ClampedArray([140, 95, 75, 255]);
    const calls: string[] = [];
    const canvas: CanvasFactory = (width, height) => {
      const recorded = recorder();
      const ctx = new Proxy(recorded.ctx as unknown as Record<string, unknown>, {
        get(target, key) {
          if (key === "getImageData") return () => ({ data: pixels });
          if (key === "putImageData") return () => calls.push("putImageData");
          const value = target[key as string];
          return typeof value === "function"
            ? (...args: unknown[]) => {
                calls.push(String(key));
                return (value as (...a: unknown[]) => unknown)(...args);
              }
            : value;
        },
      });
      return { width, height, getContext: () => ctx } as unknown as HTMLCanvasElement;
    };
    const loader = deferredLoader();
    const woods = createWoodMaterials(canvas, loader.load);
    woods.photoMaterial("back", "https://p/s.jpg", 2, surface, () => {});
    loader.pending.get("https://p/s.jpg")?.resolve(image(1000, 3000));
    await flush();
    woods.photoMaterial("back", "https://p/s.jpg", 2, surface, () => {});
    expect([...pixels]).toEqual([95, 55, 39, 255]);
    expect(calls.lastIndexOf("drawImage")).toBeLessThan(calls.indexOf("putImageData"));
    expect(calls.indexOf("putImageData")).toBeLessThan(calls.lastIndexOf("fillRect"));
  });

  it("redraws for a resized design and lets the previous drawing go", async () => {
    const { woods, loader } = setup();
    woods.photoMaterial("top", "https://p/c.jpg", 1, surface, () => {});
    loader.pending.get("https://p/c.jpg")?.resolve(image(1000, 3000));
    await flush();
    const first = woods.photoMaterial("top", "https://p/c.jpg", 1, surface, () => {});
    const disposed = vi.fn();
    first?.addEventListener("dispose", disposed);
    const second = woods.photoMaterial("top", "https://p/c.jpg", 1, { u: 400, v: 500 }, () => {});
    expect(second).not.toBe(first);
    expect(disposed).toHaveBeenCalledTimes(1);
    expect(woods.size).toBe(1);
  });

  it("stays without a photo when it cannot be loaded", async () => {
    const { woods, loader } = setup();
    const ready = vi.fn();
    woods.photoMaterial("sides", "https://p/d.jpg", 2, surface, ready);
    loader.pending.get("https://p/d.jpg")?.reject();
    await flush();
    expect(ready).not.toHaveBeenCalled();
    expect(woods.photoMaterial("sides", "https://p/d.jpg", 2, surface, ready)).toBeNull();
    expect(loader.load).toHaveBeenCalledTimes(1);
  });

  it("disposes of its photo materials, and ignores a photo that loads afterwards", async () => {
    const { woods, loader } = setup();
    const ready = vi.fn();
    woods.photoMaterial("top", "https://p/e.jpg", 1, surface, ready);
    woods.photoMaterial("top", "https://p/f.jpg", 1, surface, ready);
    loader.pending.get("https://p/e.jpg")?.resolve(image(1000, 3000));
    await flush();
    woods.photoMaterial("top", "https://p/e.jpg", 1, surface, ready);
    expect(woods.size).toBe(1);
    ready.mockClear();
    woods.dispose();
    expect(woods.size).toBe(0);
    loader.pending.get("https://p/f.jpg")?.resolve(image(1000, 3000));
    await flush();
    expect(ready).not.toHaveBeenCalled();
  });
});

describe("Rosette and pickguard textures (design-trim)", () => {
  const rosette: RosetteMotif = {
    kind: "rosette",
    photo: "1700000000000_abcdefgh.jpg",
    size: [1000, 800],
    neck: "top",
    centre: [500, 400],
    inner: 300,
    outer: 400,
    diameter: 120,
  };
  const pickguard: PickguardMotif = {
    kind: "pickguard",
    photo: "1700000000001_bcdefghi.png",
    size: [600, 900],
    neck: "top",
    outline: [
      [10, 10],
      [500, 40],
      [550, 800],
    ],
    length: 150,
  };

  it("draws the square around the rosette's centre, fading out at the outer edge", () => {
    const { ctx, calls } = recorder();
    drawRosette(ctx, 1024, image(1000, 800), rosette);
    expect(calls[0]).toEqual(["clearRect", 0, 0, 1024, 1024]);
    expect(calls.find(([name]) => name === "createRadialGradient")).toEqual([
      "createRadialGradient",
      512,
      512,
      512 * (1 - ROSETTE_FADE),
      512,
      512,
      512,
    ]);
    expect(ctx.globalCompositeOperation).toBe("source-over");
    expect(calls.at(-1)).toEqual(["fillRect", 0, 0, 1024, 1024]);
    expect(calls.find(([name]) => name === "drawImage")).toEqual([
      "drawImage",
      expect.anything(),
      100,
      0,
      800,
      800,
      -512,
      -512,
      1024,
      1024,
    ]);
  });

  it("follows the photo when it loads at another size than it was marked on", () => {
    const { ctx, calls } = recorder();
    drawRosette(ctx, 1024, image(2000, 1600), rosette);
    expect(calls.find(([name]) => name === "drawImage")).toEqual([
      "drawImage",
      expect.anything(),
      200,
      0,
      1600,
      1600,
      -512,
      -512,
      1024,
      1024,
    ]);
  });

  it("turns the rosette so the photo's neck side faces the neck", () => {
    const turn = (neck: RosetteMotif["neck"]) => {
      const { ctx, calls } = recorder();
      drawRosette(ctx, 1024, image(1000, 800), { ...rosette, neck });
      return calls;
    };
    const top = turn("top");
    expect(names(top).slice(0, 6)).toEqual([
      "clearRect",
      "save",
      "translate",
      "rotate",
      "drawImage",
      "restore",
    ]);
    expect(top.find(([name]) => name === "translate")).toEqual(["translate", 512, 512]);
    const angle = (neck: RosetteMotif["neck"]) =>
      turn(neck).find(([name]) => name === "rotate")?.[1] as number;
    expect(angle("top")).toBe(0);
    // A neck on the photo's right is turned a quarter counterclockwise to the top.
    expect(angle("right")).toBeCloseTo(-Math.PI / 2, 12);
    expect(angle("bottom")).toBeCloseTo(Math.PI, 12);
    expect(angle("left")).toBeCloseTo(Math.PI / 2, 12);
  });

  it("keeps a pickguard photo's proportions, at most 2048 pixels long", () => {
    expect(ROSETTE_CANVAS).toBe(1024);
    expect(pickguardCanvasSize(600, 900)).toEqual([600, 900]);
    expect(pickguardCanvasSize(3000, 4096)).toEqual([1500, PICKGUARD_CANVAS]);
  });

  it("shows nothing until the photo loads, then one material per photo and marks", async () => {
    const contexts: ReturnType<typeof recorder>[] = [];
    const canvas: CanvasFactory = (width, height) => {
      const recorded = recorder();
      contexts.push(recorded);
      return { width, height, getContext: () => recorded.ctx } as unknown as HTMLCanvasElement;
    };
    const loader = deferredLoader();
    const woods = createWoodMaterials(canvas, loader.load);
    const ready = vi.fn();
    expect(woods.trimMaterial("rosette", "https://p/r.jpg", rosette, ready)).toBeNull();
    expect(woods.trimMaterial("pickguard", "https://p/g.png", pickguard, ready)).toBeNull();
    loader.pending.get("https://p/r.jpg")?.resolve(image(1000, 800));
    loader.pending.get("https://p/g.png")?.reject();
    await flush();
    expect(ready).toHaveBeenCalledTimes(1);
    const material = woods.trimMaterial("rosette", "https://p/r.jpg", rosette, ready);
    expect(material).not.toBeNull();
    expect(woods.trimMaterial("rosette", "https://p/r.jpg", rosette, ready)).toBe(material);
    const moved = { ...rosette, centre: [510, 400] as const };
    expect(woods.trimMaterial("rosette", "https://p/r.jpg", moved, ready)).not.toBe(material);
    // A pickguard photo that cannot be loaded leaves the default pickguard.
    expect(woods.trimMaterial("pickguard", "https://p/g.png", pickguard, ready)).toBeNull();
    woods.dispose();
    expect(woods.size).toBe(0);
  });
});
