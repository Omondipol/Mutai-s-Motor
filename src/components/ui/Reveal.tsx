import React, { useEffect, useRef, useState } from 'react';
import { cn } from '../../lib/format';

interface RevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Lightweight GPU-only scroll reveal animating strictly opacity and transform.
 * Immediately marks content visible when prefers-reduced-motion is active.
 */
export function Reveal({ children, className, delayMs = 0 }: RevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '80px 0px', threshold: 0.01 },
    );

    observer.observe(node);

    // Safety fallback so slow low-end devices never leave sections hidden
    const fallbackTimer = window.setTimeout(() => {
      setVisible(true);
      observer.disconnect();
    }, 1200);

    return () => {
      window.clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, [visible]);

  return (
    <div
      ref={ref}
      style={delayMs > 0 && !visible ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={cn('mm-reveal', visible && 'mm-reveal-visible', className)}
    >
      {children}
    </div>
  );
}
