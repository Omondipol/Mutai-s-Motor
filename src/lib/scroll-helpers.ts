/**
 * Computes clamped vertical scroll progress in [0, 1].
 */
export function computeScrollProgress(
  scrollY: number,
  scrollHeight: number,
  clientHeight: number,
): number {
  if (!Number.isFinite(scrollY) || !Number.isFinite(scrollHeight) || !Number.isFinite(clientHeight)) {
    return 0;
  }

  const maxScroll = scrollHeight - clientHeight;
  if (maxScroll <= 0) {
    return 0;
  }

  const ratio = scrollY / maxScroll;
  if (ratio <= 0) return 0;
  if (ratio >= 1) return 1;
  return ratio;
}
