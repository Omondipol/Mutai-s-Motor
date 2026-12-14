import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../lib/format';
import { useSiteSettings } from '../../lib/live-site-settings';
import { useInView } from '../../lib/use-in-view';
import { Container } from '../ui';

export function TrustStrip() {
  const { settings } = useSiteSettings();
  const { ref, inView } = useInView<HTMLDivElement>({
    rootMargin: '0px 0px -16px 0px',
    threshold: 0.05,
  });

  return (
    <section aria-label="Showroom assurances" className="surface-white border-b border-line">
      <Container className="py-4 sm:py-6">
        <div
          ref={ref}
          className={cn('mm-reveal mm-trust-strip', inView && 'mm-reveal-visible')}
        >
          <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-0 lg:divide-x lg:divide-line">
            {settings.home.trustFacts.map((fact) => (
              <li
                key={fact}
                className="flex items-center gap-3 text-sm font-medium text-midnight lg:px-6 lg:first:pl-0 lg:last:pr-0"
              >
                <span
                  className="mm-trust-icon inline-flex items-center justify-center w-6 h-6 rounded-[6px] bg-bone border border-brass/50 text-brass-dark shrink-0"
                  aria-hidden="true"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </span>
                <span>{fact}</span>
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
