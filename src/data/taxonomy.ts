import type { Language, Product, ProductCategory } from '../types/store';

export type EditorialCategoryId =
  | 'ebike_urban'
  | 'ebike_allroad'
  | 'ebike_cargo'
  | 'escooter_50'
  | 'escooter_125'
  | 'emoto'
  | 'kick_scooter'
  | 'e_monocycle'
  | 'quad_l6e'
  | 'quad_l7e'
  | 'battery_pack'
  | 'fast_charger'
  | 'safety_gear'
  | 'spare_parts'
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
 * Ordered 15-category European e-mobility taxonomy (covering the full 23-family catalog spectrum).
 * Order is strictly preserved in catalog tabs, dropdowns, URL filters, search, scraper mapping, and admin.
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
    id: 'e_monocycle',
    parentCategory: 'scooters',
    homologationHint: 'EUC · Gyroroue',
    label: {
      fr: 'Monocycle électrique (EUC)',
      de: 'Elektrisches Einrad (EUC)',
      en: 'Electric Unicycle (EUC)',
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
      fr: 'Batteries & BMS',
      de: 'Zusatzakkus & BMS',
      en: 'Batteries & BMS',
    },
  },
  {
    id: 'fast_charger',
    parentCategory: 'accessories',
    homologationHint: 'IEC 61851-1 · CE',
    label: {
      fr: 'Chargeurs & bornes',
      de: 'Ladegeräte & Wallboxen',
      en: 'Chargers & Wallboxes',
    },
  },
  {
    id: 'safety_gear',
    parentCategory: 'accessories',
    homologationHint: 'EN 1078 · SRA · StVZO',
    label: {
      fr: 'Sécurité, éclairage & protection',
      de: 'Sicherheit, Licht & Schutz',
      en: 'Safety, Lighting & Protection',
    },
  },
  {
    id: 'spare_parts',
    parentCategory: 'accessories',
    homologationHint: 'OEM · Moteur, freins, roues',
    label: {
      fr: 'Pièces de rechange (OEM)',
      de: 'Ersatzteile (OEM)',
      en: 'Spare Parts (OEM)',
    },
  },
  {
    id: 'accessories_parts',
    parentCategory: 'accessories',
    homologationHint: 'CE · ISO 4210',
    label: {
      fr: 'Accessoires, confort & entretien',
      de: 'Zubehör, Komfort & Pflege',
      en: 'Accessories, Comfort & Care',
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
  // Spare Parts & Upgrade Kits
  'CEC-AC-UPG48': 'spare_parts',
  // Accessories, Comfort, Maintenance & Evolutive
  'CEC-AC-BAG25': 'accessories_parts',
  'CEC-AC-TOOL8': 'accessories_parts',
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

/**
 * Maps arbitrary FR / DE / EN category strings across the full 23-family electric mobility catalog
 * to canonical EditorialCategoryId values.
 */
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

  // 1. Quadricycles & other vehicles (family 6)
  if (
    cleaned.includes('l7e') ||
    cleaned.includes('schwermobil') ||
    cleaned.includes('quadricycle lourd') ||
    cleaned.includes('heavy quadricycle')
  ) {
    return 'quad_l7e';
  }
  if (
    cleaned.includes('l6e') ||
    cleaned.includes('vsp') ||
    cleaned.includes('sans permis') ||
    cleaned.includes('leichtmobil') ||
    cleaned.includes('quadricycle') ||
    cleaned.includes('voiturette') ||
    cleaned.includes('licence-free') ||
    cleaned.includes('quad electrique') ||
    cleaned.includes('buggy')
  ) {
    return 'quad_l6e';
  }

  // 2. Electric unicycles / EUC (family 3)
  if (
    cleaned.includes('monocycle') ||
    cleaned.includes('gyroroue') ||
    cleaned.includes('unicycle') ||
    cleaned.includes('einrad') ||
    /\beuc\b/.test(cleaned)
  ) {
    return 'e_monocycle';
  }

  // 3. Electric motorcycles (family 4: urbaine, routiere, sportive, enduro, motocross, trial, enfant, pro)
  if (
    cleaned.includes('moto') ||
    cleaned.includes('emoto') ||
    cleaned.includes('e-moto') ||
    cleaned.includes('motorrad') ||
    cleaned.includes('enduro') ||
    cleaned.includes('motocross') ||
    cleaned.includes('trial')
  ) {
    return 'emoto';
  }

  // 4. Electric scooters & mopeds (family 5: 50cc / 125cc)
  if (
    cleaned.includes('125') ||
    cleaned.includes('l3e') ||
    cleaned.includes('maxi-scooter') ||
    /\ba1\b/.test(cleaned)
  ) {
    return 'escooter_125';
  }
  if (
    cleaned.includes('50cc') ||
    cleaned.includes('50 cm') ||
    cleaned.includes('l1e') ||
    cleaned.includes('scooter electrique') ||
    cleaned.includes('e-scooter') ||
    cleaned.includes('escooter') ||
    cleaned.includes('e-roller') ||
    cleaned.includes('mobylette') ||
    cleaned.includes('cyclomoteur') ||
    cleaned.includes('moped')
  ) {
    if (
      cleaned.includes('trottinette') ||
      cleaned.includes('kick') ||
      cleaned.includes('tretroller')
    ) {
      return 'kick_scooter';
    }
    return 'escooter_50';
  }

  // 5. Kick scooters / EDPM (family 2)
  if (
    cleaned.includes('trottinette') ||
    cleaned.includes('kick') ||
    cleaned.includes('tretroller') ||
    cleaned.includes('en 17128') ||
    cleaned.includes('edpm') ||
    cleaned.includes('ekfv')
  ) {
    return 'kick_scooter';
  }

  // 6. Electric bikes (family 1: urbain, VTC, VTT, pliant, cargo, trekking, route, gravel, enfant, PMR)
  if (
    cleaned.includes('cargo') ||
    cleaned.includes('biporteur') ||
    cleaned.includes('triporteur') ||
    cleaned.includes('longtail')
  ) {
    return 'ebike_cargo';
  }
  if (
    cleaned.includes('vtt') ||
    cleaned.includes('vtc') ||
    cleaned.includes('tout-terrain') ||
    cleaned.includes('tout-chemin') ||
    cleaned.includes('allroad') ||
    cleaned.includes('all-terrain') ||
    cleaned.includes('trekking') ||
    cleaned.includes('fatbike') ||
    cleaned.includes('gravel') ||
    cleaned.includes('mountain') ||
    cleaned.includes('randonnee')
  ) {
    return 'ebike_allroad';
  }
  if (
    cleaned.includes('velo') ||
    cleaned.includes('ebike') ||
    cleaned.includes('e-bike') ||
    cleaned.includes('vae') ||
    cleaned.includes('pliant') ||
    cleaned.includes('city-e-bike') ||
    cleaned.includes('fahrrad') ||
    cleaned.includes('bicycle') ||
    cleaned.includes('pedelec') ||
    cleaned.includes('pmr')
  ) {
    return 'ebike_urban';
  }

  // 7. Chargers & wallboxes (family 8)
  if (
    cleaned.includes('wallbox') ||
    cleaned.includes('chargeur') ||
    cleaned.includes('charger') ||
    cleaned.includes('ladegerat') ||
    cleaned.includes('borne') ||
    cleaned.includes('recharge') ||
    cleaned.includes('alimentation')
  ) {
    return 'fast_charger';
  }

  // 8. Batteries & BMS (family 7)
  if (
    cleaned.includes('batterie') ||
    cleaned.includes('battery') ||
    cleaned.includes('akku') ||
    cleaned.includes('bms') ||
    cleaned.includes('powerpack') ||
    cleaned.includes('cellule') ||
    cleaned.includes('lithium')
  ) {
    return 'battery_pack';
  }

  // 9. Safety, lighting, protection & anti-theft (families 17, 19, 21)
  if (
    cleaned.includes('casque') ||
    cleaned.includes('helmet') ||
    cleaned.includes('helm') ||
    cleaned.includes('antivol') ||
    cleaned.includes('lock') ||
    cleaned.includes('schloss') ||
    cleaned.includes('alarme') ||
    cleaned.includes('securite') ||
    cleaned.includes('sicherheit') ||
    cleaned.includes('safety') ||
    cleaned.includes('eclairage') ||
    cleaned.includes('phare') ||
    cleaned.includes('clignotant') ||
    cleaned.includes('light') ||
    cleaned.includes('beleuchtung') ||
    cleaned.includes('gilet') ||
    cleaned.includes('gant') ||
    cleaned.includes('genouillere') ||
    cleaned.includes('protection')
  ) {
    return 'safety_gear';
  }

  // 10. OEM & compatible spare parts (families 9–16, 22: moteurs, électronique, affichage, freins, roues, pneus, transmission, suspension, carrosserie)
  if (
    cleaned.includes('piece') ||
    cleaned.includes('rechange') ||
    cleaned.includes('detachee') ||
    cleaned.includes('spare') ||
    cleaned.includes('ersatzteil') ||
    cleaned.includes('oem') ||
    cleaned.includes('moteur') ||
    cleaned.includes('controleur') ||
    cleaned.includes('controller') ||
    cleaned.includes('display') ||
    cleaned.includes('ecran') ||
    cleaned.includes('lcd') ||
    cleaned.includes('frein') ||
    cleaned.includes('plaquette') ||
    cleaned.includes('disque') ||
    cleaned.includes('pneu') ||
    cleaned.includes('chambre a air') ||
    cleaned.includes('roue') ||
    cleaned.includes('jante') ||
    cleaned.includes('chaine') ||
    cleaned.includes('derailleur') ||
    cleaned.includes('transmission') ||
    cleaned.includes('courroie') ||
    cleaned.includes('amortisseur') ||
    cleaned.includes('fourche') ||
    cleaned.includes('suspension') ||
    cleaned.includes('garde-boue') ||
    cleaned.includes('carrosserie') ||
    cleaned.includes('carenage') ||
    cleaned.includes('faisceau') ||
    cleaned.includes('connecteur')
  ) {
    return 'spare_parts';
  }

  // 11. Comfort accessories, maintenance, tools, services (families 18, 20, 23)
  if (
    cleaned.includes('accessoire') ||
    cleaned.includes('accessor') ||
    cleaned.includes('zubehor') ||
    cleaned.includes('evolutif') ||
    cleaned.includes('evolutive') ||
    cleaned.includes('draisienne') ||
    cleaned.includes('tricycle') ||
    cleaned.includes('trike') ||
    cleaned.includes('kit') ||
    cleaned.includes('sacoche') ||
    cleaned.includes('panier') ||
    cleaned.includes('porte-bagage') ||
    cleaned.includes('gps') ||
    cleaned.includes('support') ||
    cleaned.includes('retroviseur') ||
    cleaned.includes('outil') ||
    cleaned.includes('pompe') ||
    cleaned.includes('entretien') ||
    cleaned.includes('lubrifiant') ||
    cleaned.includes('extension') ||
    cleaned.includes('garantie') ||
    cleaned.includes('service')
  ) {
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
    fr: 'Trottinettes & monocycles',
    de: 'E-Tretroller & Einräder',
    en: 'Kick Scooters & EUCs',
  },
  quadricycles: {
    fr: 'Quadricycles L6e & L7e',
    de: 'Leicht- & Schwermobile',
    en: 'Quadricycles (L6e / L7e)',
  },
  accessories: {
    fr: 'Batteries, pièces & accessoires',
    de: 'Akkus, Ersatzteile & Zubehör',
    en: 'Batteries, Parts & Gear',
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
    if (
      nameLower.includes('monocycle') ||
      nameLower.includes('gyroroue') ||
      nameLower.includes('unicycle') ||
      /\beuc\b/.test(nameLower)
    ) {
      return 'e_monocycle';
    }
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
    const aliasHit = resolveEditorialCategoryFromAlias(nameLower);
    if (aliasHit && getParentCategoryForEditorial(aliasHit) === 'accessories') {
      return aliasHit;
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
    e_monocycle: 0,
    quad_l6e: 0,
    quad_l7e: 0,
    battery_pack: 0,
    fast_charger: 0,
    safety_gear: 0,
    spare_parts: 0,
    accessories_parts: 0,
  };
  for (const product of products) {
    const id = resolveProductEditorialCategory(product);
    counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}

export interface CatalogDisplayConfig {
  maxFlagship: number;
  maxVisibleTotal: number;
}

export const DEFAULT_CATALOG_DISPLAY_CONFIG: CatalogDisplayConfig = {
  maxFlagship: 12,
  maxVisibleTotal: 60,
};

export interface StorefrontCatalogPartition {
  flagshipProducts: Product[];
  visibleProducts: Product[];
  reserveProducts: Product[];
  maxFlagship: number;
  maxVisibleTotal: number;
}

/**
 * Organizes the storefront catalog WITHOUT ever deleting products:
 * - Flagship products displayed on Home: 5 to 20 (default 12)
 * - Active visible products: may exceed 30 (default cap 60, max 500) so every
 *   displayed category can keep at least 4 visible products.
 * - Explicitly reserved items (`isReserveCatalog: true`) and overflow go safely into `reserveProducts`.
 */
export function partitionCatalogForStorefront(
  products: Product[],
  rawConfig?: Partial<CatalogDisplayConfig> | null
): StorefrontCatalogPartition {
  const maxFlagship = Math.max(
    5,
    Math.min(20, Math.round(Number(rawConfig?.maxFlagship) || DEFAULT_CATALOG_DISPLAY_CONFIG.maxFlagship))
  );
  const maxVisibleTotal = Math.max(
    25,
    Math.min(500, Math.round(Number(rawConfig?.maxVisibleTotal) || DEFAULT_CATALOG_DISPLAY_CONFIG.maxVisibleTotal))
  );

  const explicitlyActive = products.filter((p) => !p.isReserveCatalog);
  const explicitlyReserved = products.filter((p) => Boolean(p.isReserveCatalog));

  // Score products for flagship selection: explicit flag -> inStock -> has image -> category diversity
  const scoreProduct = (p: Product): number => {
    let score = 0;
    if (p.isFlagship) score += 100;
    if (p.inStock && p.stockCount > 0) score += 30;
    if (p.image) score += 15;
    if (typeof p.originalPriceEur === 'number' && p.originalPriceEur > p.priceEur) score += 10;
    if (p.category !== 'accessories') score += 5;
    return score;
  };

  const ranked = explicitlyActive
    .map((p, idx) => ({ p, idx, score: scoreProduct(p) }))
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx))
    .map((x) => x.p);

  const flagshipProducts: Product[] = [];
  const usedCats = new Set<EditorialCategoryId>();

  // Pass 1: explicit flagship first
  for (const p of ranked) {
    if (flagshipProducts.length >= maxFlagship) break;
    if (p.isFlagship) {
      flagshipProducts.push(p);
      usedCats.add(resolveProductEditorialCategory(p));
    }
  }
  // Pass 2: category diversity across storefront
  for (const p of ranked) {
    if (flagshipProducts.length >= maxFlagship) break;
    if (flagshipProducts.some((x) => x.id === p.id)) continue;
    const cat = resolveProductEditorialCategory(p);
    if (!usedCats.has(cat)) {
      flagshipProducts.push(p);
      usedCats.add(cat);
    }
  }
  // Pass 3: fill up to maxFlagship
  for (const p of ranked) {
    if (flagshipProducts.length >= maxFlagship) break;
    if (flagshipProducts.some((x) => x.id === p.id)) continue;
    flagshipProducts.push(p);
  }

  const flagshipIds = new Set(flagshipProducts.map((p) => p.id));
  const visibleProducts: Product[] = [...flagshipProducts];
  const overflowToReserve: Product[] = [];

  for (const p of ranked) {
    if (flagshipIds.has(p.id)) continue;
    if (visibleProducts.length < maxVisibleTotal) {
      visibleProducts.push(p);
    } else {
      overflowToReserve.push(p);
    }
  }

  return {
    flagshipProducts,
    visibleProducts,
    reserveProducts: [...explicitlyReserved, ...overflowToReserve],
    maxFlagship,
    maxVisibleTotal,
  };
}

/**
 * Computes an accurate, legally prudent homologation notice for a product's spec table and PDP.
 */
export function getHomologationLegalNotice(
  product: Product,
  language: Language
): { badge: string; warning?: string; text: string } {
  const editorial = resolveProductEditorialCategory(product);
  const speedRaw = product.highlights?.maxSpeed?.fr || '';
  const speedMatch = speedRaw.match(/(\d+(?:[.,]\d+)?)/);
  const speedKmh = speedMatch ? Number(speedMatch[1].replace(',', '.')) : 0;

  if (editorial === 'ebike_urban' || editorial === 'ebike_allroad' || editorial === 'ebike_cargo') {
    if (speedKmh > 25) {
      return {
        badge: 'Hors EN 15194 (> 25 km/h)',
        warning:
          language === 'de'
            ? 'Über 25 km/h: Nur für Privatgelände oder zulassungspflichtig (Speed-Pedelec L1e-B).'
            : language === 'en'
            ? 'Above 25 km/h: Private property only unless L1e-B road-registered.'
            : 'Plus de 25 km/h : usage réservé à un terrain privé sauf homologation L1e-B (immatriculation & assurance obligatoires).',
        text: product.homologation[language] || 'CE',
      };
    }
    return {
      badge: 'EN 15194 · 25 km/h',
      text:
        language === 'de'
          ? 'Pedelec EN 15194 — Tretunterstützung bis 25 km/h (250 W max.), straßenzugelassen.'
          : language === 'en'
          ? 'E-bike EN 15194 — Pedal assistance limited to 25 km/h (250 W max.), road legal.'
          : 'VAE conforme EN 15194 — assistance électrique limitée à 25 km/h (250 W max.), autorisé sur voie publique.',
    };
  }

  if (editorial === 'kick_scooter' || editorial === 'e_monocycle') {
    if (speedKmh > 25) {
      return {
        badge: 'Terrain privé (> 25 km/h)',
        warning:
          language === 'de'
            ? 'Achtung: Über 20/25 km/h nicht für den öffentlichen Straßenverkehr (eKFV/EDPM) zugelassen — nur Privatgelände.'
            : language === 'en'
            ? 'Warning: Exceeds 25 km/h public road limit — reserved for private property use only.'
            : 'Attention : vitesse > 25 km/h non autorisée sur voie publique en France (EDPM). Usage strictement réservé à un terrain privé.',
        text: product.homologation[language] || 'Non homologué route > 25 km/h',
      };
    }
    return {
      badge: editorial === 'e_monocycle' ? 'EDPM · 25 km/h' : 'EN 17128 · 25 km/h',
      text:
        language === 'de'
          ? 'Begrenzt auf 25 km/h (in Deutschland eKFV 20 km/h beachten). Versicherungspflicht je nach Land prüfen.'
          : language === 'en'
          ? 'Speed limited to 25 km/h (check local national rules, e.g. Germany 20 km/h eKFV).'
          : 'Bridage à 25 km/h conforme EDPM (France). Assurance responsabilité civile obligatoire sur voie publique.',
    };
  }

  if (editorial === 'quad_l6e') {
    return {
      badge: 'CE L6e · 45 km/h',
      text:
        language === 'de'
          ? 'EU-Zulassung L6e (45 km/h) mit COC-Zertifikat. Führerschein AM/B und Versicherung erforderlich.'
          : language === 'en'
          ? 'EU L6e homologation (45 km/h) with CoC certificate. Registration, insurance and AM/B licence required.'
          : 'Homologation européenne L6e (45 km/h) avec Certificat de Conformité (CoC). Immatriculation, assurance et permis AM dès 14 ans requis.',
    };
  }

  if (editorial === 'quad_l7e') {
    return {
      badge: 'CE L7e · 80 km/h',
      text:
        language === 'de'
          ? 'EU-Zulassung L7e mit COC-Zertifikat. Führerschein B, Zulassung und Versicherung erforderlich.'
          : language === 'en'
          ? 'EU L7e homologation with CoC certificate. Registration, insurance and B licence required.'
          : 'Homologation européenne L7e avec Certificat de Conformité (CoC). Immatriculation, assurance et permis B requis.',
    };
  }

  if (editorial === 'escooter_50') {
    return {
      badge: 'CE L1e · 45 km/h',
      text:
        language === 'de'
          ? 'EU-Zulassung L1e-B (45 km/h, 50 cm³ Äquivalent) mit COC. Führerschein AM/B und Versicherung erforderlich.'
          : language === 'en'
          ? 'EU L1e-B homologation (45 km/h, 50cc equiv.) with CoC. Registration, insurance and AM/B licence required.'
          : 'Homologation européenne L1e-B (45 km/h, équivalent 50 cm³) avec CoC. Immatriculation, assurance et permis AM/B requis.',
    };
  }

  if (editorial === 'escooter_125' || editorial === 'emoto') {
    return {
      badge: 'CE L3e · A1/B',
      text:
        language === 'de'
          ? 'EU-Zulassung L3e (125 cm³ Äquivalent) mit COC. Führerschein A1/A2 oder B196 erforderlich.'
          : language === 'en'
          ? 'EU L3e homologation (125cc equiv.) with CoC. A1/A2 or equivalent licence and registration required.'
          : 'Homologation européenne L3e avec CoC. Immatriculation, assurance et permis A1 (ou B + formation 7 h) requis.',
    };
  }

  return {
    badge: 'CE',
    text: product.homologation[language] || 'CE',
  };
}
