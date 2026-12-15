import React from 'react';
import { Calendar, ArrowRight } from 'lucide-react';
import { AppLink } from '../../lib/router';
import { Card, Container } from '../ui';

export interface LegalTocSection {
  id: string;
  title: string;
}

interface LegalDocumentLayoutProps {
  eyebrow: string;
  title: string;
  intro: string;
  lastUpdated: string;
  sections: LegalTocSection[];
  relatedLink: {
    label: string;
    href: string;
  };
  children: React.ReactNode;
}

export function LegalDocumentLayout({
  eyebrow,
  title,
  intro,
  lastUpdated,
  sections,
  relatedLink,
  children,
}: LegalDocumentLayoutProps) {
  return (
    <div className="surface-bone">
      {/* Dark Midnight header matching site editorial bands */}
      <section className="surface-midnight text-bone">
        <Container className="py-12 sm:py-16">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.06em] uppercase text-brass">
              <span className="inline-block w-6 h-[2px] bg-brass" aria-hidden="true" />
              <span>{eyebrow}</span>
            </div>

            <h1 className="font-heading font-bold text-[30px] sm:text-[40px] leading-[1.12] tracking-[-0.025em] text-white">
              {title}
            </h1>

            <p className="text-[15px] sm:text-base leading-relaxed text-steel max-w-2xl">
              {intro}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-4 text-xs text-bone/90">
              <span
                className="inline-flex items-center gap-2 rounded-[6px] bg-graphite border border-line-dark px-3 py-1.5"
                data-testid="legal-last-updated"
              >
                <Calendar className="w-3.5 h-3.5 text-brass shrink-0" aria-hidden="true" />
                <span>Last updated: {lastUpdated}</span>
              </span>

              <AppLink
                href={relatedLink.href}
                className="inline-flex items-center gap-1.5 text-steel hover:text-white underline decoration-line-dark hover:decoration-brass py-1"
              >
                <span>{relatedLink.label}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </AppLink>
            </div>
          </div>
        </Container>
        <div aria-hidden="true" className="hairline-brass" />
      </section>

      {/* Main content area: sticky TOC on desktop + readable 720px column */}
      <section className="surface-bone py-10 sm:py-16">
        <Container>
          <div className="flex flex-col lg:flex-row lg:items-start lg:justify-center gap-8 lg:gap-12">
            {/* Sticky Table of Contents (desktop sidebar; inline card above content on mobile/tablet) */}
            <aside className="w-full lg:w-[240px] shrink-0 lg:sticky lg:top-24">
              <nav aria-label="On this page">
                <Card padding="md" className="bg-surface border-line shadow-rest space-y-3">
                  <p className="font-heading font-semibold text-xs uppercase tracking-[0.06em] text-brass-dark">
                    Contents
                  </p>
                  <ol className="space-y-1">
                    {sections.map((section, idx) => (
                      <li key={section.id}>
                        <a
                          href={`#${section.id}`}
                          className="flex items-start gap-2 rounded-[6px] px-2.5 py-2 text-[13px] leading-snug text-ink-secondary hover:bg-bone hover:text-midnight transition-colors"
                        >
                          <span className="tabular-nums font-medium text-brass-dark shrink-0">
                            {idx + 1}.
                          </span>
                          <span>{section.title}</span>
                        </a>
                      </li>
                    ))}
                  </ol>
                </Card>
              </nav>
            </aside>

            {/* Readable 720px document column */}
            <article className="w-full max-w-[720px]">
              <Card padding="lg" className="bg-surface border-line shadow-rest space-y-8">
                {children}
              </Card>
            </article>
          </div>
        </Container>
      </section>
    </div>
  );
}
