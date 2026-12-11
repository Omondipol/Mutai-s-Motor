import React, { useEffect, useId, useState } from 'react';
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
  value,
  defaultValue,
  onChange,
  ...rest
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const helperId = `${selectId}-helper`;
  const [changedPop, setChangedPop] = useState(false);

  const isFilled =
    value !== undefined
      ? String(value).length > 0
      : defaultValue !== undefined && String(defaultValue).length > 0;

  useEffect(() => {
    if (!changedPop) return;
    const timer = window.setTimeout(() => setChangedPop(false), 260);
    return () => window.clearTimeout(timer);
  }, [changedPop]);

  const handleChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    setChangedPop(true);
    onChange?.(event);
  };

  return (
    <div
      className="mm-field group/field space-y-1.5 w-full"
      data-tone={tone}
      data-filled={isFilled ? 'true' : undefined}
      data-invalid={error ? 'true' : undefined}
    >
      <label
        htmlFor={selectId}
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

      <div
        className={cn('mm-field-shell', changedPop && 'mm-control-pop')}
        onAnimationEnd={() => setChangedPop(false)}
      >
        <select
          id={selectId}
          required={required}
          value={value}
          defaultValue={defaultValue}
          onChange={handleChange}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? helperId : undefined}
          className={cn(
            'w-full min-h-[48px] pl-4 pr-10 py-3 rounded-[8px] border text-base appearance-none shadow-[0_1px_2px_rgba(14,17,22,0.03)] focus:outline-none cursor-pointer',
            tone === 'dark'
              ? 'bg-midnight text-white border-line-dark focus:border-brass/70'
              : 'bg-surface text-midnight border-[#D4CFC5] focus:border-midnight/70',
            error && 'border-signal focus:border-signal',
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
            'mm-select-chevron w-4 h-4 pointer-events-none absolute right-4 top-1/2 -translate-y-1/2',
            tone === 'dark' ? 'text-steel group-focus-within/field:text-brass' : 'text-ink-secondary group-focus-within/field:text-midnight',
          )}
          aria-hidden="true"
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
