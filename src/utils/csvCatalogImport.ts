import type {
  Product,
  ProductCategory,
  ProductSpec,
} from '../types/store.ts';

export type CsvMappingFieldKey =
  | 'sku'
  | 'ean'
  | 'name'
  | 'category'
  | 'priceHt'
  | 'vatRate'
  | 'priceTtc'
  | 'stock'
  | 'weight'
  | 'dimensions'
  | 'description'
  | 'specsJson'
  | 'imageUrls';

export type CsvColumnMapping = Record<CsvMappingFieldKey, string>;

export interface CsvFieldDefinition {
  key: CsvMappingFieldKey;
  label: string;
  required?: boolean;
  aliases: string[];
}

export const CSV_MAPPING_FIELDS: CsvFieldDefinition[] = [
  {
    key: 'sku',
    label: 'SKU / Référence *',
    required: true,
    aliases: ['sku', 'sku/ean', 'ref', 'reference', 'référence', 'code'],
  },
  {
    key: 'ean',
    label: 'EAN / Code-barres',
    aliases: ['ean', 'ean13', 'gtin', 'barcode', 'code-barres'],
  },
  {
    key: 'name',
    label: 'Nom du produit *',
    required: true,
    aliases: ['nom', 'name', 'name_fr', 'titre', 'title', 'produit', 'designation', 'désignation'],
  },
  {
    key: 'category',
    label: 'Catégorie / Segment *',
    required: true,
    aliases: ['categorie', 'catégorie', 'category', 'univers', 'segment', 'type'],
  },
  {
    key: 'priceHt',
    label: 'Prix HT (€)',
    aliases: ['prix ht', 'prix_ht', 'price_ht', 'price_ht_eur', 'pricehteur', 'ht'],
  },
  {
    key: 'vatRate',
    label: 'TVA (%)',
    aliases: ['tva', 'tva (%)', 'tva_%', 'tva_pct', 'vat', 'vat_rate', 'vat_rate_percent', 'mwst'],
  },
  {
    key: 'priceTtc',
    label: 'Prix TTC (€)',
    aliases: ['prix ttc', 'prix_ttc', 'price_ttc', 'price_eur', 'priceeur', 'ttc', 'prix', 'price'],
  },
  {
    key: 'stock',
    label: 'Stock',
    aliases: ['stock', 'stock_count', 'stockcount', 'qty', 'quantite', 'quantité', 'inventaire'],
  },
  {
    key: 'weight',
    label: 'Poids (kg)',
    aliases: ['poids', 'poids (kg)', 'weight', 'weight_kg', 'weightkg', 'masse'],
  },
  {
    key: 'dimensions',
    label: 'Dimensions',
    aliases: ['dimensions', 'dimension', 'dim', 'taille', 'format', 'lxlxh'],
  },
  {
    key: 'description',
    label: 'Description',
    aliases: ['description', 'desc', 'description_fr', 'subtitle_fr', 'subtitle', 'resume', 'résumé'],
  },
  {
    key: 'specsJson',
    label: 'JSON Caractéristiques',
    aliases: [
      'json caracteristiques',
      'json caractéristiques',
      'caracteristiques',
      'caractéristiques',
      'specs',
      'specs_json',
      'specsjson',
      'technical_specs',
    ],
  },
  {
    key: 'imageUrls',
    label: 'URLs Images',
    aliases: ['urls images', 'url images', 'images', 'image', 'image_urls', 'imageurls', 'gallery', 'photos', 'photo'],
  },
];

const DEFAULT_FALLBACK_IMAGE = '/src/assets/images/bike_urban_pro_1795076866358.jpg';

function normalizeHeaderToken(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function detectCsvDelimiter(rawContent: string): string {
  const clean = rawContent.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/).find((l) => l.trim().length > 0) || '';
  let semicolons = 0;
  let commas = 0;
  let tabs = 0;
  let inQuotes = false;
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ';') semicolons++;
      else if (ch === ',') commas++;
      else if (ch === '\t') tabs++;
    }
  }
  if (tabs >= semicolons && tabs > commas) return '\t';
  if (semicolons >= commas && semicolons > 0) return ';';
  return ',';
}

