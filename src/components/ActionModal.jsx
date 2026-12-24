import React, { useRef, useState } from "react";
import Modal from "./Modal";
import Button from "./Button";
import "../styles/primitives.css";

/**
 * Web 08 action modal. Cancel is focused. Backdrop does not confirm.
 * A required reason blocks save. `busy` locks both actions.
 */
export default function ActionModal({
  open = true,
  eyebrow,
  title,
  summary,
  reason,
  defaultReason = "",
  onReasonChange,
  reasonPlaceholder = "Alasan koreksi wajib untuk audit log",
  reasonRequired = true,
  confirmLabel = "Simpan Koreksi & Catat Log",
  cancelLabel = "Batal (Esc)",
  tone = "primary",
  busy = false,
  onConfirm,
  onCancel,
  children,
}) {
  const cancelRef = useRef(null);
  const [internalReason, setInternalReason] = useState(defaultReason);
  const reasonValue = reason !== undefined ? reason : internalReason;
  const reasonMissing = reasonRequired && !String(reasonValue || "").trim();

  if (!open) return null;

  function handleReason(event) {
    const next = event.target.value;
    if (reason === undefined) setInternalReason(next);
    onReasonChange?.(next);
  }

  function handleConfirm() {
    if (busy || reasonMissing) return;
    onConfirm?.(String(reasonValue || "").trim());
  }

  return (
    <Modal
      eyebrow={eyebrow}
      title={title}
      onClose={() => {
        if (!busy) onCancel?.();
      }}
      closeOnBackdrop={false}
      tone={tone === "destructive" ? "destructive" : "primary"}
      labelledBy="action-modal-title"
      initialFocusRef={cancelRef}
    >
      {summary ? <div className="ui-action-summary">{summary}</div> : null}
      {children}
      {reasonRequired || reason !== undefined || onReasonChange ? (
        <input
          type="text"
          className="ui-action-reason"
          value={reasonValue}
          onChange={handleReason}
          placeholder={reasonPlaceholder}
          aria-label={reasonPlaceholder}
          disabled={busy}
          required={reasonRequired}
        />
      ) : null}
      <div className="ui-confirm-actions">
        <button
          type="button"
          className="ui-btn-secondary"
          ref={cancelRef}
          onClick={onCancel}
          disabled={busy}
        >
          {cancelLabel}
        </button>
        <Button
          variant={tone === "destructive" ? "destructive" : "primary"}
          loading={busy}
          pendingLabel="Menyimpan…"
          disabled={reasonMissing}
          onClick={handleConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
