import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import type { CartItem, LocalizedText, StoreSettings } from '../types/store';

export type DeliveryMode = 'pickup' | 'local_courier' | 'shipping';
export type PaymentPlan = 'full' | 'deposit30';
export type ShippingZone = 'FR' | 'DE' | 'EU' | 'WORLD';

export interface CountryOption {
  code: string;
  zone: ShippingZone;
  isEu: boolean;
  label: LocalizedText;
}

export const COUNTRIES: CountryOption[] = [
  {
    code: 'FR',
    zone: 'FR',
    isEu: true,
    label: { fr: 'France', de: 'Frankreich', en: 'France' },
  },
  {
    code: 'DE',
    zone: 'DE',
    isEu: true,
    label: { fr: 'Allemagne (UE)', de: 'Deutschland (EU)', en: 'Germany (EU)' },
  },
  {
    code: 'BE',
    zone: 'EU',
    isEu: true,
    label: { fr: 'Belgique (UE)', de: 'Belgien (EU)', en: 'Belgium (EU)' },
  },
  {
    code: 'LU',
    zone: 'EU',
    isEu: true,
    label: { fr: 'Luxembourg (UE)', de: 'Luxemburg (EU)', en: 'Luxembourg (EU)' },
  },
  {
    code: 'ES',
    zone: 'EU',
    isEu: true,
    label: { fr: 'Espagne (UE)', de: 'Spanien (EU)', en: 'Spain (EU)' },
  },
  {
    code: 'IT',
    zone: 'EU',
    isEu: true,
    label: { fr: 'Italie (UE)', de: 'Italien (EU)', en: 'Italy (EU)' },
  },
  {
    code: 'NL',
    zone: 'EU',
    isEu: true,
    label: { fr: 'Pays-Bas (UE)', de: 'Niederlande (EU)', en: 'Netherlands (EU)' },
  },
  {
    code: 'AT',
    zone: 'EU',
    isEu: true,
    label: { fr: 'Autriche (UE)', de: 'Österreich (EU)', en: 'Austria (EU)' },
  },
  {
    code: 'CH',
    zone: 'WORLD',
    isEu: false,
    label: {
      fr: 'Suisse (Hors UE · TVA 0 %)',
      de: 'Schweiz (Nicht-EU · 0 % MwSt.)',
      en: 'Switzerland (Non-EU · 0% VAT)',
    },
  },
  {
    code: 'GB',
    zone: 'WORLD',
    isEu: false,
    label: {
      fr: 'Royaume-Uni (Hors UE · TVA 0 %)',
      de: 'Vereinigtes Königreich (Nicht-EU · 0 % MwSt.)',
      en: 'United Kingdom (Non-EU · 0% VAT)',
    },
  },
  {
    code: 'US',
    zone: 'WORLD',
    isEu: false,
    label: {
      fr: 'États-Unis (Hors UE · TVA 0 %)',
      de: 'USA (Nicht-EU · 0 % MwSt.)',
      en: 'United States (Non-EU · 0% VAT)',
    },
  },
  {
    code: 'WORLD',
    zone: 'WORLD',
    isEu: false,
    label: {
      fr: 'Monde / Autre pays hors UE (TVA 0 %)',
      de: 'Weltweit / Außerhalb der EU (0 % MwSt.)',
      en: 'Rest of World (Non-EU · 0% VAT)',
    },
  },
];

export const FREE_SHIPPING_THRESHOLD_EUR =
  DEFAULT_STORE_SETTINGS.logistics.freeShippingThresholdEur;

export interface CategoryShippingDetail {
  quadricycles: number;
  ebikes: number;
  scooters: number;
  electric_scooters: number;
  evolutive: number;
  accessories: number;
  accessoriesFreeViaVehicle: boolean;
  registrationFeeEur: number;
  bulkySurchargeEur: number;
  shippingTotalEur: number;
}

export interface CheckoutTotals {
  totalWeightKg: number;
  hasBulkyItems: boolean;
  bulkySurchargeEur: number;
  itemsExclVatEur: number;
  vatRate: number;
  vatAmountEur: number;
  itemsInclVatEur: number;
  discountEur: number;
  deliveryFeeEur: number;
  registrationFeeEur: number;
  shippingBreakdown: CategoryShippingDetail;
  isFreeShippingThresholdMet: boolean;
  isCourierEligible: boolean;
  courierZoneLabel: LocalizedText;
  grandTotalEur: number;
  dueNowEur: number;
  balanceOnDeliveryEur: number;
  depositPercent: number;
}

