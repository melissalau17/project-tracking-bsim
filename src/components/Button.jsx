import React from 'react';

const VARIANT_CLASS = {
  primary: 'ui-btn-primary',
  secondary: 'ui-btn-secondary',
  destructive: 'ui-btn-danger'
};

/**
 * Shared action button. Submit stays enabled until click; `loading` locks
 * the control so a second click cannot fire the same request.
 */
export default function Button({
  variant = 'secondary',
  loading = false,
  pendingLabel,
  disabled = false,
  type = 'button',
  className = '',
  children,
  ...props
}) {
  const variantClass = VARIANT_CLASS[variant] || VARIANT_CLASS.secondary;
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      className={`${variantClass}${className ? ` ${className}` : ''}`}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <span className="ui-btn-spinner" aria-hidden="true" /> : null}
      {loading ? pendingLabel || children : children}
    </button>
  );
}
