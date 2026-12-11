import React, { useEffect, useRef, useState } from 'react';
import { Car } from 'lucide-react';
import { cn } from '../../lib/format';
import { Skeleton } from './Skeleton';

interface ProgressiveImageProps {
  src: string;
  srcSet?: string;
  sizes?: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  imgClassName?: string;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'low' | 'auto';
  tone?: 'light' | 'dark';
  fallbackLabel?: string;
}

export function ProgressiveImage({
  src,
  srcSet,
  sizes,
  alt,
  width = 900,
  height = 675,
  className,
  imgClassName,
  loading = 'lazy',
  fetchPriority,
  tone = 'light',
  fallbackLabel,
}: ProgressiveImageProps) {
  const isEager = loading === 'eager';
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = useState(isEager);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (isEager) {
      setLoaded(true);
      return;
    }
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src, isEager]);

  return (
    <div
      className={cn(
        'relative w-full h-full overflow-hidden',
        tone === 'dark' ? 'bg-graphite' : 'bg-[#D6D9DE]',
        className,
      )}
    >
      {!isEager && !loaded && !failed ? (
        <Skeleton
          tone={tone}
          className="absolute inset-0 w-full h-full rounded-none z-10"
        />
      ) : null}

      {!failed ? (
        <img
          ref={imgRef}
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          alt={alt}
          width={width}
          height={height}
          loading={loading}
          decoding={isEager ? 'sync' : 'async'}
          fetchPriority={fetchPriority}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            'w-full h-full object-cover transition-opacity duration-200',
            isEager || loaded ? 'opacity-100' : 'opacity-0',
            imgClassName,
          )}
        />
      ) : (
        <div
          className={cn(
            'w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center',
            tone === 'dark' ? 'bg-graphite text-steel' : 'bg-[#D6D9DE] text-ink-secondary',
          )}
        >
          <Car className="w-7 h-7 text-brass" aria-hidden="true" />
          <span className="text-xs font-medium">{fallbackLabel ?? alt}</span>
        </div>
      )}
    </div>
  );
}
