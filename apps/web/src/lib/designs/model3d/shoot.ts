import type { Design } from "@gb/geometry";
import { createFinish, type Finish } from "./finish";
import { createStage, type Stage } from "./stage";
import type { ViewPreset } from "./views";
import {
  browserPhoto,
  createWoodMaterials,
  type ModelTrim,
  type PhotoLoader,
  type WoodChoices,
  type WoodMaterials,
} from "./woods";

/** The height of each photo, pixels: sharp when enlarged, within what a GPU draws well. */
export const SHOOT_HEIGHT = { min: 1600, max: 2880 } as const;

/**
 * The size of each photo, pixels, portrait (3:4) as the guitar stands: as tall as the
 * screen's longer side in device pixels, so a photo opened full size and zoomed stays
 * sharp, within SHOOT_HEIGHT and the GPU's largest drawing size.
 */
export function shootSize(
  screenLongSide: number,
  pixelRatio: number,
  gpuLimit: number,
): { width: number; height: number } {
  const wanted = Math.round(screenLongSide * Math.max(1, pixelRatio || 1));
  const height = Math.min(gpuLimit, SHOOT_HEIGHT.max, Math.max(SHOOT_HEIGHT.min, wanted));
  return { width: Math.round((height * 3) / 4), height };
}

export interface ShootInput {
  design: Design;
  woods: WoodChoices;
  trim: ModelTrim;
}

/** Waits for every photo the materials asked for, including any asked for meanwhile. */
async function settle(pending: Promise<unknown>[]) {
  let seen = -1;
  while (seen !== pending.length) {
    seen = pending.length;
    await Promise.all(pending);
    // The materials' ready callbacks run after the loads; let them rebuild first.
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** The frame as a PNG object URL, its transparent background kept. */
function capture(source: HTMLCanvasElement): Promise<string> {
  // The WebGL buffer may be cleared after this task: copy it now, encode later.
  const copy = document.createElement("canvas");
  copy.width = source.width;
  copy.height = source.height;
  copy.getContext("2d")?.drawImage(source, 0, 0);
  return new Promise((resolve, reject) => {
    copy.toBlob((blob) => {
      if (blob) resolve(URL.createObjectURL(blob));
      else reject(new Error("The photo could not be encoded"));
    }, "image/png");
  });
}

/** A photo's size: portrait as given, or landscape (4:3) with the sides swapped. */
export function viewSize(
  portrait: { width: number; height: number },
  landscape: boolean,
): { width: number; height: number } {
  return landscape ? { width: portrait.height, height: portrait.width } : portrait;
}

/**
 * Renders the guitar from each view on a stage outside the page, once its part photos
 * have loaded (build-story-sharing: Story Guitar Photos; story-guitar design 4), and
 * answers the photos as object URLs; the caller revokes them. The views in `landscape`
 * are shot 4:3 lying down, the others 3:4 standing. Throws when WebGL cannot draw.
 */
export async function shootGuitar(
  { design, woods, trim }: ShootInput,
  views: readonly ViewPreset[],
  landscape: readonly ViewPreset[] = [],
): Promise<string[]> {
  const canvas = document.createElement("canvas");
  const pending: Promise<unknown>[] = [];
  const load: PhotoLoader = (url) => {
    const photo = browserPhoto(url);
    pending.push(photo.catch(() => null));
    return photo;
  };
  let finish: Finish | null = null;
  let materials: WoodMaterials | null = null;
  let stage: Stage | null = null;
  try {
    finish = createFinish();
    materials = createWoodMaterials(undefined, load);
    stage = createStage(canvas, { finish, woods: materials, reducedMotion: true });
    stage.renderer.setPixelRatio(1);
    const gl = stage.renderer.getContext();
    const viewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
    const size = shootSize(
      Math.max(window.screen.width, window.screen.height),
      window.devicePixelRatio,
      Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) as number, viewport[1] ?? Infinity),
    );
    stage.resize(size.width, size.height);
    stage.setWoods(woods);
    stage.setTrim(trim);
    stage.setDesign(design);
    await settle(pending);
    const photos: Promise<string>[] = [];
    let shown = size;
    for (const view of views) {
      const wanted = viewSize(size, landscape.includes(view));
      if (wanted.width !== shown.width || wanted.height !== shown.height) {
        stage.resize(wanted.width, wanted.height);
        shown = wanted;
      }
      // After the resize, so the camera frames the guitar for this photo's shape.
      stage.setView(view, true);
      stage.render();
      photos.push(capture(canvas));
    }
    return await Promise.all(photos);
  } finally {
    // Browsers keep few WebGL contexts: give this one back at once.
    stage?.renderer.forceContextLoss();
    stage?.dispose();
    materials?.dispose();
    finish?.dispose();
  }
}
