import React from 'react';
import { cn } from '../../lib/format';

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  as?: 'h1' | 'h2' | 'h3';
  tone?: 'light' | 'dark';
  align?: 'left' | 'center';
  action?: React.ReactNode;
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  as: HeadingTag = 'h2',
  tone = 'light',
  align = 'left',
  action,
  className,
}: SectionHeadingProps) {
  const headingSizes = {
    h1: 'text-[28px] sm:text-[36px] lg:text-[42px] leading-[1.15] tracking-[-0.02em]',
    h2: 'text-[24px] sm:text-[30px] leading-[1.2] tracking-[-0.015em]',
    h3: 'text-[20px] sm:text-[22px] leading-[1.25] tracking-[-0.01em]',
  };

  return (
    <div
      className={cn(
        'flex flex-col gap-4',
        align === 'center' ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className={cn('space-y-2', align === 'center' ? 'max-w-2xl mx-auto' : 'max-w-2xl')}>
        {eyebrow ? (
          <div
            className={cn(
              'inline-flex items-center gap-2 text-xs font-medium tracking-[0.04em]',
              tone === 'dark' ? 'text-brass' : 'text-brass-dark',
            )}
          >
            <span className="inline-block w-5 h-[2px] bg-brass shrink-0" aria-hidden="true" />
            <span>{eyebrow}</span>
          </div>
        ) : null}

        <HeadingTag
          className={cn(
            'font-heading font-semibold',
            headingSizes[HeadingTag],
            tone === 'dark' ? 'text-white' : 'text-midnight',
          )}
        >
          {title}
        </HeadingTag>

        {description ? (
          <p
            className={cn(
              'text-[15px] sm:text-base leading-relaxed',
              tone === 'dark' ? 'text-steel' : 'text-ink-secondary',
            )}
          >
            {description}
          </p>
        ) : null}
      </div>

      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
