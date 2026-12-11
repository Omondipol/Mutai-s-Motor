import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { SeedCarImage } from '../../db/seed-data';
import { cn } from '../../lib/format';
import {
  clampGalleryPan,
  clampGalleryZoom,
  computeDoubleTapZoomState,
  computeSwipeMomentumTarget,
  computeThumbIndicatorRect,
  type ElementBox,
} from '../../lib/gallery-helpers';
import { getCarImageSrcSet, getCarImageUrl } from '../../lib/images';
import { computeHorizontalScrollEdges } from '../../lib/scroll-helpers';
import { Badge, type BadgeVariant } from '../ui';
import { ProgressiveImage } from '../ui/ProgressiveImage';

interface CarPhotoGalleryProps {
  images: SeedCarImage[];
  carTitle: string;
  badges: BadgeVariant[];
}

function getTouchDistance(touches: React.TouchList): number {
  if (touches.length < 2) return 0;
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

export function CarPhotoGallery({ images, carTitle, badges }: CarPhotoGalleryProps) {
  const safeImages: SeedCarImage[] =
    images.length > 0
      ? images
      : [{ r2Key: 'placeholders/car-front', position: 0, altText: carTitle }];

  const [activeIndex, setActiveIndex] = useState(0);
  const [visitedIndices, setVisitedIndices] = useState<Record<number, true>>({ 0: true });
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isGesturing, setIsGesturing] = useState(false);
  const [thumbIndicator, setThumbIndicator] = useState<ElementBox | null>(null);
  const [lbThumbIndicator, setLbThumbIndicator] = useState<ElementBox | null>(null);
  const [lbThumbEdges, setLbThumbEdges] = useState({ canScrollLeft: false, canScrollRight: false });

  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const mobileSwipeRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const thumbStripRef = useRef<HTMLDivElement>(null);
  const thumbButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lbThumbStripRef = useRef<HTMLDivElement>(null);
  const lbThumbButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const lightboxStageRef = useRef<HTMLDivElement>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef(1);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const suppressClickAfterDragRef = useRef(false);

  // Reset active slide whenever vehicle changes
  useEffect(() => {
    setActiveIndex(0);
    setVisitedIndices({ 0: true });
    setLightboxOpen(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setIsGesturing(false);
    if (mobileTrackRef.current) {
      mobileTrackRef.current.scrollLeft = 0;
    }
  }, [carTitle]);

  const markVisited = useCallback(
    (idx: number) => {
      const wrapped = (idx + safeImages.length) % safeImages.length;
      const next = (wrapped + 1) % safeImages.length;
      const prev = (wrapped - 1 + safeImages.length) % safeImages.length;
      setVisitedIndices((current) => {
        if (current[wrapped] && current[next] && current[prev]) return current;
        return { ...current, [wrapped]: true, [next]: true, [prev]: true };
      });
    },
    [safeImages.length],
  );

  const getStageBounds = useCallback(() => {
    const rect = lightboxStageRef.current?.getBoundingClientRect();
    return rect && rect.width > 0 && rect.height > 0
      ? { width: rect.width, height: rect.height }
      : { width: 960, height: 640 };
  }, []);

  const resetZoom = useCallback(() => {
    setIsGesturing(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const selectIndex = useCallback(
    (nextIndex: number) => {
      const wrapped = (nextIndex + safeImages.length) % safeImages.length;
      setActiveIndex(wrapped);
      markVisited(wrapped);
      resetZoom();
    },
    [safeImages.length, markVisited, resetZoom],
  );

  const openLightbox = (index: number) => {
    setActiveIndex(index);
    markVisited(index);
    resetZoom();
    setLightboxOpen(true);
  };

  // Animated active border geometry for desktop thumbnail strip
  const measureDesktopThumb = useCallback(() => {
    const container = thumbStripRef.current;
    const btn = thumbButtonRefs.current[activeIndex];
    if (!container || !btn) {
      setThumbIndicator(null);
      return;
    }
    const cBox = container.getBoundingClientRect();
    const bBox = btn.getBoundingClientRect();
    if (bBox.width <= 0 || bBox.height <= 0) {
      setThumbIndicator(null);
      return;
    }
    setThumbIndicator(computeThumbIndicatorRect(bBox, cBox, 0));
  }, [activeIndex]);

  useLayoutEffect(() => {
    measureDesktopThumb();
    const container = thumbStripRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => measureDesktopThumb());
    observer.observe(container);
    return () => observer.disconnect();
  }, [measureDesktopThumb, safeImages.length]);

  // Animated active border geometry for lightbox thumbnail strip
  const measureLightboxThumb = useCallback(() => {
    if (!lightboxOpen) return;
    const container = lbThumbStripRef.current;
    const btn = lbThumbButtonRefs.current[activeIndex];
    if (!container || !btn) {
      setLbThumbIndicator(null);
      return;
    }
    btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    const cBox = container.getBoundingClientRect();
    const bBox = btn.getBoundingClientRect();
    if (bBox.width <= 0 || bBox.height <= 0) {
      setLbThumbIndicator(null);
      return;
    }
    setLbThumbIndicator(computeThumbIndicatorRect(bBox, cBox, container.scrollLeft));
  }, [activeIndex, lightboxOpen]);

  useLayoutEffect(() => {
    if (!lightboxOpen) return;
    measureLightboxThumb();
    const container = lbThumbStripRef.current;
    if (!container) return;

    const updateEdges = () => {
      setLbThumbEdges(
        computeHorizontalScrollEdges({
          scrollLeft: container.scrollLeft,
          clientWidth: container.clientWidth,
          scrollWidth: container.scrollWidth,
        }),
      );
    };
    updateEdges();
    container.addEventListener('scroll', updateEdges, { passive: true });

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            measureLightboxThumb();
            updateEdges();
          })
        : null;
    observer?.observe(container);

    return () => {
      container.removeEventListener('scroll', updateEdges);
      observer?.disconnect();
    };
  }, [measureLightboxThumb, lightboxOpen, safeImages.length]);

  // Keyboard navigation & zoom inside lightbox
  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxOpen(false);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        selectIndex(activeIndex + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        selectIndex(activeIndex - 1);
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        setZoom((z) => clampGalleryZoom(z + 0.5));
      } else if (event.key === '-') {
        event.preventDefault();
        setZoom((z) => {
          const next = clampGalleryZoom(z - 0.5);
          if (next <= 1.01) {
            setPan({ x: 0, y: 0 });
          } else {
            setPan((p) => clampGalleryPan(p, next, getStageBounds()));
          }
          return next;
        });
      } else if (event.key === '0') {
        resetZoom();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxOpen, activeIndex, selectIndex, resetZoom, getStageBounds]);

  // Mobile swipe track: live active tracking + flick momentum assist
  const handleMobileScroll = () => {
    const track = mobileTrackRef.current;
    if (!track || track.clientWidth === 0) return;
    const idx = Math.round(track.scrollLeft / track.clientWidth);
    const clamped = Math.max(0, Math.min(safeImages.length - 1, idx));
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
      markVisited(clamped);
    }
  };

  const handleMobileTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) {
      mobileSwipeRef.current = null;
      return;
    }
    mobileSwipeRef.current = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY,
      time: performance.now(),
    };
  };

  const handleMobileTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = mobileSwipeRef.current;
    const track = mobileTrackRef.current;
    mobileSwipeRef.current = null;
    if (!start || !track || event.changedTouches.length === 0 || safeImages.length <= 1) return;

    const endTouch = event.changedTouches[0];
    const deltaX = endTouch.clientX - start.x;
    const deltaY = endTouch.clientY - start.y;
    if (Math.abs(deltaX) < 18 || Math.abs(deltaY) > Math.abs(deltaX)) return;

    const elapsedMs = Math.max(16, performance.now() - start.time);
    const velocityPxPerMs = deltaX / elapsedMs;
    const targetIdx = computeSwipeMomentumTarget({
      currentIndex: activeIndex,
      totalCount: safeImages.length,
      deltaX,
      velocityPxPerMs,
      containerWidth: track.clientWidth,
    });

    if (targetIdx !== activeIndex && Math.abs(velocityPxPerMs) >= 0.32) {
      track.scrollTo({ left: targetIdx * track.clientWidth, behavior: 'smooth' });
      setActiveIndex(targetIdx);
      markVisited(targetIdx);
    }
  };

  // Lightbox touch gestures: pinch zoom, double-tap zoom, and 1-finger pan
  const applyDoubleTapAtClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const stage = lightboxStageRef.current;
      const rect = stage?.getBoundingClientRect();
      const bounds = rect
        ? { width: rect.width, height: rect.height }
        : { width: 960, height: 640 };
      const centerX = rect ? rect.left + rect.width / 2 : clientX;
      const centerY = rect ? rect.top + rect.height / 2 : clientY;

      setIsGesturing(false);
      const next = computeDoubleTapZoomState({
        currentZoom: zoom,
        tapOffsetX: clientX - centerX,
        tapOffsetY: clientY - centerY,
        bounds,
      });
      setZoom(next.zoom);
      setPan(next.pan);
    },
    [zoom],
  );

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2) {
      pinchStartDistRef.current = getTouchDistance(event.touches);
      pinchStartZoomRef.current = zoom;
      dragStartRef.current = null;
      lastTapRef.current = null;
      setIsGesturing(true);
    } else if (event.touches.length === 1) {
      const touch = event.touches[0];
      const now = Date.now();
      const prevTap = lastTapRef.current;

      if (
        prevTap &&
        now - prevTap.time < 300 &&
        Math.hypot(touch.clientX - prevTap.x, touch.clientY - prevTap.y) < 32
      ) {
        event.preventDefault();
        lastTapRef.current = null;
        dragStartRef.current = null;
        applyDoubleTapAtClientPoint(touch.clientX, touch.clientY);
        return;
      }

      lastTapRef.current = { time: now, x: touch.clientX, y: touch.clientY };

      if (zoom > 1.02) {
        setIsGesturing(true);
        dragStartRef.current = {
          x: touch.clientX,
          y: touch.clientY,
          panX: pan.x,
          panY: pan.y,
        };
      }
    }
  };

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2 && pinchStartDistRef.current) {
      const currentDist = getTouchDistance(event.touches);
      const scaleFactor = currentDist / Math.max(1, pinchStartDistRef.current);
      const nextZoom = clampGalleryZoom(pinchStartZoomRef.current * scaleFactor);
      setZoom(nextZoom);
      if (nextZoom <= 1.02) {
        setPan({ x: 0, y: 0 });
      } else {
        setPan((prevPan) => clampGalleryPan(prevPan, nextZoom, getStageBounds()));
      }
    } else if (event.touches.length === 1 && dragStartRef.current && zoom > 1.02) {
      const dx = event.touches[0].clientX - dragStartRef.current.x;
      const dy = event.touches[0].clientY - dragStartRef.current.y;
      setPan(
        clampGalleryPan(
          { x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy },
          zoom,
          getStageBounds(),
        ),
      );
    }
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length < 2) {
      pinchStartDistRef.current = null;
    }
    if (event.touches.length === 0) {
      dragStartRef.current = null;
      setIsGesturing(false);
      if (zoom < 1.06) {
        resetZoom();
      }
    }
  };

  // Mouse pan when zoomed in desktop lightbox
  const handleMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (zoom <= 1.02 || event.button !== 0) return;
    if ((event.target as HTMLElement).closest('button')) return;
    setIsGesturing(true);
    suppressClickAfterDragRef.current = false;
    dragStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      panX: pan.x,
      panY: pan.y,
    };
  };

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || zoom <= 1.02) return;
    const dx = event.clientX - dragStartRef.current.x;
    const dy = event.clientY - dragStartRef.current.y;
    if (Math.hypot(dx, dy) > 4) {
      suppressClickAfterDragRef.current = true;
    }
    setPan(
      clampGalleryPan(
        { x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy },
        zoom,
        getStageBounds(),
      ),
    );
  };

  const handleMouseUp = () => {
    dragStartRef.current = null;
    setIsGesturing(false);
  };

  const activeImage = safeImages[activeIndex] ?? safeImages[0];

  return (
    <div className="space-y-3" data-testid="car-photo-gallery">
      {/* Mobile swipeable full-width gallery with soft blurred current-photo backdrop and momentum */}
      <div className="md:hidden relative -mx-4 overflow-hidden bg-midnight">
        {/* Soft blurred background taken from current photo */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
          data-testid="gallery-blurred-backdrop-mobile"
        >
          {safeImages.map((img, idx) => {
            const isActive = idx === activeIndex;
            const shouldMount = visitedIndices[idx] || Math.abs(idx - activeIndex) <= 1;
            if (!shouldMount) return null;
            return (
              <img
                key={`mob-bg-${img.r2Key}-${idx}`}
                src={getCarImageUrl(img.r2Key, 400)}
                alt=""
                width={400}
                height={300}
                decoding="async"
                className={cn(
                  'mm-gallery-backdrop absolute inset-0 w-full h-full object-cover scale-125 blur-2xl',
                  isActive ? 'opacity-50' : 'opacity-0',
                )}
              />
            );
          })}
          <div className="absolute inset-0 bg-midnight/35" />
        </div>

        <div
          ref={mobileTrackRef}
          onScroll={handleMobileScroll}
          onTouchStart={handleMobileTouchStart}
          onTouchEnd={handleMobileTouchEnd}
          data-testid="mobile-gallery-track"
          aria-label={`${carTitle} photo gallery`}
          className="mm-mobile-gallery-track relative z-10 flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {safeImages.map((img, idx) => (
            <button
              key={`${img.r2Key}-${idx}`}
              type="button"
              onClick={() => openLightbox(idx)}
              aria-label={`Open photo ${idx + 1} of ${safeImages.length} in full screen`}
              className="relative w-full shrink-0 snap-center aspect-[4/3] overflow-hidden cursor-zoom-in block bg-transparent"
            >
              <ProgressiveImage
                src={getCarImageUrl(img.r2Key, 900)}
                srcSet={getCarImageSrcSet(img.r2Key)}
                sizes="100vw"
                alt={img.altText || `${carTitle} photo ${idx + 1}`}
                width={900}
                height={675}
                loading={idx === 0 ? 'eager' : 'lazy'}
                fetchPriority={idx === 0 ? 'high' : undefined}
                tone="dark"
                className="bg-transparent"
                fallbackLabel={carTitle}
              />
            </button>
          ))}
        </div>

        {/* Badges top-left */}
        {badges.length > 0 ? (
          <div className="absolute top-3 left-3 z-20 flex flex-wrap gap-1.5 pointer-events-none">
            {badges.map((variant) => (
              <Badge key={variant} variant={variant} />
            ))}
          </div>
        ) : null}

        {/* Photo counter bottom-right */}
        <div
          data-testid="mobile-photo-counter"
          className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-midnight/85 text-bone text-xs font-medium tabular-nums pointer-events-none"
        >
          <span>
            {activeIndex + 1} / {safeImages.length}
          </span>
        </div>

        {/* Subtle dots */}
        {safeImages.length > 1 ? (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-2 pointer-events-none">
            {safeImages.map((img, idx) => (
              <span
                key={`dot-${img.r2Key}-${idx}`}
                className={cn(
                  'w-1.5 h-1.5 rounded-full bg-white transition-[transform,opacity] duration-200 ease-out',
                  idx === activeIndex ? 'scale-125 opacity-100' : 'scale-100 opacity-50',
                )}
              />
            ))}
          </div>
        ) : null}
      </div>

      {/* Desktop main image (with soft blurred current photo backdrop & smooth crossfade) + animated thumbnail strip */}
      <div className="hidden md:block space-y-3">
        <div
          className="relative aspect-[4/3] w-full rounded-[8px] overflow-hidden border border-line bg-midnight group shadow-rest"
          data-active-index={activeIndex}
        >
          {/* Soft blurred background taken from current photo */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
            data-testid="gallery-blurred-backdrop"
          >
            {safeImages.map((img, idx) => {
              const isActive = idx === activeIndex;
              const shouldMount = visitedIndices[idx] || Math.abs(idx - activeIndex) <= 1;
              if (!shouldMount) return null;
              return (
                <img
                  key={`desk-bg-${img.r2Key}-${idx}`}
                  src={getCarImageUrl(img.r2Key, 400)}
                  alt=""
                  width={400}
                  height={300}
                  decoding="async"
                  className={cn(
                    'mm-gallery-backdrop absolute inset-0 w-full h-full object-cover scale-115 blur-2xl',
                    isActive ? 'opacity-65' : 'opacity-0',
                  )}
                />
              );
            })}
            <div className="absolute inset-0 bg-gradient-to-t from-midnight/50 via-midnight/20 to-midnight/25" />
          </div>

          <button
            type="button"
            onClick={() => openLightbox(activeIndex)}
            aria-label={`Open full-screen photo viewer (${activeIndex + 1} of ${safeImages.length})`}
            data-testid="gallery-main-photo-btn"
            className="relative z-10 block w-full h-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-signal"
          >
            {safeImages.map((img, idx) => {
              const isActive = idx === activeIndex;
              const shouldMount = visitedIndices[idx] || Math.abs(idx - activeIndex) <= 1;
              if (!shouldMount) return null;
              return (
                <div
                  key={`desk-slide-${img.r2Key}-${idx}`}
                  data-slide-index={idx}
                  data-slide-active={isActive ? 'true' : 'false'}
                  className={cn(
                    'mm-gallery-slide absolute inset-0 w-full h-full',
                    isActive
                      ? 'opacity-100 scale-100 z-[2]'
                      : 'opacity-0 scale-[1.015] z-[1] pointer-events-none',
                  )}
                >
                  <ProgressiveImage
                    src={getCarImageUrl(img.r2Key, 1600)}
                    srcSet={getCarImageSrcSet(img.r2Key)}
                    sizes="(max-width: 1024px) 100vw, 60vw"
                    alt={img.altText || `${carTitle} photo ${idx + 1}`}
                    width={900}
                    height={675}
                    loading="eager"
                    fetchPriority={isActive ? 'high' : 'low'}
                    tone="dark"
                    className="bg-transparent"
                    imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.015]"
                    fallbackLabel={carTitle}
                  />
                </div>
              );
            })}
          </button>

          {badges.length > 0 ? (
            <div className="absolute top-3.5 left-3.5 z-20 flex flex-wrap gap-1.5 pointer-events-none">
              {badges.map((variant) => (
                <Badge key={variant} variant={variant} />
              ))}
            </div>
          ) : null}

          {safeImages.length > 1 ? (
            <>
              <button
                type="button"
                onClick={() => selectIndex(activeIndex - 1)}
                aria-label="Previous photo"
                data-testid="gallery-prev-btn"
                className="tactile-btn tactile-btn-dark absolute left-3 top-1/2 -translate-y-1/2 z-20 inline-flex items-center justify-center w-10 h-10 rounded-[8px] bg-midnight/80 text-white shadow-dark-rest hover:bg-midnight hover:scale-105 active:scale-95 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => selectIndex(activeIndex + 1)}
                aria-label="Next photo"
                data-testid="gallery-next-btn"
                className="tactile-btn tactile-btn-dark absolute right-3 top-1/2 -translate-y-1/2 z-20 inline-flex items-center justify-center w-10 h-10 rounded-[8px] bg-midnight/80 text-white shadow-dark-rest hover:bg-midnight hover:scale-105 active:scale-95 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </>
          ) : null}

          <button
            type="button"
            onClick={() => openLightbox(activeIndex)}
            className="tactile-btn tactile-btn-dark absolute bottom-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-midnight/85 text-bone text-xs font-medium shadow-dark-rest hover:bg-midnight hover:-translate-y-0.5 active:translate-y-px active:scale-95 cursor-pointer tabular-nums"
          >
            <Expand className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {activeIndex + 1} / {safeImages.length}
            </span>
          </button>
        </div>

        {/* Thumbnails with GPU-gliding animated active border */}
        {safeImages.length > 1 ? (
          <div
            ref={thumbStripRef}
            className="relative grid grid-cols-4 sm:grid-cols-5 gap-2.5"
            data-testid="gallery-thumb-strip"
          >
            {thumbIndicator ? (
              <span
                aria-hidden="true"
                data-testid="gallery-thumb-active-border"
                style={{
                  width: `${thumbIndicator.width}px`,
                  height: `${thumbIndicator.height}px`,
                  transform: `translate3d(${thumbIndicator.left}px, ${thumbIndicator.top}px, 0)`,
                }}
                className="mm-thumb-indicator pointer-events-none absolute top-0 left-0 z-20 rounded-[6px] border-2 border-signal shadow-[0_0_0_2px_rgba(214,40,40,0.22)]"
              />
            ) : null}

            {safeImages.map((img, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={`thumb-${img.r2Key}-${idx}`}
                  ref={(el) => {
                    thumbButtonRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => selectIndex(idx)}
                  aria-label={`Show photo ${idx + 1} of ${safeImages.length}`}
                  aria-current={selected ? 'true' : undefined}
                  data-testid={`gallery-thumb-${idx}`}
                  className={cn(
                    'relative aspect-[4/3] rounded-[6px] overflow-hidden border transition-[transform,opacity] duration-150 ease-out active:scale-[0.97] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal',
                    selected
                      ? thumbIndicator
                        ? 'border-transparent opacity-100'
                        : 'border-signal ring-2 ring-signal/35 opacity-100'
                      : 'border-line opacity-78 hover:opacity-100 hover:border-midnight/40',
                  )}
                >
                  <ProgressiveImage
                    src={getCarImageUrl(img.r2Key, 400)}
                    alt={img.altText || `${carTitle} thumbnail ${idx + 1}`}
                    width={400}
                    height={300}
                    fallbackLabel={`${idx + 1}`}
                  />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Full-screen lightbox with blurred current photo backdrop, smooth crossfade, pinch & double-tap zoom */}
      {lightboxOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`${carTitle} full-screen photo viewer`}
              data-testid="photo-lightbox"
              className="fixed inset-0 z-[70] bg-midnight text-bone flex flex-col select-none animate-scrim-in overflow-hidden"
            >
              {/* Soft blurred background taken from current photo */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
                data-testid="lightbox-blurred-backdrop"
              >
                {safeImages.map((img, idx) => {
                  const isActive = idx === activeIndex;
                  const shouldMount = visitedIndices[idx] || Math.abs(idx - activeIndex) <= 1;
                  if (!shouldMount) return null;
                  return (
                    <img
                      key={`lb-bg-${img.r2Key}-${idx}`}
                      src={getCarImageUrl(img.r2Key, 400)}
                      alt=""
                      width={400}
                      height={300}
                      decoding="async"
                      className={cn(
                        'mm-gallery-backdrop absolute inset-0 w-full h-full object-cover scale-125 blur-3xl',
                        isActive ? 'opacity-45' : 'opacity-0',
                      )}
                    />
                  );
                })}
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_85%_80%_at_50%_50%,rgba(14,17,22,0.52)_0%,rgba(14,17,22,0.88)_100%)]" />
              </div>

              {/* Top bar */}
              <div className="relative z-20 px-4 sm:px-6 pt-[calc(0.75rem+env(safe-area-inset-top))] pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] pb-3 border-b border-white/10 bg-midnight/60 backdrop-blur-md flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-heading font-semibold text-white truncate">
                    {carTitle}
                  </p>
                  <p className="text-xs text-steel tabular-nums" data-testid="lightbox-counter">
                    Photo {activeIndex + 1} of {safeImages.length} · Double-tap, pinch, or use +/-
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => {
                        const next = clampGalleryZoom(z - 0.5);
                        if (next <= 1.01) {
                          setPan({ x: 0, y: 0 });
                        } else {
                          setPan((p) => clampGalleryPan(p, next, getStageBounds()));
                        }
                        return next;
                      })
                    }
                    disabled={zoom <= 1}
                    aria-label="Zoom out"
                    className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-[8px] border border-white/15 bg-midnight/60 text-bone hover:bg-graphite disabled:opacity-40 cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <span
                    data-testid="lightbox-zoom-level"
                    className="hidden sm:inline-block min-w-[44px] text-center text-xs text-bone tabular-nums"
                  >
                    {Math.round(zoom * 100)}%
                  </span>

                  <button
                    type="button"
                    onClick={() => setZoom((z) => clampGalleryZoom(z + 0.5))}
                    disabled={zoom >= 3.5}
                    aria-label="Zoom in"
                    data-testid="lightbox-zoom-in"
                    className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-[8px] border border-white/15 bg-midnight/60 text-bone hover:bg-graphite disabled:opacity-40 cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {zoom > 1.02 ? (
                    <button
                      type="button"
                      onClick={resetZoom}
                      aria-label="Reset zoom"
                      data-testid="lightbox-zoom-reset"
                      className="inline-flex items-center justify-center w-11 h-11 sm:w-10 sm:h-10 rounded-[8px] border border-white/15 bg-midnight/60 text-bone hover:bg-graphite cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => setLightboxOpen(false)}
                    aria-label="Close photo viewer"
                    data-testid="lightbox-close"
                    className="ml-1 tactile-btn tactile-btn-dark inline-flex items-center justify-center w-11 h-11 rounded-[8px] bg-graphite text-white hover:bg-signal active:scale-95 cursor-pointer"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Stage */}
              <div
                ref={lightboxStageRef}
                data-testid="lightbox-stage"
                data-zoom={zoom.toFixed(2)}
                className={cn(
                  'relative z-10 flex-1 overflow-hidden flex items-center justify-center p-4 sm:p-8 touch-none',
                  zoom > 1.02 ? (isGesturing ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in',
                )}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onDoubleClick={(e) => {
                  if (suppressClickAfterDragRef.current) {
                    suppressClickAfterDragRef.current = false;
                    return;
                  }
                  applyDoubleTapAtClientPoint(e.clientX, e.clientY);
                }}
              >
                {safeImages.length > 1 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => selectIndex(activeIndex - 1)}
                      aria-label="Previous photo"
                      data-testid="lightbox-prev"
                      className="tactile-btn tactile-btn-dark absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-30 inline-flex items-center justify-center w-11 h-11 rounded-[8px] bg-midnight/85 border border-white/15 text-white hover:bg-signal active:scale-95 transition-transform duration-150 cursor-pointer"
                    >
                      <ChevronLeft className="w-6 h-6" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => selectIndex(activeIndex + 1)}
                      aria-label="Next photo"
                      data-testid="lightbox-next"
                      className="tactile-btn tactile-btn-dark absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-30 inline-flex items-center justify-center w-11 h-11 rounded-[8px] bg-midnight/85 border border-white/15 text-white hover:bg-signal active:scale-95 transition-transform duration-150 cursor-pointer"
                    >
                      <ChevronRight className="w-6 h-6" aria-hidden="true" />
                    </button>
                  </>
                ) : null}

                {/* Layered crossfading slides inside stage */}
                <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
                  {safeImages.map((img, idx) => {
                    const isActive = idx === activeIndex;
                    const shouldMount = visitedIndices[idx] || Math.abs(idx - activeIndex) <= 1;
                    if (!shouldMount) return null;
                    return (
                      <div
                        key={`lb-slide-${img.r2Key}-${idx}`}
                        className={cn(
                          'mm-gallery-slide absolute inset-0 flex items-center justify-center p-1 sm:p-2',
                          isActive ? 'opacity-100 scale-100 z-[2]' : 'opacity-0 scale-[0.985] z-[1]',
                        )}
                      >
                        <img
                          src={getCarImageUrl(img.r2Key, 1600)}
                          srcSet={getCarImageSrcSet(img.r2Key)}
                          sizes="100vw"
                          alt={img.altText || carTitle}
                          width={1600}
                          height={1200}
                          draggable={false}
                          data-gesturing={isActive && isGesturing ? 'true' : undefined}
                          style={
                            isActive
                              ? { transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})` }
                              : undefined
                          }
                          className="mm-lightbox-stage-img max-h-full max-w-full object-contain rounded-[6px] shadow-[0_18px_48px_rgba(0,0,0,0.45)]"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bottom caption & thumbnails with animated active border + safe-area bottom inset */}
              <div className="relative z-20 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pl-[calc(1rem+env(safe-area-inset-left))] pr-[calc(1rem+env(safe-area-inset-right))] border-t border-white/10 bg-midnight/75 backdrop-blur-md flex flex-col items-center gap-2.5">
                <p className="text-xs text-steel text-center">{activeImage.altText || carTitle}</p>
                {safeImages.length > 1 ? (
                  <div className="relative max-w-full">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'pointer-events-none absolute inset-y-0 left-0 z-30 w-5 bg-gradient-to-r from-midnight/95 to-transparent transition-opacity duration-200',
                        lbThumbEdges.canScrollLeft ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        'pointer-events-none absolute inset-y-0 right-0 z-30 w-5 bg-gradient-to-l from-midnight/95 to-transparent transition-opacity duration-200',
                        lbThumbEdges.canScrollRight ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                    <div
                      ref={lbThumbStripRef}
                      className="relative flex items-center gap-2 overflow-x-auto max-w-full p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                    >
                    {lbThumbIndicator ? (
                      <span
                        aria-hidden="true"
                        data-testid="lightbox-thumb-active-border"
                        style={{
                          width: `${lbThumbIndicator.width}px`,
                          height: `${lbThumbIndicator.height}px`,
                          transform: `translate3d(${lbThumbIndicator.left}px, ${lbThumbIndicator.top}px, 0)`,
                        }}
                        className="mm-thumb-indicator pointer-events-none absolute top-0 left-0 z-20 rounded-[4px] border-2 border-signal shadow-[0_0_0_2px_rgba(214,40,40,0.28)]"
                      />
                    ) : null}

                    {safeImages.map((img, idx) => (
                      <button
                        key={`lb-thumb-${img.r2Key}-${idx}`}
                        ref={(el) => {
                          lbThumbButtonRefs.current[idx] = el;
                        }}
                        type="button"
                        onClick={() => selectIndex(idx)}
                        aria-label={`View photo ${idx + 1}`}
                        aria-current={idx === activeIndex ? 'true' : undefined}
                        className={cn(
                          'relative w-16 aspect-[4/3] rounded-[4px] overflow-hidden border shrink-0 cursor-pointer transition-opacity',
                          idx === activeIndex
                            ? lbThumbIndicator
                              ? 'border-transparent opacity-100'
                              : 'border-signal ring-2 ring-signal/50 opacity-100'
                            : 'border-line-dark opacity-55 hover:opacity-90',
                        )}
                      >
                        <img
                          src={getCarImageUrl(img.r2Key, 400)}
                          alt=""
                          width={400}
                          height={300}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                  </div>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
