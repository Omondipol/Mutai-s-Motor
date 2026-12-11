import React, { useEffect, useRef } from 'react';
import { computeScrollProgress } from '../../lib/scroll-helpers';

/**
 * Thin Signal Red scroll-progress indicator pinned to the top viewport edge.
 * Updates transform: scaleX(...) via requestAnimationFrame to keep scroll 60fps without React re-renders.
 */
export function ScrollProgressBar() {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const progress = computeScrollProgress(
        window.scrollY,
        document.documentElement.scrollHeight,
        window.innerHeight,
      );
      bar.style.transform = `scaleX(${progress})`;
    };

    const scheduleUpdate = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    return () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[45] h-[3px] pointer-events-none"
    >
      <div
        ref={barRef}
        className="w-full h-full bg-signal origin-left scale-x-0 will-change-transform"
      />
    </div>
  );
}
