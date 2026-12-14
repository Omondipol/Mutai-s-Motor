import React from 'react';
import { ArrowRight, CheckCircle2, FileCheck2, Landmark, Phone, ShieldCheck, Wrench } from 'lucide-react';
import { buildWhatsAppUrl } from '../lib/format';
import { useSiteSettings } from '../lib/live-site-settings';
import { AppLink } from '../lib/router';
import { ButtonLink, Card, Container, Reveal, SectionHeading, WhatsAppIcon } from '../components/ui';

const STANDARDS = [
  {
    icon: ShieldCheck,
    title: 'Inspected before listing',
    body: 'Every car goes through an engine, gearbox, brake, suspension, tyre, and electrical check in Nakuru before we put a price on it. You are always welcome to bring your own mechanic or book an AA Kenya check.',
  },
  {
    icon: FileCheck2,
    title: 'Original logbooks and clean transfers',
    body: 'We verify chassis numbers, customs entry documents, and NTSA ownership records upfront. Once you buy, we walk through the TIMS transfer with you until the logbook sits in your name.',
  },
  {
    icon: Landmark,
    title: 'Finance and trade-ins made clear',
    body: 'Buying through a bank or Sacco loan? We issue the pro-forma invoice and inspection documents quickly so your financing does not stall. We also accept well-kept trade-ins at honest KSh market value.',
  },
  {
    icon: Wrench,
    title: 'Reachable after handover',
    body: 'We live and work in Nakuru. Long after you collect your keys, you can still call or WhatsApp Joseph for trusted mechanics, genuine parts suppliers, or insurance renewal contacts.',
  },
];

const POPULAR_SEARCHES = [
  { label: 'Buy a Toyota in Nakuru', href: '/cars?make=Toyota', note: 'Harrier, Fielder, Hilux, Premio, Vitz' },
  { label: 'Family SUVs in stock', href: '/cars?body_type=SUV', note: 'CX-5, Forester, X-Trail, Harrier' },
  { label: 'Fuel-saving hybrids', href: '/cars?fuel=Hybrid', note: 'Fit Hybrid, Fielder Hybrid, Vezel' },
  { label: 'Foreign used imports', href: '/cars?condition=Foreign+used', note: 'Clean Japanese imports, low mileage' },
];

