import React from 'react';
import { CheckCircle2, Clock, MapPin, ShieldCheck } from 'lucide-react';
import { useSiteSettings } from '../lib/live-site-settings';
import { useRouter } from '../lib/router';
import { Card, Container, SectionHeading } from '../components/ui';
import { TestDriveForm } from '../components/forms/TestDriveForm';

export function TestDrivePage() {
  const { search } = useRouter();
  const { settings } = useSiteSettings();
  const params = new URLSearchParams(search);
  const initialCarSlug = params.get('car') ?? '';

  return (
    <div className="surface-bone pb-16">
      <section className="surface-midnight text-bone">
        <Container className="py-12 sm:py-16">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.06em] uppercase text-brass">
              <span className="inline-block w-6 h-[2px] bg-brass" aria-hidden="true" />
              <span>{settings.city} Yard Viewing</span>
            </div>
            <h1 className="font-heading font-bold text-[32px] sm:text-[40px] leading-[1.12] tracking-[-0.025em] text-white">
              Book a test drive
            </h1>
            <p className="text-base text-steel leading-relaxed">
              Pick the car you want to see and choose a Monday to Saturday time slot. We will have
              the vehicle clean, warmed up, and ready with its paperwork on our {settings.city} yard.
            </p>
          </div>
        </Container>
        <div aria-hidden="true" className="hairline-brass" />
      </section>

      <section className="py-12 sm:py-16">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7">
              <Card padding="lg" className="space-y-6">
                <SectionHeading
                  title="Reserve your slot"
                  description="No deposit or obligation. Bring a valid Kenyan driving licence and feel free to come with your mechanic."
                />
                <TestDriveForm initialCarSlug={initialCarSlug} />
              </Card>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <Card padding="lg" className="space-y-4">
                <h2 className="font-heading font-semibold text-lg text-midnight">
                  What to expect on the day
                </h2>
                <ul className="space-y-4 text-sm text-ink-secondary">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1E7A4C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Inspect the engine bay, undercarriage, tyres, and original logbook or import
                      entry papers at your own pace.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#1E7A4C] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Take a genuine road test around {settings.city} to check gearbox smoothness, braking,
                      and suspension on real Kenyan roads.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Independent mechanics and AA Kenya inspectors are always welcome before you
                      commit.
                    </span>
                  </li>
                </ul>

                <div className="pt-4 border-t border-line space-y-3 text-sm text-ink-secondary">
                  <div className="flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{settings.hours.weekdays} ({settings.hours.sunday})</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-brass-dark shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      {settings.address}, {settings.country}
                    </span>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