export function parseCsvTable(rawContent: string): {
  delimiter: string;
  headers: string[];
  rows: Record<string, string>[];
} {
  const clean = rawContent.replace(/^\uFEFF/, '');
  const delimiter = detectCsvDelimiter(clean);

  // Split logical CSV lines respecting RFC-4180 quoted cells AND raw unquoted JSON cells
  const records: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;
  let atFieldStart = true;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (atFieldStart && ch === '"') {
      inQuotes = true;
      atFieldStart = false;
    } else if (inQuotes && ch === '"' && next === '"') {
      cell += '"';
      i++;
    } else if (inQuotes && ch === '"') {
      inQuotes = false;
    } else if (ch === delimiter && !inQuotes) {
      row.push(cell.trim());
      cell = '';
      atFieldStart = true;
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c.length > 0)) {
        records.push(row);
      }
      row = [];
      cell = '';
      atFieldStart = true;
    } else {
      cell += ch;
      atFieldStart = false;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c.length > 0)) {
    records.push(row);
  }

  if (records.length === 0) {
    return { delimiter, headers: [], rows: [] };
  }

  const headers = records[0].map((h, idx) => h || `Col_${idx + 1}`);
  const rows: Record<string, string>[] = [];
  for (let r = 1; r < records.length; r++) {
    const cols = records[r];
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    rows.push(obj);
  }

  return { delimiter, headers, rows };
}

export function autoDetectCsvMapping(headers: string[]): CsvColumnMapping {
  const mapping = {} as CsvColumnMapping;
  const normalizedHeaders = headers.map((h) => ({
    raw: h,
    norm: normalizeHeaderToken(h),
  }));

  for (const field of CSV_MAPPING_FIELDS) {
    let matched = '';
    for (const alias of field.aliases) {
      const exact = normalizedHeaders.find((h) => h.norm === normalizeHeaderToken(alias));
      if (exact) {
        matched = exact.raw;
        break;
      }
    }
    if (!matched) {
      for (const alias of field.aliases) {
        const partial = normalizedHeaders.find(
          (h) => h.norm.includes(normalizeHeaderToken(alias))
        );
        if (partial) {
          matched = partial.raw;
          break;
        }
      }
    }
    mapping[field.key] = matched;
  }
  return mapping;
}

export function parseFrenchDecimal(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw !== 'string') return null;
  const cleaned = raw
    .replace(/[\s\u00A0\u202F€$£%]/g, '')
    .replace(/kg/gi, '')
    .replace(/,/g, '.')
    .trim();
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function sanitizeImportedImageUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:text/')
  ) {
    return null;
  }
  if (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/src/') ||
    trimmed.startsWith('/assets/')
  ) {
    return trimmed;
  }
  return null;
}

export function parseImportedImageList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => sanitizeImportedImageUrl(String(item || '')))
      .filter((u): u is string => Boolean(u));
  }
  if (typeof raw !== 'string') return [];
  return raw
    .split(/[|\n,;]+/)
    .map((part) => sanitizeImportedImageUrl(part))
    .filter((u): u is string => Boolean(u));
}