export function isCartItemBulky(item: CartItem): boolean {
  return Boolean(
    item.product.isBulky ||
      item.product.weightKg >= 15 ||
      item.product.category === 'quadricycles' ||
      item.product.category === 'ebikes' ||
      item.product.category === 'electric_scooters'
  );
}

export function evaluateLocalCourier(
  countryCode: string,
  postalCode: string,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): { eligible: boolean; feeEur: number; zoneLabel: LocalizedText } {
  const clean = postalCode.trim().replace(/\s+/g, '');
  const hqPostalMatch = (settings.legal.hqAddress || '').match(/\b(\d{5})\b/);
  const hqPostal = hqPostalMatch ? hqPostalMatch[1] : '67600';
  const hqDept = hqPostal.slice(0, 2);
  const hqPrefix3 = hqPostal.slice(0, 3);
  const hqCityMatch = (settings.legal.hqAddress || '').match(/\b\d{5}\s+([^,()]+)/);
  const hqCityRaw = hqCityMatch?.[1]?.trim() || 'Sélestat';
  const hqCity =
    hqCityRaw.toLowerCase() === 'selestat'
      ? 'Sélestat'
      : hqCityRaw.toLowerCase().replace(/(^|[\s-])([a-zà-ÿ])/g, (_m, s: string, c: string) => `${s}${c.toUpperCase()}`);

  const neighboringDepts: Record<string, string[]> = {
    '67': ['68', '88', '54', '57', '90'],
    '68': ['67', '88', '90', '25', '70'],
    '69': ['01', '38', '42'],
  };
  const regionalDepts = neighboringDepts[hqDept] || [];
  const allowedText = [hqDept, ...regionalDepts].join(', ');

  if (countryCode !== 'FR') {
    return {
      eligible: false,
      feeEur: 0,
      zoneLabel: {
        fr: `Disponible uniquement autour de ${hqCity} (dép. ${allowedText})`,
        de: `Nur im Raum ${hqCity} verfügbar (PLZ ${allowedText})`,
        en: `Available around ${hqCity} only (depts ${allowedText})`,
      },
    };
  }

  if (!/^\d{5}$/.test(clean)) {
    return {
      eligible: false,
      feeEur: 0,
      zoneLabel: {
        fr: `Saisissez un code postal français à 5 chiffres (ex: ${hqPostal})`,
        de: `Bitte 5-stellige französische PLZ eingeben (z. B. ${hqPostal})`,
        en: `Enter a 5-digit French postal code (e.g. ${hqPostal})`,
      },
    };
  }

  const dept = clean.slice(0, 2);
  const isMetro =
    hqDept === '69'
      ? ['690', '691', '692', '693', '695', '696'].some((p) => clean.startsWith(p))
      : clean.startsWith(hqPrefix3) || (hqDept === '67' && clean.startsWith('670'));

  if (isMetro) {
    return {
      eligible: true,
      feeEur: settings.logistics.courierRates.metroLyon,
      zoneLabel: {
        fr: `Coursier ${hqCity} & Agglomération (${clean})`,
        de: `Kurier ${hqCity} & Umgebung (${clean})`,
        en: `${hqCity} Metro Courier (${clean})`,
      },
    };
  }
  if (dept === hqDept) {
    return {
      eligible: true,
      feeEur: settings.logistics.courierRates.rhone,
      zoneLabel: {
        fr: `Coursier Département ${hqDept} (${clean})`,
        de: `Kurier Département ${hqDept} (${clean})`,
        en: `Department ${hqDept} Courier (${clean})`,
      },
    };
  }
  if (regionalDepts.includes(dept)) {
    return {
      eligible: true,
      feeEur: settings.logistics.courierRates.rhoneAlpes,
      zoneLabel: {
        fr: `Coursier Régional (${clean})`,
        de: `Regionalkurier (${clean})`,
        en: `Regional Courier (${clean})`,
      },
    };
  }

  return {
    eligible: false,
    feeEur: 0,
    zoneLabel: {
      fr: `Code postal ${clean} hors zone coursier (choisissez l’expédition nationale)`,
      de: `PLZ ${clean} außerhalb des Kuriergebiets (bitte Versand wählen)`,
      en: `Postal code ${clean} outside local courier zone (select national shipping)`,
    },
  };
}

