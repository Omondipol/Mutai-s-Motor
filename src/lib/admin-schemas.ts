import { z } from 'zod';
import {
  BODY_TYPES,
  CAR_STATUSES,
  CONDITION_TYPES,
  DRIVE_TYPES,
  FUEL_TYPES,
  TRANSMISSION_TYPES,
  type CarInspection,
} from './vehicle-constants.ts';

export type UnifiedInboxStatus = 'new' | 'contacted' | 'closed';
export type InboxKind = 'enquiries' | 'test-drives' | 'trade-ins';

export const UNIFIED_INBOX_STATUSES = ['new', 'contacted', 'closed'] as const;

export function generateCarSlug(year: number | string, make: string, model: string): string {
  const raw = `${year} ${make} ${model}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
  return raw || `car-${Date.now()}`;
}

export interface PriceUpdateResult {
  price: number;
  previousPrice: number | null;
}

/**
 * Automatically saves the old price when a car's price is lowered so the
 * "Price drop" badge appears on public pages. Supports removing the badge explicitly.
 */
export function computePriceUpdate(
  currentPrice: number,
  currentPreviousPrice: number | null,
  newPrice: number,
  clearPriceDrop = false,
): PriceUpdateResult {
  const safeNew = Math.max(0, Math.round(newPrice));

  if (clearPriceDrop) {
    return { price: safeNew, previousPrice: null };
  }

  if (safeNew < currentPrice) {
    return { price: safeNew, previousPrice: currentPrice };
  }

  if (safeNew > currentPrice) {
    if (currentPreviousPrice !== null && safeNew >= currentPreviousPrice) {
      return { price: safeNew, previousPrice: null };
    }
    return { price: safeNew, previousPrice: currentPreviousPrice };
  }

  return { price: safeNew, previousPrice: currentPreviousPrice };
}

export function buildFullCarInspection(input: {
  engine: boolean;
  gearbox: boolean;
  brakes: boolean;
  suspension: boolean;
  tyres: boolean;
  electrics: boolean;
  airConditioning: boolean;
  accidentHistory: boolean;
  ownershipDocuments: boolean;
  inspectedBy?: string;
  inspectedAt?: string;
}): CarInspection {
  return {
    engine: input.engine,
    gearbox: input.gearbox,
    brakes: input.brakes,
    suspension: input.suspension,
    tyres: input.tyres,
    electrics: input.electrics,
    airConditioning: input.airConditioning,
    accidentHistory: input.accidentHistory,
    ownershipDocuments: input.ownershipDocuments,
    // Keep legacy summary booleans synced
    engineAndGearbox: input.engine && input.gearbox,
    suspensionAndBrakes: input.suspension && input.brakes,
    tyresAndSpare: input.tyres,
    electricalAndLights: input.electrics,
    bodyAndPaint: input.accidentHistory,
    logbookAndChassisMatch: input.ownershipDocuments,
    nakuruRoadTest: input.engine && input.gearbox && input.brakes && input.suspension,
    inspectedBy: input.inspectedBy?.trim() || 'Mutai Motors Nakuru Workshop',
    inspectedAt: input.inspectedAt?.trim() || new Date().toISOString().slice(0, 10),
  };
}

export function toUnifiedInboxStatus(kind: InboxKind, rawStatus: string): UnifiedInboxStatus {
  if (kind === 'enquiries') {
    if (rawStatus === 'contacted' || rawStatus === 'closed') return rawStatus;
    return 'new';
  }
  if (kind === 'test-drives') {
    if (rawStatus === 'confirmed') return 'contacted';
    if (rawStatus === 'completed' || rawStatus === 'cancelled') return 'closed';
    return 'new';
  }
  // trade-ins
  if (rawStatus === 'reviewed' || rawStatus === 'quoted') return 'contacted';
  if (rawStatus === 'closed') return 'closed';
  return 'new';
}

export function fromUnifiedInboxStatus(kind: InboxKind, status: UnifiedInboxStatus): string {
  if (kind === 'enquiries') {
    return status;
  }
  if (kind === 'test-drives') {
    if (status === 'contacted') return 'confirmed';
    if (status === 'closed') return 'completed';
    return 'pending';
  }
  // trade-ins
  if (status === 'contacted') return 'reviewed';
  if (status === 'closed') return 'closed';
  return 'new';
}

export const adminLoginSchema = z.object({
  email: z.string().trim().email('Please enter your email address.'),
  password: z.string().min(1, 'Please enter your password.'),
});

export const adminOtpRequestSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
});

export const adminOtpVerifySchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  code: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s+/g, ''))
    .refine((v) => /^\d{6}$/.test(v), 'Please enter the 6-digit passcode sent to your email.'),
  name: z.string().trim().max(100).optional(),
});

export const adminAccountCreateSchema = z.object({
  name: z.string().trim().min(2, 'Please enter a full name (at least 2 letters).').max(100),
  email: z.string().trim().email('Please enter a valid email address.').max(160),
  password: z.string().min(8, 'Password must be at least 8 characters long.').max(128),
});

const adminCarImageSchema = z.object({
  r2Key: z
    .string()
    .trim()
    .min(3)
    .max(240)
    .regex(/^[a-z0-9][a-z0-9/_-]*[a-z0-9]$/, 'Invalid photo key.'),
  altText: z.string().trim().max(240).optional().default(''),
});

const adminInspectionSchema = z.object({
  engine: z.boolean().default(true),
  gearbox: z.boolean().default(true),
  brakes: z.boolean().default(true),
  suspension: z.boolean().default(true),
  tyres: z.boolean().default(true),
  electrics: z.boolean().default(true),
  airConditioning: z.boolean().default(true),
  accidentHistory: z.boolean().default(true),
  ownershipDocuments: z.boolean().default(true),
  inspectedBy: z.string().trim().max(120).optional().default('Mutai Motors Nakuru Workshop'),
  inspectedAt: z.string().trim().max(40).optional().default(''),
});

export const adminCarSaveSchema = z.object({
  make: z.string().trim().min(2, 'Please enter the car make (e.g. Toyota).').max(60),
  model: z.string().trim().min(1, 'Please enter the car model (e.g. Harrier Premium).').max(80),
  year: z.coerce
    .number({ message: 'Please enter the year.' })
    .int()
    .min(1990, 'Year must be 1990 or newer.')
    .max(new Date().getFullYear() + 1, 'Year looks too far in the future.'),
  slug: z.string().trim().max(120).optional().default(''),
  price: z.coerce
    .number({ message: 'Please enter the price in KSh.' })
    .int()
    .min(100_000, 'Price must be at least KSh 100,000.')
    .max(150_000_000, 'Please double-check the price.'),
  clearPriceDrop: z.boolean().optional().default(false),
  mileageKm: z.coerce
    .number({ message: 'Please enter the mileage in km.' })
    .int()
    .min(0, 'Mileage cannot be negative.')
    .max(1_500_000, 'Please double-check the mileage.'),
  fuel: z.enum(FUEL_TYPES),
  transmission: z.enum(TRANSMISSION_TYPES),
  bodyType: z.enum(BODY_TYPES),
  engineCc: z.coerce
    .number({ message: 'Please enter the engine size in cc.' })
    .int()
    .min(0, 'Engine size cannot be negative.')
    .max(10_000, 'Please double-check the engine size.'),
  drive: z.enum(DRIVE_TYPES),
  colour: z.string().trim().min(2, 'Please enter the colour.').max(50),
  condition: z.enum(CONDITION_TYPES),
  registrationStatus: z
    .string()
    .trim()
    .min(3, 'Please enter the registration status (e.g. Unregistered — duty paid).')
    .max(160),
  description: z
    .string()
    .trim()
    .min(12, 'Please write a short description of the car (at least 12 characters).')
    .max(4000),
  features: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  inspection: adminInspectionSchema,
  status: z.enum(CAR_STATUSES).default('available'),
  featured: z.boolean().default(false),
  arrivalDate: z.string().trim().max(40).nullable().optional().default(null),
  images: z.array(adminCarImageSchema).max(20).default([]),
});

export type AdminCarSavePayload = z.infer<typeof adminCarSaveSchema>;

export const adminQuickActionSchema = z.object({
  action: z.enum([
    'mark_sold',
    'mark_reserved',
    'mark_available',
    'toggle_featured',
    'clear_price_drop',
  ]),
});

export const adminInboxStatusUpdateSchema = z.object({
  status: z.enum(UNIFIED_INBOX_STATUSES),
});
