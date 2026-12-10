import React from 'react';
import { Star } from 'lucide-react';
import { siteConfig } from '../../config/site.config';
import { Card, Container, SectionHeading } from '../ui';

export function ReviewsSection() {
  const { googleRating, reviews } = siteConfig.home;

  return (
    <section className="py-12 sm:py-16 border-t border-line">
      <Container className="space-y-8">
        <SectionHeading
          eyebrow="What buyers say"
          title="Reviews"
          description="Notes from drivers who bought or traded in their vehicles with Mutai Motors."
          action={
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-midnight">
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {reviews.map((review) => (
            <Card key={review.id} padding="md" className="flex flex-col justify-between gap-5">
              <p className="text-[15px] leading-relaxed text-midnight">
                &ldquo;{review.quote}&rdquo;
              </p>

              <div className="pt-4 border-t border-line space-y-0.5">
                <p className="font-heading font-semibold text-sm text-midnight">{review.name}</p>
                <p className="text-xs text-ink-secondary">
                  {review.carBought} · {review.town}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}
