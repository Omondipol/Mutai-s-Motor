import {
  BODY_TYPES,
  CONDITION_TYPES,
  DRIVE_TYPES,
  FUEL_TYPES,
  TRANSMISSION_TYPES,
  type BodyType,
  type ConditionType,
  type DriveType,
  type FuelType,
  type TransmissionType,
} from './vehicle-constants';
import type { CarFilterCounts, CarSortOption } from '../db/queries';
import type { SeedCar } from '../db/seed-data';
import type { BadgeVariant } from '../components/ui';
import { formatMileage, formatPrice } from './format';
import { DEFAULT_SITE_SETTINGS, type SiteSettings } from './site-settings-schema';

export const CARS_PAGE_SIZE = 12;
export const JUST_ARRIVED_WINDOW_DAYS = 14;

export const CAR_SORT_OPTIONS: Array<{ value: CarSortOption; label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'mileage-asc', label: 'Lowest mileage' },
  { value: 'year-desc', label: 'Newest year' },
];

const VALID_SORTS = new Set<CarSortOption>(CAR_SORT_OPTIONS.map((item) => item.value));

export interface CarsFilterState {
  make?: string;
  model?: string;
  minYear?: number;
  maxYear?: number;
  minPrice?: number;
  maxPrice?: number;
  minMileage?: number;
  maxMileage?: number;
  fuel?: FuelType;
  transmission?: TransmissionType;
  bodyType?: BodyType;
  drive?: DriveType;
  condition?: ConditionType;
  includeSold: boolean;
  sort: CarSortOption;
}

export const DEFAULT_CARS_FILTER_STATE: CarsFilterState = {
  includeSold: false,
  sort: 'newest',
};

function parsePositiveInt(raw: string | null): number | undefined {
  if (raw === null || raw.trim() === '') return undefined;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return Math.floor(parsed);
}

function parseEnum<T extends string>(raw: string | null, allowed: readonly T[]): T | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  return allowed.includes(trimmed as T) ? (trimmed as T) : undefined;
}

export function parseCarsUrlFilters(search: string): CarsFilterState {
  const query = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  const make = query.get('make')?.trim() || undefined;
  const model = make ? query.get('model')?.trim() || undefined : undefined;
  const minYear = parsePositiveInt(query.get('minYear'));
  const maxYear = parsePositiveInt(query.get('maxYear'));
  const minPrice = parsePositiveInt(query.get('minPrice'));
  const maxPrice = parsePositiveInt(query.get('maxPrice'));
  const minMileage = parsePositiveInt(query.get('minMileage'));
  const maxMileage = parsePositiveInt(query.get('maxMileage'));

  const fuel = parseEnum(query.get('fuel'), FUEL_TYPES);
  const transmission = parseEnum(query.get('transmission'), TRANSMISSION_TYPES);
  const bodyType = parseEnum(query.get('bodyType'), BODY_TYPES);
  const drive = parseEnum(query.get('drive'), DRIVE_TYPES);
  const condition = parseEnum(query.get('condition'), CONDITION_TYPES);

  const rawSold = query.get('includeSold')?.trim().toLowerCase();
  const includeSold = rawSold === '1' || rawSold === 'true';

  const rawSort = query.get('sort')?.trim() as CarSortOption | undefined;
  const sort: CarSortOption = rawSort && VALID_SORTS.has(rawSort) ? rawSort : 'newest';

  return {
    make,
    model,
    minYear,
    maxYear,
    minPrice,
    maxPrice,
    minMileage,
    maxMileage,
    fuel,
    transmission,
    bodyType,
    drive,
    condition,
    includeSold,
    sort,
  };
}

