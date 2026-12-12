/** True when the browser can draw WebGL 2, which the 3D view needs (design decision 5). */
export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2");
    const ok = context !== null;
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return ok;
  } catch {
    return false;
  }
}