export function calculateWeightShippingFeeEur(
  zone: ShippingZone,
  totalWeightKg: number,
  itemsInclVatEur: number,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): number {
  const threshold = settings.logistics.freeShippingThresholdEur;
  if (itemsInclVatEur >= threshold || itemsInclVatEur === 0) {
    return 0;
  }

  const tier = settings.logistics.weightTiers[zone];
  if (totalWeightKg < 30) return tier.under30;
  if (totalWeightKg <= 60) return tier.between30And60;
  return tier.over60;
}

export function calculateCategoryShipping(
  items: CartItem[],
  vatMultiplier: number = 1.2
): CategoryShippingDetail {
  const subtotals: Record<string, number> = {
    quadricycles: 0,
    ebikes: 0,
    scooters: 0,
    electric_scooters: 0,
    evolutive: 0,
    accessories: 0,
  };
  const quantities: Record<string, number> = {
    quadricycles: 0,
    ebikes: 0,
    scooters: 0,
    electric_scooters: 0,
    evolutive: 0,
    accessories: 0,
  };

  for (const item of items) {
    const color = item.product.colorOptions.find((c) => c.id === item.colorId);
    const battery = item.product.batteryOptions.find(
      (b) => b.id === item.batteryId
    );
    const baseTtc =
      item.product.priceEur +
      (color?.priceDeltaEur ?? 0) +
      (battery?.priceDeltaEur ?? 0);
    const lineVatIncluded = (baseTtc / 1.2) * vatMultiplier * item.quantity;
    const cat = item.product.category;
    subtotals[cat] = (subtotals[cat] || 0) + lineVatIncluded;
    quantities[cat] = (quantities[cat] || 0) + item.quantity;
  }

  const hasVehicle =
    quantities.quadricycles > 0 ||
    quantities.ebikes > 0 ||
    quantities.scooters > 0 ||
    quantities.electric_scooters > 0 ||
    quantities.evolutive > 0;

  // Mandatory registration & road-prep fee for L6e quadricycles (150€ once per quadricycle order or per vehicle)
  const registrationFeeEur = quantities.quadricycles > 0 ? 150 : 0;

  // Quadricycles: 350€, free >= 10,000€
  const quadricycles =
    quantities.quadricycles > 0 && subtotals.quadricycles < 10000 ? 350 : 0;

  // E-Bikes: 49€ per unit, free >= 1,500€
  const ebikes =
    quantities.ebikes > 0 && subtotals.ebikes < 1500
      ? 49 * quantities.ebikes
      : 0;

  // Kick Scooters: 19€ per unit, free >= 500€
  const scooters =
    quantities.scooters > 0 && subtotals.scooters < 500
      ? 19 * quantities.scooters
      : 0;

  // Electric Mopeds (50cc / 125cc): 129€ per unit, free >= 2,500€
  const electric_scooters =
    quantities.electric_scooters > 0 && subtotals.electric_scooters < 2500
      ? 129 * quantities.electric_scooters
      : 0;

  // Evolutive: 8.90€ flat, free >= 150€
  const evolutive =
    quantities.evolutive > 0 && subtotals.evolutive < 150 ? 8.9 : 0;

  // Accessories: 0€ if bought with ANY vehicle; else 4.90€, free >= 50€
  const accessoriesFreeViaVehicle = hasVehicle && quantities.accessories > 0;
  const accessories =
    quantities.accessories > 0 &&
    !hasVehicle &&
    subtotals.accessories < 50
      ? 4.9
      : 0;

  const shippingTotalEur =
    Math.round(
      (quadricycles + ebikes + scooters + electric_scooters + evolutive + accessories) *
        100
    ) / 100;

  return {
    quadricycles,
    ebikes,
    scooters,
    electric_scooters,
    evolutive,
    accessories,
    accessoriesFreeViaVehicle,
    registrationFeeEur,
    bulkySurchargeEur: 0,
    shippingTotalEur,
  };
}

export function resolveCountryVatRatePercent(
  countryCode: string,
  isEu: boolean,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS
): number {
  if (!isEu) return Number(settings.logistics.vatRateNonEu ?? 0);
  const code = countryCode.toUpperCase();
  if (code === 'DE') return 19;
  if (code === 'FR') return Number(settings.logistics.vatRateEu || 20);
  if (code === 'AT') return 20;
  if (code === 'LU') return 17;
  if (code === 'BE' || code === 'ES' || code === 'NL') return 21;
  if (code === 'IT') return 22;
  return Number(settings.logistics.vatRateEu || 20);
}