export function serializeCarsUrlFilters(state: CarsFilterState): string {
  const query = new URLSearchParams();

  if (state.make?.trim()) {
    query.set('make', state.make.trim());
    if (state.model?.trim()) {
      query.set('model', state.model.trim());
    }
  }
  if (state.minYear !== undefined && Number.isFinite(state.minYear)) {
    query.set('minYear', String(Math.floor(state.minYear)));
  }
  if (state.maxYear !== undefined && Number.isFinite(state.maxYear)) {
    query.set('maxYear', String(Math.floor(state.maxYear)));
  }
  if (state.minPrice !== undefined && Number.isFinite(state.minPrice)) {
    query.set('minPrice', String(Math.floor(state.minPrice)));
  }
  if (state.maxPrice !== undefined && Number.isFinite(state.maxPrice)) {
    query.set('maxPrice', String(Math.floor(state.maxPrice)));
  }
  if (state.minMileage !== undefined && Number.isFinite(state.minMileage)) {
    query.set('minMileage', String(Math.floor(state.minMileage)));
  }
  if (state.maxMileage !== undefined && Number.isFinite(state.maxMileage)) {
    query.set('maxMileage', String(Math.floor(state.maxMileage)));
  }
  if (state.fuel) query.set('fuel', state.fuel);
  if (state.transmission) query.set('transmission', state.transmission);
  if (state.bodyType) query.set('bodyType', state.bodyType);
  if (state.drive) query.set('drive', state.drive);
  if (state.condition) query.set('condition', state.condition);
  if (state.includeSold) query.set('includeSold', '1');
  if (state.sort && state.sort !== 'newest') query.set('sort', state.sort);

  const qs = query.toString();
  return qs ? `/cars?${qs}` : '/cars';
}

export function countActiveFilters(state: CarsFilterState): number {
  let count = 0;
  if (state.make) count += 1;
  if (state.model) count += 1;
  if (state.minYear !== undefined || state.maxYear !== undefined) count += 1;
  if (state.minPrice !== undefined || state.maxPrice !== undefined) count += 1;
  if (state.minMileage !== undefined || state.maxMileage !== undefined) count += 1;
  if (state.fuel) count += 1;
  if (state.transmission) count += 1;
  if (state.bodyType) count += 1;
  if (state.drive) count += 1;
  if (state.condition) count += 1;
  if (state.includeSold) count += 1;
  return count;
}

export function filterAndSortCars(cars: SeedCar[], state: CarsFilterState): SeedCar[] {
  const filtered = cars.filter((car) => {
    if (!state.includeSold && car.status === 'sold') return false;
    if (state.make && car.make.toLowerCase() !== state.make.toLowerCase()) return false;
    if (state.model && car.model.toLowerCase() !== state.model.toLowerCase()) return false;
    if (state.minYear !== undefined && car.year < state.minYear) return false;
    if (state.maxYear !== undefined && car.year > state.maxYear) return false;
    if (state.minPrice !== undefined && car.price < state.minPrice) return false;
    if (state.maxPrice !== undefined && car.price > state.maxPrice) return false;
    if (state.minMileage !== undefined && car.mileageKm < state.minMileage) return false;
    if (state.maxMileage !== undefined && car.mileageKm > state.maxMileage) return false;
    if (state.fuel && car.fuel !== state.fuel) return false;
    if (state.transmission && car.transmission !== state.transmission) return false;
    if (state.bodyType && car.bodyType !== state.bodyType) return false;
    if (state.drive && car.drive !== state.drive) return false;
    if (state.condition && car.condition !== state.condition) return false;
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    switch (state.sort) {
      case 'price-asc':
        return a.price - b.price || b.createdAt.localeCompare(a.createdAt);
      case 'price-desc':
        return b.price - a.price || b.createdAt.localeCompare(a.createdAt);
      case 'mileage-asc':
        return a.mileageKm - b.mileageKm || b.year - a.year;
      case 'year-desc':
        return b.year - a.year || a.mileageKm - b.mileageKm;
      case 'newest':
      default:
        return b.createdAt.localeCompare(a.createdAt);
    }
  });

  return sorted;
}

