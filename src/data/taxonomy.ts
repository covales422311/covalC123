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

export function resolveEditorialCategoryFromAlias(
  raw: string
): EditorialCategoryId | null {
  const cleaned = (raw || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (!cleaned) return null;

  // Exact ID match
  if (isEditorialCategoryId(cleaned)) return cleaned;

  // Exact label match (FR/DE/EN)
  const byLabel = EDITORIAL_TAXONOMY.find((c) =>
    [c.label.fr, c.label.de, c.label.en].some(
      (lbl) =>
        lbl
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '') === cleaned
    )
  );
  if (byLabel) return byLabel.id;

  // Canonical FR / DE / EN alias rules (order matters: specific before general)
  if (cleaned.includes('l7e') || cleaned.includes('schwermobil') || cleaned.includes('quadricycle lourd') || cleaned.includes('heavy quadricycle')) {
    return 'quad_l7e';
  }
  if (cleaned.includes('l6e') || cleaned.includes('vsp') || cleaned.includes('sans permis') || cleaned.includes('leichtmobil') || cleaned.includes('quadricycle') || cleaned.includes('voiturette') || cleaned.includes('licence-free')) {
    return 'quad_l6e';
  }
  if (cleaned.includes('moto') || cleaned.includes('emoto') || cleaned.includes('e-moto') || cleaned.includes('motorrad')) {
    return 'emoto';
  }
  if (cleaned.includes('125') || cleaned.includes('l3e') || cleaned.includes('maxi-scooter') || cleaned.includes('a1')) {
    return 'escooter_125';
  }
  if (cleaned.includes('50cc') || cleaned.includes('50 cm') || cleaned.includes('l1e') || cleaned.includes('scooter electrique') || cleaned.includes('e-scooter') || cleaned.includes('escooter') || cleaned.includes('e-roller') || cleaned.includes('mobylette') || cleaned.includes('cyclomoteur')) {
    if (cleaned.includes('trottinette') || cleaned.includes('kick') || cleaned.includes('tretroller')) {
      return 'kick_scooter';
    }
    return 'escooter_50';
  }
  if (cleaned.includes('trottinette') || cleaned.includes('kick') || cleaned.includes('tretroller') || cleaned.includes('en 17128') || cleaned.includes('ekfv')) {
    return 'kick_scooter';
  }
  if (cleaned.includes('cargo') || cleaned.includes('biporteur') || cleaned.includes('triporteur') || cleaned.includes('longtail')) {
    return 'ebike_cargo';
  }
  if (cleaned.includes('vtt') || cleaned.includes('vtc') || cleaned.includes('tout-terrain') || cleaned.includes('tout-chemin') || cleaned.includes('allroad') || cleaned.includes('all-terrain') || cleaned.includes('trekking') || cleaned.includes('fatbike') || cleaned.includes('gravel') || cleaned.includes('mountain')) {
    return 'ebike_allroad';
  }
  if (cleaned.includes('velo') || cleaned.includes('ebike') || cleaned.includes('e-bike') || cleaned.includes('vae') || cleaned.includes('city-e-bike') || cleaned.includes('fahrrad') || cleaned.includes('bicycle') || cleaned.includes('pedelec')) {
    return 'ebike_urban';
  }
  if (cleaned.includes('wallbox') || cleaned.includes('chargeur') || cleaned.includes('charger') || cleaned.includes('ladegerat') || cleaned.includes('borne') || cleaned.includes('recharge')) {
    return 'fast_charger';
  }
  if (cleaned.includes('batterie') || cleaned.includes('battery') || cleaned.includes('akku') || cleaned.includes('powerpack') || cleaned.includes('cellule')) {
    return 'battery_pack';
  }
  if (cleaned.includes('casque') || cleaned.includes('helmet') || cleaned.includes('helm') || cleaned.includes('antivol') || cleaned.includes('lock') || cleaned.includes('schloss') || cleaned.includes('securite') || cleaned.includes('sicherheit') || cleaned.includes('safety') || cleaned.includes('eclairage') || cleaned.includes('light') || cleaned.includes('beleuchtung') || cleaned.includes('gilet') || cleaned.includes('gant')) {
    return 'safety_gear';
  }
  if (cleaned.includes('accessoire') || cleaned.includes('accessor') || cleaned.includes('zubehor') || cleaned.includes('piece') || cleaned.includes('spare') || cleaned.includes('ersatzteil') || cleaned.includes('evolutif') || cleaned.includes('evolutive') || cleaned.includes('draisienne') || cleaned.includes('tricycle') || cleaned.includes('trike') || cleaned.includes('kit') || cleaned.includes('sacoche') || cleaned.includes('gps') || cleaned.includes('support') || cleaned.includes('outil') || cleaned.includes('pompe')) {
    return 'accessories_parts';
  }

  return null;
}

