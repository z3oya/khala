/* Inline $...$ host. Keys stay stable while streaming, so each formula
 * renders once via the shared render cache; output inherits currentColor. */
import type { FencedBlockExtension } from "../extensions/types";
import { useResource } from "../extensions/renderCache";
import { renderTex } from "./mathRender";

interface InlineMathProps {
  ext: FencedBlockExtension;
  tex: string;
}

export function InlineMath({ ext, tex }: InlineMathProps) {
  const { data: html } = useResource(`inline\u0000${ext.id}\u0000${tex}`, () => renderTex(ext, tex, false));

  if (html === undefined || html === null) return <span>{`$${tex}$`}</span>;
  return <span className="md-math-inline" dangerouslySetInnerHTML={{ __html: html }} />;
}
