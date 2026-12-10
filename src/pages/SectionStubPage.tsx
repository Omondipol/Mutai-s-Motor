import React from 'react';
import { Phone } from 'lucide-react';
import { featuredCarPlaceholders } from '../data/featuredCars';
import { siteConfig } from '../config/site.config';
import { buildWhatsAppUrl } from '../lib/format';
import { FeaturedCarCard } from '../components/cars/FeaturedCarCard';
import { ButtonLink, Card, Container, SectionHeading, WhatsAppIcon } from '../components/ui';

interface SectionStubPageProps {
  section: 'cars' | 'sell-or-trade-in' | 'finance' | 'about' | 'contact';
}

const SECTION_COPY: Record<
  SectionStubPageProps['section'],
  { eyebrow: string; title: string; description: string }
> = {
  cars: {
    eyebrow: 'Nakuru stock',
    title: 'Available cars at Mutai Motors',
    description:
      'Every vehicle is inspected in Nakuru before listing. Tap any car to view details or message Joseph on WhatsApp for extra photos and service records.',
  },
  'sell-or-trade-in': {
    eyebrow: 'Trade-in & valuation',
    title: 'Sell or trade in your current car',
    description:
      'Upgrading your vehicle in Nakuru or nearby? Share your registration, mileage, and service history on WhatsApp for a straightforward valuation.',
  },
  finance: {
    eyebrow: 'Asset finance',
    title: 'Car financing in Kenya made clear',
    description:
      'We work with reputable Kenyan banks and asset finance partners to help salaried and business buyers structure practical monthly repayments.',
  },
  about: {
    eyebrow: 'About Mutai Motors',
    title: 'Honest car dealing in Nakuru, led by Joseph Mutai',
    description:
      'We built Mutai Motors on plain speaking, accurate mileage, clean logbooks, and letting buyers inspect every tyre and panel without pressure.',
  },
  contact: {
    eyebrow: 'Visit or message us',
    title: 'Speak with Mutai Motors in Nakuru',
    description: `Find us along ${siteConfig.address}. Open ${siteConfig.hours.summary}, or message us on WhatsApp for the fastest response.`,
  },
};

export function SectionStubPage({ section }: SectionStubPageProps) {
  const copy = SECTION_COPY[section];

  return (
    <div className="animate-fade-in">
      <section className="bg-midnight text-white py-12 sm:py-16 border-b border-line-dark">
        <Container>
          <SectionHeading
            as="h1"
            tone="dark"
            eyebrow={copy.eyebrow}
            title={copy.title}
            description={copy.description}
          />
        </Container>
      </section>

      <Container className="py-12 sm:py-16 space-y-10">
        {section === 'cars' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredCarPlaceholders.map((car) => (
              <FeaturedCarCard key={car.slug} car={car} />
            ))}
          </div>
        ) : (
          <Card className="max-w-2xl space-y-5">
            <h2 className="font-heading font-semibold text-xl text-midnight">
              Reach Joseph directly while we prepare the full page
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-secondary">
              You can reach our Nakuru desk directly by phone or WhatsApp during working hours (
              {siteConfig.hours.summary}).
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <ButtonLink
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                variant="primary"
                size="lg"
                leftIcon={<WhatsAppIcon className="w-4 h-4" />}
              >
                WhatsApp us
              </ButtonLink>
              <ButtonLink
                href={`tel:${siteConfig.phone}`}
                variant="secondary"
                size="lg"
                leftIcon={<Phone className="w-4 h-4" />}
              >
                Call {siteConfig.phoneDisplay}
              </ButtonLink>
            </div>
          </Card>
        )}
      </Container>
    </div>
  );
}
