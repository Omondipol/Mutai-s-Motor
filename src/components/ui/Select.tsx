import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/format';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  placeholder?: string;
  hint?: string;
  error?: string;
  tone?: 'light' | 'dark';
}

export function Select({
  label,
  options,
  placeholder,
  hint,
  error,
  tone = 'light',
  id,
  className,
  required,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const helperId = `${selectId}-helper`;

  return (
    <div className="space-y-2 w-full">
      <label
        htmlFor={selectId}
        className={cn(
          'block text-sm font-medium',
          tone === 'dark' ? 'text-bone' : 'text-midnight',
        )}
      >
        {label}
        {required ? <span className="text-signal ml-1" aria-hidden="true">*</span> : null}
      </label>

      <div className="relative">
        <select
          id={selectId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? helperId : undefined}
          className={cn(
            'w-full min-h-[48px] pl-4 pr-10 py-3 rounded-[8px] border text-base appearance-none shadow-[0_1px_2px_rgba(14,17,22,0.03)] focus:outline-none focus:ring-2 cursor-pointer',
            tone === 'dark'
              ? 'bg-midnight text-white border-line-dark focus:border-brass focus:ring-brass/30'
              : 'bg-surface text-midnight border-[#D4CFC5] focus:border-midnight focus:ring-midnight/15',
            error && 'border-signal focus:border-signal focus:ring-signal/25',
            'disabled:opacity-60 disabled:cursor-not-allowed',
            className,
          )}
          {...rest}
        >
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <ChevronDown
          className={cn(
            'w-4 h-4 pointer-events-none absolute right-4 top-1/2 -translate-y-1/2',
            tone === 'dark' ? 'text-steel' : 'text-ink-secondary',
          )}
          aria-hidden="true"
        />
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
