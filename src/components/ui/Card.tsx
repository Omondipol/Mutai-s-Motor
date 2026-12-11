import React from 'react';
import { cn } from '../../lib/format';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'light' | 'dark';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  interactive?: boolean;
}

export function Card({
  tone = 'light',
  padding = 'md',
  interactive = false,
  className,
  children,
  ...rest
}: CardProps) {
  const paddingClasses = {
    none: '',
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8',
  };

  return (
    <div
      className={cn(
        'rounded-[8px] border overflow-hidden',
        tone === 'dark'
          ? 'bg-graphite border-line-dark text-bone shadow-dark-rest'
          : 'bg-surface border-line text-midnight shadow-rest',
        interactive &&
          (tone === 'dark'
            ? 'transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:shadow-dark-hover hover:border-brass/50 active:translate-y-0 active:shadow-dark-rest'
            : 'transition-transform duration-200 ease-out hover:-translate-y-0.5 hover:shadow-hover hover:border-[#CFC8BC] active:translate-y-0 active:shadow-pressed'),
        paddingClasses[padding],
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
