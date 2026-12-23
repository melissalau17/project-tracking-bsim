import React, { useRef } from 'react';
import Modal from './Modal';
import Button from './Button';

/**
 * Irreversible-action dialog. Cancel receives initial focus. Backdrop click
 * does not confirm. Confirm uses a specific verb, never "OK".
 */
export default function ConfirmDialog({
  open = true,
  title,
  impact,
  confirmLabel,
  cancelLabel = 'Batal',
  tone = 'destructive',
  busy = false,
  onConfirm,
  onCancel
}) {
  const cancelRef = useRef(null);

  if (!open) return null;

  const confirmVariant = tone === 'destructive' ? 'destructive' : 'primary';

  return (
    <Modal
      title={title}
      subtitle={impact}
      onClose={() => {
        if (!busy) onCancel?.();
      }}
      closeOnBackdrop={false}
      size="narrow"
      labelledBy="confirm-dialog-title"
      initialFocusRef={cancelRef}
    >
      <div className="ui-confirm-actions">
        <button
          type="button"
          className="ui-btn-secondary"
          ref={cancelRef}
          data-confirm-cancel=""
          onClick={onCancel}
          disabled={busy}
        >
          {cancelLabel}
        </button>
        <Button
          variant={confirmVariant}
          loading={busy}
          pendingLabel="Memproses…"
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
