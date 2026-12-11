import React from 'react';
import { cn } from '../../lib/format';
import { Card } from './Card';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: 'light' | 'dark';
}

export function Skeleton({ tone = 'light', className, ...rest }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'rounded-[8px] animate-skeleton',
        tone === 'dark' ? 'bg-line-dark/80' : 'bg-[#E5E0D7]',
        className,
      )}
      {...rest}
    />
  );
}

export function CarCardSkeleton() {
  return (
    <Card padding="none" aria-label="Loading vehicle">
      <Skeleton className="w-full aspect-[4/3] rounded-none" />
      <div className="p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <Skeleton className="h-5 w-24 rounded-[6px]" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-4 w-2/3" />
        <div className="pt-4 border-t border-line flex items-center justify-between">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-4 w-16" />
        </div>
      </div>
    </Card>
  );
}
