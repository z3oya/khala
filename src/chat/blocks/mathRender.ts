/* Shared lazy math rendering; InlineMath and MathBlock both go through it. */
import type { FencedBlockExtension, FencedBlockRenderer } from "../extensions/types";

const rendererPromises = new WeakMap<FencedBlockExtension, Promise<FencedBlockRenderer | null>>();

function ensureRenderer(ext: FencedBlockExtension): Promise<FencedBlockRenderer | null> {
  let promise = rendererPromises.get(ext);
  if (!promise) {
    promise = ext.load().then((r) => (typeof r.renderMath === "function" ? r : null));
    rendererPromises.set(ext, promise);
  }
  return promise;
}

export async function renderTex(
  ext: FencedBlockExtension,
  tex: string,
  display: boolean,
): Promise<string | null> {
  const renderer = await ensureRenderer(ext);
  if (!renderer?.renderMath) return null;
  try {
    const result = await renderer.renderMath(tex, { display });
    return result.kind === "html" ? result.html : null;
  } catch {
    return null;
  }
}
