import React, { useId } from 'react';
import { cn } from '../../lib/format';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
  tone?: 'light' | 'dark';
}

export function Input({
  label,
  hint,
  error,
  tone = 'light',
  id,
  className,
  required,
  ...rest
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = `${inputId}-helper`;

  return (
    <div className="space-y-2 w-full">
      <label
        htmlFor={inputId}
        className={cn(
          'block text-sm font-medium',
          tone === 'dark' ? 'text-bone' : 'text-midnight',
        )}
      >
        {label}
        {required ? <span className="text-signal ml-1" aria-hidden="true">*</span> : null}
      </label>

      <input
        id={inputId}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? helperId : undefined}
        className={cn(
          'w-full min-h-[48px] px-4 py-3 rounded-[8px] border text-base shadow-[0_1px_2px_rgba(14,17,22,0.03)] focus:outline-none focus:ring-2',
          tone === 'dark'
            ? 'bg-midnight text-white placeholder:text-steel border-line-dark focus:border-brass focus:ring-brass/30'
            : 'bg-surface text-midnight placeholder:text-[#5B6472] border-[#D4CFC5] focus:border-midnight focus:ring-midnight/15',
          error && 'border-signal focus:border-signal focus:ring-signal/25',
          'disabled:opacity-60 disabled:cursor-not-allowed',
          className,
        )}
        {...rest}
      />

      {error ? (
        <p id={helperId} role="alert" className="text-[13px] font-medium text-signal-hover">
          {error}
        </p>
      ) : hint ? (
        <p
          id={helperId}
          className={cn('text-[13px]', tone === 'dark' ? 'text-steel' : 'text-ink-secondary')}
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}
