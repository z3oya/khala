import { useCallback, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, Folder, FolderPlus, Monitor, Plus, X } from "lucide-react";
import { pickDirectory } from "../../api/commands";
import { pathLeaf } from "../../lib/path";
import { useTranslation } from "react-i18next";
import { useSignalHandler } from "../state/documentSignals";
import type { Project, Session } from "../types";

export function Modal({
  title,
  onClose,
  children,
  testid,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  testid: string;
  wide?: boolean;
}) {
  useSignalHandler("keydown", (e) => {
    if (e.key === "Escape") onClose();
  });
  return (
    <div
      className="modal-overlay"
      data-testid={testid}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={wide ? "modal modal-wide" : "modal"}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-title">{title}</div>
        {children}
      </div>
    </div>
  );
}

export function RenameDialog({
  session,
  onSubmit,
  onClose,
}: {
  session: Session;
  onSubmit: (title: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(session.title);
  const focusInput = useCallback((el: HTMLInputElement | null) => {
    el?.focus();
    el?.select();
  }, []);
  const submit = () => {
    if (!value.trim()) return;
    onSubmit(value);
    onClose();
  };
  return (
    <Modal title={t("sidebar.renameTaskTitle")} onClose={onClose} testid="task-rename-dialog">
      <input
        ref={focusInput}
        className="modal-input"
        data-testid="task-rename-input"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
        }}
        aria-label={t("sidebar.renameTaskTitle")}
      />
      <div className="modal-actions">
        <button type="button" className="cbtn cbtn-ghost" data-testid="task-rename-cancel" onClick={onClose}>
          {t("common.cancel")}
        </button>
        <button type="button" className="cbtn cbtn-ink" data-testid="task-rename-submit" onClick={submit}>
          {t("common.save")}
        </button>
      </div>
    </Modal>
  );
}

