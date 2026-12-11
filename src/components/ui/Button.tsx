import React from 'react';
import { cn } from '../../lib/format';
import { AppLink } from '../../lib/router';

export type ButtonVariant = 'primary' | 'secondary' | 'dark';
export type ButtonSize = 'sm' | 'lg';
export type ButtonTone = 'light' | 'dark';

interface ButtonBaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Used by secondary outline buttons to keep high contrast on light or dark backgrounds. */
  tone?: ButtonTone;
  fullWidth?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export type ButtonProps = ButtonBaseProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'>;

export type ButtonLinkProps = ButtonBaseProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'children'> & {
    href: string;
  };

function getButtonClasses({
  variant = 'primary',
  size = 'lg',
  tone = 'light',
  fullWidth = false,
  className,
}: Pick<ButtonBaseProps, 'variant' | 'size' | 'tone' | 'fullWidth' | 'className'>): string {
  const base =
    'group/btn tactile-btn inline-flex items-center justify-center gap-2 font-sans font-semibold rounded-[8px] whitespace-nowrap shrink-0 transition-transform duration-150 ease-out disabled:opacity-50 disabled:pointer-events-none hover:-translate-y-0.5 active:translate-y-px active:scale-[0.98] cursor-pointer select-none';

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'min-h-[44px] lg:min-h-[40px] px-4 py-2 text-sm leading-5',
    lg: 'min-h-[48px] px-6 py-3 text-[15px] leading-5',
  };

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-signal text-white border border-signal shadow-rest hover:bg-signal-hover hover:border-signal-hover hover:shadow-hover active:shadow-pressed',
    secondary:
      tone === 'dark'
        ? 'tactile-btn-dark bg-transparent text-bone border border-steel/50 shadow-dark-rest hover:border-bone hover:bg-white/5 hover:shadow-dark-hover active:shadow-pressed'
        : 'bg-surface/80 text-midnight border border-midnight/25 shadow-rest hover:border-midnight hover:bg-midnight/[0.04] hover:shadow-hover active:shadow-pressed',
    dark:
      tone === 'dark'
        ? 'tactile-btn-dark bg-graphite text-bone border border-line-dark shadow-dark-rest hover:bg-[#252D39] hover:border-steel/50 hover:shadow-dark-hover active:shadow-pressed'
        : 'bg-midnight text-bone border border-midnight shadow-rest hover:bg-graphite hover:border-graphite hover:shadow-hover active:shadow-pressed',
  };

  return cn(base, sizeClasses[size], variantClasses[variant], fullWidth && 'w-full', className);
}

export function Button({
  variant = 'primary',
  size = 'lg',
  tone = 'light',
  fullWidth = false,
  leftIcon,
  rightIcon,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={getButtonClasses({ variant, size, tone, fullWidth, className })}
      {...rest}
    >
      {leftIcon ? <span className="shrink-0" aria-hidden="true">{leftIcon}</span> : null}
      <span>{children}</span>
      {rightIcon ? (
        <span
          className="shrink-0 transition-transform duration-150 ease-out group-hover/btn:translate-x-0.5"
          aria-hidden="true"
        >
          {rightIcon}
        </span>
      ) : null}
    </button>
  );
}

export function ButtonLink({
  variant = 'primary',
  size = 'lg',
  tone = 'light',
  fullWidth = false,
  leftIcon,
  rightIcon,
  className,
  href,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <AppLink
      href={href}
      className={getButtonClasses({ variant, size, tone, fullWidth, className })}
      {...rest}
    >
      {leftIcon ? <span className="shrink-0" aria-hidden="true">{leftIcon}</span> : null}
      <span>{children}</span>
      {rightIcon ? (
        <span
          className="shrink-0 transition-transform duration-150 ease-out group-hover/btn:translate-x-0.5"
          aria-hidden="true"
        >
          {rightIcon}
        </span>
      ) : null}
    </AppLink>
  );
}
