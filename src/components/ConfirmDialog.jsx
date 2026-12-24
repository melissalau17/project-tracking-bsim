import React, { useRef } from 'react';
import Modal from './Modal';
import Button from './Button';

/**
 * Irreversible-action dialog. Cancel receives initial focus. Backdrop click
 * does not confirm. Confirm uses a specific verb, never "OK".
 */
export default function ConfirmDialog({
  open = true,
  eyebrow,
  title,
  impact,
  confirmLabel,
  cancelLabel = 'Batal (Esc)',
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
      eyebrow={eyebrow || (tone === 'destructive' ? 'Tindakan berisiko' : 'Konfirmasi tindakan')}
      title={title}
      subtitle={impact}
      onClose={() => {
        if (!busy) onCancel?.();
      }}
      closeOnBackdrop={false}
      size="narrow"
      labelledBy="confirm-dialog-title"
      initialFocusRef={cancelRef}
      tone={tone === 'destructive' ? 'destructive' : 'primary'}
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
          className={tone === 'destructive' ? 'is-solid' : ''}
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
