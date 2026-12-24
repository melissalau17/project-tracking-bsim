import React from "react";
import { Search } from "lucide-react";
import "../styles/primitives.css";

/**
 * Single white filter card. Pass structured controls or compose with children.
 */
export default function FilterBarCard({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Cari nomor surat, pemohon, atau PIC...",
  searchLabel = "Cari nomor surat, pemohon, atau PIC",
  filters = [],
  tabs = [],
  activeTab,
  onTabChange,
  countLabel,
  exportAction,
  children,
}) {
  return (
    <div className="ui-filter-bar">
      {onSearchChange ? (
        <label className="ui-filter-search">
          <Search
            size={16}
            strokeWidth={1.5}
            className="ui-filter-search-icon"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchValue || ""}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchLabel}
          />
        </label>
      ) : null}

      {filters.map((filter) => (
        <select
          key={filter.id || filter.label}
          className="ui-filter-select"
          value={filter.value}
          onChange={(event) => filter.onChange?.(event.target.value)}
          aria-label={filter.label}
        >
          {(filter.options || []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ))}

      {tabs.length ? (
        <div className="ui-filter-tabs" role="tablist" aria-label="Filter daftar">
          {tabs.map((tab) => {
            const isActive = String(activeTab) === String(tab.id);
            const toneClass =
              tab.tone === "overdue"
                ? " is-overdue"
                : tab.tone === "warning"
                  ? " is-warning"
                  : "";
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`ui-filter-tab${isActive ? " is-active" : ""}${toneClass}`}
                onClick={() => onTabChange?.(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      ) : null}

      {children}

      {countLabel ? <span className="ui-filter-count">{countLabel}</span> : null}
      {exportAction}
    </div>
  );
}