export function parseSpecsJsonSafe(raw: unknown): ProductSpec[] {
  if (Array.isArray(raw)) {
    return raw
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const obj = entry as Record<string, unknown>;
        const label = obj.label as Record<string, string> | string | undefined;
        const val = obj.value as Record<string, string> | string | undefined;
        const labelFr =
          typeof label === 'string'
            ? label
            : label?.fr || label?.en || label?.de || '';
        const valFr =
          typeof val === 'string' ? val : val?.fr || val?.en || val?.de || '';
        if (!labelFr || !valFr) return null;
        return {
          label: {
            fr: labelFr,
            de: typeof label === 'object' ? label?.de || labelFr : labelFr,
            en: typeof label === 'object' ? label?.en || labelFr : labelFr,
          },
          value: {
            fr: valFr,
            de: typeof val === 'object' ? val?.de || valFr : valFr,
            en: typeof val === 'object' ? val?.en || valFr : valFr,
          },
        } satisfies ProductSpec;
      })
      .filter((s): s is ProductSpec => Boolean(s));
  }

  const text = String(raw ?? '').trim();
  if (!text) return [];
  try {
    const decoded = JSON.parse(text) as unknown;
    if (Array.isArray(decoded)) {
      return parseSpecsJsonSafe(decoded);
    }
    if (decoded && typeof decoded === 'object') {
      return Object.entries(decoded as Record<string, unknown>)
        .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
        .map(([k, v]) => {
          const val = String(v).trim();
          return {
            label: { fr: k.trim(), de: k.trim(), en: k.trim() },
            value: { fr: val, de: val, en: val },
          };
        });
    }
  } catch {
    // Fallback pipe syntax: "Moteur: 250W | Batterie: 625Wh"
    if (text.includes(':')) {
      return text
        .split('|')
        .map((pair) => {
          const idx = pair.indexOf(':');
          if (idx <= 0) return null;
          const k = pair.slice(0, idx).trim();
          const v = pair.slice(idx + 1).trim();
          if (!k || !v) return null;
          return {
            label: { fr: k, de: k, en: k },
            value: { fr: v, de: v, en: v },
          };
        })
        .filter((s): s is ProductSpec => Boolean(s));
    }
  }
  return [];
}

export function resolveCategoryAndSegment(rawCat: string): {
  category: ProductCategory;
  subCategory?: string;
  isDropship: boolean;
} {
  const norm = normalizeHeaderToken(rawCat);
  if (
    norm.includes('quadricycle') ||
    norm.includes('vsp') ||
    norm.includes('sans permis') ||
    norm.includes('l6e')
  ) {
    return { category: 'quadricycles', subCategory: 'vsp-l6e', isDropship: true };
  }
  if (norm.includes('trottinette') || norm.includes('scooter')) {
    return { category: 'scooters', subCategory: 'trottinettes', isDropship: false };
  }
  if (norm.includes('evolutif') || norm.includes('4-en-1') || norm.includes('6-en-1')) {
    return { category: 'evolutive', subCategory: 'evolutifs', isDropship: false };
  }
  if (
    norm.includes('accessoire') ||
    norm.includes('batterie') ||
    norm.includes('casque') ||
    norm.includes('piece')
  ) {
    return { category: 'accessories', subCategory: 'accessoires', isDropship: false };
  }
  if (norm.includes('vtt')) {
    return { category: 'ebikes', subCategory: 'vtt', isDropship: false };
  }
  if (norm.includes('biporteur')) {
    return { category: 'ebikes', subCategory: 'biporteurs', isDropship: false };
  }
  if (norm.includes('triporteur')) {
    return { category: 'ebikes', subCategory: 'triporteurs', isDropship: false };
  }
  if (norm.includes('poussette')) {
    return { category: 'ebikes', subCategory: 'poussettes', isDropship: false };
  }
  if (norm.includes('remorque')) {
    return { category: 'ebikes', subCategory: 'remorques', isDropship: false };
  }
  if (norm.includes('cargo')) {
    return { category: 'ebikes', subCategory: 'cargo', isDropship: false };
  }
  return { category: 'ebikes', isDropship: false };
}

export interface NormalizedImportRow {
  id: string;
  sku: string;
  ean?: string;
  brand?: string;
  category: ProductCategory;
  subCategory?: string;
  isDropship?: boolean;
  nameFr: string;
  descriptionFr: string;
  priceHtEur: number;
  vatRatePercent: number;
  priceEur: number;
  stockCount: number;
  weightKg: number;
  dimensions?: string;
  specs: ProductSpec[];
  gallery: string[];
  image: string;
  compatibiliteTags?: string[];
  videoUrl?: string;
}

