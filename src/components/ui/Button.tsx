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
    'inline-flex items-center justify-center gap-2 font-sans font-medium rounded-[8px] whitespace-nowrap shrink-0 transition-[background-color,border-color,color,transform,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:opacity-50 disabled:pointer-events-none active:translate-y-px cursor-pointer select-none';

  const sizeClasses: Record<ButtonSize, string> = {
    sm: 'min-h-[40px] px-4 py-2 text-sm leading-5',
    lg: 'min-h-[48px] px-6 py-3 text-[15px] leading-5',
  };

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      'bg-signal text-white border border-signal hover:bg-signal-hover hover:border-signal-hover shadow-xs',
    secondary:
      tone === 'dark'
        ? 'bg-transparent text-bone border border-steel/50 hover:border-bone hover:bg-white/5'
        : 'bg-transparent text-midnight border border-midnight/25 hover:border-midnight hover:bg-midnight/[0.04]',
    dark:
      tone === 'dark'
        ? 'bg-graphite text-bone border border-line-dark hover:bg-[#252D39] hover:border-steel/50'
        : 'bg-midnight text-bone border border-midnight hover:bg-graphite hover:border-graphite shadow-xs',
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
      {rightIcon ? <span className="shrink-0" aria-hidden="true">{rightIcon}</span> : null}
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
      {rightIcon ? <span className="shrink-0" aria-hidden="true">{rightIcon}</span> : null}
    </AppLink>
  );
}
