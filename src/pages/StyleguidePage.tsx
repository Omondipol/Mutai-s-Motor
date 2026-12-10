import React, { useState } from 'react';
import { ArrowRight, Check, Phone } from 'lucide-react';
import { featuredCarPlaceholders } from '../data/featuredCars';
import { siteConfig } from '../config/site.config';
import { formatMileage, formatPrice } from '../lib/format';
import { FeaturedCarCard } from '../components/cars/FeaturedCarCard';
import {
  Badge,
  Button,
  ButtonLink,
  CarCardSkeleton,
  Card,
  Container,
  Input,
  SectionHeading,
  Select,
  Skeleton,
  Textarea,
  WhatsAppIcon,
} from '../components/ui';
import type { BadgeVariant } from '../components/ui';

const COLOR_TOKENS = [
  { name: 'Midnight', hex: '#0E1116', cssVar: '--color-midnight', role: 'Header, footer, hero', dark: true },
  { name: 'Graphite', hex: '#1C222B', cssVar: '--color-graphite', role: 'Cards on dark surfaces', dark: true },
  { name: 'Bone', hex: '#F5F3EE', cssVar: '--color-bone', role: 'Main light background', dark: false },
  { name: 'Signal red', hex: '#D62828', cssVar: '--color-signal-red', role: 'Buttons, prices, highlights', dark: true },
  { name: 'Brass', hex: '#B8935A', cssVar: '--color-brass', role: 'Small premium details', dark: false },
  { name: 'Steel', hex: '#8A94A3', cssVar: '--color-steel', role: 'Secondary text', dark: false },
];

const BADGE_VARIANTS: BadgeVariant[] = [
  'just-arrived',
  'price-drop',
  'reserved',
  'sold',
  'arriving-soon',
];

const BODY_TYPE_OPTIONS = [
  { value: 'suv', label: 'SUV / 4x4' },
  { value: 'saloon', label: 'Saloon' },
  { value: 'station-wagon', label: 'Station wagon' },
  { value: 'hatchback', label: 'Hatchback' },
  { value: 'pickup', label: 'Double cab pickup' },
];

