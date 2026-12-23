import React, { useEffect, useRef } from 'react';

export function FormErrorSummary({
  title = 'Periksa isian berikut',
  errors = []
}) {
  const summaryRef = useRef(null);

  useEffect(() => {
    if (errors.length) summaryRef.current?.focus?.({ preventScroll: false });
  }, [errors]);

  if (!errors.length) return null;

  return (
    <div
      className="ui-form-summary"
      role="alert"
      tabIndex={-1}
      ref={summaryRef}
      aria-labelledby="ui-form-summary-title"
    >
      <h2 id="ui-form-summary-title" className="ui-form-summary-title">
        {title}
      </h2>
      <ul>
        {errors.map((item) => (
          <li key={item.id || item.message}>
            {item.id ? <a href={`#${item.id}`}>{item.message}</a> : item.message}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Form shell that keeps entered values, shows a focusable summary, and
 * ignores a second submit while `submitting` is true.
 */
export default function Form({
  errors = [],
  summaryTitle,
  submitting = false,
  onSubmit,
  children,
  className = '',
  ...props
}) {
  function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    onSubmit?.(event);
  }

  return (
    <form
      className={`ui-form${className ? ` ${className}` : ''}`}
      onSubmit={handleSubmit}
      noValidate
      aria-busy={submitting || undefined}
      {...props}
    >
      <FormErrorSummary title={summaryTitle} errors={errors} />
      {children}
    </form>
  );
}
