import type { Language, Product, ProductCategory } from '../types/store';

export type EditorialCategoryId =
  | 'ebike_urban'
  | 'ebike_allroad'
  | 'ebike_cargo'
  | 'escooter_50'
  | 'escooter_125'
  | 'emoto'
  | 'kick_scooter'
  | 'quad_l6e'
  | 'quad_l7e'
  | 'battery_pack'
  | 'fast_charger'
  | 'safety_gear'
  | 'accessories_parts';

export type CatalogCategorySelection =
  | 'all'
  | ProductCategory
  | EditorialCategoryId;

export interface EditorialCategoryDef {
  id: EditorialCategoryId;
  parentCategory: ProductCategory;
  homologationHint: string;
  label: { fr: string; de: string; en: string };
}

/**
 * Ordered 13-category European e-mobility taxonomy.
 * Order is strictly preserved in catalog tabs, dropdowns, URL filters, and admin reclassification.
 */
export const EDITORIAL_TAXONOMY: readonly EditorialCategoryDef[] = [
  {
    id: 'ebike_urban',
    parentCategory: 'ebikes',
    homologationHint: 'EN 15194 · 25 km/h',
    label: {
      fr: 'Vélo urbain',
      de: 'City-E-Bike',
      en: 'Urban E-Bike',
    },
  },
  {
    id: 'ebike_allroad',
    parentCategory: 'ebikes',
    homologationHint: 'EN 15194 · 25 km/h',
    label: {
      fr: 'Vélo tout-terrain',
      de: 'Trekking- & Allroad-E-Bike',
      en: 'All-Terrain E-Bike',
    },
  },
  {
    id: 'ebike_cargo',
    parentCategory: 'ebikes',
    homologationHint: 'EN 15194 · Cargo',
    label: {
      fr: 'Vélo cargo',
      de: 'Cargo-E-Bike',
      en: 'Cargo E-Bike',
    },
  },
  {
    id: 'escooter_50',
    parentCategory: 'electric_scooters',
    homologationHint: 'AM / L1e · 45 km/h',
    label: {
      fr: 'Scooter équivalent 50 cm³ (AM / L1e)',
      de: 'E-Roller 50 cm³ (AM / L1e)',
      en: '50cc Equiv. E-Scooter (AM / L1e)',
    },
  },
  {
    id: 'escooter_125',
    parentCategory: 'electric_scooters',
    homologationHint: 'A1 / L3e · 95 km/h',
    label: {
      fr: 'Scooter équivalent 125 cm³ (A1 / L3e)',
      de: 'E-Roller 125 cm³ (A1 / L3e)',
      en: '125cc Equiv. E-Scooter (A1 / L3e)',
    },
  },
  {
    id: 'emoto',
    parentCategory: 'electric_scooters',
    homologationHint: 'A1 / A2 · L3e',
    label: {
      fr: 'Moto électrique',
      de: 'Elektro-Motorrad',
      en: 'Electric Motorcycle',
    },
  },
  {
    id: 'kick_scooter',
    parentCategory: 'scooters',
    homologationHint: 'EN 17128 · 25 km/h',
    label: {
      fr: 'Trottinette homologuée',
      de: 'Straßenzugelassener E-Tretroller',
      en: 'Homologated Kick Scooter',
    },
  },
  {
    id: 'quad_l6e',
    parentCategory: 'quadricycles',
    homologationHint: 'L6e · 45 km/h',
    label: {
      fr: 'Quadricycle léger (L6e)',
      de: 'Leichtmobil L6e (45 km/h)',
      en: 'Light Quadricycle (L6e)',
    },
  },
  {
    id: 'quad_l7e',
    parentCategory: 'quadricycles',
    homologationHint: 'L7e · 80 km/h',
    label: {
      fr: 'Quadricycle lourd (L7e)',
      de: 'Schwermobil L7e (80 km/h)',
      en: 'Heavy Quadricycle (L7e)',
    },
  },
  {
    id: 'battery_pack',
    parentCategory: 'accessories',
    homologationHint: 'UN38.3 · UE 2023/1542',
    label: {
      fr: 'Batteries additionnelles',
      de: 'Zusatzakkus',
      en: 'Additional Batteries',
    },
  },
  {
    id: 'fast_charger',
    parentCategory: 'accessories',
    homologationHint: 'IEC 61851-1 · CE',
    label: {
      fr: 'Chargeur rapide',
      de: 'Schnellladegerät',
      en: 'Fast Charger',
    },
  },
  {
    id: 'safety_gear',
    parentCategory: 'accessories',
    homologationHint: 'EN 1078 · SRA · StVZO',
    label: {
      fr: 'Équipements de sécurité',
      de: 'Sicherheitsausrüstung',
      en: 'Safety Gear',
    },
  },
  {
    id: 'accessories_parts',
    parentCategory: 'accessories',
    homologationHint: 'CE · ISO 4210',
    label: {
      fr: 'Accessoires et pièces détachées',
      de: 'Zubehör & Ersatzteile',
      en: 'Accessories & Spare Parts',
    },
  },
] as const;

