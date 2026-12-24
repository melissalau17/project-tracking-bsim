import React from "react";
import "../styles/primitives.css";

/**
 * KPI tile. `variant="highlight"` uses a teal hairline. `variant="sla"`
 * is the amber overdue callout and can host a recovery action.
 */
export default function KpiCard({
  eyebrow,
  value,
  caption,
  variant = "default",
  action,
  className = "",
}) {
  const variantClass =
    variant === "highlight"
      ? " is-highlight"
      : variant === "sla"
        ? " is-sla"
        : "";

  return (
    <article className={`ui-kpi-card${variantClass}${className ? ` ${className}` : ""}`}>
      {eyebrow ? <div className="ui-kpi-eyebrow">{eyebrow}</div> : null}
      {value != null ? <p className="ui-kpi-value ui-tabular">{value}</p> : null}
      {caption ? <p className="ui-kpi-caption">{caption}</p> : null}
      {action ? <div className="ui-kpi-sla-action">{action}</div> : null}
    </article>
  );
}
