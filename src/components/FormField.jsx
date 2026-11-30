import React from 'react';

const labelClasses = 'grid min-w-0 grid-cols-1 content-start gap-[0.45rem] font-medium text-(--muted)';
const fieldClasses = 'w-full rounded-xl border border-(--line) bg-white/2 px-[0.9rem] py-[0.8rem] text-(--text) focus:outline-2 focus:outline-offset-2 focus:outline-(--primary)';
const errorClasses = 'text-sm font-normal text-rose-800 dark:text-rose-300';

// Shared field wrapper so every form on the site (register, opportunities,
// and later login) renders its label, input, and error text the same way.
// `as` picks the underlying element: 'input' (default), 'textarea', or 'select'.
export default function FormField({ label, name, as = 'input', error, className = '', children, 'aria-describedby': descriptionId, ...fieldProps }) {
  const Field = as;
  const errorId = error ? `${name}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <label className={labelClasses}>
      {label}
      <Field
        id={name}
        name={name}
        className={`${fieldClasses} ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        {...fieldProps}
      >
        {children}
      </Field>
      {error && <span id={errorId} className={errorClasses}>{error}</span>}
    </label>
  );
}