export const PARENT_CATEGORY_ORDER: readonly ProductCategory[] = [
  'ebikes',
  'electric_scooters',
  'scooters',
  'quadricycles',
  'accessories',
  'evolutive',
] as const;

export const PARENT_CATEGORY_LABELS: Record<
  ProductCategory,
  { fr: string; de: string; en: string }
> = {
  ebikes: {
    fr: 'Vélos électriques',
    de: 'E-Bikes',
    en: 'Electric Bikes',
  },
  electric_scooters: {
    fr: 'Scooters & motos électriques',
    de: 'E-Roller & E-Motorräder',
    en: 'E-Scooters & E-Motorcycles',
  },
  scooters: {
    fr: 'Trottinettes homologuées',
    de: 'E-Tretroller',
    en: 'Homologated Kick Scooters',
  },
  quadricycles: {
    fr: 'Quadricycles L6e & L7e',
    de: 'Leicht- & Schwermobile',
    en: 'Quadricycles (L6e / L7e)',
  },
  accessories: {
    fr: 'Batteries, charge & accessoires',
    de: 'Akkus, Laden & Zubehör',
    en: 'Batteries, Charging & Gear',
  },
  evolutive: {
    fr: 'Mobilité évolutive',
    de: 'Mitwachsende Mobilität',
    en: 'Evolutive Mobility',
  },
};

export function getParentCategoryLabel(
  category: ProductCategory,
  language: Language
): string {
  return PARENT_CATEGORY_LABELS[category]?.[language] ?? category;
}

export function getEditorialCategoryOrderIndex(id: EditorialCategoryId): number {
  const idx = EDITORIAL_TAXONOMY.findIndex((c) => c.id === id);
  return idx >= 0 ? idx : EDITORIAL_TAXONOMY.length;
}

export function getEditorialCategoryOptions(language: Language): Array<{
  id: EditorialCategoryId;
  parentCategory: ProductCategory;
  label: string;
  homologationHint: string;
}> {
  return EDITORIAL_TAXONOMY.map((def) => ({
    id: def.id,
    parentCategory: def.parentCategory,
    label: def.label[language],
    homologationHint: def.homologationHint,
  }));
}

export function sortProductsByTaxonomy(products: Product[]): Product[] {
  return products
    .map((product, index) => ({
      product,
      index,
      rank: getEditorialCategoryOrderIndex(resolveProductEditorialCategory(product)),
    }))
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.index - b.index))
    .map((entry) => entry.product);
}

export function groupProductsByTaxonomy(
  products: Product[]
): Array<{ categoryId: EditorialCategoryId; items: Product[] }> {
  const buckets = new Map<EditorialCategoryId, Product[]>();
  for (const product of products) {
    const id = resolveProductEditorialCategory(product);
    const list = buckets.get(id);
    if (list) list.push(product);
    else buckets.set(id, [product]);
  }
  const ordered: Array<{ categoryId: EditorialCategoryId; items: Product[] }> = [];
  for (const def of EDITORIAL_TAXONOMY) {
    const items = buckets.get(def.id);
    if (items && items.length > 0) {
      ordered.push({ categoryId: def.id, items });
    }
  }
  return ordered;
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
    const byAlias = resolveEditorialCategoryFromAlias(rawSub);
    if (byAlias) return byAlias;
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
