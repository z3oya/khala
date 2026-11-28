/* $$ block host: centered display math without code chrome. Bad TeX renders
 * as the library's own red echo; the error path covers load/exception
 * failures only. */
import { useTranslation } from "react-i18next";
import type { FencedBlockExtension } from "../extensions/types";
import { useResource } from "../extensions/renderCache";
import { renderTex } from "./mathRender";

interface MathBlockProps {
  ext: FencedBlockExtension;
  tex: string;
}

export function MathBlock({ ext, tex }: MathBlockProps) {
  const { t } = useTranslation();
  const { data: html } = useResource(`block\u0000${ext.id}\u0000${tex}`, () => renderTex(ext, tex, true));

  if (html === null) {
    return (
      <div>
        <p className="md-diagram-err">{t("blocks.mathError")}</p>
        <pre className="md-math-src">
          <code>{tex}</code>
        </pre>
      </div>
    );
  }
  if (html === undefined) {
    return (
      <div className="md-math">
        <span className="md-diagram-note">{t("blocks.mathLoading")}</span>
      </div>
    );
  }
  return <div className="md-math" dangerouslySetInnerHTML={{ __html: html }} />;
}
