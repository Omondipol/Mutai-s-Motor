import React from 'react';
import { LegalDocumentLayout, type LegalTocSection } from '../components/legal/LegalDocumentLayout';
import { formatDealerLocation } from '../lib/format';
import { useSiteSettings } from '../lib/live-site-settings';

const PRIVACY_SECTIONS: LegalTocSection[] = [
  { id: 'who-we-are', title: 'Who we are' },
  { id: 'what-we-collect', title: 'Information we collect' },
  { id: 'why-we-collect', title: 'Why we use your information' },
  { id: 'retention', title: 'How long we keep your information' },
  { id: 'processors', title: 'Who processes your information' },
  { id: 'analytics-cookies', title: 'Analytics and cookies' },
  { id: 'your-rights', title: 'Your rights under Kenyan law' },
  { id: 'contact-odpc', title: 'How to contact us or complain' },
];

export function PrivacyPage() {
  const { settings } = useSiteSettings();
  const formattedLocation = formatDealerLocation(settings.address, settings.city, settings.country);

  return (
    <LegalDocumentLayout
      eyebrow="Privacy & Data Protection"
      title="Privacy Policy"
      intro={`How ${settings.name} handles personal information under Kenya's Data Protection Act, 2019 when you browse our website or send an enquiry.`}
      lastUpdated="15 December 2026"
      sections={PRIVACY_SECTIONS}
      relatedLink={{ label: 'Read our Terms of Use', href: '/terms' }}
    >
      <section id="who-we-are" className="scroll-mt-24 space-y-3">
        <h2 className="font-heading font-semibold text-xl text-midnight">1. Who we are</h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          This website is operated by <strong className="font-semibold text-midnight">{settings.name}</strong>{' '}
          (managed by {settings.owner}) at {formattedLocation}.
          For the purposes of Kenya&apos;s Data Protection Act, 2019, {settings.name} is the data
          controller responsible for the personal information you send through this website.
        </p>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          If you have any questions about this policy or how we look after your details, email us at{' '}
          <a
            href={`mailto:${settings.email}`}
            className="font-medium text-midnight underline decoration-line hover:decoration-signal"
          >
            {settings.email}
          </a>{' '}
          or call{' '}
          <a
            href={`tel:${settings.phone}`}
            className="font-medium text-midnight underline decoration-line hover:decoration-signal tabular-nums"
          >
            {settings.phoneDisplay}
          </a>
          .
        </p>
      </section>

      <section id="what-we-collect" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          2. Information we collect
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          We only collect the information you choose to send us through our website forms, plus basic
          technical details required to keep the website safe from spam:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-[15px] leading-relaxed text-ink-secondary">
          <li>
            <strong className="font-semibold text-midnight">Enquiry and contact forms:</strong> your
            name, phone number, optional email address, the car you are asking about (if selected),
            and your written message.
          </li>
          <li>
            <strong className="font-semibold text-midnight">Test drive bookings:</strong> your name,
            phone number, selected vehicle, and preferred date and time slot.
          </li>
          <li>
            <strong className="font-semibold text-midnight">Sell or trade-in valuations:</strong>{' '}
            your name, phone number, optional email address, vehicle details (make, model, year,
            mileage, asking price, notes), and any photographs you upload of your vehicle.
          </li>
          <li>
            <strong className="font-semibold text-midnight">Spam protection and security:</strong>{' '}
            your IP address and Cloudflare Turnstile verification signals when you submit a form or
            attempt to sign in to restricted pages.
          </li>
        </ul>
      </section>

      <section id="why-we-collect" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          3. Why we use your information
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          We use your information only for clear, straightforward dealership purposes:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-[15px] leading-relaxed text-ink-secondary">
          <li>To call, WhatsApp, or email you back about vehicles you enquired about.</li>
          <li>To arrange and confirm test drives at our yard in {settings.city}.</li>
          <li>To review your vehicle photos and prepare an honest purchase or trade-in valuation.</li>
          <li>
            To prepare pro-forma invoices or NTSA transfer guidance when you request them.
          </li>
          <li>
            To stop automated spam bots, abuse, and repeated failed sign-in attempts using rate
            limiting.
          </li>
        </ul>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          We never sell, rent, or trade your personal details or vehicle photographs to marketing
          lists or third-party data brokers.
        </p>
      </section>

      <section id="retention" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          4. How long we keep your information
        </h2>
        <ul className="list-disc pl-5 space-y-2 text-[15px] leading-relaxed text-ink-secondary">
          <li>
            <strong className="font-semibold text-midnight">
              Enquiries, test drives, trade-ins, and uploaded car photos:
            </strong>{' '}
            [Joseph to confirm retention period].
          </li>
          <li>
            <strong className="font-semibold text-midnight">
              Spam-protection and rate-limiting IP checks:
            </strong>{' '}
            kept temporarily in short rate-limit windows (minutes) to block automated abuse and then
            discarded or overwritten.
          </li>
          <li>
            <strong className="font-semibold text-midnight">Database backups:</strong> encrypted
            platform backups keep up to the latest 8 showroom snapshots so deleted records rotate
            out automatically within [Joseph to confirm retention period].
          </li>
        </ul>
      </section>

      <section id="processors" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          5. Who processes your information
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          We rely on two trusted infrastructure providers to run the website and alert our team when
          you get in touch:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-[15px] leading-relaxed text-ink-secondary">
          <li>
            <strong className="font-semibold text-midnight">Cloudflare:</strong> hosts the website
            application (Cloudflare Workers), stores enquiries and listings (Cloudflare D1), stores
            uploaded vehicle images (Cloudflare R2), and provides bot protection (Cloudflare
            Turnstile).
          </li>
          <li>
            <strong className="font-semibold text-midnight">Resend:</strong> sends email
            notifications to our showroom inbox ({settings.email}) when you submit an enquiry, test
            drive booking, or trade-in request.
          </li>
        </ul>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          Because Cloudflare and Resend operate global cloud infrastructure, your submitted data may
          be processed outside Kenya in accordance with contractual and technical security
          safeguards.
        </p>
      </section>

      <section id="analytics-cookies" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          6. Analytics and cookies
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          We use <strong className="font-semibold text-midnight">Cloudflare Web Analytics</strong>{' '}
          to measure page views and site speed on public pages. Cloudflare Web Analytics is
          cookieless and does not track you across other websites or build personal advertising
          profiles.
        </p>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          Public visitors can browse the entire website without advertising cookies. When you save
          favourite cars or compare vehicles, your browser keeps that list locally on your own device
          using browser storage. Only authorised dealership staff signing in to the private admin
          area receive a strictly necessary session cookie.
        </p>
      </section>

      <section id="your-rights" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          7. Your rights under Kenyan law
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          Under Kenya&apos;s Data Protection Act, 2019, you have the right to:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-[15px] leading-relaxed text-ink-secondary">
          <li>Be informed about how your personal data is being collected and used.</li>
          <li>Request access to a copy of the personal information we hold about you.</li>
          <li>Ask us to correct or update personal information that is inaccurate or incomplete.</li>
          <li>
            Ask us to delete your personal information, or object to or restrict certain processing
            where the law allows.
          </li>
        </ul>
      </section>

      <section id="contact-odpc" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          8. How to contact us or complain
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          To access, correct, or delete your personal details, please send an email to{' '}
          <a
            href={`mailto:${settings.email}`}
            className="font-medium text-midnight underline decoration-line hover:decoration-signal"
          >
            {settings.email}
          </a>{' '}
          with your name and the phone number you used on the form so we can locate your records.
        </p>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          If you raise a concern with us and are not satisfied with our response, you have the right
          to lodge a complaint with Kenya&apos;s{' '}
          <strong className="font-semibold text-midnight">
            Office of the Data Protection Commissioner (ODPC)
          </strong>{' '}
          at{' '}
          <a
            href="https://www.odpc.go.ke"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-midnight underline decoration-line hover:decoration-signal"
          >
            odpc.go.ke
          </a>
          .
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
