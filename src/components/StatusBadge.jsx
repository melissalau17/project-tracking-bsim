import React from 'react';
import '../styles/primitives.css';

const TONE_CLASS = {
  done: 'is-done',
  warning: 'is-warning',
  overdue: 'is-overdue',
  neutral: ''
};

/**
 * Status that always includes a text label. Color and the dot are extras.
 */
export default function StatusBadge({
  tone = 'neutral',
  children,
  className = ''
}) {
  const toneClass = TONE_CLASS[tone] || '';
  return (
    <span className={`ui-status ${toneClass}${className ? ` ${className}` : ''}`.trim()}>
      <span className="ui-status-dot" aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}

export function Chip({ children, className = '' }) {
  return (
    <span className={`ui-chip${className ? ` ${className}` : ''}`}>{children}</span>
  );
}
