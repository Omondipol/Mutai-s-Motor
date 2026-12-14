import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Calendar,
  Check,
  ChevronRight,
  Compass,
  Cpu,
  Download,
  Fuel,
  Gauge,
  Heart,
  MessageSquare,
  Palette,
  Phone,
  Settings2,
  Share2,
} from 'lucide-react';
import type { SeedCar } from '../db/seed-data';
import { useLiveCars } from '../lib/live-cars';
import { useSiteSettings } from '../lib/live-site-settings';
import { useCarCollections } from '../lib/car-collections';
import {
  buildCarEnquiryWhatsAppMessage,
  buildCarSoldSourcingMessage,
  formatBritishDate,
  generateCarSpecSheetHtml,
  getSimilarSeedCars,
} from '../lib/car-detail-helpers';
import { applyCarDocumentSeo, buildCarSeoMetadata, removeCarJsonLd } from '../lib/car-seo';
import { getCarPhotoBadges } from '../lib/cars-catalogue';
import { buildWhatsAppUrl, cn, formatMileage, formatPrice } from '../lib/format';
import { AppLink } from '../lib/router';
import { scheduleCarViewCount } from '../lib/view-counter';
import { useInView } from '../lib/use-in-view';
import { AccordionSection, Badge, Button, ButtonLink, CarDetailSkeleton, Card, Container, Reveal, SectionHeading, WhatsAppIcon } from '../components/ui';
import { CarActionModals, type CarActionModalMode } from '../components/cars/CarActionModals';
import { CarPhotoGallery } from '../components/cars/CarPhotoGallery';
import { InspectionSummarySection } from '../components/cars/InspectionSummarySection';
import { InstalmentCalculatorSection } from '../components/cars/InstalmentCalculatorSection';
import { VehicleCard } from '../components/cars/VehicleCard';
import { NotFoundPage } from './NotFoundPage';

interface CarDetailPageProps {
  slug: string;
}

