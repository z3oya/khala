import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { useLifecycle } from "../react/useLifecycle";
import { isTauri } from "./closeAction";
import { Modal } from "./sidebar/dialogs";
import { useI18n } from "./i18n";

const EXIT_CONFIRM_EVENT = "exit-confirm-request";

export function ExitConfirm() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const active = isTauri() && getCurrentWindow().label === "main";

  useLifecycle(() => {
    if (!active) return;
    let unlisten: (() => void) | undefined;
    void getCurrentWindow()
      .listen(EXIT_CONFIRM_EVENT, () => setOpen(true))
      .then((off) => {
        unlisten = off;
      });
    return () => unlisten?.();
  });

  if (!active || !open) return null;

  return (
    <Modal title={t("exitConfirmTitle")} onClose={() => setOpen(false)} testid="exit-confirm-dialog">
      <div className="modal-hint">{t("exitConfirmBody")}</div>
      <div className="modal-actions">
        <button
          type="button"
          className="cbtn modal-danger"
          data-testid="exit-confirm-ok"
          onClick={() => void invoke("exit_app")}
        >
          {t("exitApp")}
        </button>
        <button
          type="button"
          className="cbtn cbtn-ghost"
          data-testid="exit-confirm-cancel"
          onClick={() => setOpen(false)}
        >
          {t("cancel")}
        </button>
      </div>
    </Modal>
  );
}
