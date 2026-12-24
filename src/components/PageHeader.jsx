import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import "../styles/primitives.css";

/**
 * Page title block. Optional back pill, subtitle, and a right slot for
 * an access pill or a secondary action. Existing pages keep their own headers
 * until a later parity batch wires this in.
 */
export default function PageHeader({
  title,
  subtitle,
  backTo,
  backLabel = "Kembali ke Dashboard",
  onBack,
  accessLabel,
  actions,
  children,
}) {
  const showBack = Boolean(backTo || onBack);

  return (
    <header className="ui-page-header">
      {showBack ? (
        backTo ? (
          <Link to={backTo} className="ui-page-header-back">
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>{backLabel}</span>
          </Link>
        ) : (
          <button type="button" className="ui-page-header-back" onClick={onBack}>
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>{backLabel}</span>
          </button>
        )
      ) : null}

      <div className="ui-page-header-row">
        <div className="ui-page-header-copy">
          {title ? <h1 className="ui-page-header-title">{title}</h1> : null}
          {subtitle ? <p className="ui-page-header-subtitle">{subtitle}</p> : null}
        </div>
        {accessLabel || actions || children ? (
          <div className="ui-page-header-aside">
            {accessLabel ? (
              <span className="ui-access-pill">Akses: {accessLabel}</span>
            ) : null}
            {actions}
            {children}
          </div>
        ) : null}
      </div>
    </header>
  );
}
