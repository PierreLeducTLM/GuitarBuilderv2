import type { GrayImage, Point } from "@gb/geometry";

/** The long side of a traced photo, in px (sketch-tracing: Choosing a Photo). */
export const TRACE_MAX_SIDE = 1200;

/** A photo ready to trace: its grey pixels, and a URL of the same image to show. */
export interface Photo {
  readonly image: GrayImage;
  readonly url: string;
  readonly width: number;
  readonly height: number;
}

/** The size of an image scaled so that its long side is at most `max`, never enlarged. */
export function scaledSize(width: number, height: number, max = TRACE_MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** RGBA pixels to grey (Rec. 601 luma), one byte per pixel. */
export function toGray(rgba: ArrayLike<number>, width: number, height: number): Uint8Array {
  const gray = new Uint8Array(width * height);
  for (let i = 0; i < gray.length; i++) {
    const r = rgba[i * 4] ?? 255;
    const g = rgba[i * 4 + 1] ?? 255;
    const b = rgba[i * 4 + 2] ?? 255;
    gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return gray;
}

/**
 * Reads a photo on the device, scaled and turned grey, or null when the file is not an
 * image the browser can read. Nothing is uploaded; the caller revokes `url`.
 */
export async function loadPhoto(file: Blob): Promise<Photo | null> {
  let bitmap: ImageBitmap;
  try {
    // createImageBitmap applies the photo's EXIF orientation.
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  const { width, height } = scaledSize(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const pixels = context.getImageData(0, 0, width, height).data;
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.9),
  );
  if (!blob) return null;
  return {
    image: { width, height, data: toGray(pixels, width, height) },
    url: URL.createObjectURL(blob),
    width,
    height,
  };
}

/** Plan coordinates (mm) of a trace to photo pixels, given the two marks and the body length. */
export function planToPhoto(neck: Point, tail: Point, bodyLength: number) {
  const length = Math.hypot(tail[0] - neck[0], tail[1] - neck[1]);
  const ux = (tail[0] - neck[0]) / length;
  const uy = (tail[1] - neck[1]) / length;
  const px = length / bodyLength;
  return ([x, y]: Point): Point => [
    neck[0] + ux * y * px - uy * x * px,
    neck[1] + uy * y * px + ux * x * px,
  ];
}
