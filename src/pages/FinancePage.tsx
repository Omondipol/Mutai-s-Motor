import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileText, Landmark, ShieldCheck } from 'lucide-react';
import { useLiveCars } from '../lib/live-cars';
import { useSiteSettings } from '../lib/live-site-settings';
import { formatPrice } from '../lib/format';
import { useRouter } from '../lib/router';
import { Card, Container, Reveal, SectionHeading, Select } from '../components/ui';
import { FinanceCalculator } from '../components/finance/FinanceCalculator';
import { EnquiryForm } from '../components/forms/EnquiryForm';

const FINANCE_STEPS = [
  {
    icon: FileText,
    title: '1. Choose a car & get our pro-forma invoice',
    body: 'Once you inspect a vehicle at our Nakuru yard, we issue a stamped pro-forma invoice and copies of the logbook or customs entry papers the same day.',
  },
  {
    icon: Landmark,
    title: '2. Bank or Sacco valuation & approval',
    body: 'Submit the pro-forma invoice to your bank (KCB, Equity, Co-op, NCBA, Absa, Stanbic) or Sacco. We host their appointed valuer cleanly at our showroom.',
  },
  {
    icon: ShieldCheck,
    title: '3. Deposit, joint registration & handover',
    body: 'After you pay the agreed deposit and the bank issues a formal letter of undertaking, we process the NTSA TIMS joint transfer and hand over your keys.',
  },
];

export function FinancePage() {
  const { search } = useRouter();
  const params = new URLSearchParams(search);
  const queryPrice = Number(params.get('price'));
  const queryCarTitle = params.get('car') ?? '';

  const { cars } = useLiveCars();
  const { settings } = useSiteSettings();
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const availableCars = useMemo(() => cars.filter((c) => c.status !== 'sold'), [cars]);
  const [selectedSlug, setSelectedSlug] = useState<string>('');

  const chosenCar = useMemo(
    () => availableCars.find((c) => c.slug === selectedSlug) ?? null,
    [availableCars, selectedSlug],
  );

  const initialPrice = chosenCar
    ? chosenCar.price
    : Number.isFinite(queryPrice) && queryPrice >= 100_000
      ? queryPrice
      : 2_400_000;

  const activeCarTitle = chosenCar
    ? `${chosenCar.year} ${chosenCar.make} ${chosenCar.model}`
    : queryCarTitle || undefined;

  const stockOptions = useMemo(
    () =>
      availableCars.map((c) => ({
        value: c.slug,
        label: `${c.year} ${c.make} ${c.model} — ${formatPrice(c.price)}`,
      })),
    [availableCars],
  );

  return (
    <div className="surface-bone pb-16">
      {/* Midnight header band */}
      <section className="surface-midnight text-bone">
        <Container className="py-12 sm:py-16">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.06em] uppercase text-brass">
              <span className="inline-block w-6 h-[2px] bg-brass" aria-hidden="true" />
              <span>Car Finance &amp; Asset Financing</span>
            </div>
            <h1 className="font-heading font-bold text-[32px] sm:text-[40px] leading-[1.12] tracking-[-0.025em] text-white">
              Plan your monthly car instalments in KSh
            </h1>
            <p className="text-base text-steel leading-relaxed">
              Buying through a Kenyan bank or Sacco? Adjust the price, deposit, interest rate, and
              repayment period below, then send your figures straight to {ownerFirst} on WhatsApp.
            </p>
          </div>
        </Container>
        <div aria-hidden="true" className="hairline-brass" />
      </section>

      <section className="py-12 sm:py-16">
        <Container className="space-y-8">
          {/* Optional quick pick from current stock */}
          <Card padding="md" className="bg-surface border-line">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-7">
                <Select
                  label={`Load a price from our ${settings.city} stock (optional)`}
                  placeholder="Enter any car price manually below, or pick a car in stock"
                  options={stockOptions}
                  value={selectedSlug}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                  data-testid="finance-stock-picker"
                />
              </div>
              <div className="md:col-span-5 text-sm text-ink-secondary pb-2">
                Most Kenyan lenders finance up to 70%–80% of the vehicle value over 12 to 60 months.
              </div>
            </div>
          </Card>

          {/* Full interactive finance calculator */}
          <FinanceCalculator
            initialPrice={initialPrice}
            carTitle={activeCarTitle}
            variant="full"
            allowPriceEdit
          />

          {/* How financing works in Nakuru */}
          <div className="space-y-6 pt-4">
            <SectionHeading
              eyebrow="How it works"
              title="Straightforward support with Kenyan banks and Saccos"
              description="We do not act as a lender ourselves, so there are no hidden broker markups — you borrow directly from your preferred bank or Sacco."
            />

            <Reveal>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {FINANCE_STEPS.map((step) => {
                  const Icon = step.icon;
                  return (
                    <Card key={step.title} padding="md" className="space-y-4 h-full">
                      <span className="inline-flex items-center justify-center w-10 h-10 rounded-[8px] bg-bone border border-line text-brass-dark">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <h3 className="font-heading font-semibold text-base text-midnight">
                        {step.title}
                      </h3>
                      <p className="text-sm text-ink-secondary leading-relaxed">{step.body}</p>
                    </Card>
                  );
                })}
              </div>
            </Reveal>
          </div>

          {/* Finance enquiry form */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-4">
            <div className="lg:col-span-7">
              <Card padding="lg" className="space-y-6">
                <SectionHeading
                  title="Request a pro-forma invoice"
                  description="Tell us which vehicle you are considering and your bank or Sacco. We will prepare the paperwork and call you back."
                />
                <EnquiryForm
                  carSlug={chosenCar?.slug}
                  carTitle={activeCarTitle}
                  carPrice={chosenCar?.price}
                  source="finance"
                  defaultMessage={
                    activeCarTitle
                      ? `Hello ${ownerFirst}, I would like a pro-forma invoice for bank/Sacco finance on the ${activeCarTitle} (${formatPrice(initialPrice)}).`
                      : `Hello ${ownerFirst}, I would like advice on financing a car from ${settings.name} through my bank or Sacco.`
                  }
                  submitLabel="Request finance paperwork"
                />
              </Card>
            </div>

            <div className="lg:col-span-5">
              <Card padding="lg" className="space-y-4">
                <h3 className="font-heading font-semibold text-base text-midnight">
                  Documents banks usually ask for
                </h3>
                <ul className="space-y-4 text-sm text-ink-secondary">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1E7A4C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>National ID and KRA PIN certificate</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1E7A4C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Last 6 months bank statements or M-Pesa / payslips</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1E7A4C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Pro-forma invoice and logbook copy (supplied by {settings.name})</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1E7A4C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Comprehensive motor insurance cover once approved</span>
                  </li>
                </ul>
              </Card>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
