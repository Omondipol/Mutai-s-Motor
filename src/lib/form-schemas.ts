import { z } from 'zod';
import { ENQUIRY_SOURCES } from './vehicle-constants.ts';

export const MAX_TRADE_IN_PHOTOS = 6;

export const TEST_DRIVE_TIME_SLOTS = [
  '09:00 – 10:30',
  '10:30 – 12:00',
  '12:00 – 14:00',
  '14:00 – 16:00',
  '16:00 – 17:30',
] as const;

export type TestDriveTimeSlot = (typeof TEST_DRIVE_TIME_SLOTS)[number];

export const TEST_DRIVE_TIME_OPTIONS = [
  { value: '09:00 – 10:30', label: '09:00 – 10:30 (Morning)' },
  { value: '10:30 – 12:00', label: '10:30 – 12:00 (Late morning)' },
  { value: '12:00 – 14:00', label: '12:00 – 14:00 (Midday)' },
  { value: '14:00 – 16:00', label: '14:00 – 16:00 (Afternoon)' },
  { value: '16:00 – 17:30', label: '16:00 – 17:30 (Late afternoon)' },
];

/**
 * Normalises a Kenyan mobile or landline number into +254XXXXXXXXX format.
 * Returns null if the number does not match a valid Kenyan pattern.
 */
