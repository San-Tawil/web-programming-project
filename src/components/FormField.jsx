import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

const labelClasses = 'grid min-w-0 grid-cols-1 content-start gap-[0.45rem] font-medium text-(--muted)';
const fieldClasses = 'w-full rounded-xl border border-(--line) bg-white/2 px-[0.9rem] py-[0.8rem] text-(--text) focus:outline-2 focus:outline-offset-2 focus:outline-(--primary)';
const errorClasses = 'text-sm font-normal text-rose-800 dark:text-rose-300';

// Shared field wrapper so every form on the site (register, opportunities,
// and later login) renders its label, input, and error text the same way.
// `as` picks the underlying element: 'input' (default), 'textarea', or 'select'.
export default function FormField({ label, name, as = 'input', error, className = '', children, 'aria-describedby': descriptionId, ...fieldProps }) {
  const Field = as;
  const password = as === 'input' && fieldProps.type === 'password';
  const [visible, setVisible] = useState(false);
  const errorId = error ? `${name}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(' ') || undefined;

  const control = <Field
        id={name}
        name={name}
        className={`${fieldClasses} ${password ? 'pr-12' : ''} ${className}`}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        {...fieldProps}
        type={password && visible ? 'text' : fieldProps.type}
      >
        {children}
      </Field>;

  return (
    <div className={labelClasses}>
      <label htmlFor={name}>{label}</label>
      {password ? <div className="relative min-w-0">
        {control}
        <button type="button" disabled={fieldProps.disabled}
          className="absolute inset-y-0 right-0 flex min-h-11 w-11 cursor-pointer items-center justify-center rounded-r-xl border-0 bg-transparent text-(--muted) hover:text-(--primary) focus-visible:outline-2 focus-visible:outline-(--primary)"
          aria-label={`${visible ? 'Hide' : 'Show'} ${name === 'confirmPassword' ? 'confirm password' : 'password'}`}
          aria-controls={name} aria-pressed={visible} onClick={() => setVisible(value => !value)}>
          {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
        </button>
      </div> : control}
      {error && <span id={errorId} className={errorClasses}>{error}</span>}
    </div>
  );
}
