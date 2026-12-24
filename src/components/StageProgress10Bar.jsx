import React from "react";
import "../styles/primitives.css";

const SLA_CLASS = {
  ok: "is-ok",
  warning: "is-warning",
  overdue: "is-overdue",
  done: "is-done",
};

/**
 * Ten capsule segments for tahap 1–10. Current stage uses SLA health color.
 */
export default function StageProgress10Bar({
  currentStage = 1,
  sla = "ok",
  label,
}) {
  const stage = Math.max(1, Math.min(10, Number(currentStage) || 1));
  const slaClass = SLA_CLASS[sla] || SLA_CLASS.ok;
  const text =
    label ||
    `Tahap ${stage} dari 10${sla === "overdue" ? ", SLA overdue" : sla === "warning" ? ", SLA hampir jatuh tempo" : ""}`;

  return (
    <div className="ui-stage-bar" role="img" aria-label={text}>
      {Array.from({ length: 10 }, (_, index) => {
        const order = index + 1;
        const state =
          order < stage ? "is-done" : order === stage ? `is-current ${slaClass}` : "";
        return <span key={order} className={`ui-stage-seg ${state}`.trim()} />;
      })}
    </div>
  );
}