function DeviceField() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const focusLocal = useCallback((el: HTMLButtonElement | null) => {
    el?.focus();
  }, []);
  const close = () => {
    setOpen(false);
    trigger.current?.focus();
  };
  return (
    <div className="modal-field">
      <span className="modal-label">{t("sidebar.projectDevice")}</span>
      <div
        className="modal-select-wrap"
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.stopPropagation();
            close();
          }
        }}
      >
        <button
          ref={trigger}
          type="button"
          className="modal-select"
          data-testid="task-project-device"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <Monitor className="ms-icon" />
          <span className="ms-name">{t("sidebar.projectThisComputer")}</span>
          <span className="ms-status" data-testid="task-project-device-status" data-status="online">
            <span className="ms-dot" />
            {t("sidebar.projectDeviceOnline")}
          </span>
          <ChevronDown className="ms-chevron" />
        </button>
        {open && (
          <>
            <div className="modal-menu-backdrop" onMouseDown={close} />
            <div className="modal-menu" role="listbox" data-testid="task-project-device-menu">
              <button
                ref={focusLocal}
                type="button"
                role="option"
                aria-selected="true"
                className="modal-menu-item"
                data-testid="task-project-device-local"
                onClick={close}
              >
                <Monitor className="ms-icon" />
                <span className="ms-name">{t("sidebar.projectThisComputer")}</span>
                <Check className="ms-check" />
              </button>
              <div className="modal-menu-sep" />
              <span className="modal-menu-item-wrap" title={t("common.comingSoon")}>
                <button
                  type="button"
                  className="modal-menu-item"
                  data-testid="task-project-add-device"
                  disabled
                >
                  <Plus className="ms-icon" />
                  <span className="ms-name">{t("sidebar.projectAddRemoteDevice")}</span>
                </button>
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function ProjectEditorDialog({
  project,
  onSave,
  onDelete,
  onClose,
}: {
  project?: Project;
  onSave: (input: { id?: string; name: string; path?: string }) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(project?.name ?? "");
  const [path, setPath] = useState(project?.path ?? "");
  const [confirming, setConfirming] = useState(false);
  const [pathEntry, setPathEntry] = useState(false);
  const [pathDraft, setPathDraft] = useState("");
  const focusInput = useCallback(
    (el: HTMLInputElement | null) => {
      el?.focus();
      if (project) el?.select();
    },
    [project],
  );
  const focusPath = useCallback((el: HTMLInputElement | null) => {
    el?.focus();
  }, []);
  const browse = async () => {
    const picked = await pickDirectory(t("sidebar.projectBrowse"));
    if (picked.kind === "picked") {
      setPath(picked.path);
      return;
    }
    if (picked.kind === "cancelled") return;
    setPathDraft(path);
    setPathEntry(true);
  };
  const commitPath = () => {
    setPath(pathDraft.trim());
    setPathEntry(false);
  };
  const cancelPath = () => {
    setPathEntry(false);
  };
  const submit = () => {
    const trimmed = path.trim();
    if (!name.trim() && !trimmed) return;
    onSave(project ? { id: project.id, name, path: trimmed || undefined } : { name, path: trimmed || undefined });
    onClose();
  };
  return (
    <Modal title={project ? t("sidebar.editProject") : t("sidebar.newProject")} onClose={onClose} testid="task-project-dialog" wide>
      <div className="modal-field">
        <label className="modal-label" htmlFor="task-project-name-input">
          {t("sidebar.projectNameLabel")}
        </label>
        <input
          ref={focusInput}
          id="task-project-name-input"
          className="modal-input"
          data-testid="task-project-name"
          placeholder={path.trim() ? pathLeaf(path.trim()) : t("sidebar.projectNamePlaceholder")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          aria-label={t("sidebar.projectNameLabel")}
        />
      </div>
      <DeviceField />
      <div className="modal-field">
        <span className="modal-label">{t("sidebar.projectFolders")}</span>
        {pathEntry ? (
          <div className="modal-root-entry" data-testid="task-project-path-entry">
            <input
              ref={focusPath}
              className="modal-input"
              data-testid="task-project-path-input"
              placeholder={t("sidebar.projectPathPlaceholder")}
              value={pathDraft}
              onChange={(e) => setPathDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitPath();
                if (e.key === "Escape") {
                  e.stopPropagation();
                  cancelPath();
                }
              }}
              aria-label={t("sidebar.projectFolders")}
            />
            <button
              type="button"
              className="modal-icon-btn"
              data-testid="task-project-path-confirm"
              aria-label={t("common.save")}
              onClick={commitPath}
            >
              <Check />
            </button>
            <button
              type="button"
              className="modal-icon-btn"
              data-testid="task-project-path-cancel"
              aria-label={t("common.cancel")}
              onClick={cancelPath}
            >
              <X />
            </button>
          </div>
        ) : path ? (
          <div className="modal-roots" data-testid="task-project-roots">
            <div className="modal-root-row" data-testid="task-project-root-row">
              <Folder className="mrr-icon" />
              <span className="mrr-name" title={path}>
                {path}
              </span>
              <button
                type="button"
                className="modal-icon-btn"
                data-testid="task-project-remove-folder"
                aria-label={t("sidebar.projectRemoveFolder")}
                onClick={() => setPath("")}
              >
                <X />
              </button>
            </div>
            <button
              type="button"
              className="modal-root-add"
              data-testid="task-project-change"
              onClick={() => void browse()}
            >
              <FolderPlus className="mrr-icon" />
              {t("sidebar.projectChangeFolder")}
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="modal-root-empty"
            data-testid="task-project-browse"
            onClick={() => void browse()}
          >
            <span className="mre-circle">
              <FolderPlus />
            </span>
            <span className="mre-title">{t("sidebar.projectBrowse")}</span>
            <span className="mre-hint">{t("sidebar.projectBrowseHint")}</span>
          </button>
        )}
      </div>
      {project && <div className="modal-hint">{t("sidebar.deleteProjectHint")}</div>}
      <div className="modal-actions">
        {project ? (
          <button
            type="button"
            className="cbtn modal-danger"
            data-testid="task-project-delete"
            data-confirming={confirming || undefined}
            onClick={() => {
              if (confirming) {
                onDelete(project.id);
                onClose();
                return;
              }
              setConfirming(true);
            }}
          >
            {confirming ? t("common.clickAgainToDelete") : t("sidebar.deleteProjectTitle")}
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="cbtn cbtn-ghost" onClick={onClose}>
          {t("common.cancel")}
        </button>
        <button
          type="button"
          className="cbtn cbtn-ink"
          data-testid="task-project-save"
          disabled={!name.trim() && !path.trim()}
          onClick={submit}
        >
          {project ? t("common.save") : t("common.create")}
        </button>
      </div>
    </Modal>
  );
}
