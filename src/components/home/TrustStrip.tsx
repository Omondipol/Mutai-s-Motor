import React from 'react';
import { Check } from 'lucide-react';
import { siteConfig } from '../../config/site.config';
import { Container } from '../ui';

export function TrustStrip() {
  return (
    <section aria-label="Showroom assurances" className="bg-surface border-b border-line">
      <Container className="py-4 sm:py-5">
        <ul className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {siteConfig.home.trustFacts.map((fact) => (
            <li
              key={fact}
              className="flex items-center gap-2.5 text-sm font-medium text-midnight"
            >
              <span
                className="inline-flex items-center justify-center w-5 h-5 rounded-[4px] bg-bone border border-brass/50 text-brass-dark shrink-0"
                aria-hidden="true"
              >
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              </span>
              <span>{fact}</span>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
