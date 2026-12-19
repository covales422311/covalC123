import type { Currency, Language } from '../types/store';

const MANUAL_LANG_KEY = 'coval_user_lang_manual_v1';
const MANUAL_CURR_KEY = 'coval_user_curr_manual_v1';

export interface DetectedGeoLocale {
  countryCode: string;
  language: Language;
  currency: Currency;
  source: 'manual' | 'url' | 'geo-ip' | 'browser';
}

export function mapCountryToLocale(
  countryCodeRaw: string,
  browserLangHint?: string
): { countryCode: string; language: Language; currency: Currency } {
  const code = (countryCodeRaw || '').trim().toUpperCase();
  const hint = (browserLangHint || '').toLowerCase();

  if (code === 'FR' || code === 'MC' || code === 'RE' || code === 'GP' || code === 'MQ') {
    return { countryCode: code, language: 'fr', currency: 'EUR' };
  }
  if (code === 'BE' || code === 'LU') {
    return {
      countryCode: code,
      language: hint.startsWith('de') ? 'de' : 'fr',
      currency: 'EUR',
    };
  }
  if (code === 'DE' || code === 'AT') {
    return { countryCode: code, language: 'de', currency: 'EUR' };
  }
  if (code === 'CH') {
    return {
      countryCode: 'CH',
      language: hint.startsWith('fr') ? 'fr' : 'de',
      currency: 'CHF',
    };
  }
  if (code === 'GB' || code === 'UK') {
    return { countryCode: 'GB', language: 'en', currency: 'GBP' };
  }
  if (code === 'US' || code === 'CA' || code === 'AU' || code === 'NZ') {
    return { countryCode: code, language: 'en', currency: 'USD' };
  }
  if (code && code !== 'UNKNOWN') {
    return { countryCode: code, language: 'en', currency: 'EUR' };
  }

  // Fallback from browser language / timezone
  if (hint.startsWith('de')) {
    return { countryCode: 'DE', language: 'de', currency: 'EUR' };
  }
  if (hint.startsWith('en')) {
    const isUk = hint.includes('gb');
    const isUs = hint.includes('us');
    return {
      countryCode: isUk ? 'GB' : isUs ? 'US' : 'GB',
      language: 'en',
      currency: isUk ? 'GBP' : isUs ? 'USD' : 'EUR',
    };
  }
  return { countryCode: 'FR', language: 'fr', currency: 'EUR' };
}

function inferCountryFromTimezone(): string | null {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.startsWith('Europe/Berlin') || tz.startsWith('Europe/Vienna')) {
      return 'DE';
    }
    if (tz.startsWith('Europe/Zurich')) return 'CH';
    if (tz.startsWith('Europe/London')) return 'GB';
    if (tz.startsWith('Europe/Paris') || tz.startsWith('Europe/Brussels') || tz.startsWith('Europe/Luxembourg')) {
      return 'FR';
    }
    if (tz.startsWith('America/')) return 'US';
    if (tz.startsWith('Europe/')) return 'EU';
  } catch {
    // Ignore Intl errors
  }
  return null;
}

export function saveManualLanguageChoice(language: Language): void {
  try {
    window.localStorage.setItem(MANUAL_LANG_KEY, language);
  } catch {
    // ignore
  }
}

export function saveManualCurrencyChoice(currency: Currency): void {
  try {
    window.localStorage.setItem(MANUAL_CURR_KEY, currency);
  } catch {
    // ignore
  }
}

export async function detectVisitorLocale(): Promise<DetectedGeoLocale> {
  const browserLang =
    typeof navigator !== 'undefined' ? navigator.language || 'fr-FR' : 'fr-FR';

  // 1. Check explicit URL overrides (?country=DE or ?lang=en)
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const countryParam = params.get('country');
    const langParam = params.get('lang') as Language | null;
    if (countryParam) {
      const mapped = mapCountryToLocale(countryParam, browserLang);
      return {
        ...mapped,
        language:
          langParam && ['fr', 'de', 'en'].includes(langParam)
            ? langParam
            : mapped.language,
        source: 'url',
      };
    }
    if (langParam && ['fr', 'de', 'en'].includes(langParam)) {
      return {
        countryCode: langParam === 'de' ? 'DE' : langParam === 'en' ? 'GB' : 'FR',
        language: langParam,
        currency: langParam === 'en' ? 'GBP' : 'EUR',
        source: 'url',
      };
    }
  }

  // 2. Respect explicit manual choice saved previously
  let manualLang: Language | null = null;
  let manualCurr: Currency | null = null;
  try {
    const savedLang = window.localStorage.getItem(MANUAL_LANG_KEY);
    if (savedLang === 'fr' || savedLang === 'de' || savedLang === 'en') {
      manualLang = savedLang;
    }
    const savedCurr = window.localStorage.getItem(MANUAL_CURR_KEY);
    if (
      savedCurr === 'EUR' ||
      savedCurr === 'USD' ||
      savedCurr === 'GBP' ||
      savedCurr === 'CHF'
    ) {
      manualCurr = savedCurr;
    }
  } catch {
    // ignore
  }

  // 3. Query server geo endpoint (/api/geo) for proxy IP country headers
  let serverDetected: {
    countryCode: string;
    language: Language;
    currency: Currency;
    source?: string;
  } | null = null;

  try {
    const res = await fetch('/api/geo');
    if (res.ok) {
      serverDetected = (await res.json()) as {
        countryCode: string;
        language: Language;
        currency: Currency;
        source?: string;
      };
    }
  } catch {
    // Offline fallback handled below
  }

  const tzCountry = inferCountryFromTimezone();
  const browserFallback = mapCountryToLocale(tzCountry || '', browserLang);

  const resolvedCountry =
    serverDetected?.source === 'geo-header' && serverDetected.countryCode
      ? serverDetected.countryCode
      : tzCountry || serverDetected?.countryCode || browserFallback.countryCode;

  const mappedByCountry = mapCountryToLocale(resolvedCountry, browserLang);

  return {
    countryCode: mappedByCountry.countryCode,
    language: manualLang || mappedByCountry.language,
    currency: manualCurr || mappedByCountry.currency,
    source: manualLang
      ? 'manual'
      : serverDetected?.source === 'geo-header'
      ? 'geo-ip'
      : 'browser',
  };
}
