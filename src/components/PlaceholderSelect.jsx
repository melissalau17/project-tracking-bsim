import React, { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

export default function PlaceholderSelect({
  id,
  value,
  onChange,
  onBlur,
  placeholder,
  options = [],
  disabled = false,
  required = false,
  className = "",
  wrapClassName = "",
  ariaLabel,
  ariaInvalid,
  "aria-invalid": ariaInvalidAttr,
  ariaDescribedBy,
}) {
  const invalid = Boolean(ariaInvalid || ariaInvalidAttr);
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const listId = useId();
  const selected = options.find(
    (option) => String(option.value) === String(value || ""),
  );

  useEffect(() => {
    if (!open) return undefined;

    function handlePointer(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }

    function handleKey(event) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);

  function choose(nextValue) {
    onChange?.(nextValue);
    setOpen(false);
  }

  return (
    <div className={`placeholder-select ${wrapClassName}`.trim()} ref={rootRef}>
      <button
        type="button"
        id={id}
        className={`placeholder-select-trigger ${className}${invalid ? " is-invalid" : ""}`.trim()}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        data-required={required || undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={ariaDescribedBy}
        onBlur={onBlur}
        onClick={() => {
          if (!disabled) setOpen((prev) => !prev);
        }}
      >
        <span className={selected ? undefined : "is-placeholder"}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown size={16} strokeWidth={1.5} className="placeholder-select-chevron" />
      </button>

      <select
        className="placeholder-select-native"
        tabIndex={-1}
        aria-hidden="true"
        value={value || ""}
        required={required}
        disabled={disabled}
        onChange={() => {}}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </option>
        ))}
      </select>

      {open ? (
        <ul className="placeholder-select-list" id={listId} role="listbox">
          {options.map((option) => {
            const isSelected = String(option.value) === String(value || "");
            return (
              <li key={option.value} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={option.disabled}
                  onClick={() => {
                    if (!option.disabled) choose(option.value);
                  }}
                >
                  {option.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
