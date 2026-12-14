import React from 'react';
import { Star } from 'lucide-react';
import { useSiteSettings } from '../../lib/live-site-settings';
import { Card, Container, SectionHeading, StaggerGrid } from '../ui';

export function ReviewsSection() {
  const { settings } = useSiteSettings();
  const { googleRating, reviews } = settings.home;

  return (
    <section className="surface-bone">
      <div aria-hidden="true" className="hairline-brass" />
      <Container className="py-12 sm:py-16 space-y-8">
        <SectionHeading
          eyebrow="What buyers say"
          title="Reviews"
          underline
          description={`Notes from drivers who bought or traded in their vehicles with ${settings.name}.`}
          action={
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-midnight">
              <div className="flex items-center gap-0.5 text-brass" aria-hidden="true">
                {[0, 1, 2, 3, 4].map((index) => (
                  <Star key={index} className="w-4 h-4 fill-brass text-brass" />
                ))}
              </div>
              <span className="font-heading font-semibold tabular-nums">
                {googleRating.score} / {googleRating.outOf} on Google
              </span>
              <span aria-hidden="true" className="text-ink-secondary">
                ·
              </span>
              <span className="text-ink-secondary text-xs sm:text-sm">
                {googleRating.countLabel}
              </span>
            </div>
          }
        />

        <StaggerGrid className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {reviews.map((review) => (
            <Card key={review.id} padding="md" className="flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <span className="block w-6 h-[2px] bg-brass/80" aria-hidden="true" />
                <p className="text-[15px] leading-relaxed text-midnight">
                  &ldquo;{review.quote}&rdquo;
                </p>
              </div>

              <div className="pt-4 border-t border-line space-y-1">
                <p className="font-heading font-semibold text-sm text-midnight">{review.name}</p>
                <p className="text-xs text-ink-secondary">
                  {review.carBought} · {review.town}
                </p>
              </div>
            </Card>
          ))}
        </StaggerGrid>
      </Container>
    </section>
  );
}