export function normalizeImportRow(
  row: Record<string, unknown>,
  columnMapping?: Partial<CsvColumnMapping>,
  fallbackIndex = 0
): NormalizedImportRow | null {
  const readField = (key: CsvMappingFieldKey, fallbackKeys: string[]): unknown => {
    const mappedCol = columnMapping?.[key];
    if (mappedCol && row[mappedCol] !== undefined && String(row[mappedCol]).trim() !== '') {
      return row[mappedCol];
    }
    for (const k of fallbackKeys) {
      if (row[k] !== undefined && String(row[k]).trim() !== '') return row[k];
    }
    // Case-insensitive match
    const keys = Object.keys(row);
    for (const fk of fallbackKeys) {
      const fNorm = normalizeHeaderToken(fk);
      const found = keys.find((rk) => normalizeHeaderToken(rk) === fNorm);
      if (found && String(row[found]).trim() !== '') return row[found];
    }
    return undefined;
  };

  const nameRaw = readField('name', ['name', 'name_fr', 'Nom', 'Nom du produit', 'titre', 'title']);
  const nameFr =
    typeof nameRaw === 'object' && nameRaw !== null
      ? String((nameRaw as { fr?: string }).fr || '').trim()
      : String(nameRaw || '').trim();
  if (!nameFr) return null;

  const rawSku = String(
    readField('sku', ['sku', 'SKU', 'SKU/EAN', 'ref', 'Référence']) || ''
  ).trim();
  const rawEan = String(readField('ean', ['ean', 'EAN', 'ean13', 'gtin']) || '').trim();
  const sku = rawSku || rawEan || `LS-IMP-${Date.now().toString().slice(-4)}-${fallbackIndex + 1}`;
  const ean = rawEan || (/^\d{8,14}$/.test(rawSku) ? rawSku : undefined);

  const catRaw = String(
    readField('category', ['category', 'Catégorie', 'categorie', 'segment']) || 'ebikes'
  );
  const { category, subCategory, isDropship } = resolveCategoryAndSegment(catRaw);

  const rawVat = parseFrenchDecimal(
    readField('vatRate', ['vatRatePercent', 'vat_rate', 'vatRate', 'TVA (%)', 'TVA', 'tva'])
  );
  const vatRatePercent =
    rawVat !== null && rawVat >= 0 && rawVat <= 50 ? Number(rawVat.toFixed(2)) : 20;

  let priceHt = parseFrenchDecimal(
    readField('priceHt', ['priceHtEur', 'price_ht_eur', 'price_ht', 'Prix HT', 'prix_ht'])
  );
  let priceTtc = parseFrenchDecimal(
    readField('priceTtc', ['priceEur', 'price_eur', 'price_ttc', 'Prix TTC', 'prix_ttc', 'prix'])
  );

  if (priceTtc !== null && priceTtc > 0 && (priceHt === null || priceHt <= 0)) {
    priceHt = Number((priceTtc / (1 + vatRatePercent / 100)).toFixed(2));
  } else if (priceHt !== null && priceHt > 0 && (priceTtc === null || priceTtc <= 0)) {
    priceTtc = Number((priceHt * (1 + vatRatePercent / 100)).toFixed(2));
  } else if (priceHt === null && priceTtc === null) {
    priceTtc = 490;
    priceHt = Number((priceTtc / (1 + vatRatePercent / 100)).toFixed(2));
  }

  const finalTtc = Math.max(1, Number((priceTtc ?? 490).toFixed(2)));
  const finalHt = Math.max(0.5, Number((priceHt ?? finalTtc / (1 + vatRatePercent / 100)).toFixed(2)));

  const stockRaw = parseFrenchDecimal(
    readField('stock', ['stockCount', 'stock_count', 'Stock', 'stock', 'qty'])
  );
  const stockCount = Math.max(0, Math.round(stockRaw ?? 5));

  const weightRaw = parseFrenchDecimal(
    readField('weight', ['weightKg', 'weight_kg', 'Poids', 'Poids (kg)', 'poids'])
  );
  const weightKg = Math.max(0.2, Number((weightRaw ?? 18).toFixed(2)));

  const dimensions =
    String(
      readField('dimensions', ['dimensions', 'Dimensions', 'dim', 'taille']) || ''
    ).trim() || undefined;

  const descRaw = readField('description', [
    'description',
    'description_fr',
    'Description',
    'subtitle_fr',
    'subtitle',
  ]);
  const descriptionFr =
    typeof descRaw === 'object' && descRaw !== null
      ? String((descRaw as { fr?: string }).fr || '').trim()
      : String(descRaw || '').trim() ||
        `${nameFr} — Mobilité électrique certifiée CE, préparée et contrôlée en France.`;

  const specs = parseSpecsJsonSafe(
    readField('specsJson', [
      'specs',
      'specs_json',
      'JSON Caractéristiques',
      'json caracteristiques',
      'caracteristiques',
    ])
  );

  const gallery = parseImportedImageList(
    readField('imageUrls', [
      'gallery',
      'imageUrls',
      'image_urls',
      'URLs Images',
      'images',
      'image',
    ])
  );
  const image = gallery[0] || DEFAULT_FALLBACK_IMAGE;

  const brand = String(row.brand || row.Marque || '').trim() || undefined;
  const videoUrl = sanitizeImportedImageUrl(String(row.videoUrl || row.video_url || '')) || undefined;
  const tagsRaw = row.compatibiliteTags;
  const compatibiliteTags = Array.isArray(tagsRaw)
    ? tagsRaw.map((t) => String(t).trim()).filter(Boolean)
    : typeof tagsRaw === 'string' && tagsRaw.trim()
    ? tagsRaw
        .split(/[;,]/)
        .map((t) => t.trim())
        .filter(Boolean)
    : undefined;

  const id = String(
    row.id || `prod-${sku.toLowerCase().replace(/[^a-z0-9-]+/g, '-')}`
  );

  return {
    id,
    sku,
    ean,
    brand,
    category,
    subCategory,
    isDropship: Boolean(row.isDropship ?? isDropship),
    nameFr,
    descriptionFr,
    priceHtEur: finalHt,
    vatRatePercent,
    priceEur: finalTtc,
    stockCount,
    weightKg,
    dimensions,
    specs,
    gallery: gallery.length > 0 ? gallery : [image],
    image,
    compatibiliteTags,
    videoUrl,
  };
}

