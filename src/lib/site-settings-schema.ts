import { z } from 'zod';
import {
  siteConfig,
  type CustomerReview,
  type HandoverItem,
  type SocialLinkItem,
  type WhyBuyPoint,
} from '../config/site.config.ts';

export interface SiteSettings {
  name: string;
  owner: string;
  tagline: string;
  aboutBlurb: string;
  trustLine: string;
  phone: string;
  phoneDisplay: string;
  whatsapp: string;
  defaultWhatsAppMessage: string;
  email: string;
  address: string;
  city: string;
  country: string;
  coordinates: {
    lat: number;
    lng: number;
  };
  directionsUrl: string;
  hours: {
    summary: string;
    weekdays: string;
    sunday: string;
  };
  home: {
    heroHeadline: string;
    heroSupport: string;
    heroImageKey: string;
    heroImageAlt: string;
    trustFacts: string[];
    whyBuyPoints: WhyBuyPoint[];
    handovers: HandoverItem[];
    googleRating: {
      score: string;
      outOf: string;
      countLabel: string;
    };
    reviews: CustomerReview[];
  };
  socialLinks: SocialLinkItem[];
  updatedAt?: string;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  name: siteConfig.name,
  owner: siteConfig.owner,
  tagline: siteConfig.tagline,
  aboutBlurb: siteConfig.aboutBlurb,
  trustLine: siteConfig.trustLine,
  phone: siteConfig.phone,
  phoneDisplay: siteConfig.phoneDisplay,
  whatsapp: siteConfig.whatsapp,
  defaultWhatsAppMessage: siteConfig.defaultWhatsAppMessage,
  email: siteConfig.email,
  address: siteConfig.address,
  city: siteConfig.city,
  country: siteConfig.country,
  coordinates: { ...siteConfig.coordinates },
  directionsUrl: siteConfig.directionsUrl,
  hours: { ...siteConfig.hours },
  home: {
    heroHeadline: siteConfig.home.heroHeadline,
    heroSupport: siteConfig.home.heroSupport,
    heroImageKey: siteConfig.home.heroImageKey,
    heroImageAlt: siteConfig.home.heroImageAlt,
    trustFacts: [...siteConfig.home.trustFacts],
    whyBuyPoints: siteConfig.home.whyBuyPoints.map((p) => ({ ...p })),
    handovers: siteConfig.home.handovers.map((h) => ({ ...h })),
    googleRating: { ...siteConfig.home.googleRating },
    reviews: siteConfig.home.reviews.map((r) => ({ ...r })),
  },
  socialLinks: siteConfig.socialLinks.map((s) => ({ ...s })),
};

const SAFE_IMAGE_KEY_REGEX = /^[a-z0-9][a-z0-9/_-]*[a-z0-9]$/;

export function normalizeWhatsAppNumber(input: string): string {
  const digits = input.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) {
    return `254${digits.slice(1)}`;
  }
  return digits;
}

export function normalizeTelPhone(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const digits = trimmed.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) {
    return `+254${digits.slice(1)}`;
  }
  if (trimmed.startsWith('+')) {
    return `+${digits}`;
  }
  if (digits.startsWith('254')) {
    return `+${digits}`;
  }
  return `+${digits}`;
}

export function isSafeHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildGoogleDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

const whyBuyPointSchema = z.object({
  icon: z.enum(['shield', 'file', 'landmark', 'wrench']),
  title: z.string().trim().min(2, 'Point title is required.').max(120),
  body: z.string().trim().min(10, 'Point description should be at least 10 characters.').max(600),
});

const handoverItemSchema = z.object({
  id: z.string().trim().min(1).max(64),
  firstName: z.string().trim().min(1, 'Please enter buyer first name.').max(60),
  carName: z.string().trim().min(2, 'Please enter the car name.').max(100),
  town: z.string().trim().min(2, 'Please enter the buyer town.').max(60),
  imageKey: z
    .string()
    .trim()
    .min(3)
    .max(240)
    .regex(SAFE_IMAGE_KEY_REGEX, 'Invalid handover photo key.'),
});

const customerReviewSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().min(2, 'Please enter reviewer name.').max(80),
  town: z.string().trim().min(2, 'Please enter reviewer town.').max(60),
  carBought: z.string().trim().min(2, 'Please enter the car bought.').max(100),
  quote: z.string().trim().min(10, 'Review quote should be at least 10 characters.').max(600),
});

const socialLinkSchema = z.object({
  name: z.enum(['Facebook', 'Instagram', 'X']),
  href: z
    .string()
    .trim()
    .max(300)
    .refine((val) => val === '' || isSafeHttpUrl(val), 'Please enter a valid https:// link.'),
  handle: z.string().trim().max(80),
});

export const siteSettingsSaveSchema = z.object({
  name: z.string().trim().min(2, 'Please enter the dealership name.').max(80),
  owner: z.string().trim().min(2, 'Please enter the dealer/owner name.').max(80),
  tagline: z.string().trim().min(5, 'Please enter a short tagline.').max(200),
  aboutBlurb: z.string().trim().min(15, 'Please enter a short about summary.').max(600),
  trustLine: z.string().trim().min(10, 'Please enter the footer trust statement.').max(300),
  phone: z
    .string()
    .trim()
    .min(7, 'Please enter a valid showroom phone number.')
    .max(24)
    .transform(normalizeTelPhone)
    .refine((val) => /^\+\d{7,15}$/.test(val), 'Please enter a valid phone number (e.g. +254712345678).'),
  phoneDisplay: z.string().trim().min(7, 'Please enter the phone display text.').max(32),
  whatsapp: z
    .string()
    .trim()
    .min(7, 'Please enter a WhatsApp number.')
    .max(24)
    .transform(normalizeWhatsAppNumber)
    .refine((val) => /^\d{7,15}$/.test(val), 'Please enter a valid WhatsApp number (e.g. 254712345678).'),
  defaultWhatsAppMessage: z
    .string()
    .trim()
    .min(5, 'Please enter the default WhatsApp greeting.')
    .max(400),
  email: z.string().trim().email('Please enter a valid showroom email address.').max(160),
  address: z.string().trim().min(3, 'Please enter the showroom street address.').max(160),
  city: z.string().trim().min(2, 'Please enter the town or city.').max(60),
  country: z.string().trim().min(2, 'Please enter the country.').max(60),
  coordinates: z.object({
    lat: z.coerce
      .number({ message: 'Please enter a valid map latitude.' })
      .min(-90)
      .max(90),
    lng: z.coerce
      .number({ message: 'Please enter a valid map longitude.' })
      .min(-180)
      .max(180),
  }),
  directionsUrl: z
    .string()
    .trim()
    .max(500)
    .refine((val) => val === '' || isSafeHttpUrl(val), 'Directions link must start with https:// or http://.'),
  hours: z.object({
    summary: z.string().trim().min(3, 'Please enter opening hours summary.').max(80),
    weekdays: z.string().trim().min(3, 'Please enter Monday–Saturday hours.').max(120),
    sunday: z.string().trim().min(3, 'Please enter Sunday / appointment hours.').max(120),
  }),
  home: z.object({
    heroHeadline: z.string().trim().min(8, 'Hero headline should be at least 8 characters.').max(160),
    heroSupport: z.string().trim().min(12, 'Hero subtitle should be at least 12 characters.').max(400),
    heroImageKey: z
      .string()
      .trim()
      .min(3)
      .max(240)
      .regex(SAFE_IMAGE_KEY_REGEX, 'Invalid hero photo key.'),
    heroImageAlt: z.string().trim().min(3, 'Please enter a photo description.').max(200),
    trustFacts: z
      .array(z.string().trim().min(2).max(60))
      .min(1, 'Include at least 1 trust strip item.')
      .max(6, 'Keep at most 6 trust strip items.'),
    whyBuyPoints: z.array(whyBuyPointSchema).min(1).max(6),
    handovers: z.array(handoverItemSchema).max(12),
    googleRating: z.object({
      score: z.string().trim().min(1).max(10),
      outOf: z.string().trim().min(1).max(10),
      countLabel: z.string().trim().min(2).max(60),
    }),
    reviews: z.array(customerReviewSchema).max(12),
  }),
  socialLinks: z.array(socialLinkSchema).max(6),
});

