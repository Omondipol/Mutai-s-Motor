import React, { forwardRef } from 'react';
import { cn } from '../../lib/format';
import { useInView } from '../../lib/use-in-view';

interface RevealProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Lightweight GPU-only scroll reveal animating strictly opacity and transform once.
 * Immediately visible when prefers-reduced-motion is active.
 */
export function Reveal({ children, className }: RevealProps) {
  const { ref, inView } = useInView<HTMLDivElement>();

  return (
    <div
      ref={ref}
      className={cn('mm-reveal', inView && 'mm-reveal-visible', className)}
    >
      {children}
    </div>
  );
}

interface StaggerGridProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

function mergeRefs<T>(...refs: Array<React.Ref<T> | undefined>) {
  return (node: T | null) => {
    for (const ref of refs) {
      if (!ref) continue;
      if (typeof ref === 'function') {
        ref(node);
      } else {
        (ref as React.MutableRefObject<T | null>).current = node;
      }
    }
  };
}

/**
 * Reveals direct child cards in a staggered 60ms sequence once upon entering the viewport.
 */
export const StaggerGrid = forwardRef<HTMLDivElement, StaggerGridProps>(function StaggerGrid(
  { children, className, ...props },
  forwardedRef,
) {
  const { ref, inView } = useInView<HTMLDivElement>({
    rootMargin: '0px 0px -24px 0px',
    threshold: 0.04,
  });

  return (
    <div
      ref={mergeRefs(ref, forwardedRef)}
      className={cn('mm-stagger-grid', inView && 'mm-reveal-visible', className)}
      {...props}
    >
      {children}
    </div>
  );
});
