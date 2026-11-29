/* Plain fenced-code host: language label + copy. Diagram/math plugins route
 * away before this (resolveCodeRoute), so what lands here renders as text. */
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { useTranslation } from "react-i18next";

interface CodeBlockProps {
  lang: string;
  code: string;
}

export function CodeBlock({ lang, code }: CodeBlockProps) {
  const { t } = useTranslation();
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
  return (
    <div className="md-code" data-testid="chat-code-block" data-lang={lang}>
      <div className="md-code-head">
        <span className="md-code-lang">{lang || "text"}</span>
        <button
          type="button"
          className="md-code-copy"
          data-testid="chat-code-copy"
          onClick={() => void copy()}
          aria-label={t("blocks.copyCodeAria")}
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          {copied ? t("common.copied") : t("common.copy")}
        </button>
      </div>
      <pre className="md-code-pre">
        <code>{code}</code>
      </pre>
    </div>
  );
}
