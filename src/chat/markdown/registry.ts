/*
 * Block plugin registry. Plugin modules live under ./plugins/<dir>/ and are
 * discovered via import.meta.glob; modules are tiny and register
 * synchronously, the heavy library loads inside load() as an async chunk.
 *
 * Claims are field presence: a langs entry claims a fence language, the
 * mathInlineView/matchInline pair claims inline math — first registration
 * wins each slot (DEV warns on later duplicates). Recognizers join the
 * line-level chain in registration order; a recognizer without its
 * BlockView is ignored (DEV warns).
 *
 * Unplug: delete a plugin file + remove its dependency — lookups miss and
 * blocks fall back to core rendering. Add: drop a new *.ext.ts with a
 * default export.
 */
import type { BlockPlugin } from "./core/types";

function normalizeLang(lang: string): string {
  return lang.trim().toLowerCase();
}

export interface FencedRegistry {
  /** Registers a plugin's langs, inline-math claim and recognizer. */
  register(ext: BlockPlugin): void;
  /** Fence-language lookup; undefined when no plugin claims the lang. */
  lookup(lang: string): BlockPlugin | undefined;
  /** Line-level recognizers with their BlockView, in registration order. */
  recognizers(): readonly BlockPlugin[];
  /** Inline-math owner (matchInline + mathInlineView pair); undefined when nothing claims it. */
  inlineOwner(): BlockPlugin | undefined;
}

export function createFencedRegistry(): FencedRegistry {
  const byLang = new Map<string, BlockPlugin>();
  const recognizers: BlockPlugin[] = [];
  const ids = new Set<string>();
  let inlineOwner: BlockPlugin | undefined;
  return {
    register(ext) {
      /* Plugin ids key the render cache; rejecting duplicates keeps entries
       * from colliding across plugins (warned on in dev only). */
      if (ids.has(ext.id)) {
        if (import.meta.env.DEV) {
          console.warn(`[markdown] plugin id "${ext.id}" registered twice; ignoring re-registration`);
        }
        return;
      }
      ids.add(ext.id);
      if (ext.recognize && ext.BlockView) {
        recognizers.push(ext);
      } else if (ext.recognize && import.meta.env.DEV) {
        console.warn(`[markdown] "${ext.id}" recognizes blocks but has no BlockView; ignoring its recognizer`);
      }
      for (const raw of ext.langs ?? []) {
        const lang = normalizeLang(raw);
        if (lang === "") continue;
        const prev = byLang.get(lang);
        if (prev) {
          if (import.meta.env.DEV) {
            console.warn(`[markdown] lang "${lang}" already claimed by "${prev.id}"; ignoring "${ext.id}"`);
          }
          continue;
        }
        byLang.set(lang, ext);
      }
      if (ext.matchInline && ext.mathInlineView) {
        if (inlineOwner && import.meta.env.DEV) {
          console.warn(`[markdown] inline math already claimed by "${inlineOwner.id}"; ignoring "${ext.id}"`);
        } else {
          inlineOwner = ext;
        }
      } else if ((ext.matchInline ?? ext.mathInlineView) && import.meta.env.DEV) {
        console.warn(`[markdown] "${ext.id}" needs both matchInline and mathInlineView; ignoring its inline claim`);
      }
    },
    lookup(lang) {
      return byLang.get(normalizeLang(lang));
    },
    recognizers() {
      return recognizers;
    },
    inlineOwner() {
      return inlineOwner;
    },
  };
}

/* Routing predicate for fenced segments: an unclosed fence stays on the
 * plain-code path until the closing fence arrives. */
export function resolveCodeRoute(
  closed: boolean,
  lang: string,
  registry: FencedRegistry,
): BlockPlugin | null {
  if (!closed) return null;
  return registry.lookup(lang) ?? null;
}

/** Default singleton; auto-populated from each plugin dir's *.ext.ts(x). */
export const fencedRegistry = createFencedRegistry();

const plugins = import.meta.glob("./plugins/*/*.ext.{ts,tsx}", {
  eager: true,
}) as Record<string, { default: BlockPlugin }>;

for (const mod of Object.values(plugins)) {
  fencedRegistry.register(mod.default);
}
