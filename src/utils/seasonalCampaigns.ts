import type { Product, SeasonalCampaign } from '../types/store';

export interface SeasonalPeriodPreset {
  seasonType: string;
  label: string;
  title: string;
  subtitle: string;
  badgeText: string;
  promoCode: string;
  discountPercent: number;
  bannerGradientFrom: string;
  bannerGradientTo: string;
  endDateIso: string;
}

export function detectSeasonalPeriodPreset(now: Date = new Date()): SeasonalPeriodPreset {
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-11

  if (month === 11) {
    return {
      seasonType: 'noel',
      label: 'Fêtes de Fin d’Année & Noël',
      title: 'Offres Spéciales Noël & Fin d’Année',
      subtitle:
        'Profitez de remises exclusives sur la mobilité électrique avec livraison prioritaire avant les fêtes.',
      badgeText: 'SPÉCIAL NOËL',
      promoCode: 'NOEL15',
      discountPercent: 15,
      bannerGradientFrom: '#064e3b',
      bannerGradientTo: '#047857',
      endDateIso: new Date(year, 11, 31, 23, 59, 59).toISOString(),
    };
  }

  if (month === 0 || month === 1) {
    const endYear = year;
    return {
      seasonType: 'soldes_hiver',
      label: "Soldes d'Hiver",
      title: "Soldes d'Hiver — Mobilité Électrique",
      subtitle:
        'Jusqu’à -15 % supplémentaires sur une sélection de vélos électriques, trottinettes et quadricycles en stock.',
      badgeText: "SOLDES D'HIVER",
      promoCode: 'HIVER15',
      discountPercent: 15,
      bannerGradientFrom: '#064e3b',
      bannerGradientTo: '#0f766e',
      endDateIso: new Date(endYear, 1, 28, 23, 59, 59).toISOString(),
    };
  }

  if (month === 2 || month === 3) {
    return {
      seasonType: 'printemps_velo',
      label: 'Printemps du Vélo',
      title: 'Printemps du Vélo — Équipez-vous pour la saison',
      subtitle:
        'Remise immédiate de -10 % sur les vélos électriques, draisiennes évolutives et packs sécurité.',
      badgeText: 'PRINTEMPS DU VÉLO',
      promoCode: 'PRINTEMPS10',
      discountPercent: 10,
      bannerGradientFrom: '#003314',
      bannerGradientTo: '#059669',
      endDateIso: new Date(year, 3, 30, 23, 59, 59).toISOString(),
    };
  }

  if (month === 4 || month === 5) {
    return {
      seasonType: 'mobilite_ete',
      label: 'Cap sur la Mobilité',
      title: 'Offres Grands Trajets & Soleil',
      subtitle:
        'Préparez vos déplacements estivaux avec nos modèles grande autonomie homologués CE.',
      badgeText: 'ÉDITION SOLEIL',
      promoCode: 'SOLEIL10',
      discountPercent: 10,
      bannerGradientFrom: '#064e3b',
      bannerGradientTo: '#15803d',
      endDateIso: new Date(year, 5, 30, 23, 59, 59).toISOString(),
    };
  }

  if (month === 6 || month === 7) {
    return {
      seasonType: 'soldes_ete',
      label: "Soldes d'Été",
      title: "Soldes d'Été — Offres Spéciales Mobilité",
      subtitle:
        'Profitez de nos tarifs estivaux sur une sélection de véhicules électriques et d’accessoires.',
      badgeText: "SOLDES D'ÉTÉ",
      promoCode: 'ETE15',
      discountPercent: 15,
      bannerGradientFrom: '#065f46',
      bannerGradientTo: '#047857',
      endDateIso: new Date(year, 7, 31, 23, 59, 59).toISOString(),
    };
  }

  if (month === 8 || month === 9) {
    return {
      seasonType: 'rentree',
      label: 'Rentrée Mobilité',
      title: 'Rentrée Mobilité — Trajets Urbains Sans Permis',
      subtitle:
        'Remise immédiate sur nos vélos de ville, trottinettes urbaines et quadricycles L6e.',
      badgeText: 'OFFRE RENTRÉE',
      promoCode: 'RENTREE10',
      discountPercent: 10,
      bannerGradientFrom: '#003314',
      bannerGradientTo: '#0f766e',
      endDateIso: new Date(year, 9, 31, 23, 59, 59).toISOString(),
    };
  }

  // month === 10 (Novembre)
  return {
    seasonType: 'black_friday',
    label: 'Black Friday Mobilité',
    title: 'Black Friday — Remises Exceptionnelles Mobilité',
    subtitle:
      'Jusqu’à -20 % avec le code promo exclusif avant rupture de stock.',
    badgeText: 'BLACK FRIDAY',
    promoCode: 'BLACK20',
    discountPercent: 20,
    bannerGradientFrom: '#052e16',
    bannerGradientTo: '#065f46',
    endDateIso: new Date(year, 10, 30, 23, 59, 59).toISOString(),
  };
}