export function buildProductFromNormalizedRow(n: NormalizedImportRow): Product {
  const rangeSpec = n.specs.find((s) => /auton|reich|range/i.test(s.label.fr))?.value.fr;
  const speedSpec = n.specs.find((s) => /vitess|geschw|speed/i.test(s.label.fr))?.value.fr;
  const powerSpec = n.specs.find((s) => /moteur|puiss|motor|power/i.test(s.label.fr))?.value.fr;

  return {
    id: n.id,
    sku: n.sku,
    ean: n.ean,
    brand: n.brand,
    category: n.category,
    subCategory: n.subCategory,
    isDropship: n.isDropship,
    name: { fr: n.nameFr, de: n.nameFr, en: n.nameFr },
    subtitle: {
      fr: n.isDropship
        ? 'Expédition directe fournisseur européen · Homologation CE L6e'
        : 'Import catalogue certifié CE · Préparé en France',
      de: 'CE-geprüftes Elektromodell · Direktversand / Lager DE-FR',
      en: 'CE Certified Electric Mobility',
    },
    description: { fr: n.descriptionFr, de: n.descriptionFr, en: n.descriptionFr },
    priceEur: n.priceEur,
    priceHtEur: n.priceHtEur,
    vatRatePercent: n.vatRatePercent,
    weightKg: n.weightKg,
    dimensions: n.dimensions,
    image: n.image,
    gallery: n.gallery,
    videoUrl: n.videoUrl,
    inStock: n.stockCount > 0,
    stockCount: n.stockCount,
    rating: 4.9,
    reviewCount: 1,
    homologation: {
      fr: n.category === 'quadricycles' ? 'CE L6e sans permis' : 'CE EN 15194 / CE Certifié',
      de: 'EU/CE Zertifiziert',
      en: 'EU CE Certified',
    },
    deliveryWindow: {
      fr: n.isDropship
        ? 'Livraison directe usine sur rendez-vous (7–10 j.)'
        : n.stockCount > 0
        ? 'Livraison assurée 48–72h'
        : 'Sur réservation (15 j.)',
      de: 'Versand 48–72 Std.',
      en: 'Insured delivery 48–72h',
    },
    warranty: { fr: 'Garantie 2 ans', de: '2 Jahre Garantie', en: '2-year warranty' },
    highlights: {
      range: { fr: rangeSpec || '85 km', de: rangeSpec || '85 km', en: rangeSpec || '85 km' },
      maxSpeed: {
        fr: speedSpec || (n.category === 'quadricycles' ? '45 km/h' : '25 km/h'),
        de: speedSpec || (n.category === 'quadricycles' ? '45 km/h' : '25 km/h'),
        en: speedSpec || (n.category === 'quadricycles' ? '45 km/h' : '25 km/h'),
      },
      power: {
        fr: powerSpec || (n.category === 'quadricycles' ? '6 kW' : '250 W'),
        de: powerSpec || '250 W',
        en: powerSpec || '250 W',
      },
      weight: { fr: `${n.weightKg} kg`, de: `${n.weightKg} kg`, en: `${n.weightKg} kg` },
      chargingTime: { fr: '4h00', de: '4h00', en: '4h00' },
    },
    colorOptions: [
      {
        id: 'standard',
        label: { fr: 'Anthracite', de: 'Anthrazit', en: 'Charcoal' },
        colorHex: '#1E293B',
        priceDeltaEur: 0,
        inStock: n.stockCount > 0,
      },
    ],
    batteryOptions: [
      {
        id: 'std',
        label: { fr: 'Standard', de: 'Standard', en: 'Standard' },
        priceDeltaEur: 0,
        inStock: n.stockCount > 0,
      },
    ],
    specs: n.specs,
    reviews: [],
    compatibiliteTags: n.compatibiliteTags,
  };
}