export const EDITORIAL_CATEGORY_IDS = new Set<string>(
  EDITORIAL_TAXONOMY.map((c) => c.id)
);

export const LEGACY_PRODUCT_CATEGORY_IDS = new Set<string>([
  'ebikes',
  'quadricycles',
  'scooters',
  'electric_scooters',
  'evolutive',
  'accessories',
]);

/**
 * Default deterministic mapping for the 22 existing store products without altering IDs or SKUs.
 * Manual reclassification via AdminPage sets `product.subCategory` to the chosen `EditorialCategoryId`,
 * which always takes precedence over this default map.
 */
const DEFAULT_SKU_TO_TAXONOMY: Record<string, EditorialCategoryId> = {
  // E-Bikes
  'CEC-EB-S7': 'ebike_urban',
  'CEC-EB-X9': 'ebike_allroad',
  'CEC-EB-C4': 'ebike_cargo',
  // Electric Scooters
  'CEC-EM-50L1': 'escooter_50',
  'CEC-EM-125L3': 'escooter_125',
  // Homologated Kick Scooters
  'CEC-SC-S3': 'kick_scooter',
  'CEC-SC-GT10': 'kick_scooter',
  // Light Quadricycles (L6e)
  'CEC-L6E-E2': 'quad_l6e',
  'CEC-L6E-GT4': 'quad_l6e',
  'CEC-L6E-U1': 'quad_l6e',
  // Batteries & Fast Chargers
  'CEC-AC-BAT48': 'battery_pack',
  'CEC-AC-WB37': 'fast_charger',
  // Safety Gear
  'CEC-AC-SEC1': 'safety_gear',
  'CEC-AC-ULOCK': 'safety_gear',
  'CEC-AC-LUX12': 'safety_gear',
  // Accessories & Spare Parts (incl. evolutive items)
  'CEC-AC-BAG25': 'accessories_parts',
  'CEC-AC-TOOL8': 'accessories_parts',
  'CEC-AC-UPG48': 'accessories_parts',
  'CEC-AC-GPS5': 'accessories_parts',
  'CEC-AC-SPT3': 'accessories_parts',
  'CEC-EV-6IN1': 'accessories_parts',
  'CEC-EV-4IN1': 'accessories_parts',
};

export function isEditorialCategoryId(value: string): value is EditorialCategoryId {
  return EDITORIAL_CATEGORY_IDS.has(value);
}

export function isLegacyProductCategory(value: string): value is ProductCategory {
  return LEGACY_PRODUCT_CATEGORY_IDS.has(value);
}

export function getEditorialCategoryDef(
  id: EditorialCategoryId
): EditorialCategoryDef {
  return (
    EDITORIAL_TAXONOMY.find((c) => c.id === id) ??
    EDITORIAL_TAXONOMY[EDITORIAL_TAXONOMY.length - 1]
  );
}

export function getEditorialCategoryLabel(
  id: EditorialCategoryId,
  language: Language
): string {
  return getEditorialCategoryDef(id).label[language];
}

