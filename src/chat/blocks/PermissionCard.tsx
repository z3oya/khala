/* Inline permission request, never a modal. */
import { ShieldAlert } from "lucide-react";
import type { PermissionBlock, PermissionDecision } from "../types";
import { useTranslation } from "react-i18next";

interface Props {
  block: PermissionBlock;
  onResolve: (decision: PermissionDecision) => void;
}

export function PermissionCard({ block, onResolve }: Props) {
  const { t } = useTranslation();
  const pending = block.decision === undefined;
  const decisionLabel = block.decision === undefined ? "" : (
    {
      allowOnce: t("blocks.decidedAllowOnce"),
      alwaysAllow: t("blocks.decidedAlwaysAllow"),
      deny: t("blocks.decidedDeny"),
    } as const
  )[block.decision];
  return (
    <div
      className={`perm-card${pending ? " pending" : " decided"}`}
      data-testid="chat-permission"
      data-state={block.decision ?? "pending"}
    >
      <div className="perm-head">
        <ShieldAlert size={14} className="perm-icon" />
        <span className="perm-title">
          {block.toolName} {t("blocks.permissionSuffix")}
          {block.summary && <span className="perm-summary"> {block.summary}</span>}
        </span>
      </div>
      {block.command && <pre className="perm-cmd">$ {block.command}</pre>}
      {pending ? (
        <div className="perm-actions">
          <button
            type="button"
            className="cbtn cbtn-ghost"
            data-testid="chat-permission-deny"
            onClick={() => onResolve("deny")}
          >
            {t("blocks.deny")}
          </button>
          <button
            type="button"
            className="cbtn cbtn-outline"
            data-testid="chat-permission-always"
            onClick={() => onResolve("alwaysAllow")}
          >
            {t("blocks.alwaysAllow")}
          </button>
          <button
            type="button"
            className="cbtn cbtn-ink"
            data-testid="chat-permission-allow"
            onClick={() => onResolve("allowOnce")}
          >
            {t("blocks.allowOnce")}
          </button>
        </div>
      ) : (
        <div className="perm-decided" data-testid="chat-permission-decided">
          {decisionLabel}
        </div>
      )}
    </div>
  );
}
