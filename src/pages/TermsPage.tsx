import React from 'react';
import { LegalDocumentLayout, type LegalTocSection } from '../components/legal/LegalDocumentLayout';
import { formatDealerLocation } from '../lib/format';
import { useSiteSettings } from '../lib/live-site-settings';

const TERMS_SECTIONS: LegalTocSection[] = [
  { id: 'about-terms', title: 'About these terms' },
  { id: 'prices-availability', title: 'Prices and availability' },
  { id: 'photos-descriptions', title: 'Photos and vehicle details' },
  { id: 'finance-estimates', title: 'Finance calculator estimates' },
  { id: 'reservations-test-drives', title: 'Reservations and test drives' },
  { id: 'trade-ins', title: 'Sell and trade-in valuations' },
  { id: 'liability', title: 'Limits of liability' },
  { id: 'governing-law', title: 'Kenyan law and contact' },
];

export function TermsPage() {
  const { settings } = useSiteSettings();
  const formattedLocation = formatDealerLocation(settings.address, settings.city, settings.country);

  return (
    <LegalDocumentLayout
      eyebrow="Website Terms"
      title="Terms of Use"
      intro={`Plain rules for using the ${settings.name} website, browsing our ${settings.city} vehicle stock, estimating finance, and requesting test drives or trade-ins.`}
      lastUpdated="15 December 2026"
      sections={TERMS_SECTIONS}
      relatedLink={{ label: 'Read our Privacy Policy', href: '/privacy' }}
    >
      <section id="about-terms" className="scroll-mt-24 space-y-3">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          1. About these terms
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          These terms apply when you browse or submit forms on the{' '}
          <strong className="font-semibold text-midnight">{settings.name}</strong> website
          (operated by {settings.owner} at {formattedLocation}).
          By using this site, you agree to these terms.
        </p>
      </section>

      <section id="prices-availability" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          2. Prices and availability
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          All vehicle prices listed in Kenyan Shillings (KSh) and vehicle statuses (Available,
          Reserved, Arriving soon, or Sold) can change at any time without prior notice. A vehicle
          shown as available online may have been sold or reserved at our {settings.city} yard
          shortly before the listing updates.
        </p>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          No online listing is a binding offer to sell. A vehicle sale is only agreed once both you
          and {settings.name} sign a written sale agreement.
        </p>
      </section>

      <section id="photos-descriptions" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          3. Photos and vehicle details
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          Vehicle photographs, mileage readings, specifications, and inspection summaries on this
          website are for illustration and general guidance. Before paying for any vehicle, please
          inspect it in person at our yard, check the original logbook and NTSA TIMS details, and
          feel free to bring your own mechanic or arrange an independent inspection.
        </p>
      </section>

      <section id="finance-estimates" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          4. Finance calculator estimates
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          Any monthly instalment figures shown by the Finance Calculator are rough estimates only,
          based on the vehicle price, deposit, interest rate, and loan period you choose. They are{' '}
          <strong className="font-semibold text-midnight">not</strong> an offer of credit, loan
          pre-approval, or financial advice.
        </p>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          Actual loan eligibility, interest rates, bank arrangement fees, valuation requirements,
          and comprehensive insurance terms are set exclusively by your bank or Sacco.
        </p>
      </section>

      <section
        id="reservations-test-drives"
        className="scroll-mt-24 space-y-3 pt-6 border-t border-line"
      >
        <h2 className="font-heading font-semibold text-xl text-midnight">
          5. Reservations and test drives
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          Vehicle reservations, holds, and test-drive appointments are always at the dealer&apos;s
          discretion. Submitting a test-drive form requests a time slot and does not guarantee
          availability until confirmed by phone or WhatsApp. You must hold a valid Kenyan driving
          licence to drive a vehicle during a test drive.
        </p>
      </section>

      <section id="trade-ins" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          6. Sell and trade-in valuations
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          Any initial quote or price indication shared after you submit the Sell or Trade-in form is
          an estimate based on the details and photographs you provide. A final offer is only made
          after physical mechanical inspection and original logbook verification at our yard.
        </p>
      </section>

      <section id="liability" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          7. Limits of liability
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          We take care to keep website information accurate and available, but this site is provided
          &quot;as available&quot; without warranties of uninterrupted access or error-free
          content. To the extent permitted by Kenyan law, {settings.name} is not liable for indirect
          or consequential losses, or losses caused by temporary website outages, mistyped prices,
          or third-party links.
        </p>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          Nothing in these terms limits or excludes any legal rights or liabilities that cannot
          lawfully be excluded under the laws of Kenya.
        </p>
      </section>

      <section id="governing-law" className="scroll-mt-24 space-y-3 pt-6 border-t border-line">
        <h2 className="font-heading font-semibold text-xl text-midnight">
          8. Kenyan law and contact
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          These terms and any dispute relating to this website are governed by the laws of the{' '}
          <strong className="font-semibold text-midnight">Republic of Kenya</strong>, and Kenyan
          courts have jurisdiction over any claim arising out of them.
        </p>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          Questions about these terms? Email{' '}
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
    </LegalDocumentLayout>
  );
}
