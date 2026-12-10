import React, { useEffect, useRef, useState } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap, Pin } from '@vis.gl/react-google-maps';
import { MapPin, Navigation } from 'lucide-react';
import { siteConfig } from '../../config/site.config';
import { Button, ButtonLink, Skeleton } from '../ui';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) ?? '';

export function LazyShowroomMap() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldLoadMap, setShouldLoadMap] = useState(false);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || shouldLoadMap) return;

    if (typeof IntersectionObserver === 'undefined') {
      setShouldLoadMap(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadMap(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px 0px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldLoadMap]);

  return (
    <div
      ref={containerRef}
      data-testid="visit-us-map"
      className="relative w-full h-[300px] sm:h-[360px] rounded-[8px] overflow-hidden border border-line bg-surface"
    >
      {!MAPS_API_KEY ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center bg-bone">
          <MapPin className="w-7 h-7 text-signal" aria-hidden="true" />
          <div className="space-y-1 max-w-xs">
            <p className="font-heading font-semibold text-sm text-midnight">
              {siteConfig.name} — {siteConfig.city}
            </p>
            <p className="text-xs text-ink-secondary">
              {siteConfig.address}, {siteConfig.country}
            </p>
          </div>
          <ButtonLink
            href={siteConfig.directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="secondary"
            size="sm"
            leftIcon={<Navigation className="w-4 h-4" />}
          >
            Open in Google Maps
          </ButtonLink>
        </div>
      ) : !shouldLoadMap ? (
        <div className="relative w-full h-full flex flex-col items-center justify-center gap-3 p-6">
          <Skeleton className="absolute inset-0 w-full h-full rounded-none" />
          <div className="relative z-10 flex flex-col items-center gap-2 text-center">
            <p className="text-xs font-medium text-ink-secondary">
              Map loads when scrolled into view
            </p>
            <Button variant="secondary" size="sm" onClick={() => setShouldLoadMap(true)}>
              Load map now
            </Button>
          </div>
        </div>
      ) : (
        <APIProvider
          apiKey={MAPS_API_KEY}
          language="en"
          region="KE"
          libraries={['marker']}
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={siteConfig.coordinates}
            defaultZoom={14}
            gestureHandling="cooperative"
            mapTypeControl={false}
            streetViewControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            className="w-full h-full"
          >
            <AdvancedMarker
              position={siteConfig.coordinates}
              title={`${siteConfig.name} — ${siteConfig.address}`}
            >
              <Pin background="#D62828" borderColor="#0E1116" glyphColor="#FFFFFF" />
            </AdvancedMarker>
          </GoogleMap>
        </APIProvider>
      )}
    </div>
  );
}
