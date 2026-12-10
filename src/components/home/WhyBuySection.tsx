import React from 'react';
import { FileCheck2, Landmark, ShieldCheck, Wrench } from 'lucide-react';
import { siteConfig, type WhyBuyPoint } from '../../config/site.config';
import { Card, Container, SectionHeading } from '../ui';

function PointIcon({ icon }: { icon: WhyBuyPoint['icon'] }) {
  const className = 'w-5 h-5 text-brass';
  switch (icon) {
    case 'shield':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'file':
      return <FileCheck2 className={className} aria-hidden="true" />;
    case 'landmark':
      return <Landmark className={className} aria-hidden="true" />;
    case 'wrench':
      return <Wrench className={className} aria-hidden="true" />;
  }
}

export function WhyBuySection() {
  return (
    <section className="bg-midnight text-white py-14 sm:py-20 border-y border-line-dark">
      <Container className="space-y-8 sm:space-y-10">
        <SectionHeading
          tone="dark"
          eyebrow={`Run by ${siteConfig.owner}`}
          title="Why buy from Mutai Motors"
          description="Plain dealing, honest inspection notes, and support that stays reachable after you collect your keys."
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {siteConfig.home.whyBuyPoints.map((point) => (
            <Card key={point.title} tone="dark" padding="md" className="flex flex-col gap-3.5">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-[8px] bg-midnight border border-line-dark">
                <PointIcon icon={point.icon} />
              </div>
              <h3 className="font-heading font-semibold text-base leading-snug text-white">
                {point.title}
              </h3>
              <p className="text-sm leading-relaxed text-steel">{point.body}</p>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}
