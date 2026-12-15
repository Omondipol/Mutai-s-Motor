import { siteConfig } from '../config/site.config.ts';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function formatPrice(amountKes: number): string {
  const rounded = Math.round(amountKes);
  return `KSh ${rounded.toLocaleString('en-KE')}`;
}

export function formatMileage(kilometres: number): string {
  const rounded = Math.round(kilometres);
  return `${rounded.toLocaleString('en-KE')} km`;
}

export function buildWhatsAppUrl(
  message: string = siteConfig.defaultWhatsAppMessage,
  phone: string = siteConfig.whatsapp,
): string {
  const cleanPhone = phone.replace(/[^\d]/g, '');
  const trimmed = message.trim();
  if (!trimmed) {
    return `https://wa.me/${cleanPhone}`;
  }
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(trimmed)}`;
}

/**
 * Matches vehicle detail routes like /cars/2019-toyota-harrier-premium
 * while excluding the inventory listing page /cars itself.
 */
export function isCarDetailPath(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return /^\/cars\/[^/]+$/.test(normalized);
}

export function shouldShowFloatingWhatsApp(pathname: string): boolean {
  return !isCarDetailPath(pathname);
}

function containsWholeTerm(haystack: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(haystack);
}

/**
 * Formats address + city + country without repeating the city or country
 * when the street address already ends with it (e.g. "[Street], Nakuru").
 */
export function formatDealerLocation(
  address: string,
  city: string,
  country: string,
): string {
  const cleanAddr = address.trim();
  const cleanCity = city.trim();
  const cleanCountry = country.trim();
  const parts = [cleanAddr].filter(Boolean);
  if (cleanCity && !containsWholeTerm(cleanAddr, cleanCity)) {
    parts.push(cleanCity);
  }
  if (cleanCountry && !containsWholeTerm(cleanAddr, cleanCountry)) {
    parts.push(cleanCountry);
  }
  return parts.join(', ');
}