export function CarDetailPage({ slug }: CarDetailPageProps) {
  const { cars } = useLiveCars();
  const { settings } = useSiteSettings();
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const listCar = useMemo(() => cars.find((item) => item.slug === slug), [cars, slug]);
  const [directCar, setDirectCar] = useState<SeedCar | null>(null);
  const [singleFetchSettled, setSingleFetchSettled] = useState<boolean>(false);

  useEffect(() => {
    setDirectCar(null);
    if (listCar) {
      setSingleFetchSettled(true);
      return;
    }

    let active = true;
    setSingleFetchSettled(false);
    const controller = new AbortController();

    fetch(`/api/cars/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = (await res.json()) as { ok?: boolean; car?: SeedCar };
        return data.car ?? null;
      })
      .then((found) => {
        if (!active) return;
        setDirectCar(found);
        setSingleFetchSettled(true);
      })
      .catch(() => {
        if (!active) return;
        setSingleFetchSettled(true);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [slug, listCar]);

  const car = listCar ?? directCar;
  const { isFavourite, isComparing, toggleFavourite, toggleCompare } = useCarCollections();

  const [modalMode, setModalMode] = useState<CarActionModalMode>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [heartPulse, setHeartPulse] = useState(false);
  const [isActionStuck, setIsActionStuck] = useState(false);

  const stickySentinelRef = useRef<HTMLDivElement | null>(null);
  const { ref: specStripRef, inView: specIconsRevealed } = useInView<HTMLElement>({
    rootMargin: '0px 0px -24px 0px',
    threshold: 0.08,
  });

  useEffect(() => {
    const sentinel = stickySentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsActionStuck(!entry.isIntersecting && entry.boundingClientRect.top <= 97);
      },
      { rootMargin: '-97px 0px 0px 0px', threshold: 0 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [car?.slug]);

  const similarCars = useMemo(
    () => (car ? getSimilarSeedCars(cars, car, 3) : []),
    [cars, car],
  );

  // SEO: unique title, description, WhatsApp Open Graph tags, and Schema.org JSON-LD
  useEffect(() => {
    if (!car) return;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://mutaimotors.co.ke';
    const seo = buildCarSeoMetadata(car, origin, settings);
    applyCarDocumentSeo(seo, settings);

    return () => {
      removeCarJsonLd();
    };
  }, [car, settings]);

  // Lightweight non-blocking view counter (idle-scheduled + session-deduplicated)
  useEffect(() => {
    if (!car) return;
    return scheduleCarViewCount(car.slug);
  }, [car]);

  useEffect(() => {
    if (!shareFeedback) return;
    const timer = window.setTimeout(() => setShareFeedback(null), 2800);
    return () => window.clearTimeout(timer);
  }, [shareFeedback]);

  if (!car) {
    if (!singleFetchSettled) {
      return <CarDetailSkeleton />;
    }
    return <NotFoundPage />;
  }

  const title = `${car.year} ${car.make} ${car.model}`;
  const isSold = car.status === 'sold';
  const badges = getCarPhotoBadges(car);
  const hasPriceDrop = car.previousPrice !== null && car.previousPrice > car.price;
  const priceSavings = hasPriceDrop && car.previousPrice ? car.previousPrice - car.price : 0;
  const saved = isFavourite(car.slug);
  const comparing = isComparing(car.slug);
  const soldDateFormatted = formatBritishDate(car.soldAt);
  const arrivalDateFormatted = formatBritishDate(car.arrivalDate);

  const pageUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/cars/${car.slug}`
      : `https://mutaimotors.co.ke/cars/${car.slug}`;

  const whatsAppEnquiryHref = buildWhatsAppUrl(
    buildCarEnquiryWhatsAppMessage(car, pageUrl, settings),
    settings.whatsapp,
  );
  const soldSourcingHref = buildWhatsAppUrl(
    buildCarSoldSourcingMessage(car, settings),
    settings.whatsapp,
  );

  const keyFacts = [
    { label: 'Mileage', value: formatMileage(car.mileageKm), icon: Gauge },
    { label: 'Fuel', value: car.fuel, icon: Fuel },
    { label: 'Transmission', value: car.transmission, icon: Settings2 },
    { label: 'Engine size', value: `${car.engineCc.toLocaleString('en-KE')} cc`, icon: Cpu },
    { label: 'Drive', value: car.drive, icon: Compass },
    { label: 'Colour', value: car.colour, icon: Palette },
  ];

  const fullSpecifications: Array<[string, string]> = [
    ['Make', car.make],
    ['Model', car.model],
    ['Year', String(car.year)],
    ['Body type', car.bodyType],
    ['Condition', car.condition],
    ['Mileage', formatMileage(car.mileageKm)],
    ['Engine size', `${car.engineCc.toLocaleString('en-KE')} cc`],
    ['Fuel', car.fuel],
    ['Transmission', car.transmission],
    ['Drive', car.drive],
    ['Colour', car.colour],
    ['Registration status', car.registrationStatus],
    [
      'Availability',
      car.status === 'available'
        ? `Available in ${settings.city}`
        : car.status === 'reserved'
          ? 'Reserved'
          : car.status === 'arriving'
            ? arrivalDateFormatted
              ? `Arriving soon (expected ${arrivalDateFormatted})`
              : 'Arriving soon'
            : soldDateFormatted
              ? `Sold (${soldDateFormatted})`
              : 'Sold',
    ],
    ['Reference', car.slug.toUpperCase()],
  ];

  const handleShare = async () => {
    const shareText = `${title} — ${formatPrice(car.price)} at ${settings.name}, ${settings.city}`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title, text: shareText, url: pageUrl });
        setShareFeedback('Shared');
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(pageUrl);
        setShareFeedback('Link copied');
        return;
      }
      setShareFeedback('Copy the address bar link');
    } catch {
      // User dismissed native share sheet
    }
  };

  const handleDownloadSpecSheet = () => {
    const html = generateCarSpecSheetHtml(car, pageUrl, settings);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    const brandSlug = settings.name.trim().replace(/\s+/g, '-') || 'Showroom';
    link.download = `${brandSlug}-${car.slug}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  };

  const scrollToSimilar = () => {
    const el = document.getElementById('similar-cars');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="surface-bone pb-24 lg:pb-16">
      <Container className="py-6 sm:py-8 space-y-6">
        {/* 1. Breadcrumb */}
        <nav aria-label="Breadcrumb" data-testid="car-breadcrumb">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-ink-secondary">
            <li>
              <AppLink href="/" className="inline-flex items-center min-h-[36px] py-1 -my-1 hover:text-midnight">
                Home
              </AppLink>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="w-3.5 h-3.5 text-ink-secondary/75" />
            </li>
            <li>
              <AppLink href="/cars" className="inline-flex items-center min-h-[36px] py-1 -my-1 hover:text-midnight">
                Cars
              </AppLink>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="w-3.5 h-3.5 text-ink-secondary/75" />
            </li>
            <li aria-current="page" className="font-medium text-midnight truncate max-w-[210px] sm:max-w-none">
              {title}
            </li>
          </ol>
        </nav>

        {/* 10. Clear Sold banner when sold */}
        {isSold ? (
          <div
            role="status"
            data-testid="sold-car-banner"
            className="surface-midnight rounded-[8px] border border-line-dark text-bone p-4 sm:p-6 shadow-dark-rest flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-brass shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-heading font-semibold text-base text-white">
                  This one has found a new owner
                  {soldDateFormatted ? ` (${soldDateFormatted})` : ''}.
                </p>
                <p className="text-sm text-steel leading-relaxed">
                  Here are similar cars ready for viewing in {settings.city}, or message {ownerFirst} on WhatsApp
                  and we will look out for another {car.make} {car.model}.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={scrollToSimilar}
              >
                See similar available cars
              </Button>
              <ButtonLink
                href={soldSourcingHref}
                target="_blank"
                rel="noopener noreferrer"
                variant="secondary"
                tone="dark"
                size="sm"
                leftIcon={<WhatsAppIcon className="w-4 h-4" />}
              >
                Source similar
              </ButtonLink>
            </div>
          </div>
        ) : null}

        {/* Main responsive grid: Gallery (left top), Title+Action panel (right sticky / mobile 2nd), Details (left bottom) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Gallery */}
          <div className="lg:col-span-8 lg:col-start-1 lg:row-start-1">
            <CarPhotoGallery images={car.images} carTitle={title} badges={badges} />
          </div>

          {/* Sticky sentinel at initial row top for GPU shadow change when pinned */}
          <div
            ref={stickySentinelRef}
            aria-hidden="true"
            className="hidden lg:block lg:col-span-4 lg:col-start-9 lg:row-start-1 h-px w-full pointer-events-none"
          />

          {/* 2 & 8. Title, Price & Action Panel (sticky on desktop with gentle shadow change, immediately below gallery on mobile) */}
          <aside
            aria-label="Vehicle summary and actions"
            className="lg:col-span-4 lg:col-start-9 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-24"
            data-testid="car-action-panel"
            data-stuck={isActionStuck ? 'true' : 'false'}
          >
            <div className="relative rounded-[8px]">
              <div
                aria-hidden="true"
                className="mm-sticky-action-shadow pointer-events-none absolute inset-0 rounded-[8px]"
              />
              <Card
                padding="md"
                className={cn(
                  'mm-sticky-card-border relative z-10 space-y-5 transition-colors duration-200',
                  isActionStuck && 'border-[#CFC7B9]',
                )}
              >
              {/* Badges + Save & Compare */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {badges.map((variant) => (
                    <Badge key={variant} variant={variant} />
                  ))}
                  <span className="text-xs font-medium text-ink-secondary bg-bone border border-line px-2 py-1 rounded-[6px]">
                    {car.condition}
                  </span>
                </div>

                {!isSold ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!saved) setHeartPulse(true);
                        toggleFavourite(car.slug);
                      }}
                      onAnimationEnd={() => setHeartPulse(false)}
                      aria-pressed={saved}
                      aria-label={saved ? `Remove ${title} from saved cars` : `Save ${title}`}
                      className={cn(
                        'tactile-btn mm-chip inline-flex items-center justify-center w-11 h-11 lg:w-10 lg:h-10 rounded-[8px] border shadow-rest hover:-translate-y-0.5 hover:shadow-hover active:translate-y-px active:scale-90 active:shadow-pressed cursor-pointer',
                        saved
                          ? 'text-white border-signal'
                          : 'bg-surface text-midnight border-line hover:border-midnight',
                      )}
                    >
                      <span aria-hidden="true" className="mm-chip-fill bg-signal" />
                      <Heart
                        className={cn('relative z-10 w-4 h-4', saved && 'fill-current', heartPulse && 'animate-heart-pop')}
                        aria-hidden="true"
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleCompare(car.slug)}
                      aria-pressed={comparing}
                      aria-label={comparing ? `Remove ${title} from compare` : `Compare ${title}`}
                      className={cn(
                        'tactile-btn mm-chip inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-[38px] px-3.5 rounded-[8px] border text-xs font-medium shadow-rest hover:-translate-y-0.5 active:translate-y-px active:scale-95 cursor-pointer',
                        comparing
                          ? 'text-bone border-midnight'
                          : 'bg-surface text-ink-secondary border-line hover:border-midnight hover:text-midnight',
                      )}
                    >
                      <span aria-hidden="true" className="mm-chip-fill bg-midnight" />
                      <span
                        aria-hidden="true"
                        className={cn(
                          'relative z-10 inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] border overflow-hidden transition-transform duration-150 ease-out',
                          comparing
                            ? 'mm-compare-box-checked border-signal bg-surface text-white'
                            : 'border-[#B8B2A6] bg-surface',
                        )}
                      >
                        <span
                          className={cn(
                            'absolute inset-0 bg-signal transition-[opacity,transform] duration-200 ease-out',
                            comparing ? 'opacity-100 scale-100' : 'opacity-0 scale-50',
                          )}
                        />
                        <Check
                          className={cn(
                            'relative z-10 w-2.5 h-2.5 stroke-[3]',
                            comparing ? 'mm-compare-tick-in' : 'mm-compare-tick-out',
                          )}
                        />
                      </span>
                      <span className="relative z-10">Compare</span>
                    </button>
                  </div>
                ) : null}
              </div>

              {/* Title, year & large Signal red price */}
              <div className="space-y-2">
                <h1 className="font-heading font-semibold text-[24px] sm:text-[28px] leading-[1.18] tracking-[-0.02em] text-midnight">
                  {title}
                </h1>

                <div className="pt-1 space-y-0.5">
                  {hasPriceDrop && car.previousPrice ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm text-ink-secondary line-through tabular-nums">
                        {formatPrice(car.previousPrice)}
                      </p>
                      <span className="text-xs font-medium text-signal-hover tabular-nums">
                        Save {formatPrice(priceSavings)}
                      </span>
                    </div>
                  ) : null}

                  <p
                    className={cn(
                      'font-heading font-bold text-[28px] sm:text-[32px] leading-tight tabular-nums',
                      isSold ? 'text-ink-secondary line-through' : 'text-signal',
                    )}
                    data-testid="car-detail-price"
                  >
                    {formatPrice(car.price)}
                  </p>
                </div>

                <p className="text-xs text-ink-secondary leading-relaxed">
                  {car.registrationStatus}
                </p>
              </div>

              {/* Primary & secondary action buttons */}
              <div className="pt-4 border-t border-line space-y-2.5">
                {isSold ? (
                  <>
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      fullWidth
                      disabled
                      leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                      data-testid="action-whatsapp"
                    >
                      Chat on WhatsApp
                    </Button>
                    <Button
                      type="button"
                      variant="dark"
                      size="lg"
                      fullWidth
                      disabled
                      leftIcon={<Phone className="w-4 h-4" />}
                      data-testid="action-call"
                    >
                      Call now
                    </Button>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        fullWidth
                        disabled
                        leftIcon={<MessageSquare className="w-4 h-4" />}
                        data-testid="action-enquire"
                      >
                        Enquire
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        fullWidth
                        disabled
                        leftIcon={<Calendar className="w-4 h-4" />}
                        data-testid="action-test-drive"
                      >
                        Test drive
                      </Button>
                    </div>
                    <p className="text-xs text-ink-secondary text-center pt-1">
                      This one has found a new owner. Here are similar cars below.
                    </p>
                  </>
                ) : (
                  <>
                    <ButtonLink
                      href={whatsAppEnquiryHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="primary"
                      size="lg"
                      fullWidth
                      leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                      data-testid="action-whatsapp"
                    >
                      Chat on WhatsApp
                    </ButtonLink>

                    <ButtonLink
                      href={`tel:${settings.phone}`}
                      variant="dark"
                      size="lg"
                      fullWidth
                      leftIcon={<Phone className="w-4 h-4" />}
                      data-testid="action-call"
                    >
                      Call now ({settings.phoneDisplay})
                    </ButtonLink>

                    <div className="grid grid-cols-2 gap-2.5">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        fullWidth
                        onClick={() => setModalMode('enquiry')}
                        leftIcon={<MessageSquare className="w-4 h-4" />}
                        data-testid="action-enquire"
                      >
                        Enquire
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        fullWidth
                        onClick={() => setModalMode('test-drive')}
                        leftIcon={<Calendar className="w-4 h-4" />}
                        data-testid="action-test-drive"
                      >
                        Book a test drive
                      </Button>
                    </div>
                  </>
                )}

                {/* Share & Download car sheet */}
                <div className="pt-4 border-t border-line grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={handleShare}
                    disabled={isSold}
                    data-testid="action-share"
                    className="tactile-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-[8px] border border-line bg-bone/70 text-xs font-medium text-midnight shadow-rest hover:border-midnight hover:-translate-y-0.5 hover:shadow-hover active:translate-y-px active:scale-[0.98] active:shadow-pressed disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{shareFeedback ?? 'Share'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadSpecSheet}
                    disabled={isSold}
                    data-testid="action-download-sheet"
                    className="tactile-btn inline-flex items-center justify-center gap-2 min-h-[44px] px-3 py-2 rounded-[8px] border border-line bg-bone/70 text-xs font-medium text-midnight shadow-rest hover:border-midnight hover:-translate-y-0.5 hover:shadow-hover active:translate-y-px active:scale-[0.98] active:shadow-pressed disabled:opacity-45 disabled:pointer-events-none cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Car sheet</span>
                  </button>
                </div>
              </div>

              {/* Showroom note */}
              <div className="pt-3 border-t border-line text-xs text-ink-secondary space-y-1">
                <p className="font-medium text-midnight">
                  {settings.name} — {settings.city}
                </p>
                <p>{settings.hours.weekdays}</p>
              </div>
            </Card>
            </div>
          </aside>

          {/* Left details stack: Key facts, Description, Features, Inspection, Full Specs, Calculator */}
          <div className="lg:col-span-8 lg:col-start-1 lg:row-start-2 space-y-6">
            {/* 3. Key facts strip with scroll-triggered spec icons */}
            <section
              ref={specStripRef}
              aria-label="Key vehicle facts"
              data-testid="key-facts-strip"
              data-revealed={specIconsRevealed ? 'true' : undefined}
              className="mm-spec-strip"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {keyFacts.map((fact) => {
                  const Icon = fact.icon;
                  return (
                    <div
                      key={fact.label}
                      className="mm-spec-item rounded-[8px] bg-surface border border-line px-3 py-3 flex flex-col gap-1.5 shadow-rest"
                    >
                      <Icon className="mm-spec-icon w-4 h-4 text-brass-dark shrink-0" aria-hidden="true" />
                      <span className="text-[11px] text-ink-secondary leading-tight">
                        {fact.label}
                      </span>
                      <span className="font-heading font-semibold text-sm text-midnight tabular-nums leading-snug">
                        {fact.value}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 4. Description + Features accordion */}
            <Card padding="md" className="space-y-2.5">
              <h2 className="font-heading font-semibold text-lg text-midnight">
                About this car
              </h2>
              <p className="text-[15px] leading-relaxed text-ink-secondary">{car.description}</p>
            </Card>

            {car.features.length > 0 ? (
              <AccordionSection
                title="Features"
                defaultOpen
                testId="car-features-list"
                toggleTestId="accordion-toggle-features"
              >
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5">
                  {car.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2 text-sm text-midnight">
                      <Check
                        className="w-4 h-4 text-brass-dark shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </AccordionSection>
            ) : null}

            {/* 5. Inspection summary accordion */}
            <InspectionSummarySection inspection={car.inspection} />

            {/* 6. Full specification table accordion */}
            <AccordionSection
              title="Full specifications"
              defaultOpen
              testId="full-spec-table"
              toggleTestId="accordion-toggle-specs"
            >
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm text-left">
                  <tbody className="divide-y divide-line">
                    {fullSpecifications.map(([label, value]) => (
                      <tr key={label} className="even:bg-bone/45">
                        <th
                          scope="row"
                          className="py-2.5 px-2.5 w-[42%] sm:w-[36%] font-medium text-ink-secondary align-top"
                        >
                          {label}
                        </th>
                        <td className="py-2.5 px-2.5 text-midnight font-medium tabular-nums align-top">
                          {value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </AccordionSection>

            {/* 7. Compact interactive instalment calculator */}
            <InstalmentCalculatorSection price={car.price} carTitle={title} disabled={isSold} />
          </div>
        </div>

        {/* 9 & 10. Similar cars row */}
        {similarCars.length > 0 ? (
          <section
            id="similar-cars"
            className="pt-8 sm:pt-10 border-t border-line space-y-6"
            data-testid="similar-cars-section"
          >
            <SectionHeading
              eyebrow={isSold ? `Available right now in ${settings.city}` : 'More options on our yard'}
              title={isSold ? 'Similar available cars' : 'Similar cars'}
              description={
                isSold
                  ? `This one has found a new owner. Here are similar cars currently standing on our ${settings.city} yard.`
                  : `Comparable inspected vehicles currently standing on our ${settings.city} yard.`
              }
              action={
                <ButtonLink href="/cars" variant="secondary" size="sm">
                  Browse all cars
                </ButtonLink>
              }
            />

            <Reveal>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {similarCars.map((similarCar) => (
                  <VehicleCard key={similarCar.slug} car={similarCar} />
                ))}
              </div>
            </Reveal>
          </section>
        ) : null}
      </Container>

      {/* 8. Mobile sticky bottom bar: Call, WhatsApp, Enquire always visible */}
      {typeof document !== 'undefined'
        ? createPortal(
            <div
              data-testid="car-detail-action-bar"
              className="fixed bottom-0 inset-x-0 z-50 lg:hidden bg-midnight border-t border-line-dark px-3 pl-[calc(0.75rem+env(safe-area-inset-left))] pr-[calc(0.75rem+env(safe-area-inset-right))] pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-header animate-bar-rise"
            >
              <div className="grid grid-cols-3 gap-2">
                {isSold ? (
                  <>
                    <Button
                      type="button"
                      variant="secondary"
                      tone="dark"
                      size="sm"
                      fullWidth
                      disabled
                      leftIcon={<Phone className="w-4 h-4" />}
                    >
                      Call
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      fullWidth
                      disabled
                      leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                    >
                      WhatsApp
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      tone="dark"
                      size="sm"
                      fullWidth
                      disabled
                      leftIcon={<MessageSquare className="w-4 h-4" />}
                    >
                      Enquire
                    </Button>
                  </>
                ) : (
                  <>
                    <ButtonLink
                      href={`tel:${settings.phone}`}
                      variant="secondary"
                      tone="dark"
                      size="sm"
                      fullWidth
                      leftIcon={<Phone className="w-4 h-4" />}
                      className="px-2.5"
                    >
                      Call
                    </ButtonLink>
                    <ButtonLink
                      href={whatsAppEnquiryHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="primary"
                      size="sm"
                      fullWidth
                      leftIcon={<WhatsAppIcon className="w-4 h-4" />}
                      className="px-2.5"
                    >
                      WhatsApp
                    </ButtonLink>
                    <Button
                      type="button"
                      variant="secondary"
                      tone="dark"
                      size="sm"
                      fullWidth
                      onClick={() => setModalMode('enquiry')}
                      leftIcon={<MessageSquare className="w-4 h-4" />}
                      className="px-2.5"
                    >
                      Enquire
                    </Button>
                  </>
                )}
              </div>
            </div>,
            document.body,
          )
        : null}

      {/* Enquiry & Test drive modals */}
      <CarActionModals
        mode={modalMode}
        car={car}
        pageUrl={pageUrl}
        onClose={() => setModalMode(null)}
      />
    </div>
  );
}
