import type { CartItem, Language, Product } from '../types/store';

export type EcoBonusProfile =
  | 'rfr_low' // Revenu fiscal de référence <= 7 100 €
  | 'rfr_mid' // RFR <= 15 400 €
  | 'rfr_standard' // RFR > 15 400 €
  | 'pro'; // Professionnel / Entreprise

export interface EcoBonusBreakdown {
  vehicleBonusEur: number;
  conversionBonusEur: number;
  totalBonusEur: number;
  grossTotalEur: number;
  netEstimatedEur: number;
  eligibleItemsCount: number;
  profileLabel: string;
}

export const ECO_PROFILE_OPTIONS: {
  id: EcoBonusProfile;
  label: Record<Language, string>;
}[] = [
  {
    id: 'rfr_low',
    label: {
      fr: 'Particulier · RFR ≤ 7 100 € / part (Taux majoré)',
      de: 'Privat · Einkommen ≤ 7.100 € (Erhöhte Förderung)',
      en: 'Individual · Tax income ≤ €7,100 (Enhanced tier)',
    },
  },
  {
    id: 'rfr_mid',
    label: {
      fr: 'Particulier · RFR ≤ 15 400 € / part',
      de: 'Privat · Einkommen ≤ 15.400 €',
      en: 'Individual · Tax income ≤ €15,400',
    },
  },
  {
    id: 'pro',
    label: {
      fr: 'Professionnel / Entreprise / Flotte utilitaire',
      de: 'Gewerbe / Flotte / Unternehmen',
      en: 'Business / Fleet / Self-employed',
    },
  },
  {
    id: 'rfr_standard',
    label: {
      fr: 'Particulier · RFR > 15 400 € (Hors bonus VAE standard)',
      de: 'Privat · Einkommen > 15.400 €',
      en: 'Individual · Tax income > €15,400',
    },
  },
];

function isCargoBike(product: Product): boolean {
  return (
    product.sku.toLowerCase().includes('c5') ||
    product.name.fr.toLowerCase().includes('cargo')
  );
}

export function estimateProductMaxBonusEur(
  product: Product,
  profile: EcoBonusProfile = 'rfr_low'
): number {
  if (product.category === 'accessories') return 0;

  if (product.category === 'quadricycles') {
    if (profile === 'rfr_low' || profile === 'rfr_mid' || profile === 'pro') {
      return 900;
    }
    return 450;
  }

  if (product.category === 'electric_scooters') {
    const is125 = /125cc|l3e|[3-9]\s*kw/i.test(
      `${product.subCategory || ''} ${product.name.fr} ${product.highlights?.power?.fr || ''}`
    );
    if (profile === 'rfr_low' || profile === 'rfr_mid' || profile === 'pro') {
      return is125 ? 900 : 400;
    }
    return is125 ? 450 : 100;
  }

  // e-bikes
  const cargo = isCargoBike(product);
  if (profile === 'rfr_low') {
    return cargo
      ? Math.min(2000, Math.round(product.priceEur * 0.4))
      : Math.min(400, Math.round(product.priceEur * 0.4));
  }
  if (profile === 'rfr_mid') {
    return cargo
      ? Math.min(1000, Math.round(product.priceEur * 0.4))
      : Math.min(300, Math.round(product.priceEur * 0.4));
  }
  if (profile === 'pro') {
    return cargo ? 1000 : 0;
  }
  return 0;
}

export function calculateCartEcoBonus(
  items: CartItem[],
  grossTotalEur: number,
  profile: EcoBonusProfile,
  includeConversionBonus: boolean,
  language: Language
): EcoBonusBreakdown {
  let vehicleBonusEur = 0;
  let eligibleItemsCount = 0;

  for (const item of items) {
    const unitBonus = estimateProductMaxBonusEur(item.product, profile);
    if (unitBonus > 0) {
      vehicleBonusEur += unitBonus * item.quantity;
      eligibleItemsCount += item.quantity;
    }
  }

  const hasQuad = items.some((i) => i.product.category === 'quadricycles');
  const hasElectricScooter = items.some(
    (i) => i.product.category === 'electric_scooters'
  );
  const hasBike = items.some((i) => i.product.category === 'ebikes');

  let conversionBonusEur = 0;
  if (includeConversionBonus && eligibleItemsCount > 0) {
    if (hasQuad || hasElectricScooter) {
      conversionBonusEur = profile === 'rfr_low' ? 1100 : 600;
    } else if (hasBike) {
      conversionBonusEur = profile === 'rfr_low' ? 1500 : 500;
    }
  }

  const totalBonusEur = Math.min(
    Math.round(grossTotalEur * 0.8),
    vehicleBonusEur + conversionBonusEur
  );
  const netEstimatedEur = Math.max(0, grossTotalEur - totalBonusEur);

  const profileObj =
    ECO_PROFILE_OPTIONS.find((p) => p.id === profile) ?? ECO_PROFILE_OPTIONS[0];

  return {
    vehicleBonusEur,
    conversionBonusEur,
    totalBonusEur,
    grossTotalEur,
    netEstimatedEur,
    eligibleItemsCount,
    profileLabel: profileObj.label[language],
  };
}
