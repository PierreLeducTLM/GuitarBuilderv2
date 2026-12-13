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

/** The size of each photo, pixels: portrait, as the guitar stands. */
export const SHOOT_SIZE = { width: 720, height: 960 } as const;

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

/**
 * Renders the guitar from each view on a stage outside the page, once its part photos
 * have loaded (build-story-sharing: Story Guitar Photos; story-guitar design 4), and
 * answers the photos as object URLs; the caller revokes them. Throws when WebGL cannot
 * draw.
 */
export async function shootGuitar(
  { design, woods, trim }: ShootInput,
  views: readonly ViewPreset[],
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
    stage.resize(SHOOT_SIZE.width, SHOOT_SIZE.height);
    stage.setWoods(woods);
    stage.setTrim(trim);
    stage.setDesign(design);
    await settle(pending);
    const photos: Promise<string>[] = [];
    for (const view of views) {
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
