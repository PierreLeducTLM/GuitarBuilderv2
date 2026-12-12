import { PART_LIMITS } from "./catalog.ts";

// parts-inventory: Private Photo Storage and Part Photo Limits.

/** `<upload time in ms>_<8 random lowercase letters or digits>.<jpg|png|webp>`. */
export const PHOTO_NAME = /^[0-9]{1,16}_[a-z0-9]{8}\.(jpg|png|webp)$/;

const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** Whether a file can be a part photo: an accepted image type within the size limit. */
export function acceptsPhoto(file: { type: string; size: number }): boolean {
  return file.type in EXTENSIONS && file.size <= PART_LIMITS.fileSize;
}

/** Why a batch of files cannot be added to a part holding `count` photos, if it cannot. */
export function photoBatchProblem(
  files: readonly { type: string; size: number }[],
  count: number,
): "limit" | "kind" | null {
  if (count + files.length > PART_LIMITS.photos) return "limit";
  if (!files.every(acceptsPhoto)) return "kind";
  return null;
}

/** A unique file name for an accepted photo; its extension follows the media type. */
export function partPhotoName(
  mediaType: string,
  now: number = Date.now(),
  randomValues: (array: Uint8Array) => Uint8Array = (array) => crypto.getRandomValues(array),
): string {
  const extension = EXTENSIONS[mediaType];
  if (!extension) throw new Error(`not a part photo type: ${mediaType}`);
  let suffix = "";
  for (const byte of randomValues(new Uint8Array(8))) suffix += ALPHABET[byte % ALPHABET.length];
  return `${now}_${suffix}.${extension}`;
}
