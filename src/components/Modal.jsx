import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import '../styles/modal.css';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function listFocusable(root) {
  if (!root) return [];
  return Array.from(root.querySelectorAll(FOCUSABLE)).filter(
    (node) => !node.hasAttribute('disabled') && node.getAttribute('aria-hidden') !== 'true'
  );
}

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
  labelledBy,
  initialFocusRef,
  tone = 'default'
}) {
  const cardRef = useRef(null);
  const headingId = labelledBy || 'modal-heading';
  const onCloseRef = useRef(onClose);
  const initialFocusRefStore = useRef(initialFocusRef);
  onCloseRef.current = onClose;
  initialFocusRefStore.current = initialFocusRef;

  useEffect(() => {
    const opener = document.activeElement;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const nodes = listFocusable(cardRef.current);
      if (!nodes.length) {
        event.preventDefault();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = window.setTimeout(() => {
      const preferred = initialFocusRefStore.current?.current;
      if (preferred && typeof preferred.focus === 'function') {
        preferred.focus({ preventScroll: true });
        return;
      }
      const focusable = listFocusable(cardRef.current)[0];
      focusable?.focus?.({ preventScroll: true });
    }, 30);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(timer);
      if (opener && typeof opener.focus === 'function') {
        opener.focus({ preventScroll: true });
      }
    };
  }, []);

  const sizeClass =
    size === 'wide' ? ' modal-card-wide' : size === 'narrow' ? ' modal-card-narrow' : '';
  const toneClass =
    tone === 'primary' ? ' is-primary' : tone === 'destructive' ? ' is-destructive' : '';

  const dialog = (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className={`modal-card${sizeClass}${toneClass}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        ref={cardRef}
      >
        <div className="modal-head">
          <div>
            {eyebrow ? <div className="modal-eyebrow">{eyebrow}</div> : null}
            <h2 id={headingId}>{title}</h2>
            {subtitle ? <p className="modal-subtitle">{subtitle}</p> : null}
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Tutup dialog" title="Tutup dialog">
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        {children}

        {footer ? <div className="modal-actions">{footer}</div> : null}
      </div>
    </div>
  );

  return createPortal(dialog, document.body);
}
