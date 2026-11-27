/* $$ block host: centered display math without code chrome. Bad TeX renders
 * as the library's own red echo; the error path covers load/exception
 * failures only. */
import { useI18n } from "../i18n";
import type { FencedBlockExtension } from "../extensions/types";
import { useResource } from "../extensions/renderCache";
import { renderTex } from "./mathRender";

interface MathBlockProps {
  ext: FencedBlockExtension;
  tex: string;
}

export function MathBlock({ ext, tex }: MathBlockProps) {
  const { t } = useI18n();
  const { data: html } = useResource(`block\u0000${ext.id}\u0000${tex}`, () => renderTex(ext, tex, true));

  if (html === null) {
    return (
      <div>
        <p className="md-diagram-err">{t("mathError")}</p>
        <pre className="md-math-src">
          <code>{tex}</code>
        </pre>
      </div>
    );
  }
  if (html === undefined) {
    return (
      <div className="md-math">
        <span className="md-diagram-note">{t("mathLoading")}</span>
      </div>
    );
  }
  return <div className="md-math" dangerouslySetInnerHTML={{ __html: html }} />;
}