export function buildDefaultAutoCampaign(
  now: Date = new Date()
): SeasonalCampaign {
  const preset = detectSeasonalPeriodPreset(now);
  return {
    id: `auto-${preset.seasonType}-${now.getFullYear()}`,
    title: preset.title,
    subtitle: preset.subtitle,
    seasonType: preset.seasonType,
    badgeText: preset.badgeText,
    promoCode: preset.promoCode,
    discountPercent: preset.discountPercent,
    bannerImageUrl: '',
    bannerGradientFrom: preset.bannerGradientFrom,
    bannerGradientTo: preset.bannerGradientTo,
    startDate: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
    endDate: preset.endDateIso,
    isActive: true,
    promotedProductIds: [],
  };
}

export function resolveActiveSeasonalCampaign(
  campaigns: SeasonalCampaign[],
  now: Date = new Date()
): SeasonalCampaign | null {
  const nowMs = now.getTime();
  const activeScheduled = campaigns.find((c) => {
    if (!c.isActive) return false;
    const startOk = !c.startDate || new Date(c.startDate).getTime() <= nowMs;
    const endOk = !c.endDate || new Date(c.endDate).getTime() >= nowMs;
    return startOk && endOk;
  });

  if (activeScheduled) return activeScheduled;

  const preset = detectSeasonalPeriodPreset(now);
  const explicitlyDisabled = campaigns.some(
    (c) => c.seasonType === preset.seasonType && !c.isActive
  );
  if (explicitlyDisabled) return null;

  return campaigns.length === 0 ? buildDefaultAutoCampaign(now) : null;
}

export interface PromoValidationResult {
  valid: boolean;
  code: string;
  discountPercent: number;
  label: string;
}

export function validatePromoCode(
  rawCode: string,
  campaigns: SeasonalCampaign[],
  extraCodes?: Array<{ code: string; discountPercent: number; label: string }>
): PromoValidationResult {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, code: '', discountPercent: 0, label: '' };
  }

  const nowMs = Date.now();
  const matchedCampaign = campaigns.find((c) => {
    if (!c.isActive || !c.promoCode) return false;
    if (c.promoCode.trim().toUpperCase() !== normalized) return false;
    const startOk = !c.startDate || new Date(c.startDate).getTime() <= nowMs;
    const endOk = !c.endDate || new Date(c.endDate).getTime() >= nowMs;
    return startOk && endOk;
  });

  if (matchedCampaign) {
    return {
      valid: true,
      code: matchedCampaign.promoCode.trim().toUpperCase(),
      discountPercent: Math.max(1, Math.min(80, Number(matchedCampaign.discountPercent || 0))),
      label: matchedCampaign.badgeText || matchedCampaign.title,
    };
  }

  const autoPreset = detectSeasonalPeriodPreset();
  if (normalized === autoPreset.promoCode) {
    return {
      valid: true,
      code: autoPreset.promoCode,
      discountPercent: autoPreset.discountPercent,
      label: autoPreset.label,
    };
  }

  if (Array.isArray(extraCodes)) {
    const matchedExtra = extraCodes.find(
      (e) => e.code.trim().toUpperCase() === normalized
    );
    if (matchedExtra) {
      return {
        valid: true,
        code: matchedExtra.code.trim().toUpperCase(),
        discountPercent: matchedExtra.discountPercent,
        label: matchedExtra.label,
      };
    }
  }

  return { valid: false, code: normalized, discountPercent: 0, label: '' };
}

export function computeDiscountBadgePercent(
  priceEur: number,
  originalPriceEur?: number
): number {
  if (!originalPriceEur || originalPriceEur <= priceEur || originalPriceEur <= 0) {
    return 0;
  }
  const pct = Math.round(((originalPriceEur - priceEur) / originalPriceEur) * 100);
  return pct > 0 && pct < 95 ? pct : 0;
}

export function getPromotedProductsForCampaign(
  campaign: SeasonalCampaign | null,
  products: Product[]
): Product[] {
  if (!campaign) return [];
  const selectedIds = new Set(campaign.promotedProductIds || []);
  const explicit = products.filter((p) => selectedIds.has(p.id));
  if (explicit.length > 0) return explicit;

  const discounted = products.filter(
    (p) => typeof p.originalPriceEur === 'number' && p.originalPriceEur > p.priceEur
  );
  if (discounted.length > 0) return discounted.slice(0, 8);

  return products.filter((p) => p.inStock).slice(0, 6);
}
