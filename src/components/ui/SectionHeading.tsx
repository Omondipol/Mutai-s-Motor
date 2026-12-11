import React from 'react';
import { cn } from '../../lib/format';
import { useInView } from '../../lib/use-in-view';

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  as?: 'h1' | 'h2' | 'h3';
  tone?: 'light' | 'dark';
  align?: 'left' | 'center';
  action?: React.ReactNode;
  underline?: boolean;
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
  underline = false,
  className,
}: SectionHeadingProps) {
  const { ref, inView } = useInView<HTMLDivElement>({
    rootMargin: '0px 0px -28px 0px',
    threshold: 0.08,
  });

  const headingSizes = {
    h1: 'text-[32px] sm:text-[40px] lg:text-[48px] font-bold leading-[1.1] tracking-[-0.025em]',
    h2: 'text-[24px] sm:text-[32px] font-semibold leading-[1.18] tracking-[-0.02em]',
    h3: 'text-[20px] sm:text-[24px] font-semibold leading-[1.25] tracking-[-0.015em]',
  };

  return (
    <div
      ref={underline ? ref : undefined}
      className={cn(
        'flex flex-col gap-4',
        align === 'center' ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between',
        underline && 'mm-reveal',
        underline && inView && 'mm-reveal-visible',
        className,
      )}
    >
      <div className={cn('space-y-2', align === 'center' ? 'max-w-2xl mx-auto' : 'max-w-2xl')}>
        {eyebrow ? (
          <div
            className={cn(
              'inline-flex items-center gap-2 text-xs font-semibold tracking-[0.06em] uppercase',
              tone === 'dark' ? 'text-brass' : 'text-brass-dark',
            )}
          >
            <span className="inline-block w-5 h-[2px] bg-brass shrink-0" aria-hidden="true" />
            <span>{eyebrow}</span>
          </div>
        ) : null}

        <HeadingTag
          className={cn(
            'font-heading',
            headingSizes[HeadingTag],
            tone === 'dark' ? 'text-white' : 'text-midnight',
          )}
        >
          {title}
        </HeadingTag>

        {underline ? (
          <span
            aria-hidden="true"
            className={cn(
              'block h-[2px] w-14 rounded-full bg-brass origin-left mm-underline-draw',
              align === 'center' && 'mx-auto origin-center',
              inView && 'mm-underline-drawn',
            )}
          />
        ) : null}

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
