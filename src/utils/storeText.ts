import type { StoreSettings } from '../types/store';
import type { TranslationDictionary } from '../i18n/translations';
import type { CheckoutCopy } from '../i18n/checkoutTranslations';

const CITY_DISPLAY_OVERRIDES: Record<string, string> = {
  selestat: 'Sélestat',
  strasbourg: 'Strasbourg',
  colmar: 'Colmar',
  mulhouse: 'Mulhouse',
  lyon: 'Lyon',
  paris: 'Paris',
  marseille: 'Marseille',
  besancon: 'Besançon',
  orleans: 'Orléans',
  st_etienne: 'Saint-Étienne',
};

function toCleanCityDisplay(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'France';
  const normalizedKey = cleaned
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_');
  if (CITY_DISPLAY_OVERRIDES[normalizedKey]) {
    return CITY_DISPLAY_OVERRIDES[normalizedKey];
  }
  return cleaned
    .toLowerCase()
    .replace(/(^|[\s-])([a-zà-ÿ])/g, (_m, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
}

export function extractPostalCodeFromAddress(address: string): string {
  const match = address.match(/\b(\d{5})\b/);
  return match ? match[1] : '67600';
}

export function extractCityFromAddress(address: string): string {
  const trimmed = (address || '').trim();
  if (!trimmed) return 'Sélestat';

  // Prefer city immediately following a 5-digit French postal code (e.g. "67600 SELESTAT")
  const postalMatch = trimmed.match(/\b\d{5}\s+([^,()]+)/);
  if (postalMatch?.[1]) {
    const candidate = postalMatch[1].replace(/\bFrance\b/i, '').trim();
    if (candidate) return toCleanCityDisplay(candidate);
  }

  // Fallback: last non-"France" segment split by comma
  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !/^france$/i.test(p));
  const last = parts[parts.length - 1] || trimmed;
  return toCleanCityDisplay(last.replace(/\b\d{5}\b/g, '').trim());
}

export function getCourierDeptsLabel(hqAddress: string): string {
  const postal = extractPostalCodeFromAddress(hqAddress);
  const dept = postal.slice(0, 2);
  if (dept === '67' || dept === '68') {
    return '67, 68, 88, 54, 57, 90';
  }
  if (dept === '69') {
    return '69, 01, 38, 42';
  }
  return `${dept}`;
}

export function interpolateStoreTokens(
  input: string,
  settings: StoreSettings
): string {
  const city = extractCityFromAddress(settings.legal.hqAddress);
  const postalCode = extractPostalCodeFromAddress(settings.legal.hqAddress);
  const dept = postalCode.slice(0, 2);
  const courierDepts = getCourierDeptsLabel(settings.legal.hqAddress);
  const threshold = Math.max(
    0,
    Math.round(settings.logistics.freeShippingThresholdEur || 3000)
  );
  const formattedThreshold = `${threshold.toLocaleString('fr-FR')} €`;

  return input
    .replace(/\{companyName\}/g, settings.legal.companyName)
    .replace(/\{legalForm\}/g, settings.legal.legalForm)
    .replace(/\{capital\}/g, settings.legal.capital)
    .replace(/\{siret\}/g, settings.legal.siret)
    .replace(/\{rcs\}/g, settings.legal.rcs)
    .replace(/\{vatNumber\}/g, settings.legal.vatNumber)
    .replace(/\{hqAddress\}/g, settings.legal.hqAddress)
    .replace(/\{email\}/g, settings.legal.email)
    .replace(/\{phone\}/g, settings.legal.phone)
    .replace(/\{city\}/g, city)
    .replace(/\{dept\}/g, dept)
    .replace(/\{courierDepts\}/g, courierDepts)
    .replace(/\{freeShippingThreshold\}/g, formattedThreshold);
}

function interpolateRecord<T extends Record<string, string>>(
  section: T,
  settings: StoreSettings
): T {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(section)) {
    out[k] = interpolateStoreTokens(v, settings);
  }
  return out as T;
}

export function resolveStoreTranslations(
  dict: TranslationDictionary,
  settings: StoreSettings
): TranslationDictionary {
  return {
    nav: interpolateRecord(dict.nav, settings),
    hero: interpolateRecord(dict.hero, settings),
    categories: interpolateRecord(dict.categories, settings),
    catalog: interpolateRecord(dict.catalog, settings),
    pdp: interpolateRecord(dict.pdp, settings),
    why: interpolateRecord(dict.why, settings),
    cart: interpolateRecord(dict.cart, settings),
    footer: interpolateRecord(dict.footer, settings),
    infoModal: interpolateRecord(dict.infoModal, settings),
  };
}

export function resolveCheckoutCopy(
  copy: CheckoutCopy,
  settings: StoreSettings
): CheckoutCopy {
  return interpolateRecord(
    copy as unknown as Record<string, string>,
    settings
  ) as unknown as CheckoutCopy;
}
