import React from 'react';
import { getCarImageSrcSet, getCarImageUrl } from '../../lib/images';
import { useSiteSettings } from '../../lib/live-site-settings';
import { Card, Container, SectionHeading, StaggerGrid } from '../ui';
import { ProgressiveImage } from '../ui/ProgressiveImage';

export function DeliveredHappilySection() {
  const { settings } = useSiteSettings();
  if (settings.home.handovers.length === 0) {
    return null;
  }
  return (
    <section className="surface-white">
      <div aria-hidden="true" className="hairline-brass" />
      <Container className="py-12 sm:py-16 space-y-6 sm:space-y-8">
        <SectionHeading
          eyebrow="Recent handovers"
          title="Delivered happily"
          underline
          description={`A few recent keys handed over to drivers in ${settings.city} and across ${settings.country}.`}
        />

        <StaggerGrid className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {settings.home.handovers.map((item) => (
            <Card key={item.id} padding="none" interactive className="group flex flex-col">
              <div className="aspect-[4/3] w-full overflow-hidden">
                <ProgressiveImage
                  src={getCarImageUrl(item.imageKey, 900)}
                  srcSet={getCarImageSrcSet(item.imageKey)}
                  sizes="(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 23vw"
                  alt={`${item.firstName} collecting ${item.carName} at ${settings.name}`}
                  fallbackLabel={`${item.firstName} — ${item.carName}`}
                  imgClassName="transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              </div>

              <div className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-heading font-semibold text-sm text-midnight">
                    {item.firstName}
                  </p>
                  <p className="text-[13px] text-ink-secondary truncate">{item.carName}</p>
                </div>
                <span className="text-xs text-ink-secondary shrink-0">{item.town}</span>
              </div>
            </Card>
          ))}
        </StaggerGrid>
      </Container>
    </section>
  );
}