export function normalizeKenyanPhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]+/g, '');
  if (!cleaned) return null;

  // Standard Kenyan mobile numbers: 07XXXXXXXX, 01XXXXXXXX, +2547XXXXXXXX, +2541XXXXXXXX, 2547..., 2541...
  if (/^0[17]\d{8}$/.test(cleaned)) {
    return `+254${cleaned.slice(1)}`;
  }
  if (/^\+254[17]\d{8}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^254[17]\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  // Kenyan geographic landlines (e.g. Nakuru 051 / Nairobi 020): 0[2456]XXXXXXX or +254[2456]...
  if (/^0[2456]\d{7,8}$/.test(cleaned)) {
    return `+254${cleaned.slice(1)}`;
  }
  if (/^\+254[2456]\d{7,8}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^254[2456]\d{7,8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }

  return null;
}

export function isValidKenyanPhone(raw: string): boolean {
  return normalizeKenyanPhone(raw) !== null;
}

/**
 * Returns today's YYYY-MM-DD in East Africa Time (Africa/Nairobi, UTC+3).
 */
export function getNairobiTodayIso(referenceDate: Date = new Date()): string {
  const eatMs = referenceDate.getTime() + 3 * 60 * 60 * 1000;
  const eat = new Date(eatMs);
  const year = eat.getUTCFullYear();
  const month = String(eat.getUTCMonth() + 1).padStart(2, '0');
  const day = String(eat.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDayOfWeekFromIso(isoDate: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt.getUTCDay(); // 0 = Sunday
}

export function getNextAvailableTestDriveDate(referenceDate: Date = new Date()): string {
  const todayIso = getNairobiTodayIso(referenceDate);
  const [y, m, d] = todayIso.split('-').map(Number);
  const candidate = new Date(Date.UTC(y, m - 1, d + 1));

  // Skip Sunday (0)
  if (candidate.getUTCDay() === 0) {
    candidate.setUTCDate(candidate.getUTCDate() + 1);
  }

  const yyyy = candidate.getUTCFullYear();
  const mm = String(candidate.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(candidate.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export interface DateValidationResult {
  valid: boolean;
  reason?: 'invalid' | 'past' | 'sunday';
  message?: string;
}

export function validateTestDriveDate(
  isoDate: string,
  referenceDate: Date = new Date(),
): DateValidationResult {
  const trimmed = isoDate.trim();
  const dayOfWeek = getDayOfWeekFromIso(trimmed);
  if (dayOfWeek === null) {
    return {
      valid: false,
      reason: 'invalid',
      message: 'Please pick a valid date for your test drive.',
    };
  }

  const todayIso = getNairobiTodayIso(referenceDate);
  if (trimmed < todayIso) {
    return {
      valid: false,
      reason: 'past',
      message: 'Please choose today or a future date for your visit.',
    };
  }

  if (dayOfWeek === 0) {
    return {
      valid: false,
      reason: 'sunday',
      message: 'Our Nakuru yard is closed on Sundays. Please pick a day between Monday and Saturday.',
    };
  }

  return { valid: true };
}

const kenyanPhoneField = z
  .string()
  .trim()
  .min(1, 'Please enter your phone number.')
  .refine((val) => isValidKenyanPhone(val), {
    message: 'Please enter a valid Kenyan phone number (for example 0712 345 678 or +254 712 345 678).',
  });

const optionalEmailField = z
  .string()
  .trim()
  .max(160, 'Email address looks too long.')
  .refine((val) => val === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), {
    message: 'Please enter a valid email address, or leave this blank.',
  })
  .optional()
  .default('');

const nameField = z
  .string()
  .trim()
  .min(2, 'Please enter your name (at least 2 letters).')
  .max(100, 'Please keep your name under 100 characters.');

const spamProtectionFields = {
  turnstileToken: z.string().trim().max(2048).optional().default(''),
  website: z.string().max(200).optional().default(''),
};

export const enquiryFormSchema = z.object({
  carSlug: z.string().trim().max(120).optional().default(''),
  carTitle: z.string().trim().max(160).optional().default(''),
  name: nameField,
  phone: kenyanPhoneField,
  email: optionalEmailField,
  message: z
    .string()
    .trim()
    .min(8, 'Please write a short message so we know how to help.')
    .max(2000, 'Please keep your message under 2,000 characters.'),
  source: z.enum(ENQUIRY_SOURCES).optional().default('enquiry'),
  ...spamProtectionFields,
});

export type EnquiryFormPayload = z.infer<typeof enquiryFormSchema>;

export function createTestDriveSchema(referenceDate: Date = new Date()) {
  return z.object({
    carSlug: z.string().trim().min(1, 'Please choose the car you would like to test drive.').max(120),
    preferredDate: z
      .string()
      .trim()
      .min(1, 'Please choose a preferred date.')
      .superRefine((val, ctx) => {
        const result = validateTestDriveDate(val, referenceDate);
        if (!result.valid) {
          ctx.addIssue({
            code: 'custom',
            message: result.message ?? 'Please pick an open day between Monday and Saturday.',
          });
        }
      }),
    preferredTime: z.enum(TEST_DRIVE_TIME_SLOTS, {
      message: 'Please pick a preferred time slot.',
    }),
    name: nameField,
    phone: kenyanPhoneField,
    ...spamProtectionFields,
  });
}

export const testDriveFormSchema = createTestDriveSchema();
export type TestDriveFormPayload = z.infer<typeof testDriveFormSchema>;

const currentMaxCarYear = new Date().getFullYear() + 1;

export const tradeInFormSchema = z.object({
  name: nameField,
  phone: kenyanPhoneField,
  email: optionalEmailField,
  make: z
    .string()
    .trim()
    .min(2, 'Please enter the car make (for example Toyota or Mazda).')
    .max(60, 'Make name is too long.'),
  model: z
    .string()
    .trim()
    .min(1, 'Please enter the car model (for example Fielder or Harrier).')
    .max(80, 'Model name is too long.'),
  year: z.coerce
    .number({ message: 'Please enter the year of manufacture.' })
    .int('Year must be a whole number.')
    .min(1990, 'Please enter a year from 1990 onwards.')
    .max(currentMaxCarYear, `Year cannot be later than ${currentMaxCarYear}.`),
  mileageKm: z.coerce
    .number({ message: 'Please enter the current mileage in kilometres.' })
    .int('Mileage must be a whole number.')
    .min(0, 'Mileage cannot be negative.')
    .max(1_500_000, 'Please double-check the mileage figure.'),
  askingPrice: z
    .union([
      z.literal(''),
      z.null(),
      z.undefined(),
      z.coerce
        .number({ message: 'Please enter a valid asking price in KSh.' })
        .int('Asking price must be a whole number in KSh.')
        .min(50_000, 'Asking price looks too low (minimum KSh 50,000).')
        .max(100_000_000, 'Please double-check the asking price.'),
    ])
    .transform((val) => (typeof val === 'number' && Number.isFinite(val) ? val : null)),
  notes: z
    .string()
    .trim()
    .max(2000, 'Please keep your notes under 2,000 characters.')
    .optional()
    .default(''),
  ...spamProtectionFields,
});

export type TradeInFormPayload = z.infer<typeof tradeInFormSchema>;

export interface FriendlyValidationErrors {
  fieldErrors: Record<string, string>;
  summary: string;
}

export function extractFriendlyZodErrors(error: z.ZodError): FriendlyValidationErrors {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0] ? String(issue.path[0]) : '_form';
    if (!fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  const firstMessage =
    Object.values(fieldErrors)[0] ?? 'Please check the highlighted fields and try again.';

  return {
    fieldErrors,
    summary: firstMessage,
  };
}
