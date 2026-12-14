import { BODY_TYPES, type BodyType } from './vehicle-constants';
import type { SeedCar } from '../db/seed-data';
import type { BadgeVariant } from '../components/ui';
import { formatPrice } from './format';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from './site-settings-schema';

export interface BudgetRangeOption {
  value: string;
  label: string;
  minPrice?: number;
  maxPrice?: number;
}

export const BUDGET_OPTIONS: BudgetRangeOption[] = [
  { value: 'under-1m', label: 'Under KSh 1,000,000', maxPrice: 1000000 },
  { value: '1m-2m', label: 'KSh 1,000,000 – 2,000,000', minPrice: 1000000, maxPrice: 2000000 },
  { value: '2m-3.5m', label: 'KSh 2,000,000 – 3,500,000', minPrice: 2000000, maxPrice: 3500000 },
  { value: '3.5m-5m', label: 'KSh 3,500,000 – 5,000,000', minPrice: 3500000, maxPrice: 5000000 },
  { value: 'over-5m', label: 'Above KSh 5,000,000', minPrice: 5000000 },
];

export function getUniqueMakes(cars: Pick<SeedCar, 'make' | 'status'>[]): string[] {
  const makes = new Set<string>();
  for (const car of cars) {
    if (car.status !== 'sold') {
      makes.add(car.make);
    }
  }
  return Array.from(makes).sort((a, b) => a.localeCompare(b));
}

export function getModelsForMake(
  cars: Pick<SeedCar, 'make' | 'model' | 'status'>[],
  selectedMake: string,
): string[] {
  const cleanMake = selectedMake.trim().toLowerCase();
  if (!cleanMake) return [];

  const models = new Set<string>();
  for (const car of cars) {
    if (car.status !== 'sold' && car.make.toLowerCase() === cleanMake) {
      models.add(car.model);
    }
  }
  return Array.from(models).sort((a, b) => a.localeCompare(b));
}

export function buildCarsSearchUrl(params: {
  make?: string;
  model?: string;
  budget?: string;
  bodyType?: BodyType;
}): string {
  const query = new URLSearchParams();

  if (params.make?.trim()) {
    query.set('make', params.make.trim());
  }
  if (params.model?.trim() && params.make?.trim()) {
    query.set('model', params.model.trim());
  }
  if (params.bodyType) {
    query.set('bodyType', params.bodyType);
  }
  if (params.budget) {
    const matched = BUDGET_OPTIONS.find((option) => option.value === params.budget);
    if (matched) {
      if (matched.minPrice !== undefined) query.set('minPrice', String(matched.minPrice));
      if (matched.maxPrice !== undefined) query.set('maxPrice', String(matched.maxPrice));
    }
  }

  const qs = query.toString();
  return qs ? `/cars?${qs}` : '/cars';
}

export interface ParsedCarsQuery {
  make?: string;
  model?: string;
  bodyType?: BodyType;
  minPrice?: number;
  maxPrice?: number;
}

export function parseCarsSearchParams(search: string): ParsedCarsQuery {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const make = query.get('make')?.trim() || undefined;
  const model = query.get('model')?.trim() || undefined;
  const rawBodyType = query.get('bodyType')?.trim();
  const bodyType = BODY_TYPES.includes(rawBodyType as BodyType)
    ? (rawBodyType as BodyType)
    : undefined;

  const rawMin = query.get('minPrice');
  const rawMax = query.get('maxPrice');
  const minPrice = rawMin && Number.isFinite(Number(rawMin)) ? Number(rawMin) : undefined;
  const maxPrice = rawMax && Number.isFinite(Number(rawMax)) ? Number(rawMax) : undefined;

  return { make, model, bodyType, minPrice, maxPrice };
}

export function filterCatalogueCars(cars: SeedCar[], filters: ParsedCarsQuery): SeedCar[] {
  return cars.filter((car) => {
    if (car.status === 'sold') return false;
    if (filters.make && car.make.toLowerCase() !== filters.make.toLowerCase()) return false;
    if (filters.model && car.model.toLowerCase() !== filters.model.toLowerCase()) return false;
    if (filters.bodyType && car.bodyType !== filters.bodyType) return false;
    if (filters.minPrice !== undefined && car.price < filters.minPrice) return false;
    if (filters.maxPrice !== undefined && car.price > filters.maxPrice) return false;
    return true;
  });
}

export function getBodyTypeStockCounts(
  cars: Pick<SeedCar, 'bodyType' | 'status'>[],
): Record<BodyType, number> {
  const counts: Record<BodyType, number> = {
    SUV: 0,
    Saloon: 0,
    Hatchback: 0,
    Pickup: 0,
    Van: 0,
    'Station wagon': 0,
  };

  for (const car of cars) {
    if (car.status !== 'sold') {
      counts[car.bodyType] += 1;
    }
  }

  return counts;
}

export function getCarBadgeVariant(car: Pick<SeedCar, 'status' | 'previousPrice' | 'price'>): BadgeVariant {
  if (car.status === 'sold') return 'sold';
  if (car.status === 'reserved') return 'reserved';
  if (car.status === 'arriving') return 'arriving-soon';
  if (car.previousPrice !== null && car.previousPrice > car.price) return 'price-drop';
  return 'just-arrived';
}

export function formatArrivalDate(isoDate: string | null): string {
  if (!isoDate) return 'Expected soon';
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function buildNotifyWhatsAppMessage(
  car: Pick<SeedCar, 'year' | 'make' | 'model' | 'price' | 'arrivalDate'>,
  settings: Pick<SiteSettings, 'owner' | 'name' | 'city'> = DEFAULT_SITE_SETTINGS,
): string {
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const title = `${car.year} ${car.make} ${car.model}`;
  const arrivalNote = car.arrivalDate ? ` (expected ${formatArrivalDate(car.arrivalDate)})` : '';
  return `Hello ${ownerFirst}, please notify me when the ${title} listed at ${formatPrice(car.price)}${arrivalNote} arrives at ${settings.name} in ${settings.city}.`;
}
