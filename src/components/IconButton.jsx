import React from 'react';

/**
 * Icon-only control. `label` is required and becomes both aria-label and tooltip.
 */
export default function IconButton({
  label,
  className = '',
  children,
  type = 'button',
  ...props
}) {
  if (!label && process.env.NODE_ENV !== 'production') {
    console.warn('IconButton requires a label for aria-label and tooltip.');
  }

  return (
    <button
      type={type}
      className={`ui-icon-btn${className ? ` ${className}` : ''}`}
      aria-label={label}
      title={label}
      {...props}
    >
      {children}
    </button>
  );
}
