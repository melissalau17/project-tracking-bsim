import React from "react";
import "../styles/primitives.css";

const TONE_CLASS = {
  teal: "is-teal",
  mint: "is-mint",
  amber: "is-amber",
  red: "is-red",
  neutral: "is-neutral",
  done: "is-teal",
  warning: "is-amber",
  overdue: "is-red",
};

/**
 * Semantic status pill. Color is always paired with the visible label.
 */
export default function StatusPill({
  tone = "neutral",
  icon: Icon,
  children,
  className = "",
}) {
  const toneClass = TONE_CLASS[tone] || TONE_CLASS.neutral;
  return (
    <span className={`ui-status-pill ${toneClass}${className ? ` ${className}` : ""}`}>
      {Icon ? <Icon size={12} strokeWidth={1.5} aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  );
}
