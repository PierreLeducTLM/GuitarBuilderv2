/** parts-inventory: Private Photo Storage — the private bucket of part photos. */
export const PART_PHOTOS_BUCKET = "part-photos";

/** The storage path of a part photo: `<part id>/<file name>`. */
export function partPhotoPath(partId: string, name: string): string {
  return `${partId}/${name}`;
}