export function getParentCategoryForEditorial(
  id: EditorialCategoryId
): ProductCategory {
  return getEditorialCategoryDef(id).parentCategory;
}

export function resolveProductEditorialCategory(
  product: Product
): EditorialCategoryId {
  // 1. Explicit reclassification saved via AdminPage in product.subCategory
  const rawSub = (product.subCategory || '').trim();
  if (rawSub && isEditorialCategoryId(rawSub)) {
    return rawSub;
  }
  if (rawSub) {
    const subLower = rawSub.toLowerCase();
    const byLabel = EDITORIAL_TAXONOMY.find(
      (c) =>
        c.label.fr.toLowerCase() === subLower ||
        c.label.de.toLowerCase() === subLower ||
        c.label.en.toLowerCase() === subLower
    );
    if (byLabel) return byLabel.id;
  }

  // 2. Deterministic default map for existing SKUs
  const skuKey = (product.sku || '').trim().toUpperCase();
  if (skuKey && DEFAULT_SKU_TO_TAXONOMY[skuKey]) {
    return DEFAULT_SKU_TO_TAXONOMY[skuKey];
  }

  // 3. Heuristic fallback for newly created/imported products
  const homLower = (product.homologation?.fr || '').toLowerCase();
  const nameLower = `${product.name?.fr || ''} ${product.subtitle?.fr || ''}`.toLowerCase();

  if (product.category === 'quadricycles') {
    if (homLower.includes('l7e') || nameLower.includes('l7e')) return 'quad_l7e';
    return 'quad_l6e';
  }
  if (product.category === 'electric_scooters') {
    if (nameLower.includes('moto') || homLower.includes('moto')) return 'emoto';
    if (homLower.includes('l3e') || homLower.includes('125') || nameLower.includes('125')) {
      return 'escooter_125';
    }
    return 'escooter_50';
  }
  if (product.category === 'scooters') {
    return 'kick_scooter';
  }
  if (product.category === 'ebikes') {
    if (nameLower.includes('cargo') || nameLower.includes('biporteur')) return 'ebike_cargo';
    if (
      nameLower.includes('tout-terrain') ||
      nameLower.includes('tout-chemin') ||
      nameLower.includes('vtt') ||
      nameLower.includes('trek')
    ) {
      return 'ebike_allroad';
    }
    return 'ebike_urban';
  }
  if (product.category === 'accessories') {
    if (
      nameLower.includes('borne') ||
      nameLower.includes('wallbox') ||
      (nameLower.includes('chargeur') && !nameLower.includes('batterie'))
    ) {
      return 'fast_charger';
    }
    if (nameLower.includes('batterie')) return 'battery_pack';
    if (
      nameLower.includes('casque') ||
      nameLower.includes('antivol') ||
      nameLower.includes('u-lock') ||
      nameLower.includes('éclairage') ||
      nameLower.includes('securit') ||
      nameLower.includes('sécurité')
    ) {
      return 'safety_gear';
    }
    return 'accessories_parts';
  }
  return 'accessories_parts';
}

export function productMatchesCatalogSelection(
  product: Product,
  selection: CatalogCategorySelection
): boolean {
  if (selection === 'all') return true;
  if (isEditorialCategoryId(selection)) {
    return resolveProductEditorialCategory(product) === selection;
  }
  return (
    product.category === selection ||
    (product.extraCategories || []).includes(selection)
  );
}

export function countProductsByEditorialCategory(
  products: Product[]
): Record<EditorialCategoryId, number> {
  const counts: Record<EditorialCategoryId, number> = {
    ebike_urban: 0,
    ebike_allroad: 0,
    ebike_cargo: 0,
    escooter_50: 0,
    escooter_125: 0,
    emoto: 0,
    kick_scooter: 0,
    quad_l6e: 0,
    quad_l7e: 0,
    battery_pack: 0,
    fast_charger: 0,
    safety_gear: 0,
    accessories_parts: 0,
  };
  for (const product of products) {
    const id = resolveProductEditorialCategory(product);
    counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}