export function StyleguidePage() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [bodyType, setBodyType] = useState('suv');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<{ fullName?: string; phone?: string }>({});
  const [submitted, setSubmitted] = useState(false);

  const handleDemoSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors: { fullName?: string; phone?: string } = {};

    if (!fullName.trim()) {
      nextErrors.fullName = 'Please enter your name so Joseph knows who to reply to.';
    }
    if (!phone.trim()) {
      nextErrors.phone = 'Please enter a Kenyan mobile or WhatsApp number.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) {
      setSubmitted(true);
    } else {
      setSubmitted(false);
    }
  };

  return (
    <div className="animate-fade-in">
      {/* Dark top summary band */}
      <section className="bg-midnight text-white py-12 sm:py-16 border-b border-line-dark">
        <Container className="space-y-6">
          <SectionHeading
            as="h1"
            tone="dark"
            eyebrow="Internal design system"
            title="Mutai Motors styleguide"
            description="Reference catalogue of colour tokens, typography, spacing, and reusable interface components built for Nakuru car buyers on mobile and desktop."
            action={
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/this-page-is-sold" variant="secondary" tone="dark" size="sm">
                  Test 404 page
                </ButtonLink>
                <ButtonLink
                  href={`/cars/${featuredCarPlaceholders[0].slug}`}
                  variant="dark"
                  tone="dark"
                  size="sm"
                >
                  Test car detail bar
                </ButtonLink>
              </div>
            }
          />
        </Container>
      </section>

      <Container className="py-12 sm:py-16 space-y-16">
        {/* 1. Colour tokens */}
        <section className="space-y-6" aria-labelledby="sg-colours">
          <SectionHeading
            eyebrow="01. Colour palette"
            title="Core tokens and CSS variables"
            description="60% Bone and Midnight neutral surfaces, 30% Graphite and white structural cards, 10% Signal red and Brass accents."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {COLOR_TOKENS.map((token) => (
              <Card key={token.name} padding="none">
                <div
                  className="h-24 px-4 py-3 flex items-end justify-between"
                  style={{ backgroundColor: token.hex }}
                >
                  <span
                    className={`font-heading font-semibold text-sm ${
                      token.dark ? 'text-white' : 'text-midnight'
                    }`}
                  >
                    {token.name}
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      token.dark ? 'text-white/85' : 'text-midnight/80'
                    }`}
                  >
                    {token.hex}
                  </span>
                </div>
                <div className="p-4 space-y-1">
                  <p className="text-xs font-mono text-ink-secondary">{token.cssVar}</p>
                  <p className="text-sm text-midnight">{token.role}</p>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* 2. Typography & Formatting */}
        <section className="space-y-6 pt-8 border-t border-line" aria-labelledby="sg-typography">
          <SectionHeading
            eyebrow="02. Typography"
            title="Sora headings, Inter body and Kenyan number formatting"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="space-y-5">
              <div>
                <p className="text-xs text-ink-secondary mb-1">Heading 1 — Sora SemiBold</p>
                <p className="font-heading font-semibold text-[32px] leading-[1.15] tracking-[-0.02em]">
                  Clean pre-owned cars in Nakuru
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-secondary mb-1">Heading 2 — Sora SemiBold</p>
                <p className="font-heading font-semibold text-[24px] leading-[1.2] tracking-[-0.015em]">
                  Inspected before every handover
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-secondary mb-1">Heading 3 — Sora SemiBold</p>
                <p className="font-heading font-semibold text-[18px] leading-[1.3]">
                  2019 Toyota Harrier Premium — Pearl White
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-secondary mb-1">Body — Inter Regular (16px)</p>
                <p className="text-base leading-relaxed text-ink-secondary">
                  Every vehicle comes with verified service history, clean tyre tread, and
                  straightforward NTSA logbook transfer handled at our Nakuru office.
                </p>
              </div>
            </Card>

            <Card className="space-y-5">
              <div>
                <p className="text-xs text-ink-secondary mb-1">Price format (Signal red, tabular)</p>
                <p className="font-heading font-semibold text-2xl text-signal tabular-nums">
                  {formatPrice(3200000)}
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-secondary mb-1">Mileage & specs metadata</p>
                <p className="text-[15px] text-midnight tabular-nums">
                  {formatMileage(84000)} · Petrol · Automatic · Pearl White
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-secondary mb-1">Site configuration values</p>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-sm">
                  <div>
                    <dt className="text-xs text-ink-secondary">Owner</dt>
                    <dd className="font-medium text-midnight">{siteConfig.owner}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-secondary">Phone</dt>
                    <dd className="font-medium text-midnight tabular-nums">
                      {siteConfig.phoneDisplay}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-secondary">Location</dt>
                    <dd className="font-medium text-midnight">{siteConfig.address}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-secondary">Hours</dt>
                    <dd className="font-medium text-midnight">{siteConfig.hours.summary}</dd>
                  </div>
                </dl>
              </div>
            </Card>
          </div>
        </section>

        {/* 3. Buttons */}
        <section className="space-y-6 pt-8 border-t border-line" aria-labelledby="sg-buttons">
          <SectionHeading
            eyebrow="03. Buttons"
            title="Primary red, secondary outline, and dark variants"
            description="Available in small (40px) and large (48px) sizes with 8px corners for reliable thumb taps on Android phones."
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-medium text-ink-secondary">Large (48px) on light</p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" size="lg" leftIcon={<WhatsAppIcon className="w-4 h-4" />}>
                    WhatsApp us
                  </Button>
                  <Button variant="secondary" size="lg">
                    Book a viewing
                  </Button>
                  <Button variant="dark" size="lg" rightIcon={<ArrowRight className="w-4 h-4" />}>
                    Browse cars
                  </Button>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-line">
                <p className="text-xs font-medium text-ink-secondary">Small (40px) and disabled</p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" size="sm">
                    Enquire now
                  </Button>
                  <Button variant="secondary" size="sm">
                    Reset filters
                  </Button>
                  <Button variant="dark" size="sm">
                    View details
                  </Button>
                  <Button variant="primary" size="sm" disabled>
                    Sold out
                  </Button>
                </div>
              </div>
            </Card>

            <Card tone="dark" className="space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-medium text-steel">Large (48px) on Midnight / Graphite</p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" size="lg" leftIcon={<WhatsAppIcon className="w-4 h-4" />}>
                    WhatsApp us
                  </Button>
                  <Button
                    variant="secondary"
                    tone="dark"
                    size="lg"
                    leftIcon={<Phone className="w-4 h-4" />}
                  >
                    Call dealership
                  </Button>
                  <Button variant="dark" tone="dark" size="lg">
                    Trade-in guide
                  </Button>
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-line-dark">
                <p className="text-xs font-medium text-steel">Small (40px) on dark</p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="primary" size="sm">
                    Message Joseph
                  </Button>
                  <Button variant="secondary" tone="dark" size="sm">
                    Share listing
                  </Button>
                  <Button variant="dark" tone="dark" size="sm">
                    Compare specs
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* 4. Badges */}
        <section className="space-y-6 pt-8 border-t border-line" aria-labelledby="sg-badges">
          <SectionHeading
            eyebrow="04. Vehicle status badges"
            title="Clear stock labels without pill clutter"
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="space-y-3">
              <p className="text-xs font-medium text-ink-secondary">On light surfaces</p>
              <div className="flex flex-wrap items-center gap-2.5">
                {BADGE_VARIANTS.map((variant) => (
                  <Badge key={variant} variant={variant} tone="light" />
                ))}
              </div>
            </Card>

            <Card tone="dark" className="space-y-3">
              <p className="text-xs font-medium text-steel">On dark Graphite surfaces</p>
              <div className="flex flex-wrap items-center gap-2.5">
                {BADGE_VARIANTS.map((variant) => (
                  <Badge key={variant} variant={variant} tone="dark" />
                ))}
              </div>
            </Card>
          </div>
        </section>

        {/* 5. Cards & Featured Vehicle Grid */}
        <section className="space-y-6 pt-8 border-t border-line" aria-labelledby="sg-cards">
          <SectionHeading
            eyebrow="05. Cards"
            title="Light, interactive, and dark Graphite cards"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredCarPlaceholders.map((car) => (
              <FeaturedCarCard key={car.slug} car={car} />
            ))}
          </div>

          <div className="rounded-[8px] bg-midnight p-6 sm:p-8 border border-line-dark">
            <div className="space-y-6">
              <SectionHeading
                tone="dark"
                eyebrow="Dark surface cards"
                title="Graphite cards on Midnight background"
              />
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card tone="dark" interactive>
                  <p className="text-xs text-brass font-medium">01. Mechanical check</p>
                  <h3 className="mt-2 font-heading font-semibold text-base text-white">
                    Engine, gearbox and suspension
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-steel">
                    Every car is test-driven on Nakuru roads and inspected by an independent
                    mechanic before going on sale.
                  </p>
                </Card>
                <Card tone="dark" interactive>
                  <p className="text-xs text-brass font-medium">02. Paperwork</p>
                  <h3 className="mt-2 font-heading font-semibold text-base text-white">
                    Verified logbook and duty
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-steel">
                    We verify TIMS ownership, customs entry documents, and chassis numbers before
                    taking any deposit.
                  </p>
                </Card>
                <Card tone="dark" interactive>
                  <p className="text-xs text-brass font-medium">03. Finance & trade-in</p>
                  <h3 className="mt-2 font-heading font-semibold text-base text-white">
                    Flexible Kenyan options
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-steel">
                    Fair trade-in valuations on your current vehicle and asset finance introductions
                    with local Kenyan banks.
                  </p>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Form Controls */}
        <section className="space-y-6 pt-8 border-t border-line" aria-labelledby="sg-forms">
          <SectionHeading
            eyebrow="06. Form controls"
            title="Input, Select, and Textarea with validation"
            description="Submit the test form blank to verify error messaging, or fill in the fields to test the valid state."
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <form onSubmit={handleDemoSubmit} noValidate className="space-y-4">
                <Input
                  label="Your name"
                  placeholder="e.g. David Kamau"
                  required
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errors.fullName) setErrors((prev) => ({ ...prev, fullName: undefined }));
                  }}
                  error={errors.fullName}
                />

                <Input
                  label="Phone or WhatsApp number"
                  type="tel"
                  placeholder="e.g. 0712 345 678"
                  hint="We will reply on WhatsApp or call during showroom hours."
                  required
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                  }}
                  error={errors.phone}
                />

                <Select
                  label="Preferred body type"
                  options={BODY_TYPE_OPTIONS}
                  value={bodyType}
                  onChange={(e) => setBodyType(e.target.value)}
                />

                <Textarea
                  label="Message or trade-in details"
                  placeholder="Tell us your budget in KSh or the car you wish to trade in..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />

                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <Button type="submit" variant="primary" size="lg">
                    Test form validation
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    onClick={() => {
                      setFullName('');
                      setPhone('');
                      setBodyType('suv');
                      setNotes('');
                      setErrors({});
                      setSubmitted(false);
                    }}
                  >
                    Clear
                  </Button>
                </div>

                {submitted ? (
                  <div
                    role="status"
                    className="p-3.5 rounded-[8px] bg-bone border border-brass/50 flex items-center gap-2.5 text-sm text-midnight"
                  >
                    <Check className="w-4 h-4 text-brass-dark shrink-0" aria-hidden="true" />
                    <span>Validation passed for {fullName}. Ready to submit enquiry.</span>
                  </div>
                ) : null}
              </form>
            </Card>

            <Card tone="dark" className="space-y-4">
              <p className="text-xs font-medium text-steel">Dark surface & explicit error state</p>
              <Input
                tone="dark"
                label="Registration number"
                placeholder="e.g. KDK 420B"
                defaultValue="KDK 420B"
                hint="Optional — helps us prepare a faster trade-in quote."
              />
              <Input
                tone="dark"
                label="Email address"
                type="email"
                defaultValue="invalid-email"
                error="Enter a valid email address such as name@example.co.ke."
              />
              <Select
                tone="dark"
                label="Preferred viewing day"
                options={[
                  { value: 'weekday', label: 'Monday – Friday' },
                  { value: 'saturday', label: 'Saturday morning' },
                ]}
                defaultValue="saturday"
              />
              <Textarea
                tone="dark"
                label="Additional notes"
                rows={3}
                placeholder="Any specific colour, tyre, or financing preference..."
              />
            </Card>
          </div>
        </section>

        {/* 7. Skeleton Loaders */}
        <section className="space-y-6 pt-8 border-t border-line" aria-labelledby="sg-skeletons">
          <SectionHeading
            eyebrow="07. Skeleton loaders"
            title="Calm loading placeholders for Kenyan 4G connections"
          />

          <div className="space-y-6">
            <Card className="space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-full max-w-xl" />
              <Skeleton className="h-4 w-2/3 max-w-md" />
            </Card>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <CarCardSkeleton />
              <CarCardSkeleton />
              <CarCardSkeleton />
            </div>
          </div>
        </section>
      </Container>
    </div>
  );
}
