// The finished look of a part photo on the model (design-woods: Finished Look of Part
// Photos; shellac-finish design 1-2). The owner photographs bare boards; a finish wets the
// wood, which darkens and deepens dark woods far more than light ones, and blonde shellac
// adds a pale amber. Pure: no DOM.

/** How much more wetting darkens a pixel, by its darkness: f = 1 + A·(1 − Y)^P. */
const WET_A = 2.9;
const WET_P = 1.4;
/** Blonde shellac's transmission, in and out of the film, in linear RGB. */
export const SHELLAC_TINT = [1, 0.965, 0.86] as const;

/** sRGB 0-255 to linear light, by table. */
const LINEAR = Float32Array.from({ length: 256 }, (_, value) => {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

function toSrgb(linear: number): number {
  const l = Math.min(1, Math.max(0, linear));
  const c = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
  return Math.round(c * 255);
}

/** Kubelka–Munk: the reflectance once the ratio K/S of reflectance `r` is multiplied by `f`. */
function wet(r: number, f: number): number {
  const bare = Math.min(Math.max(r, 1e-4), 1 - 1e-4);
  const k = (f * (1 - bare) ** 2) / (2 * bare);
  return 1 + k - Math.sqrt(k * k + 2 * k);
}

/** A bare wood colour (sRGB 0-255) as it looks under blonde shellac. */
export function shellacColor(red: number, green: number, blue: number): [number, number, number] {
  const r = LINEAR[red] ?? 0;
  const g = LINEAR[green] ?? 0;
  const b = LINEAR[blue] ?? 0;
  const f = 1 + WET_A * (1 - (0.2126 * r + 0.7152 * g + 0.0722 * b)) ** WET_P;
  return [
    toSrgb(wet(r, f) * SHELLAC_TINT[0]),
    toSrgb(wet(g, f) * SHELLAC_TINT[1]),
    toSrgb(wet(b, f) * SHELLAC_TINT[2]),
  ];
}

/** Shows RGBA pixels of bare wood as under blonde shellac, in place; alpha is kept. */
export function applyShellac(pixels: Uint8ClampedArray): void {
  // Wood photos repeat colours a lot: remember each one's answer.
  const seen = new Map<number, number>();
  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index] ?? 0;
    const green = pixels[index + 1] ?? 0;
    const blue = pixels[index + 2] ?? 0;
    const key = (red << 16) | (green << 8) | blue;
    let packed = seen.get(key);
    if (packed === undefined) {
      const [r, g, b] = shellacColor(red, green, blue);
      packed = (r << 16) | (g << 8) | b;
      seen.set(key, packed);
    }
    pixels[index] = packed >> 16;
    pixels[index + 1] = (packed >> 8) & 255;
    pixels[index + 2] = packed & 255;
  }
}
