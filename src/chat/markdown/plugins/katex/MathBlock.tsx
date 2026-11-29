/* $$ block host: centered display math without code chrome. Bad TeX renders
 * as the library's own red echo; the error path covers load/exception
 * failures only. */
import { useTranslation } from "react-i18next";
import { useResource } from "../../renderCache";
import { renderTexToHtml } from "./mathRender";

export function MathBlock({ tex }: { tex: string }) {
  const { t } = useTranslation();
  const { data: html } = useResource(`block\u0000katex\u0000${tex}`, () => renderTexToHtml(tex, true));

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
