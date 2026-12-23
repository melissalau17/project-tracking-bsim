import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import '../styles/modal.css';

/**
 * Solid, readable dialog surface rendered into <body>.
 * Closes on Escape or backdrop click, locks background scroll and
 * moves focus into the card so keyboard users land in the right place.
 */
export default function Modal({
  title,
  subtitle,
  eyebrow,
  children,
  footer,
  onClose,
  size = 'default',
  closeOnBackdrop = true,
  labelledBy
}) {
  const cardRef = useRef(null);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose?.();
      }
    }
    document.addEventListener('keydown', handleKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      const focusable = cardRef.current?.querySelector(
        'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'
      );
      focusable?.focus?.({ preventScroll: true });
    }, 30);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(timer);
    };
  }, [onClose]);

  const sizeClass =
    size === 'wide' ? ' modal-card-wide' : size === 'narrow' ? ' modal-card-narrow' : '';

  const dialog = (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className={`modal-card${sizeClass}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy || 'modal-heading'}
        ref={cardRef}
      >
        <div className="modal-head">
          <div>
            {eyebrow ? <div className="modal-eyebrow">{eyebrow}</div> : null}
            <h2 id={labelledBy || 'modal-heading'}>{title}</h2>
            {subtitle ? <p className="modal-subtitle">{subtitle}</p> : null}
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup dialog">
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        {children}

        {footer ? <div className="modal-actions">{footer}</div> : null}
      </div>
    </div>
  );

  return createPortal(dialog, document.body);
}
