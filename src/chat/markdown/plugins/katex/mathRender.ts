/* Katex rendering infra: the lib and its CSS/fonts load once here as an
 * async chunk, shared by the fence renderer and both math hosts. Output
 * inherits currentColor, so one render serves both themes;
 * throwOnError:false echoes bad TeX in red instead of throwing. */
import type { FencedRenderResult } from "../../core/types";

type Katex = (typeof import("katex"))["default"];

let libPromise: Promise<Katex> | undefined;

function ensureLib(): Promise<Katex> {
  libPromise ??= Promise.all([import("katex"), import("katex/dist/katex.min.css")]).then(
    ([mod]) => mod.default,
  );
  return libPromise;
}

export async function renderTexToHtml(tex: string, display: boolean): Promise<string | null> {
  try {
    const katex = await ensureLib();
    return katex.renderToString(tex, { displayMode: display, throwOnError: false });
  } catch {
    return null;
  }
}

export async function renderKatex(tex: string, display: boolean): Promise<FencedRenderResult> {
  const html = await renderTexToHtml(tex, display);
  return html === null ? { kind: "error", message: "render failed" } : { kind: "html", html };
}
