/* Inline $...$ host. Keys stay stable while streaming, so each formula
 * renders once via the shared render cache; output inherits currentColor. */
import { useResource } from "../../renderCache";
import { renderTexToHtml } from "./mathRender";

export function InlineMath({ tex }: { tex: string }) {
  const { data: html } = useResource(`inline\u0000katex\u0000${tex}`, () => renderTexToHtml(tex, false));

  if (html === undefined || html === null) return <span>{`$${tex}$`}</span>;
  return <span className="md-math-inline" dangerouslySetInnerHTML={{ __html: html }} />;
}
