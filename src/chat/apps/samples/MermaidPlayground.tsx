/* Sample app: mermaid playground over the markdown plugin registry, using
 * the same plugin as the chat markdown layer; a missing plugin shows an
 * empty-state notice. */
import { useState } from "react";
import type { Lang } from "../../i18n";
import { useTranslation } from "react-i18next";
import { useResolvedTheme } from "../../useTheme";
import { useResource } from "../../markdown/renderCache";
import { fencedRegistry } from "../../markdown/registry";

const zh = {
  presets: "预设",
  source: "mermaid 源码",
  preview: "预览",
  rendering: "渲染中…",
  renderError: "渲染失败",
  disabledTitle: "mermaid 渲染器未启用",
  disabledHint: "providers/mermaid.ext.ts 不在位或依赖已移除;聊天里的 mermaid 代码块当前按纯文本展示。",
  presetFlow: "流程图",
  presetSeq: "时序图",
  presetPie: "饼图",
  presetClass: "类图",
};

type Dict = typeof zh;

const en: Dict = {
  presets: "Presets",
  source: "mermaid source",
  preview: "Preview",
  rendering: "Rendering...",
  renderError: "Render failed",
  disabledTitle: "mermaid renderer not enabled",
  disabledHint: "providers/mermaid.ext.ts is missing or the dependency was removed; mermaid blocks in chat currently render as plain text.",
  presetFlow: "Flowchart",
  presetSeq: "Sequence",
  presetPie: "Pie",
  presetClass: "Class",
};

const DICTS: Record<Lang, Dict> = { zh, en };

const PRESETS: { id: string; labelKey: keyof Dict; code: string }[] = [
  {
    id: "flow",
    labelKey: "presetFlow",
    code: "flowchart TD\n  A[开始] --> B{语法解析}\n  B -- 通过 --> C[渲染 SVG]\n  B -- 失败 --> D[回退源码]\n  C --> E[上屏]\n  D --> E",
  },
  {
    id: "seq",
    labelKey: "presetSeq",
    code: "sequenceDiagram\n  participant U as 用户\n  participant K as khala\n  U->>K: 输入 mermaid 源码\n  K-->>U: 防抖后实时成图\n  Note over K: 主题跟随 data-theme",
  },
  {
    id: "pie",
    labelKey: "presetPie",
    code: "pie title 渲染结果占比\n  \"成功\" : 92\n  \"语法错误\" : 8",
  },
  {
    id: "class",
    labelKey: "presetClass",
    code: "classDiagram\n  class ExtensionBlock {\n    +debounce()\n    +toggleView()\n  }\n  class Provider {\n    +load()\n    +render(code, theme)\n  }\n  ExtensionBlock --> Provider : 注册表查找",
  },
];

export function MermaidPlayground() {
  const { i18n } = useTranslation();
  const lang = i18n.language as Lang;
  const t = DICTS[lang];
  const theme = useResolvedTheme();
  const ext = fencedRegistry.lookup("mermaid");
  const [presetId, setPresetId] = useState("flow");
  const [code, setCode] = useState(PRESETS[0].code);

  const { data: renderer, error: rendererError } = useResource(
    ext ? `renderer\u0000${ext.id}` : null,
    async () => {
      if (!ext?.load) throw new Error("unreachable");
      try {
        return await ext.load();
      } catch {
        throw new Error("load failed");
      }
    },
  );

  const { data: html, error: renderError } = useResource(
    renderer ? `playground\u0000${theme}\u0000${code}` : null,
    async () => {
      const res = await renderer!.render(code, { theme });
      if (res.kind !== "html") throw new Error(res.message);
      return res.html;
    },
    300,
  );

  const err = rendererError ?? renderError ?? "";

  if (!ext) {
    return (
      <div className="sa-root">
        <p className="sa-label">{t.disabledTitle}</p>
        <p className="sa-hint">{t.disabledHint}</p>
      </div>
    );
  }

  return (
    <div className="sa-root">
      <div className="sa-row sa-wrap">
        <span className="sa-label">{t.presets}</span>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`sa-chip${presetId === p.id ? " active" : ""}`}
            onClick={() => {
              setPresetId(p.id);
              setCode(p.code);
            }}
          >
            {t[p.labelKey]}
          </button>
        ))}
      </div>
      <textarea
        className="sa-area sa-mono"
        rows={7}
        value={code}
        spellCheck={false}
        aria-label={t.source}
        onChange={(e) => {
          setCode(e.target.value);
          setPresetId("");
        }}
      />
      <div className="sa-row sa-split">
        <span className="sa-label">{t.preview}</span>
        {err !== "" && <p className="sa-err">{`${t.renderError} — ${err}`}</p>}
      </div>
      {html ? (
        <div className="sa-diagram" dangerouslySetInnerHTML={{ __html: html }} />
      ) : (
        <div className="sa-diagram">
          <span className="sa-label">{t.rendering}</span>
        </div>
      )}
    </div>
  );
}
