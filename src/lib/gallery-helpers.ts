export interface PanOffset {
  x: number;
  y: number;
}

export interface StageBounds {
  width: number;
  height: number;
}

export const GALLERY_MIN_ZOOM = 1;
export const GALLERY_MAX_ZOOM = 3.5;

export function clampGalleryZoom(
  zoom: number,
  min = GALLERY_MIN_ZOOM,
  max = GALLERY_MAX_ZOOM,
): number {
  if (!Number.isFinite(zoom)) return min;
  return Math.max(min, Math.min(max, Number(zoom.toFixed(2))));
}

export function clampGalleryPan(
  pan: PanOffset,
  zoom: number,
  bounds: StageBounds,
): PanOffset {
  if (!Number.isFinite(zoom) || zoom <= 1.01) {
    return { x: 0, y: 0 };
  }

  const safeW = Number.isFinite(bounds.width) && bounds.width > 0 ? bounds.width : 800;
  const safeH = Number.isFinite(bounds.height) && bounds.height > 0 ? bounds.height : 600;

  const maxX = Math.max(40, ((zoom - 1) * safeW) / (2 * zoom));
  const maxY = Math.max(40, ((zoom - 1) * safeH) / (2 * zoom));

  const x = Number.isFinite(pan.x) ? Math.max(-maxX, Math.min(maxX, pan.x)) : 0;
  const y = Number.isFinite(pan.y) ? Math.max(-maxY, Math.min(maxY, pan.y)) : 0;

  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
  };
}

export interface DoubleTapZoomInput {
  currentZoom: number;
  tapOffsetX: number;
  tapOffsetY: number;
  bounds: StageBounds;
  targetZoom?: number;
}

/**
 * Toggles between 1x and zoomed inspection anchored smoothly near the double-tapped point.
 */
export function computeDoubleTapZoomState({
  currentZoom,
  tapOffsetX,
  tapOffsetY,
  bounds,
  targetZoom = 2.25,
}: DoubleTapZoomInput): { zoom: number; pan: PanOffset } {
  if (currentZoom > 1.05) {
    return { zoom: 1, pan: { x: 0, y: 0 } };
  }

  const nextZoom = clampGalleryZoom(targetZoom);
  const desiredPan: PanOffset = {
    x: -(Number.isFinite(tapOffsetX) ? tapOffsetX : 0) * ((nextZoom - 1) * 0.55),
    y: -(Number.isFinite(tapOffsetY) ? tapOffsetY : 0) * ((nextZoom - 1) * 0.55),
  };

  return {
    zoom: nextZoom,
    pan: clampGalleryPan(desiredPan, nextZoom, bounds),
  };
}

export interface SwipeMomentumInput {
  currentIndex: number;
  totalCount: number;
  deltaX: number;
  velocityPxPerMs: number;
  containerWidth: number;
}

/**
 * Computes destination slide index on mobile touch release using drag distance + swipe velocity.
 * Positive deltaX / velocityPxPerMs means dragging right (navigating toward previous slides).
 */
export function computeSwipeMomentumTarget({
  currentIndex,
  totalCount,
  deltaX,
  velocityPxPerMs,
  containerWidth,
}: SwipeMomentumInput): number {
  if (!Number.isFinite(totalCount) || totalCount <= 1) return 0;

  const safeCurrent = Math.max(0, Math.min(totalCount - 1, Math.round(currentIndex)));
  const safeWidth = Number.isFinite(containerWidth) && containerWidth > 0 ? containerWidth : 360;
  const safeDelta = Number.isFinite(deltaX) ? deltaX : 0;
  const safeVelocity = Number.isFinite(velocityPxPerMs) ? velocityPxPerMs : 0;

  let step = 0;

  if (Math.abs(safeVelocity) >= 1.25 && totalCount > 2) {
    step = safeVelocity < 0 ? 2 : -2;
  } else if (Math.abs(safeVelocity) >= 0.32) {
    step = safeVelocity < 0 ? 1 : -1;
  } else if (Math.abs(safeDelta) >= safeWidth * 0.24) {
    step = safeDelta < 0 ? 1 : -1;
  }

  return Math.max(0, Math.min(totalCount - 1, safeCurrent + step));
}

export interface ElementBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Computes relative GPU transform coordinates for an animated thumbnail active border.
 */
export function computeThumbIndicatorRect(
  targetBox: ElementBox,
  containerBox: Pick<ElementBox, 'left' | 'top'>,
  scrollLeft = 0,
): ElementBox {
  return {
    left: Math.round((targetBox.left - containerBox.left + scrollLeft) * 10) / 10,
    top: Math.round((targetBox.top - containerBox.top) * 10) / 10,
    width: Math.round(targetBox.width * 10) / 10,
    height: Math.round(targetBox.height * 10) / 10,
  };
}
