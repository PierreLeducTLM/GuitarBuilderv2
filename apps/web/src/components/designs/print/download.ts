import type { Box } from "@gb/geometry";
import { viewBox } from "./TemplateDrawing";

/** Characters that file systems refuse in a name (design-outputs: SVG Download). */
const REFUSED = /[\\/:*?"<>|]/g;

/** A name with the characters file systems refuse replaced by "-". */
export const fileName = (name: string): string => name.replace(REFUSED, "-");

/** "<design name> - body.svg", with refused characters replaced by "-". */
export function svgFileName(name: string, kind: "body" | "neck"): string {
  return `${fileName(name)} - ${kind}.svg`;
}

/**
 * The SVG text of a template drawn at 1:1: width and height in mm, black lines, no page
 * classes or styles. `svg` is the on-screen preview, whose viewBox is the template's box.
 */
export function fullSizeSvg(svg: SVGSVGElement, box: Box): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  for (const attribute of ["class", "style", "role", "aria-label", "data-testid"]) {
    clone.removeAttribute(attribute);
  }
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("viewBox", viewBox(box));
  clone.setAttribute("width", `${box.width}mm`);
  clone.setAttribute("height", `${box.height}mm`);
  clone.setAttribute("color", "black");
  clone.setAttribute("font-family", "sans-serif");
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}\n`;
}

/** Saves text or data as a file through a temporary link. */
export function saveFile(data: BlobPart, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser the time to start the download before the URL goes.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
