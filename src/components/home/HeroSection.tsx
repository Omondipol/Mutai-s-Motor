import React, { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { siteConfig } from '../../config/site.config';
import type { SeedCar } from '../../db/seed-data';
import { buildWhatsAppUrl } from '../../lib/format';
import {
  BUDGET_OPTIONS,
  buildCarsSearchUrl,
  getModelsForMake,
  getUniqueMakes,
} from '../../lib/home-helpers';
import { getCarImageSrcSet, getCarImageUrl } from '../../lib/images';
import { useRouter } from '../../lib/router';
import { Button, ButtonLink, Card, Container, Select, WhatsAppIcon } from '../ui';
import { ProgressiveImage } from '../ui/ProgressiveImage';

interface HeroSectionProps {
  cars: SeedCar[];
}

export function HeroSection({ cars }: HeroSectionProps) {
  const { navigate } = useRouter();
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [budget, setBudget] = useState('');

  const makes = useMemo(() => getUniqueMakes(cars), [cars]);
  const models = useMemo(() => getModelsForMake(cars, make), [cars, make]);

  const handleMakeChange = (nextMake: string) => {
    setMake(nextMake);
    setModel('');
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const targetUrl = buildCarsSearchUrl({ make, model, budget });
    navigate(targetUrl);
  };

  return (
    <section className="surface-midnight text-white">
      <Container className="pt-6 pb-10 sm:py-16 space-y-6 sm:space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          {/* Left column: Headline, copy, search card, primary CTAs */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-4 sm:space-y-6 animate-fade-in">
            <div className="space-y-2 sm:space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.06em] uppercase text-brass">
                <span className="inline-block w-6 h-[2px] bg-brass" aria-hidden="true" />
                <span>Karibu &middot; {siteConfig.city}, {siteConfig.country}</span>
              </div>

              <h1 className="font-heading font-bold text-[32px] sm:text-[42px] lg:text-[48px] leading-[1.1] tracking-[-0.025em] text-white">
                {siteConfig.home.heroHeadline}
              </h1>

              <p className="text-[15px] sm:text-base leading-relaxed text-steel max-w-xl">
                {siteConfig.home.heroSupport}
              </p>
            </div>

            {/* Search Card */}
            <Card padding="sm" className="sm:p-6 bg-surface border-line text-midnight shadow-[0_14px_34px_rgba(0,0,0,0.28)]">
              <form
                onSubmit={handleSubmit}
                aria-label="Search cars in stock"
                className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end"
              >
                <Select
                  label="Make"
                  placeholder="All makes"
                  value={make}
                  onChange={(e) => handleMakeChange(e.target.value)}
                  options={makes.map((item) => ({ value: item, label: item }))}
                />

                <Select
                  label="Model"
                  placeholder={make ? 'All models' : 'Select make first'}
                  disabled={!make}
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  options={models.map((item) => ({ value: item, label: item }))}
                />

                <Select
                  label="Budget"
                  placeholder="Any budget"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  options={BUDGET_OPTIONS.map((item) => ({
                    value: item.value,
                    label: item.label,
                  }))}
                />

                <div className="sm:col-span-3 pt-2">
                  <Button
                    type="submit"
                    variant="dark"
                    size="lg"
                    fullWidth
                    leftIcon={<Search className="w-4 h-4" />}
                  >
                    Search available cars
                  </Button>
                </div>
              </form>
            </Card>

            {/* Two CTA buttons directly beneath search card */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <ButtonLink
                href="/cars"
                variant="primary"
                size="lg"
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Browse all cars
              </ButtonLink>

              <ButtonLink
                href={buildWhatsAppUrl()}
                target="_blank"
                rel="noopener noreferrer"
                variant="secondary"
                tone="dark"
                size="lg"
                leftIcon={<WhatsAppIcon className="w-4 h-4" />}
              >
                Chat on WhatsApp
              </ButtonLink>
            </div>
          </div>

          {/* Right column: Large placeholder car photo area */}
          <div className="lg:col-span-5 flex flex-col animate-fade-in">
            <div className="relative flex-1 aspect-[16/10] sm:aspect-[16/9] lg:aspect-auto lg:min-h-[420px] rounded-[8px] overflow-hidden border border-line-dark bg-graphite shadow-[0_16px_38px_rgba(0,0,0,0.42)] flex flex-col">
              <div className="relative flex-1 min-h-0">
                <ProgressiveImage
                  src={getCarImageUrl(siteConfig.home.heroImageKey, 900)}
                  srcSet={getCarImageSrcSet(siteConfig.home.heroImageKey)}
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  alt={siteConfig.home.heroImageAlt}
                  width={900}
                  height={675}
                  loading="eager"
                  fetchPriority="high"
                  tone="dark"
                  fallbackLabel="Mutai Motors Nakuru Forecourt"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-midnight/75 via-midnight/20 to-transparent"
                />
              </div>
              <div className="relative z-20 bg-midnight/95 border-t border-line-dark px-4 py-4 sm:px-6">
                <p className="text-xs font-medium text-brass">{siteConfig.name} — {siteConfig.city}</p>
                <p className="mt-1 text-sm text-bone">
                  Open {siteConfig.hours.summary} &middot; Inspect before you pay
                </p>
              </div>
            </div>
          </div>
        </div>
      </Container>
      <div aria-hidden="true" className="hairline-brass" />
    </section>
  );
}
