import React from 'react';
import { cn } from '../../lib/format';

export type BadgeVariant = 'just-arrived' | 'price-drop' | 'reserved' | 'sold' | 'arriving-soon';

interface BadgeProps {
  variant: BadgeVariant;
  tone?: 'light' | 'dark';
  children?: React.ReactNode;
  className?: string;
}

const DEFAULT_LABELS: Record<BadgeVariant, string> = {
  'just-arrived': 'Just arrived',
  'price-drop': 'Price drop',
  reserved: 'Reserved',
  sold: 'Sold',
  'arriving-soon': 'Arriving soon',
};

export function Badge({ variant, tone = 'light', children, className }: BadgeProps) {
  const styles: Record<BadgeVariant, string> = {
    'just-arrived':
      tone === 'dark'
        ? 'bg-bone text-midnight border-bone'
        : 'bg-midnight text-bone border-midnight',
    'price-drop': 'bg-signal text-white border-signal',
    reserved:
      tone === 'dark'
        ? 'bg-[#2C2418] text-[#E6C792] border-brass/50'
        : 'bg-[#F3EBD9] text-[#5C441E] border-[#D8C19A]',
    sold:
      tone === 'dark'
        ? 'bg-midnight text-steel border-line-dark'
        : 'bg-[#E8E4DC] text-[#3F4752] border-[#D3CEC3]',
    'arriving-soon':
      tone === 'dark'
        ? 'bg-graphite text-bone border-steel/45'
        : 'bg-surface text-midnight border-midnight/25',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-[5px] border text-[11.5px] font-medium leading-4 tracking-[0.015em] whitespace-nowrap shrink-0',
        styles[variant],
        className,
      )}
    >
      {children ?? DEFAULT_LABELS[variant]}
    </span>
  );
}