export function generateSampleCsvTemplate(): string {
  const headers = [
    'SKU',
    'EAN',
    'Nom',
    'Catégorie',
    'Prix HT',
    'TVA (%)',
    'Prix TTC',
    'Stock',
    'Poids',
    'Dimensions',
    'Description',
    'JSON Caractéristiques',
    'URLs Images',
  ];
  const rows = [
    [
      'LS-CARGO-2026',
      '3760123456789',
      'Vélo Cargo Biporteur Électrique Pro 750Wh',
      'cargo',
      '2915,83',
      '20',
      '3499,00',
      '8',
      '36,5',
      '255 × 68 × 112 cm',
      'Biporteur électrique familial et professionnel avec moteur Bosch Cargo Line 85 Nm et caisse sécurisée pour 2 enfants ou 120 kg de fret.',
      '{"Moteur":"Bosch Cargo Line 85 Nm","Batterie":"750 Wh amovible","Autonomie":"95 km","Freinage":"Hydraulique 4 pistons"}',
      '/src/assets/images/bike_urban_pro_1795076866358.jpg|/src/assets/images/bike_cargo_xl_1795076866358.jpg',
    ],
    [
      'LS-VSP-DUO-L6E',
      '3760987654321',
      'Voiture Sans Permis Électrique Urban Duo L6e (Dropship)',
      'vsp',
      '7491,67',
      '20',
      '8990,00',
      '4',
      '425',
      '248 × 140 × 158 cm',
      'Micro-citadine électrique sans permis dès 14 ans (AM). Livraison directe depuis notre hub logistique européen, prise domestique 220V et chauffage habitacle.',
      '{"Homologation":"CE L6e sans permis","Autonomie":"140 km WMTC","Vitesse max":"45 km/h","Batterie":"10,4 kWh LFP"}',
      '/src/assets/images/car_vsp_compact_1795076866358.jpg',
    ],
  ];

  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  return (
    '\uFEFF' +
    [headers.map(esc).join(';'), ...rows.map((r) => r.map(esc).join(';'))].join('\n')
  );
}
