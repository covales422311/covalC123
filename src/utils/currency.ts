import { Currency, Language } from '../types/store';

export const CURRENCY_RATES: Record<Currency, number> = {
  EUR: 1,
  USD: 1.09,
  GBP: 0.85,
  CHF: 0.94,
};

export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  EUR: '€',
  USD: '$',
  GBP: '£',
  CHF: 'CHF',
};

const LOCALE_MAP: Record<Language, string> = {
  fr: 'fr-FR',
  de: 'de-DE',
  en: 'en-GB',
};

export function convertFromEur(amountEur: number, currency: Currency): number {
  return Math.round(amountEur * CURRENCY_RATES[currency]);
}

export function convertExactFromEur(amountEur: number, currency: Currency): number {
  return Math.round(amountEur * CURRENCY_RATES[currency] * 100) / 100;
}

export function formatPrice(
  amountEur: number,
  currency: Currency,
  language: Language
): string {
  const converted = convertFromEur(amountEur, currency);
  return new Intl.NumberFormat(LOCALE_MAP[language], {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(converted);
}

export function formatExactPrice(
  amountEur: number,
  currency: Currency,
  language: Language
): string {
  const converted = convertExactFromEur(amountEur, currency);
  return new Intl.NumberFormat(LOCALE_MAP[language], {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(converted);
}
