export type CarStatus =
  | 'just-arrived'
  | 'price-drop'
  | 'reserved'
  | 'sold'
  | 'arriving-soon';

export interface FeaturedCarPreview {
  slug: string;
  title: string;
  year: number;
  priceKes: number;
  mileageKm: number;
  fuel: string;
  transmission: string;
  colour: string;
  location: string;
  status: CarStatus;
  image: string;
  imageAlt: string;
}

export const featuredCarPlaceholders: FeaturedCarPreview[] = [
  {
    slug: '2019-toyota-harrier-premium',
    title: '2019 Toyota Harrier Premium',
    year: 2019,
    priceKes: 3200000,
    mileageKm: 84000,
    fuel: 'Petrol',
    transmission: 'Automatic',
    colour: 'Pearl White',
    location: 'Nakuru Showroom',
    status: 'just-arrived',
    image: '/src/assets/images/car_toyota_harrier_1796887902467.jpg',
    imageAlt: '2019 Pearl White Toyota Harrier Premium parked outside showroom',
  },
  {
    slug: '2018-toyota-land-cruiser-prado-tx',
    title: '2018 Toyota Land Cruiser Prado TX',
    year: 2018,
    priceKes: 6450000,
    mileageKm: 72000,
    fuel: 'Diesel',
    transmission: 'Automatic',
    colour: 'Graphite Grey',
    location: 'Nakuru Showroom',
    status: 'price-drop',
    image: '/src/assets/images/car_toyota_prado_1796887903018.jpg',
    imageAlt: '2018 Graphite Grey Toyota Land Cruiser Prado TX parked on forecourt',
  },
  {
    slug: '2019-mazda-cx-5-touring',
    title: '2019 Mazda CX-5 2.0L Touring',
    year: 2019,
    priceKes: 2650000,
    mileageKm: 61000,
    fuel: 'Petrol',
    transmission: 'Automatic',
    colour: 'Deep Crystal Blue',
    location: 'Nakuru Showroom',
    status: 'arriving-soon',
    image: '/src/assets/images/car_mazda_cx5_1796887903943.jpg',
    imageAlt: '2019 Deep Crystal Blue Mazda CX-5 Touring on dealership forecourt',
  },
];
