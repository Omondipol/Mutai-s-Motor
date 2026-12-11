import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { getCarImageSrcSet, getCarImageUrl } from '../../lib/images';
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
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef(1);
  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const lastTapRef = useRef<number>(0);

  // Reset active slide whenever vehicle changes
  useEffect(() => {
    setActiveIndex(0);
    setLightboxOpen(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    if (mobileTrackRef.current) {
      mobileTrackRef.current.scrollLeft = 0;
    }
  }, [carTitle]);

  const resetZoom = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const goToIndex = useCallback(
    (nextIndex: number) => {
      const wrapped = (nextIndex + safeImages.length) % safeImages.length;
      setActiveIndex(wrapped);
      resetZoom();
    },
    [safeImages.length, resetZoom],
  );

  const openLightbox = (index: number) => {
    setActiveIndex(index);
    resetZoom();
    setLightboxOpen(true);
  };

  // Keyboard navigation inside lightbox
  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxOpen(false);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToIndex(activeIndex + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToIndex(activeIndex - 1);
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        setZoom((z) => Math.min(3.5, Number((z + 0.5).toFixed(2))));
      } else if (event.key === '-') {
        event.preventDefault();
        setZoom((z) => {
          const next = Math.max(1, Number((z - 0.5).toFixed(2)));
          if (next === 1) setPan({ x: 0, y: 0 });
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
  }, [lightboxOpen, activeIndex, goToIndex, resetZoom]);

  const handleMobileScroll = () => {
    const track = mobileTrackRef.current;
    if (!track || track.clientWidth === 0) return;
    const idx = Math.round(track.scrollLeft / track.clientWidth);
    const clamped = Math.max(0, Math.min(safeImages.length - 1, idx));
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
    }
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2) {
      pinchStartDistRef.current = getTouchDistance(event.touches);
      pinchStartZoomRef.current = zoom;
      dragStartRef.current = null;
    } else if (event.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        if (zoom > 1) {
          resetZoom();
        } else {
          setZoom(2);
        }
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;

      if (zoom > 1) {
        dragStartRef.current = {
          x: event.touches[0].clientX,
          y: event.touches[0].clientY,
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
      const nextZoom = Math.max(1, Math.min(3.5, pinchStartZoomRef.current * scaleFactor));
      setZoom(nextZoom);
      if (nextZoom <= 1.02) {
        setPan({ x: 0, y: 0 });
      }
    } else if (event.touches.length === 1 && dragStartRef.current && zoom > 1) {
      const dx = event.touches[0].clientX - dragStartRef.current.x;
      const dy = event.touches[0].clientY - dragStartRef.current.y;
      setPan({
        x: Math.max(-240, Math.min(240, dragStartRef.current.panX + dx)),
        y: Math.max(-200, Math.min(200, dragStartRef.current.panY + dy)),
      });
    }
  };

  const handleTouchEnd = () => {
    pinchStartDistRef.current = null;
    dragStartRef.current = null;
  };

  const activeImage = safeImages[activeIndex] ?? safeImages[0];

  return (
    <div className="space-y-3" data-testid="car-photo-gallery">
      {/* Mobile swipeable full-width gallery */}
      <div className="md:hidden relative -mx-4">
        <div
          ref={mobileTrackRef}
          onScroll={handleMobileScroll}
          aria-label={`${carTitle} photo gallery`}
          className="flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {safeImages.map((img, idx) => (
            <button
              key={`${img.r2Key}-${idx}`}
              type="button"
              onClick={() => openLightbox(idx)}
              aria-label={`Open photo ${idx + 1} of ${safeImages.length} in full screen`}
              className="relative w-full shrink-0 snap-center aspect-[4/3] bg-graphite overflow-hidden cursor-zoom-in block"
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

      {/* Desktop main image + thumbnail strip */}
      <div className="hidden md:block space-y-3">
        <div className="relative aspect-[4/3] w-full rounded-[8px] overflow-hidden border border-line bg-surface group">
          <button
            type="button"
            onClick={() => openLightbox(activeIndex)}
            aria-label={`Open full-screen photo viewer (${activeIndex + 1} of ${safeImages.length})`}
            data-testid="gallery-main-photo-btn"
            className="block w-full h-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-signal"
          >
            <ProgressiveImage
              key={`${activeImage.r2Key}-${activeIndex}`}
              src={getCarImageUrl(activeImage.r2Key, 1600)}
              srcSet={getCarImageSrcSet(activeImage.r2Key)}
              sizes="(max-width: 1024px) 100vw, 60vw"
              alt={activeImage.altText || carTitle}
              width={900}
              height={675}
              loading="eager"
              fetchPriority="high"
              imgClassName="animate-photo-swap transition-transform duration-300 ease-out group-hover:scale-[1.015]"
              fallbackLabel={carTitle}
            />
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
                onClick={() => goToIndex(activeIndex - 1)}
                aria-label="Previous photo"
                className="tactile-btn tactile-btn-dark absolute left-3 top-1/2 -translate-y-1/2 z-20 inline-flex items-center justify-center w-10 h-10 rounded-[8px] bg-midnight/80 text-white shadow-dark-rest hover:bg-midnight hover:scale-105 active:scale-95 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => goToIndex(activeIndex + 1)}
                aria-label="Next photo"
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

        {/* Thumbnails */}
        {safeImages.length > 1 ? (
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2.5">
            {safeImages.map((img, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={`thumb-${img.r2Key}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Show photo ${idx + 1} of ${safeImages.length}`}
                  aria-current={selected ? 'true' : undefined}
                  data-testid={`gallery-thumb-${idx}`}
                  className={cn(
                    'relative aspect-[4/3] rounded-[6px] overflow-hidden border transition-[transform,opacity] duration-150 ease-out active:scale-[0.97] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal',
                    selected
                      ? 'border-signal ring-2 ring-signal/35 opacity-100'
                      : 'border-line opacity-80 hover:opacity-100 hover:border-midnight/40',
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

      {/* Full-screen lightbox with keyboard arrows and pinch zoom */}
      {lightboxOpen && typeof document !== 'undefined'
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`${carTitle} full-screen photo viewer`}
              data-testid="photo-lightbox"
              className="fixed inset-0 z-[70] bg-midnight text-bone flex flex-col select-none animate-scrim-in"
            >
              {/* Top bar */}
              <div className="px-4 sm:px-6 py-3 border-b border-line-dark flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-heading font-semibold text-white truncate">
                    {carTitle}
                  </p>
                  <p className="text-xs text-steel tabular-nums" data-testid="lightbox-counter">
                    Photo {activeIndex + 1} of {safeImages.length} · Pinch or use +/- to zoom
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setZoom((z) => {
                        const next = Math.max(1, Number((z - 0.5).toFixed(2)));
                        if (next === 1) setPan({ x: 0, y: 0 });
                        return next;
                      })
                    }
                    disabled={zoom <= 1}
                    aria-label="Zoom out"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] border border-line-dark text-bone hover:bg-graphite disabled:opacity-40 cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <span className="hidden sm:inline-block min-w-[44px] text-center text-xs text-steel tabular-nums">
                    {Math.round(zoom * 100)}%
                  </span>

                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.5).toFixed(2))))}
                    disabled={zoom >= 3.5}
                    aria-label="Zoom in"
                    data-testid="lightbox-zoom-in"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] border border-line-dark text-bone hover:bg-graphite disabled:opacity-40 cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {zoom > 1 ? (
                    <button
                      type="button"
                      onClick={resetZoom}
                      aria-label="Reset zoom"
                      className="inline-flex items-center justify-center w-9 h-9 rounded-[8px] border border-line-dark text-bone hover:bg-graphite cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" aria-hidden="true" />
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={() => setLightboxOpen(false)}
                    aria-label="Close photo viewer"
                    data-testid="lightbox-close"
                    className="ml-1 tactile-btn tactile-btn-dark inline-flex items-center justify-center w-10 h-10 rounded-[8px] bg-graphite text-white hover:bg-signal active:scale-95 cursor-pointer"
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Stage */}
              <div
                className="relative flex-1 overflow-hidden flex items-center justify-center p-4 sm:p-8 touch-none"
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
                onDoubleClick={() => {
                  if (zoom > 1) resetZoom();
                  else setZoom(2);
                }}
              >
                {safeImages.length > 1 ? (
                  <>
                    <button
                      type="button"
                      onClick={() => goToIndex(activeIndex - 1)}
                      aria-label="Previous photo"
                      data-testid="lightbox-prev"
                      className="absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 inline-flex items-center justify-center w-11 h-11 rounded-[8px] bg-graphite/90 border border-line-dark text-white hover:bg-signal active:scale-95 transition-transform duration-150 cursor-pointer"
                    >
                      <ChevronLeft className="w-6 h-6" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => goToIndex(activeIndex + 1)}
                      aria-label="Next photo"
                      data-testid="lightbox-next"
                      className="absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 inline-flex items-center justify-center w-11 h-11 rounded-[8px] bg-graphite/90 border border-line-dark text-white hover:bg-signal active:scale-95 transition-transform duration-150 cursor-pointer"
                    >
                      <ChevronRight className="w-6 h-6" aria-hidden="true" />
                    </button>
                  </>
                ) : null}

                <img
                  src={getCarImageUrl(activeImage.r2Key, 1600)}
                  srcSet={getCarImageSrcSet(activeImage.r2Key)}
                  sizes="100vw"
                  alt={activeImage.altText || carTitle}
                  width={1600}
                  height={1200}
                  draggable={false}
                  style={{
                    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                  }}
                  className="max-h-full max-w-full object-contain rounded-[6px] transition-transform duration-150"
                />
              </div>

              {/* Bottom caption & thumbnails */}
              <div className="px-4 py-3 border-t border-line-dark bg-midnight flex flex-col items-center gap-2.5">
                <p className="text-xs text-steel text-center">{activeImage.altText || carTitle}</p>
                {safeImages.length > 1 ? (
                  <div className="flex items-center gap-2 overflow-x-auto max-w-full">
                    {safeImages.map((img, idx) => (
                      <button
                        key={`lb-thumb-${img.r2Key}-${idx}`}
                        type="button"
                        onClick={() => goToIndex(idx)}
                        aria-label={`View photo ${idx + 1}`}
                        className={cn(
                          'w-16 aspect-[4/3] rounded-[4px] overflow-hidden border shrink-0 cursor-pointer transition-opacity',
                          idx === activeIndex
                            ? 'border-signal ring-2 ring-signal/50 opacity-100'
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
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