export function AboutPage() {
  const { settings } = useSiteSettings();
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;

  return (
    <div className="surface-bone">
      {/* Intro band */}
      <section className="surface-midnight text-bone">
        <Container className="py-12 sm:py-16">
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.06em] uppercase text-brass">
              <span className="inline-block w-6 h-[2px] bg-brass" aria-hidden="true" />
              <span>About {settings.name}</span>
            </div>
            <h1 className="font-heading font-bold text-[32px] sm:text-[40px] leading-[1.12] tracking-[-0.025em] text-white">
              An independent car dealer in {settings.city} built on plain dealing
            </h1>
            <p className="text-[15px] sm:text-base leading-relaxed text-steel">
              Run by {settings.owner}, {settings.name} helps families, professionals, and businesses
              find clean used cars in {settings.city} without guesswork. We keep a focused yard of vehicles we
              have inspected ourselves, list every price clearly in KSh, and answer every question
              directly on phone or WhatsApp.
            </p>
          </div>
        </Container>
        <div aria-hidden="true" className="hairline-brass" />
      </section>

      {/* Story & local focus */}
      <section className="surface-bone py-12 sm:py-16">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-6">
              <SectionHeading
                eyebrow="How we work"
                title="Honest cars for Nakuru and Rift Valley roads"
              />
              <div className="space-y-4 text-[15px] leading-relaxed text-ink-secondary">
                <p>
                  Buying a car in Kenya often takes more energy than it should — unclear mileage,
                  missing service history, or prices that change when you reach the yard. Mutai
                  Motors was started in Nakuru to make that process calm and predictable.
                </p>
                <p>
                  Whether you want to buy a Toyota in Nakuru for daily commuting, a diesel double-cab
                  pickup for upcountry work, or a spacious SUV for family trips to Naivasha and
                  Eldoret, we tell you what we checked, what was serviced, and what to expect before
                  you spend a shilling.
                </p>
                <p>
                  Many of our buyers come through referrals from past customers in Nakuru, Naivasha,
                  Kericho, and Nairobi. That only keeps happening when the car you drive out of our
                  yard matches every word we told you on WhatsApp.
                </p>
              </div>
            </div>

            <div className="lg:col-span-5">
              <Card padding="lg" className="space-y-4 bg-surface border-line">
                <h2 className="font-heading font-semibold text-lg text-midnight">
                  Popular stock on our yard
                </h2>
                <p className="text-sm text-ink-secondary leading-relaxed">
                  Browse our current inspected inventory directly by make, body style, or fuel type.
                </p>
                <ul className="divide-y divide-line">
                  {POPULAR_SEARCHES.map((item) => (
                    <li key={item.href}>
                      <AppLink
                        href={item.href}
                        className="group flex items-center justify-between gap-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal rounded-[4px]"
                      >
                        <div className="min-w-0">
                          <p className="font-heading font-semibold text-sm text-midnight group-hover:text-signal">
                            {item.label}
                          </p>
                          <p className="text-xs text-ink-secondary mt-1">{item.note}</p>
                        </div>
                        <ArrowRight
                          className="w-4 h-4 text-ink-secondary group-hover:text-signal group-hover:translate-x-0.5 shrink-0 transition-transform duration-150 ease-out"
                          aria-hidden="true"
                        />
                      </AppLink>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </Container>
      </section>

      {/* Four standards */}
      <section className="surface-white">
        <div aria-hidden="true" className="hairline-brass" />
        <Container className="py-12 sm:py-16 space-y-8">
          <SectionHeading
            eyebrow="Our yard standards"
            title="What you can expect on every purchase"
            description="No sales pressure, no surprise fees, and clear paperwork from the first call to handover."
          />

          <Reveal>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {STANDARDS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.title} padding="md" className="bg-bone border-line shadow-rest space-y-4">
                    <div className="inline-flex items-center justify-center w-10 h-10 rounded-[8px] bg-midnight text-brass">
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <h3 className="font-heading font-semibold text-base text-midnight">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-ink-secondary">{item.body}</p>
                  </Card>
                );
              })}
            </div>
          </Reveal>
        </Container>
        <div aria-hidden="true" className="hairline-brass" />
      </section>

      {/* Closing CTA */}
      <section className="surface-bone py-12 sm:py-16">
        <Container>
          <Card tone="dark" padding="lg" className="surface-midnight shadow-dark-hover flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-brass">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{settings.hours.summary}</span>
              </div>
              <h2 className="font-heading font-semibold text-2xl text-white">
                Ready to inspect a car in {settings.city}?
              </h2>
              <p className="text-sm sm:text-[15px] text-steel leading-relaxed">
                Browse our available cars online or send {ownerFirst} a WhatsApp message with the model
                and budget you have in mind.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 shrink-0">
              <ButtonLink href="/cars" variant="primary" size="lg">
                Browse available cars
              </ButtonLink>
              <ButtonLink
                href={buildWhatsAppUrl(settings.defaultWhatsAppMessage, settings.whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                variant="secondary"
                tone="dark"
                size="lg"
                leftIcon={<WhatsAppIcon className="w-4 h-4" />}
              >
                WhatsApp {ownerFirst}
              </ButtonLink>
              <ButtonLink
                href={`tel:${settings.phone}`}
                variant="dark"
                tone="dark"
                size="lg"
                leftIcon={<Phone className="w-4 h-4" />}
              >
                Call now
              </ButtonLink>
            </div>
          </Card>
        </Container>
      </section>
    </div>
  );
}
