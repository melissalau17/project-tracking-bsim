import React from 'react';
import '../styles/ui-states.css';

const ROLE = {
  error: 'alert',
  warning: 'status',
  success: 'status',
  info: 'status'
};

/**
 * Persistent inline message. Always includes recovery guidance.
 */
export default function InlineAlert({
  tone = 'info',
  title,
  children,
  recovery,
  actionLabel,
  onAction
}) {
  const recoveryText =
    recovery ||
    (tone === 'error'
      ? 'Perbaiki isian yang ditandai, lalu coba lagi.'
      : 'Lanjutkan jika informasi ini sudah sesuai.');

  return (
    <div className={`ui-alert is-${tone}`} role={ROLE[tone] || 'status'}>
      {title ? <p className="ui-alert-title">{title}</p> : null}
      {children ? <div className="ui-alert-body">{children}</div> : null}
      <p className="ui-alert-recovery">{recoveryText}</p>
      {onAction && actionLabel ? (
        <button type="button" className="ui-btn-secondary" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
