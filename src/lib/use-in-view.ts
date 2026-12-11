import { useEffect, useRef, useState } from 'react';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return true;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface UseInViewOptions {
  rootMargin?: string;
  threshold?: number;
}

/**
 * Fires once when the referenced element enters (or has already scrolled past) the viewport.
 * Returns inView = true immediately when prefers-reduced-motion is active.
 */
export function useInView<T extends HTMLElement = HTMLDivElement>(
  options: UseInViewOptions = {},
) {
  const { rootMargin = '0px 0px -32px 0px', threshold = 0.05 } = options;
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState<boolean>(() => prefersReducedMotion());

  useEffect(() => {
    if (inView) return;
    if (prefersReducedMotion()) {
      setInView(true);
      return;
    }

    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }

    // If the user landed mid-page and scrolled past this element already, show it immediately.
    if (node.getBoundingClientRect().bottom < 0) {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin, threshold },
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, [inView, rootMargin, threshold]);

  return { ref, inView };
}
