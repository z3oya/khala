/*
 * Host component for html-type fence plugins: debounced render via the
 * shared render cache (stale results stay visible until the new one lands),
 * render/source toggle, copy, theme re-render. A failed render falls back
 * to the plain source view.
 */
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useResolvedTheme } from "../../useTheme";
import { useResource } from "../renderCache";
import type { BlockPlugin } from "./types";

const DEBOUNCE_MS = 250;

interface FenceBlockProps {
  ext: BlockPlugin;
  lang: string;
  code: string;
}

export function FenceBlock({ ext, lang, code }: FenceBlockProps) {
  const { t } = useTranslation();
  const theme = useResolvedTheme();
  const { data: html, error } = useResource(
    `fenced\u0000${ext.id}\u0000${theme}\u0000${code}`,
    async () => {
      const renderer = await ext.load?.();
      if (!renderer) throw new Error("plugin has no renderer");
      const result = await renderer.render(code, { theme });
      if (result.kind !== "html") throw new Error(result.message);
      return result.html;
    },
    DEBOUNCE_MS,
  );
  const [view, setView] = useState<"render" | "source">("render");
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      /* clipboard unavailable — ignore */
    }
  };

  const effectiveView: "render" | "source" = error ? "source" : view;

  return (
    <div className="md-code" data-testid="chat-diagram-block" data-ext={ext.id} data-lang={lang}>
      <div className="md-code-head">
        <span className="md-code-lang">{lang || "text"}</span>
        <span className="md-diagram-actions">
          {!error && (
            <button
              type="button"
              className="md-code-copy"
              onClick={() => setView(view === "render" ? "source" : "render")}
            >
              {effectiveView === "render" ? t("blocks.viewSource") : t("blocks.viewDiagram")}
            </button>
          )}
          <button
            type="button"
            className="md-code-copy"
            data-testid="chat-diagram-copy"
            onClick={() => void copy()}
            aria-label={t("blocks.copyCodeAria")}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? t("common.copied") : t("common.copy")}
          </button>
        </span>
      </div>
      {effectiveView === "render" ? (
        html ? (
          <div className="md-diagram-body" dangerouslySetInnerHTML={{ __html: html }} />
        ) : (
          <div className="md-diagram-body">
            <span className="md-diagram-note">{t(ext.loadingKey ?? "blocks.diagramLoading")}</span>
          </div>
        )
      ) : (
        <>
          {error !== null && (
            <p className="md-diagram-err">
              {t("blocks.diagramError")}
              {error !== "" ? ` — ${error}` : ""}
            </p>
          )}
          <pre className="md-code-pre">
            <code>{code}</code>
          </pre>
        </>
      )}
    </div>
  );
}
