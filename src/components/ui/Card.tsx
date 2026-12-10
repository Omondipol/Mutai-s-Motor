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
          ? 'bg-graphite border-line-dark text-bone'
          : 'bg-surface border-line text-midnight shadow-card',
        interactive &&
          (tone === 'dark'
            ? 'transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-brass/50'
            : 'transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-card-hover hover:border-[#CFC8BC]'),
        paddingClasses[padding],
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
