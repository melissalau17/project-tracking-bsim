import React, { cloneElement, isValidElement, useId } from 'react';

/**
 * Label, required/optional marker, helper, and inline error around one control.
 */
export default function FormField({
  id,
  label,
  required = false,
  optional = false,
  helper,
  error,
  children
}) {
  const autoId = useId();
  const fieldId = id || autoId;
  const helperId = helper ? `${fieldId}-helper` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const describedBy = [helperId, errorId].filter(Boolean).join(' ') || undefined;

  const control = isValidElement(children)
    ? cloneElement(children, {
        id: children.props.id || fieldId,
        'aria-invalid': error ? true : children.props['aria-invalid'],
        'aria-describedby': [children.props['aria-describedby'], describedBy]
          .filter(Boolean)
          .join(' ') || undefined,
        'aria-required': required || children.props['aria-required'] || undefined,
        required: required || children.props.required,
        className: [children.props.className, error ? 'is-invalid' : '']
          .filter(Boolean)
          .join(' ')
      })
    : children;

  return (
    <div className={`ui-field${error ? ' is-invalid' : ''}`}>
      {label ? (
        <label className="ui-field-label" htmlFor={fieldId}>
          {label}
          {required ? (
            <span className="ui-field-required" aria-hidden="true">
              {' '}
              *
            </span>
          ) : null}
          {optional && !required ? (
            <span className="ui-field-optional"> (opsional)</span>
          ) : null}
        </label>
      ) : null}
      {control}
      {helper ? (
        <p className="ui-field-helper" id={helperId}>
          {helper}
        </p>
      ) : null}
      {error ? (
        <p className="ui-field-error" id={errorId} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