export function calculateCheckoutTotals(
  items: CartItem[],
  countryCode: string,
  postalCode: string,
  deliveryMode: DeliveryMode,
  paymentPlan: PaymentPlan,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS,
  promoDiscountPercent: number = 0
): CheckoutTotals {
  const country =
    COUNTRIES.find((c) => c.code === countryCode) ?? COUNTRIES[0];

  let totalWeightKg = 0;
  let itemsExclVatEur = 0;

  for (const item of items) {
    const color = item.product.colorOptions.find((c) => c.id === item.colorId);
    const battery = item.product.batteryOptions.find(
      (b) => b.id === item.batteryId
    );
    const baseProdVatRatio =
      1 + ((item.product.vatRatePercent ?? settings.logistics.vatRateEu) || 20) / 100;
    const unitTtc =
      item.product.priceEur +
      (color?.priceDeltaEur ?? 0) +
      (battery?.priceDeltaEur ?? 0);
    const unitHt =
      typeof item.product.priceHtEur === 'number' &&
      item.product.priceHtEur > 0 &&
      (color?.priceDeltaEur ?? 0) === 0 &&
      (battery?.priceDeltaEur ?? 0) === 0
        ? item.product.priceHtEur
        : unitTtc / baseProdVatRatio;
    itemsExclVatEur += unitHt * item.quantity;
    totalWeightKg += item.product.weightKg * item.quantity;
  }

  totalWeightKg = Math.round(totalWeightKg * 100) / 100;
  const hasBulkyItems = items.some(isCartItemBulky);
  const configuredBulky = Math.max(
    0,
    Number(settings.logistics.bulkySurchargeEur ?? 0)
  );
  const bulkySurchargeEur =
    deliveryMode === 'pickup' || !hasBulkyItems ? 0 : configuredBulky;

  const vatPercent = resolveCountryVatRatePercent(country.code, country.isEu, settings);
  const vatRate = vatPercent / 100;
  const vatAmountEur = itemsExclVatEur * vatRate;
  const itemsInclVatEur = itemsExclVatEur + vatAmountEur;

  const cleanDiscountPct = Math.min(80, Math.max(0, Number(promoDiscountPercent) || 0));
  const discountEur =
    cleanDiscountPct > 0
      ? Math.round(itemsInclVatEur * (cleanDiscountPct / 100) * 100) / 100
      : 0;

  const shippingBreakdown = {
    ...calculateCategoryShipping(items, 1 + vatRate),
    bulkySurchargeEur,
  };
  const registrationFeeEur = shippingBreakdown.registrationFeeEur;

  const courierCheck = evaluateLocalCourier(country.code, postalCode, settings);

  let deliveryFeeEur = 0;
  if (deliveryMode === 'pickup') {
    deliveryFeeEur = 0;
  } else if (deliveryMode === 'local_courier') {
    const canDropToZero = shippingBreakdown.shippingTotalEur === 0;
    deliveryFeeEur =
      courierCheck.eligible && !canDropToZero ? courierCheck.feeEur : 0;
  } else {
    deliveryFeeEur = shippingBreakdown.shippingTotalEur;
  }

  const isFreeShippingThresholdMet =
    items.length > 0 && deliveryFeeEur === 0;

  const grandTotalEur = Math.max(
    0,
    itemsInclVatEur -
      discountEur +
      registrationFeeEur +
      bulkySurchargeEur +
      deliveryFeeEur
  );
  const depositPercent = Math.min(
    90,
    Math.max(5, settings.payments.depositPercent || 30)
  );
  const dueNowEur =
    paymentPlan === 'deposit30'
      ? grandTotalEur * (depositPercent / 100)
      : grandTotalEur;
  const balanceOnDeliveryEur = grandTotalEur - dueNowEur;

  return {
    totalWeightKg,
    hasBulkyItems,
    bulkySurchargeEur,
    itemsExclVatEur,
    vatRate,
    vatAmountEur,
    itemsInclVatEur,
    discountEur,
    deliveryFeeEur,
    registrationFeeEur,
    shippingBreakdown,
    isFreeShippingThresholdMet,
    isCourierEligible: courierCheck.eligible,
    courierZoneLabel: courierCheck.zoneLabel,
    grandTotalEur,
    dueNowEur,
    balanceOnDeliveryEur,
    depositPercent,
  };
}