export type SiteSettingsSavePayload = z.infer<typeof siteSettingsSaveSchema>;

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Safely merges partial/stored JSON with DEFAULT_SITE_SETTINGS so every consumer
 * always receives a complete, type-safe settings object without null crashes.
 */
export function mergeSiteSettings(raw: unknown, updatedAt?: string): SiteSettings {
  if (!isPlainRecord(raw)) {
    return updatedAt ? { ...DEFAULT_SITE_SETTINGS, updatedAt } : DEFAULT_SITE_SETTINGS;
  }

  const rawCoordinates = isPlainRecord(raw.coordinates) ? raw.coordinates : {};
  const lat =
    typeof rawCoordinates.lat === 'number' && Number.isFinite(rawCoordinates.lat)
      ? rawCoordinates.lat
      : DEFAULT_SITE_SETTINGS.coordinates.lat;
  const lng =
    typeof rawCoordinates.lng === 'number' && Number.isFinite(rawCoordinates.lng)
      ? rawCoordinates.lng
      : DEFAULT_SITE_SETTINGS.coordinates.lng;

  const rawHours = isPlainRecord(raw.hours) ? raw.hours : {};
  const rawHome = isPlainRecord(raw.home) ? raw.home : {};
  const rawRating = isPlainRecord(rawHome.googleRating) ? rawHome.googleRating : {};

  const directionsCandidate = typeof raw.directionsUrl === 'string' ? raw.directionsUrl.trim() : '';
  const directionsUrl = isSafeHttpUrl(directionsCandidate)
    ? directionsCandidate
    : buildGoogleDirectionsUrl(lat, lng);

  const trustFacts = Array.isArray(rawHome.trustFacts)
    ? rawHome.trustFacts.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : DEFAULT_SITE_SETTINGS.home.trustFacts;

  const whyBuyPoints = Array.isArray(rawHome.whyBuyPoints)
    ? rawHome.whyBuyPoints.filter((item): item is WhyBuyPoint => whyBuyPointSchema.safeParse(item).success)
    : DEFAULT_SITE_SETTINGS.home.whyBuyPoints;

  const handovers = Array.isArray(rawHome.handovers)
    ? rawHome.handovers.filter((item): item is HandoverItem => handoverItemSchema.safeParse(item).success)
    : DEFAULT_SITE_SETTINGS.home.handovers;

  const reviews = Array.isArray(rawHome.reviews)
    ? rawHome.reviews.filter((item): item is CustomerReview => customerReviewSchema.safeParse(item).success)
    : DEFAULT_SITE_SETTINGS.home.reviews;

  const socialLinks = Array.isArray(raw.socialLinks)
    ? raw.socialLinks.filter((item): item is SocialLinkItem => socialLinkSchema.safeParse(item).success)
    : DEFAULT_SITE_SETTINGS.socialLinks;

  const heroImageKeyRaw =
    typeof rawHome.heroImageKey === 'string' && SAFE_IMAGE_KEY_REGEX.test(rawHome.heroImageKey.trim())
      ? rawHome.heroImageKey.trim()
      : DEFAULT_SITE_SETTINGS.home.heroImageKey;

  return {
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : DEFAULT_SITE_SETTINGS.name,
    owner: typeof raw.owner === 'string' && raw.owner.trim() ? raw.owner.trim() : DEFAULT_SITE_SETTINGS.owner,
    tagline:
      typeof raw.tagline === 'string' && raw.tagline.trim() ? raw.tagline.trim() : DEFAULT_SITE_SETTINGS.tagline,
    aboutBlurb:
      typeof raw.aboutBlurb === 'string' && raw.aboutBlurb.trim()
        ? raw.aboutBlurb.trim()
        : DEFAULT_SITE_SETTINGS.aboutBlurb,
    trustLine:
      typeof raw.trustLine === 'string' && raw.trustLine.trim()
        ? raw.trustLine.trim()
        : DEFAULT_SITE_SETTINGS.trustLine,
    phone: typeof raw.phone === 'string' && raw.phone.trim() ? raw.phone.trim() : DEFAULT_SITE_SETTINGS.phone,
    phoneDisplay:
      typeof raw.phoneDisplay === 'string' && raw.phoneDisplay.trim()
        ? raw.phoneDisplay.trim()
        : DEFAULT_SITE_SETTINGS.phoneDisplay,
    whatsapp:
      typeof raw.whatsapp === 'string' && raw.whatsapp.trim()
        ? normalizeWhatsAppNumber(raw.whatsapp) || DEFAULT_SITE_SETTINGS.whatsapp
        : DEFAULT_SITE_SETTINGS.whatsapp,
    defaultWhatsAppMessage:
      typeof raw.defaultWhatsAppMessage === 'string' && raw.defaultWhatsAppMessage.trim()
        ? raw.defaultWhatsAppMessage.trim()
        : DEFAULT_SITE_SETTINGS.defaultWhatsAppMessage,
    email: typeof raw.email === 'string' && raw.email.trim() ? raw.email.trim() : DEFAULT_SITE_SETTINGS.email,
    address:
      typeof raw.address === 'string' && raw.address.trim() ? raw.address.trim() : DEFAULT_SITE_SETTINGS.address,
    city: typeof raw.city === 'string' && raw.city.trim() ? raw.city.trim() : DEFAULT_SITE_SETTINGS.city,
    country:
      typeof raw.country === 'string' && raw.country.trim() ? raw.country.trim() : DEFAULT_SITE_SETTINGS.country,
    coordinates: { lat, lng },
    directionsUrl,
    hours: {
      summary:
        typeof rawHours.summary === 'string' && rawHours.summary.trim()
          ? rawHours.summary.trim()
          : DEFAULT_SITE_SETTINGS.hours.summary,
      weekdays:
        typeof rawHours.weekdays === 'string' && rawHours.weekdays.trim()
          ? rawHours.weekdays.trim()
          : DEFAULT_SITE_SETTINGS.hours.weekdays,
      sunday:
        typeof rawHours.sunday === 'string' && rawHours.sunday.trim()
          ? rawHours.sunday.trim()
          : DEFAULT_SITE_SETTINGS.hours.sunday,
    },
    home: {
      heroHeadline:
        typeof rawHome.heroHeadline === 'string' && rawHome.heroHeadline.trim()
          ? rawHome.heroHeadline.trim()
          : DEFAULT_SITE_SETTINGS.home.heroHeadline,
      heroSupport:
        typeof rawHome.heroSupport === 'string' && rawHome.heroSupport.trim()
          ? rawHome.heroSupport.trim()
          : DEFAULT_SITE_SETTINGS.home.heroSupport,
      heroImageKey: heroImageKeyRaw,
      heroImageAlt:
        typeof rawHome.heroImageAlt === 'string' && rawHome.heroImageAlt.trim()
          ? rawHome.heroImageAlt.trim()
          : DEFAULT_SITE_SETTINGS.home.heroImageAlt,
      trustFacts: trustFacts.length > 0 ? trustFacts : DEFAULT_SITE_SETTINGS.home.trustFacts,
      whyBuyPoints: whyBuyPoints.length > 0 ? whyBuyPoints : DEFAULT_SITE_SETTINGS.home.whyBuyPoints,
      handovers,
      googleRating: {
        score:
          typeof rawRating.score === 'string' && rawRating.score.trim()
            ? rawRating.score.trim()
            : DEFAULT_SITE_SETTINGS.home.googleRating.score,
        outOf:
          typeof rawRating.outOf === 'string' && rawRating.outOf.trim()
            ? rawRating.outOf.trim()
            : DEFAULT_SITE_SETTINGS.home.googleRating.outOf,
        countLabel:
          typeof rawRating.countLabel === 'string' && rawRating.countLabel.trim()
            ? rawRating.countLabel.trim()
            : DEFAULT_SITE_SETTINGS.home.googleRating.countLabel,
      },
      reviews,
    },
    socialLinks: socialLinks.length > 0 ? socialLinks : DEFAULT_SITE_SETTINGS.socialLinks,
    ...(updatedAt ? { updatedAt } : {}),
  };
}
