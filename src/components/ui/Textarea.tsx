import React, { useId } from 'react';
import { cn } from '../../lib/format';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
  error?: string;
  tone?: 'light' | 'dark';
}

export function Textarea({
  label,
  hint,
  error,
  tone = 'light',
  id,
  rows = 4,
  className,
  required,
  value,
  defaultValue,
  ...rest
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const helperId = `${textareaId}-helper`;
  const isFilled =
    value !== undefined
      ? String(value).length > 0
      : defaultValue !== undefined && String(defaultValue).length > 0;

  return (
    <div
      className="mm-field group/field space-y-1.5 w-full"
      data-tone={tone}
      data-filled={isFilled ? 'true' : undefined}
      data-invalid={error ? 'true' : undefined}
    >
      <label
        htmlFor={textareaId}
        className={cn(
          'mm-field-label block text-sm font-medium',
          tone === 'dark'
            ? 'text-bone/90 group-focus-within/field:text-brass'
            : 'text-ink-secondary group-focus-within/field:text-midnight',
          isFilled && (tone === 'dark' ? 'text-bone' : 'text-midnight'),
          error && 'text-signal-hover',
        )}
      >
        {label}
        {required ? <span className="text-signal ml-1" aria-hidden="true">*</span> : null}
      </label>

      <div className="mm-field-shell">
        <textarea
          id={textareaId}
          rows={rows}
          required={required}
          value={value}
          defaultValue={defaultValue}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? helperId : undefined}
          className={cn(
            'w-full min-h-[120px] px-4 py-3 rounded-[8px] border text-base leading-relaxed resize-y shadow-[0_1px_2px_rgba(14,17,22,0.03)] focus:outline-none',
            tone === 'dark'
              ? 'bg-midnight text-white placeholder:text-steel border-line-dark focus:border-brass/70'
              : 'bg-surface text-midnight placeholder:text-[#5B6472] border-[#D4CFC5] focus:border-midnight/70',
            error && 'border-signal focus:border-signal',
            'disabled:opacity-60 disabled:cursor-not-allowed',
            className,
          )}
          {...rest}
        />
        <span aria-hidden="true" className="mm-field-ring" />
        <span aria-hidden="true" className="mm-field-focus-bar" />
      </div>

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