export function computeFilterCounts(cars: SeedCar[], includeSold: boolean): CarFilterCounts {
  const scoped = includeSold ? cars : cars.filter((car) => car.status !== 'sold');

  const counts: CarFilterCounts = {
    totalInScope: scoped.length,
    makes: {},
    modelsByMake: {},
    fuels: { Petrol: 0, Diesel: 0, Hybrid: 0, Electric: 0 },
    transmissions: { Automatic: 0, Manual: 0 },
    bodyTypes: {
      SUV: 0,
      Saloon: 0,
      Hatchback: 0,
      Pickup: 0,
      Van: 0,
      'Station wagon': 0,
    },
    drives: { '2WD': 0, '4WD': 0, AWD: 0 },
    conditions: { 'Foreign used': 0, 'Locally used': 0, New: 0 },
    bounds: {
      minPrice: 0,
      maxPrice: 7000000,
      minYear: 2012,
      maxYear: 2022,
      minMileageKm: 0,
      maxMileageKm: 200000,
    },
  };

  if (scoped.length === 0) {
    return counts;
  }

  let minPrice = Number.POSITIVE_INFINITY;
  let maxPrice = 0;
  let minYear = Number.POSITIVE_INFINITY;
  let maxYear = 0;
  let minMileageKm = Number.POSITIVE_INFINITY;
  let maxMileageKm = 0;

  for (const car of scoped) {
    counts.makes[car.make] = (counts.makes[car.make] ?? 0) + 1;
    if (!counts.modelsByMake[car.make]) {
      counts.modelsByMake[car.make] = {};
    }
    counts.modelsByMake[car.make][car.model] = (counts.modelsByMake[car.make][car.model] ?? 0) + 1;

    counts.fuels[car.fuel] += 1;
    counts.transmissions[car.transmission] += 1;
    counts.bodyTypes[car.bodyType] += 1;
    counts.drives[car.drive] += 1;
    counts.conditions[car.condition] += 1;

    if (car.price < minPrice) minPrice = car.price;
    if (car.price > maxPrice) maxPrice = car.price;
    if (car.year < minYear) minYear = car.year;
    if (car.year > maxYear) maxYear = car.year;
    if (car.mileageKm < minMileageKm) minMileageKm = car.mileageKm;
    if (car.mileageKm > maxMileageKm) maxMileageKm = car.mileageKm;
  }

  counts.bounds = {
    minPrice,
    maxPrice,
    minYear,
    maxYear,
    minMileageKm,
    maxMileageKm,
  };

  return counts;
}

/**
 * Returns true if the vehicle was added within the last 14 days of referenceDate.
 */
export function isJustArrived(createdAt: string, referenceDate: Date = new Date()): boolean {
  const createdTime = Date.parse(createdAt);
  if (Number.isNaN(createdTime)) return false;
  const diffMs = referenceDate.getTime() - createdTime;
  const windowMs = JUST_ARRIVED_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  return diffMs >= -24 * 60 * 60 * 1000 && diffMs <= windowMs;
}

/**
 * Returns the photo badges to display on a vehicle card following Block 4 rules:
 * - Sold / Reserved / Arriving soon when in those statuses
 * - Price drop when previousPrice > price
 * - Just arrived when added in the last 14 days
 */
export function getCarPhotoBadges(
  car: Pick<SeedCar, 'status' | 'previousPrice' | 'price' | 'createdAt'>,
  referenceDate: Date = new Date(),
): BadgeVariant[] {
  if (car.status === 'sold') return ['sold'];
  if (car.status === 'reserved') return ['reserved'];
  if (car.status === 'arriving') return ['arriving-soon'];

  const badges: BadgeVariant[] = [];
  if (car.previousPrice !== null && car.previousPrice > car.price) {
    badges.push('price-drop');
  }
  if (isJustArrived(car.createdAt, referenceDate)) {
    badges.push('just-arrived');
  }
  return badges;
}

export function buildSourcingWhatsAppMessage(
  state: CarsFilterState,
  settings: Pick<SiteSettings, 'owner' | 'name' | 'city'> = DEFAULT_SITE_SETTINGS,
): string {
  const ownerFirst = settings.owner.split(' ')[0] || settings.owner;
  const parts: string[] = [];
  if (state.make) {
    parts.push(state.model ? `${state.make} ${state.model}` : state.make);
  }
  if (state.bodyType) parts.push(state.bodyType);
  if (state.minYear || state.maxYear) {
    parts.push(`year ${state.minYear ?? 'any'}–${state.maxYear ?? 'any'}`);
  }
  if (state.minPrice !== undefined || state.maxPrice !== undefined) {
    const min = state.minPrice !== undefined ? formatPrice(state.minPrice) : 'any';
    const max = state.maxPrice !== undefined ? formatPrice(state.maxPrice) : 'any';
    parts.push(`budget ${min} to ${max}`);
  }
  if (state.maxMileage !== undefined) {
    parts.push(`up to ${formatMileage(state.maxMileage)}`);
  }
  if (state.fuel) parts.push(state.fuel);
  if (state.transmission) parts.push(state.transmission);
  if (state.drive) parts.push(state.drive);
  if (state.condition) parts.push(state.condition);

  if (parts.length === 0) {
    return `Hello ${ownerFirst}, I did not see the exact car I need on the ${settings.name} website. Could you help me find one in ${settings.city}?`;
  }

  return `Hello ${ownerFirst}, I searched ${settings.name} for a car matching: ${parts.join(', ')}. Could you help me source one in ${settings.city}?`;
}
