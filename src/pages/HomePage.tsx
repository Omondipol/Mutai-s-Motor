import React, { useMemo } from 'react';
import { useLiveCars } from '../lib/live-cars';
import { HeroSection } from '../components/home/HeroSection';
import { TrustStrip } from '../components/home/TrustStrip';
import { JustArrivedRow } from '../components/home/JustArrivedRow';
import { BrowseByTypeSection } from '../components/home/BrowseByTypeSection';
import { FeaturedCarsSection } from '../components/home/FeaturedCarsSection';
import { WhyBuySection } from '../components/home/WhyBuySection';
import { ArrivingSoonSection } from '../components/home/ArrivingSoonSection';
import { DeliveredHappilySection } from '../components/home/DeliveredHappilySection';
import { ReviewsSection } from '../components/home/ReviewsSection';
import { VisitUsSection } from '../components/home/VisitUsSection';

export function HomePage() {
  const { cars } = useLiveCars();

  const newestAvailable = useMemo(
    () =>
      cars
        .filter((car) => car.status === 'available')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 8),
    [cars],
  );

  const featuredCars = useMemo(
    () =>
      cars
        .filter((car) => car.featured && car.status !== 'sold')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 4),
    [cars],
  );

  const arrivingCars = useMemo(
    () =>
      cars
        .filter((car) => car.status === 'arriving')
        .sort((a, b) => (a.arrivalDate ?? '').localeCompare(b.arrivalDate ?? '')),
    [cars],
  );

  return (
    <div className="animate-fade-in">
      <HeroSection cars={cars} />
      <TrustStrip />
      <JustArrivedRow cars={newestAvailable} />
      <BrowseByTypeSection cars={cars} />
      <FeaturedCarsSection cars={featuredCars} />
      <WhyBuySection />
      <ArrivingSoonSection cars={arrivingCars} />
      <DeliveredHappilySection />
      <ReviewsSection />
      <VisitUsSection />
    </div>
  );
}
