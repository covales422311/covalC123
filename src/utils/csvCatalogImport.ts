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
  // Extract the first numeric-like block (handles "À partir de 1 299,00 € TTC", "€1,299.00", "1.299,00 €")
  const trimmed = raw
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/kg/gi, '')
    .trim();
  if (!trimmed) return null;
  const numMatch = trimmed.match(/[-+]?\d[\d\s.,]*/);
  if (!numMatch) return null;
  let token = numMatch[0].replace(/\s+/g, '');
  if (!token) return null;

  const hasComma = token.includes(',');
  const hasDot = token.includes('.');
  if (hasComma && hasDot) {
    // Whichever appears last is the decimal separator
    if (token.lastIndexOf(',') > token.lastIndexOf('.')) {
      token = token.replace(/\./g, '').replace(',', '.');
    } else {
      token = token.replace(/,/g, '');
    }
  } else if (hasComma) {
    // Single comma with <=2 trailing digits or multiple commas: "1299,00" vs "1,299"
    const parts = token.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      token = `${parts[0]}.${parts[1]}`;
    } else if (parts.length === 2 && parts[1].length === 3 && Number(parts[0]) >= 1) {
      // Could be 1,299 (US thousands) or 1,250 kg; in FR CSV 1,250 kg -> 1.25 unless clearly >= 1000 price?
      // Standard FR decimal comma: keep comma as decimal separator when no dots
      token = token.replace(',', '.');
    } else {
      token = token.replace(/,/g, '');
    }
  } else if (hasDot) {
    const parts = token.split('.');
    if (parts.length > 2) {
      const last = parts.pop() || '';
      token = `${parts.join('')}.${last}`;
    }
  }

  const n = Number(token);
  return Number.isFinite(n) ? n : null;
}

export const WEB_SCRAPER_DEFAULT_CATEGORIES = [
  'Vélo électrique',
  'Scooter électrique',
  'Trottinette électrique',
  'Voiture sans permis',
  'KiddyMove 6-en-1',
  'Accessoires',
] as const;

export function isWebScraperRawCsvHeaders(headers: string[]): boolean {
  if (!Array.isArray(headers) || headers.length === 0) return false;
  const norms = headers.map((h) => normalizeHeaderToken(h).replace(/-/g, '_'));
  const hasWsMeta = norms.some(
    (h) => h === 'web_scraper_order' || h === 'web_scraper_start_url'
  );
  const hasDataPair = norms.includes('data1') && norms.includes('data2');
  const hasImageAndData =
    norms.includes('image1') &&
    (norms.includes('data1') || norms.includes('data2') || norms.includes('link1'));
  return hasWsMeta || hasDataPair || hasImageAndData;
}

const NON_PRODUCT_IMAGE_RE =
  /(?:favicon|apple-touch-icon|sprite|spacer|pixel\.gif|1x1|blank\.gif|emoji|gravatar|avatar-default|badge-trust)/i;

function isSub200pxUnrecoverableThumb(url: string): boolean {
  if (NON_PRODUCT_IMAGE_RE.test(url)) return true;
  // Explicit tiny path segments like /50x50/ or /thumb_100/ without WordPress file suffix
  if (/\/(?:50x50|64x64|80x80|100x100|150x150)\//i.test(url)) return true;
  return false;
}

export function upgradeImageUrlToHd(rawUrl: string): {
  url: string;
  upgraded: boolean;
} {
  const cleaned = sanitizeImportedImageUrl(rawUrl);
  if (!cleaned) return { url: '', upgraded: false };
  if (isSub200pxUnrecoverableThumb(cleaned)) return { url: '', upgraded: false };

  let upgraded = false;
  let nextUrl = cleaned.replace(
    /([?&](?:width|w|max-width|mw)=)(\d+)/gi,
    (_full, prefix: string, digits: string) => {
      const val = Number(digits);
      if (Number.isFinite(val) && val > 0 && val < 800) {
        upgraded = true;
        return `${prefix}1200`;
      }
      return `${prefix}${digits}`;
    }
  );

  // Upgrade Shopify-style _160x. or _400x400. size suffixes
  nextUrl = nextUrl.replace(
    /_(\d{2,3})x(\d{0,3})(\.(?:jpe?g|png|webp|avif))/gi,
    (_full, w: string, _h: string, ext: string) => {
      if (Number(w) < 800) {
        upgraded = true;
        return `_1200x${ext}`;
      }
      return _full;
    }
  );

  // Strip WordPress/WooCommerce sub-800px thumbnail dimension suffixes (-50x50.jpg, -150x150.png, -300x200.webp) to restore original HD asset
  nextUrl = nextUrl.replace(
    /-(\d{2,3})x(\d{2,3})(\.(?:jpe?g|png|webp|avif))(?=$|[?#])/gi,
    (full, w: string, h: string, ext: string) => {
      const wn = Number(w);
      const hn = Number(h);
      if (wn < 800 || hn < 800) {
        upgraded = true;
        return ext;
      }
      return full;
    }
  );

  // Strip resize / crop query params below 200px (e.g., ?resize=150,150 or ?h=160)
  nextUrl = nextUrl.replace(
    /([?&]resize=)(\d+),(\d+)/gi,
    (full, prefix: string, w: string, h: string) => {
      if (Number(w) < 800 || Number(h) < 800) {
        upgraded = true;
        return `${prefix}1200,1200`;
      }
      return full;
    }
  );

  return { url: nextUrl, upgraded };
}

function decodeHtmlAndStripTags(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<(?:br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/section)\b[^>]*>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n• ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&euro;/gi, '€')
    .replace(/&rsquo;|&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&#(\d+);/g, (_m, code) => String.fromCharCode(Number(code) || 32))
    .replace(/[\u00A0\u202F]/g, ' ');
}

export function cleanScrapedProductName(rawName: string): string {
  const plain = decodeHtmlAndStripTags(rawName)
    .replace(/\r?\n+/g, ' ')
    .replace(/\(\s*neuf\s*(?:[-–—·]|\s)*0\s*km\s*\)/gi, ' ')
    .replace(/(?:[-–—|,·]\s*)?neuf\s*(?:[-–—·]|\s)*0\s*km\b/gi, ' ')
    .replace(/(?:[-–—|,·]\s*)?0\s*km\s*(?:[-–—·]|\s)*neuf\b/gi, ' ')
    .replace(/\s+[-–—|:]\s*$/, '')
    .replace(/^\s*[-–—|:]\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return plain;
}

export function extractRealPriceFromRawText(rawText: string): number | null {
  const decoded = decodeHtmlAndStripTags(rawText).trim();
  if (!decoded) return null;

  // Evaluate line-by-line so monthly/fee context on one line never taints a real price on the next line
  const lines = decoded
    .split(/\r?\n+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  interface PriceCandidate {
    value: number;
    score: number;
  }
  const candidates: PriceCandidate[] = [];

  const patterns: RegExp[] = [
    /(?:prix(?:\s*(?:public|ttc|conseill[eé]|neuf|catalogue|promo|de vente))?|tarif(?:\s*ttc)?|d[eè]s|[àa]\s*partir\s*de)\s*[:=]?\s*(\d[\d\s.,]*)\s*(?:€|euros?\b)/gi,
    /(?:prix(?:\s*(?:public|ttc|conseill[eé]|neuf|catalogue|promo|de vente))?|tarif(?:\s*ttc)?)\s*[:=]\s*(\d[\d\s.,]*)/gi,
    /(\d[\d\s.,]*)\s*(?:€|euros?\b)/gi,
    /(?:€|euros?\b)\s*(\d[\d\s.,]*)/gi,
  ];

  const monthlyRe =
    /(?:\/\s*mois|par\s*mois|mensualit|loa\b|lld\b|cr[eé]dit|apport|loyer|mensuel)/i;
  const ancillaryFeeRe =
    /(?:frais\s*(?:de\s*)?mise\s*[àa]\s*la\s*route|mise\s*[àa]\s*la\s*route|carte\s*grise|immatriculation|forfait\s*(?:de\s*)?(?:livraison|pr[eé]paration)|frais\s*de\s*(?:livraison|port|dossier)|frais\s*annexes)/i;

  for (let lIdx = 0; lIdx < lines.length; lIdx++) {
    const line = lines[lIdx];
    for (let pIdx = 0; pIdx < patterns.length; pIdx++) {
      const re = new RegExp(patterns[pIdx].source, 'gi');
      let match: RegExpExecArray | null;
      while ((match = re.exec(line)) !== null) {
        const numStr = match[1];
        const parsed = parseFrenchDecimal(numStr);
        if (
          parsed === null ||
          !Number.isFinite(parsed) ||
          parsed < 10 ||
          parsed > 250000
        ) {
          continue;
        }

        const start = match.index;
        const end = start + match[0].length;
        const before = line.slice(Math.max(0, start - 50), start);
        const after = line.slice(end, Math.min(line.length, end + 40));
        const fullSnippet = `${before} ${match[0]} ${after}`;

        if (monthlyRe.test(fullSnippet)) continue;
        if (ancillaryFeeRe.test(fullSnippet)) continue;

        let score = 0;
        if (pIdx === 0) score += 120;
        else if (pIdx === 1) score += 90;
        if (
          /(?:prix|d[eè]s|[àa]\s*partir\s*de)\s*[:=]?\s*$/i.test(before) ||
          /^(?:prix|d[eè]s|[àa]\s*partir\s*de)/i.test(match[0])
        ) {
          score += 90;
        }
        if (/^\s*ttc/i.test(after) || /ttc/i.test(match[0])) score += 35;
        if (parsed >= 800) score += 25;
        else if (parsed < 550) score -= 45;
        score -= Math.min(15, lIdx);

        candidates.push({ value: parsed, score });
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    return Number(candidates[0].value.toFixed(2));
  }

  const singleLine = decoded.replace(/\s+/g, ' ').trim();
  if (singleLine.length <= 40) {
    return parseFrenchDecimal(singleLine);
  }
  return null;
}

const KNOWN_MOBILITY_BRANDS = [
  'Aixam',
  'Ligier',
  'Microcar',
  'Chatenet',
  'Casalini',
  'Bellier',
  'Citroën',
  'Citroen',
  'Ami',
  'Opel',
  'Fiat',
  'Topolino',
  'Renault',
  'Mobilize',
  'Microlino',
  'XEV',
  'Yoyo',
  'Jiayuan',
  'Silence',
  'Estrima',
  'Biro',
  'Eli',
  'Erad',
  'Mega',
  'Minauto',
  'e-Aixam',
  'Moustache',
  'Riese & Müller',
  'Cube',
  'Scott',
  'Cannondale',
  'Specialized',
  'Trek',
  'Giant',
  'Haibike',
  'Winora',
  'Lapierre',
  'Gazelle',
  'Kalkhoff',
  'Bulls',
  'Babboe',
  'Urban Arrow',
  'Bakfiets',
  'Yuba',
  'Tern',
  'Cowboy',
  'Tenways',
  'Engwe',
  'Fiido',
  'VanMoof',
  'Segway',
  'Ninebot',
  'Xiaomi',
  'Dualtron',
  'Minimotors',
  'Kaabo',
  'Vsett',
  'Inokim',
  'Pure',
  'Niu',
  'Yadea',
  'Inmotion',
  'Kugoo',
  'Kukirin',
];

const NOISE_SECTION_START_RE =
  /^(?:simule[rz]\s+votre|simulateur\s+(?:de\s+)?(?:financement|cr[eé]dit|loa)|calcule[rz]\s+votre\s+mensualit|[êe]tre\s+rappel[eé]|demande\s+de\s+rappel|rappel\s+gratuit|faq\b|questions?\s+fr[eé]quentes|nos\s+concessions|formulaire\s+de\s+contact|besoin\s+d['’]aide\s*\?|newsletter|avis\s+clients)/i;

const GOOD_SECTION_START_RE =
  /^(?:description|points?\s+cl[eé]s?|pr[eé]sentation|caract[eé]ristiques(?:\s+techniques)?|fiche\s+technique|donn[eé]es\s+techniques|sp[eé]cifications|[eé]quipements?(?:\s+(?:principaux|de\s+s[eé]rie))?|options?\s+incluses?)/i;

const NOISE_LINE_RE =
  /(?:simule[rz]|simulateur|mensualit[eé]|\bloa\b|\blld\b|\/\s*mois\b|par\s*mois\b|financement|apport\s+personnel|dur[eé]e\s*\(mois\)|taeg\s+fixe|un\s+cr[eé]dit\s+vous\s+engage|voir\s+les\s+mentions\s+l[eé]gales|[êe]tre\s+rappel[eé]|rappel\s+gratuit|votre\s+(?:nom|pr[eé]nom|t[eé]l[eé]phone|email|e-mail|message)\s*\*?|code\s+postal|envoyer\s+(?:la|ma)\s+demande|je\s+souhaite\s+[êe]tre\s+recontact[eé]|j['’]accepte\s+(?:la\s+politique|les\s+conditions)|politique\s+de\s+confidentialit|cookies|aller\s+au\s+contenu|mon\s+compte|panier\s*\(\d+\)|ajouter\s+au\s+panier|demander\s+un\s+essai|r[eé]server\s+un\s+essai|frais\s+de\s+mise\s+[àa]\s*la\s*route|^\?\s*$|^faq$)/i;

function extractCleanVehicleSpecsAndDescription(
  rawText: string,
  cleanedName: string,
  defaultCategory: string
): {
  specsObj: Record<string, string>;
  description: string;
  weightKg?: number;
  dimensions?: string;
  brand?: string;
} {
  const decoded = decodeHtmlAndStripTags(rawText || '');
  const rawLines = decoded
    .split(/\r?\n+/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => l.length >= 2);

  // 1. Filter out simulator, callback form, FAQ, cookie & nav lines
  const cleanLines: string[] = [];
  const narrativeCandidateLines: string[] = [];
  let inNoiseSection = false;
  let inDescriptionSection = false;
  let inSpecsSection = false;
  let inEquipmentsSection = false;
  const descriptionParts: string[] = [];
  const equipmentItems: string[] = [];
  const rawKeyValues: Array<{ key: string; value: string }> = [];

  for (const line of rawLines) {
    if (GOOD_SECTION_START_RE.test(line)) {
      inNoiseSection = false;
      const lower = line.toLowerCase();
      inDescriptionSection =
        /description|points?\s+cl[eé]s?|pr[eé]sentation/.test(lower);
      inEquipmentsSection = /[eé]quipements?|options?\s+incluses?/.test(lower);
      inSpecsSection =
        /caract[eé]ristiques|fiche\s+technique|donn[eé]es\s+techniques|sp[eé]cifications/.test(
          lower
        );
      // If line has content after colon ("Description : ..."), keep tail
      const cIdx = line.indexOf(':');
      if (cIdx > 0 && line.slice(cIdx + 1).trim().length > 10) {
        const tail = line.slice(cIdx + 1).trim();
        cleanLines.push(tail);
        if (inDescriptionSection) descriptionParts.push(tail);
      }
      continue;
    }

    if (NOISE_SECTION_START_RE.test(line)) {
      inNoiseSection = true;
      inDescriptionSection = false;
      inSpecsSection = false;
      inEquipmentsSection = false;
      continue;
    }

    // Stop FAQ questions cleanly even inside mixed blocks
    if (/^Q\s*\d*\s*[:.-]\s*/i.test(line) || (line.endsWith('?') && line.length > 20)) {
      inNoiseSection = true;
      continue;
    }

    if (inNoiseSection || NOISE_LINE_RE.test(line)) {
      continue;
    }

    // Skip pure URLs, single punctuation, pure price-only fragments
    if (/^https?:\/\//i.test(line)) continue;
    if (/^(?:prix|tarif|d[eè]s)?\s*\d[\d\s.,]*\s*(?:€|eur)\s*(?:ttc|ht)?$/i.test(line)) continue;

    cleanLines.push(line);

    const colonIdx = line.indexOf(':');
    const dashMatch = line.match(/^([^–—-]+?)\s+[–—-]\s+(.+)$/);
    let isKeyValLine = false;
    if (colonIdx > 1 && colonIdx < 50) {
      const k = line.slice(0, colonIdx).replace(/^[-*•\s]+/, '').trim();
      const v = line.slice(colonIdx + 1).trim();
      if (
        k &&
        v &&
        v.length <= 220 &&
        !/^(?:prix|mensualit|t[eé]l|email|e-mail|adresse|faq|question)/i.test(k)
      ) {
        rawKeyValues.push({ key: k, value: v });
        isKeyValLine = true;
      }
    } else if (dashMatch && !inDescriptionSection) {
      const k = dashMatch[1].replace(/^[-*•\s]+/, '').trim();
      const v = dashMatch[2].trim();
      if (k && v && k.length <= 42 && v.length <= 160) {
        rawKeyValues.push({ key: k, value: v });
        isKeyValLine = true;
      }
    }

    if (inEquipmentsSection) {
      const item = line.replace(/^[-*•\d.)\s]+/, '').trim();
      if (item.length >= 3 && item.length <= 90 && !item.includes(':')) {
        equipmentItems.push(item);
      }
    } else if (inDescriptionSection && line.length >= 18 && !isKeyValLine) {
      descriptionParts.push(line.replace(/^[-*•\s]+/, '').trim());
    } else if (!inSpecsSection && !isKeyValLine && line.length >= 32) {
      narrativeCandidateLines.push(line.replace(/^[-*•\s]+/, '').trim());
    }
  }

  const fullCleanText = cleanLines.join(' \n ');

  const findKvValue = (keyRe: RegExp): string => {
    const hit = rawKeyValues.find((kv) => keyRe.test(kv.key));
    return hit ? hit.value : '';
  };

  // 2. Build canonical structured specs table
  const specsObj: Record<string, string> = {};

  // Marque
  let detectedBrand = findKvValue(/^(?:marque|brand|constructeur|fabricant)$/i);
  if (!detectedBrand) {
    const haystack = `${cleanedName} ${fullCleanText.slice(0, 600)}`;
    const matchedBrand = KNOWN_MOBILITY_BRANDS.find((b) =>
      new RegExp(`\\b${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(
        haystack
      )
    );
    if (matchedBrand) detectedBrand = matchedBrand;
  }
  if (detectedBrand) {
    specsObj['Marque'] = detectedBrand;
  }

  // Catégorie / Homologation
  let homologationVal = findKvValue(
    /(?:cat[eé]gorie|homologation|permis|classe|type\s*de\s*v[eé]hicule)/i
  );
  if (!homologationVal) {
    if (/\bL6e\b/i.test(fullCleanText) || /quadricycle\s*l[eé]ger/i.test(fullCleanText) || /sans\s*permis/i.test(`${cleanedName} ${fullCleanText}`)) {
      homologationVal = 'Quadricycle léger L6e - Sans permis';
    } else if (/\bL7e\b/i.test(fullCleanText)) {
      homologationVal = 'Quadricycle lourd L7e';
    } else if (/EN\s*15194/i.test(fullCleanText)) {
      homologationVal = 'VAE homologué CE EN 15194';
    } else if (/EN\s*17128/i.test(fullCleanText)) {
      homologationVal = 'EDPM homologué CE EN 17128';
    } else if (/voiture sans permis|vsp|quadricycle/i.test(defaultCategory)) {
      homologationVal = 'Quadricycle léger L6e - Sans permis';
    } else if (defaultCategory) {
      homologationVal = defaultCategory;
    }
  }
  if (homologationVal) {
    specsObj['Catégorie / Homologation'] = homologationVal;
  }

  // Autonomie
  let autonomyVal = findKvValue(/autonomie|range/i);
  if (!autonomyVal) {
    const m =
      fullCleanText.match(
        /autonomie(?:\s*(?:max(?:imale)?|jusqu['’][àa]|wltc|wmtc|r[eé]elle))?\s*[:\-]?\s*(?:jusqu['’][àa]\s*)?(\d+(?:\s*(?:[àa]|-)\s*\d+)?\s*km(?:\s*(?:WLTC|WMTC))?)/i
      ) ||
      fullCleanText.match(/jusqu['’][àa]\s*(\d+(?:\s*(?:[àa]|-)\s*\d+)?\s*km)\b/i);
    if (m) autonomyVal = m[1].replace(/\s+/g, ' ').trim();
  }
  if (autonomyVal) {
    specsObj['Autonomie'] = autonomyVal;
  }

  // Puissance moteur
  let powerVal = findKvValue(/(?:puissance(?:\s*moteur)?|moteur|motorisation)/i);
  if (!powerVal) {
    const m = fullCleanText.match(
      /(?:puissance(?:\s*moteur)?|moteur(?:\s*[eé]lectrique)?)\s*[:\-]?\s*([^\n.;,]{0,25}?\d+(?:[.,]\d+)?\s*(?:kW|W|ch|Nm)[^\n.;,]{0,20})/i
    );
    if (m) powerVal = m[1].replace(/\s+/g, ' ').trim();
  }
  if (powerVal) {
    specsObj['Puissance moteur'] = powerVal;
  }

  // Capacité batterie
  let batteryVal = findKvValue(/(?:capacit[eé]\s*batterie|batterie)/i);
  if (!batteryVal) {
    const m = fullCleanText.match(
      /(?:batterie(?:\s*(?:lithium|lfp|li-ion|plomb|gel))?|capacit[eé])\s*[:\-]?\s*([^\n.;,]{0,25}?\d+(?:[.,]\d+)?\s*(?:kWh|Wh|Ah)[^\n.;,]{0,25})/i
    );
    if (m) batteryVal = m[1].replace(/\s+/g, ' ').trim();
  }
  if (batteryVal) {
    specsObj['Capacité batterie'] = batteryVal;
  }

  // Temps de recharge
  let chargeVal = findKvValue(/(?:temps\s*de\s*(?:re)?charge|recharge|charge)/i);
  if (!chargeVal) {
    const m = fullCleanText.match(
      /(?:temps\s*de\s*(?:re)?charge|recharge(?:\s*compl[eè]te)?)\s*[:\-]?\s*(\d+(?:[.,]\d+)?(?:\s*(?:[àa]|-)\s*\d+(?:[.,]\d+)?)?\s*(?:h\d*|heures?|min))/i
    );
    if (m) chargeVal = m[1].replace(/\s+/g, ' ').trim();
  }
  if (chargeVal) {
    specsObj['Temps de recharge'] = chargeVal;
  }

  // Vitesse maximale
  let speedVal = findKvValue(/vitesse(?:\s*max(?:imale)?)?/i);
  if (!speedVal) {
    const m =
      fullCleanText.match(
        /vitesse\s*(?:max(?:imale)?|de\s*pointe|brid[eé]e)?\s*[:\-]?\s*(\d+\s*km\/h)/i
      ) || fullCleanText.match(/\b(25|45|80|90)\s*km\/h\b/i);
    if (m) {
      speedVal = m[1].includes('km/h') ? m[1] : `${m[1]} km/h`;
    }
  }
  if (speedVal) {
    specsObj['Vitesse maximale'] = speedVal;
  }

  // Places
  let seatsVal = findKvValue(/(?:nombre\s*de\s*)?places|capacit[eé]\s*d['’]accueil/i);
  if (!seatsVal) {
    const m = fullCleanText.match(/\b(\d)\s*places\b/i);
    if (m) seatsVal = `${m[1]} places`;
  }
  if (seatsVal) {
    specsObj['Places'] = seatsVal;
  }

  // Dimensions
  let dimensionsVal = findKvValue(/dimensions?|gabarit|longueur/i);
  if (!dimensionsVal) {
    const m = fullCleanText.match(
      /(?:dimensions?\s*[:\-]?\s*)?(\d{2,4}\s*[x×*]\s*\d{2,4}\s*[x×*]\s*\d{2,4}\s*(?:mm|cm|m)?)/i
    );
    if (m) dimensionsVal = m[1].replace(/\s+/g, ' ').trim();
  }
  if (dimensionsVal) {
    specsObj['Dimensions'] = dimensionsVal;
  }

  // Poids
  let weightVal = findKvValue(/poids|masse/i);
  let numericWeightKg: number | undefined;
  if (!weightVal) {
    const m = fullCleanText.match(
      /poids(?:\s*(?:[àa]\s*vide|total|net))?\s*[:\-]?\s*(\d+(?:[.,]\d+)?\s*kg)/i
    );
    if (m) weightVal = m[1].replace(/\s+/g, ' ').trim();
  }
  if (weightVal) {
    specsObj['Poids'] = weightVal;
    const wNum = parseFrenchDecimal(weightVal);
    if (wNum !== null && wNum > 0 && wNum < 5000) {
      numericWeightKg = Number(wNum.toFixed(2));
    }
  }

  // Équipements principaux
  let equipmentsVal = findKvValue(/[eé]quipements?(?:\s*(?:principaux|de\s*s[eé]rie))?/i);
  if (!equipmentsVal && equipmentItems.length > 0) {
    equipmentsVal = equipmentItems.slice(0, 8).join(', ');
  }
  if (!equipmentsVal) {
    const equipKeywords = [
      'caméra de recul',
      'radar de recul',
      'écran tactile',
      'carplay',
      'android auto',
      'bluetooth',
      'climatisation',
      'chauffage',
      'vitres électriques',
      'fermeture centralisée',
      'jantes alliage',
      'phares led',
      'freins à disque',
      'freinage hydraulique',
      'toit panoramique',
      'sièges chauffants',
      'prise 220v',
    ];
    const foundEquips = equipKeywords.filter((kw) =>
      new RegExp(kw, 'i').test(fullCleanText)
    );
    if (foundEquips.length > 0) {
      equipmentsVal = foundEquips
        .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
        .join(', ');
    }
  }
  if (equipmentsVal) {
    specsObj['Équipements principaux'] = equipmentsVal.slice(0, 240);
  }

  // Keep any remaining clean technical Key:Value pairs not yet covered
  const coveredRe =
    /^(?:marque|brand|constructeur|fabricant|cat[eé]gorie|homologation|permis|autonomie|range|puissance|moteur|motorisation|batterie|capacit[eé]|temps\s*de\s*(?:re)?charge|recharge|vitesse|places|dimensions?|gabarit|poids|masse|[eé]quipements?)$/i;
  for (const kv of rawKeyValues) {
    if (coveredRe.test(kv.key)) continue;
    if (!specsObj[kv.key] && Object.keys(specsObj).length < 18) {
      specsObj[kv.key] = kv.value;
    }
  }

  // 3. Build Clean Narrative Description
  const sourceParagraphs =
    descriptionParts.length > 0 ? descriptionParts : narrativeCandidateLines;
  const uniqueParagraphs: string[] = [];
  const seenPara = new Set<string>();
  for (const part of sourceParagraphs) {
    const norm = part.toLowerCase();
    if (norm === cleanedName.toLowerCase()) continue;
    if (seenPara.has(norm)) continue;
    seenPara.add(norm);
    uniqueParagraphs.push(part);
    if (uniqueParagraphs.join('\n\n').length >= 1100) break;
  }

  let description = uniqueParagraphs.join('\n\n').trim().slice(0, 1200);
  if (!description) {
    const summaryBits = [
      specsObj['Catégorie / Homologation'],
      specsObj['Autonomie'] ? `autonomie ${specsObj['Autonomie']}` : '',
      specsObj['Vitesse maximale']
        ? `vitesse max ${specsObj['Vitesse maximale']}`
        : '',
      specsObj['Puissance moteur']
        ? `motorisation ${specsObj['Puissance moteur']}`
        : '',
    ].filter(Boolean);
    description =
      summaryBits.length > 0
        ? `${cleanedName} — ${summaryBits.join(', ')}. Modèle sélectionné et contrôlé CE.`
        : `${cleanedName} — Modèle sélectionné et contrôlé CE.`;
  }

  return {
    specsObj,
    description,
    weightKg: numericWeightKg,
    dimensions: dimensionsVal || undefined,
    brand: detectedBrand || undefined,
  };
}

function buildSpecsJsonFromTechBlock(
  rawText: string,
  cleanedName = '',
  defaultCategory = ''
): string {
  const text = rawText.trim();
  if (!text) return '';
  try {
    const parsed = JSON.parse(text) as unknown;
    if (parsed && typeof parsed === 'object') {
      return JSON.stringify(parsed);
    }
  } catch {
    // Parse raw text block
  }

  const { specsObj } = extractCleanVehicleSpecsAndDescription(
    text,
    cleanedName,
    defaultCategory
  );
  if (Object.keys(specsObj).length > 0) {
    return JSON.stringify(specsObj);
  }
  return '';
}

export interface WebScraperCleanStats {
  productsCleaned: number;
  hdPhotosConverted: number;
  totalPhotos: number;
  skusGenerated: number;
  detectedColumns: {
    nameCol?: string;
    priceCol?: string;
    specsCol?: string;
    descCol?: string;
    skuCol?: string;
    categoryCol?: string;
    imageCols: string[];
  };
}

export function cleanWebScraperRawCsv(
  rawContent: string,
  defaultCategory: string = 'Vélo électrique'
): {
  cleanedCsv: string;
  stats: WebScraperCleanStats;
} {
  const table = parseCsvTable(rawContent);
  if (table.headers.length === 0 || table.rows.length === 0) {
    return {
      cleanedCsv: rawContent,
      stats: {
        productsCleaned: 0,
        hdPhotosConverted: 0,
        totalPhotos: 0,
        skusGenerated: 0,
        detectedColumns: { imageCols: [] },
      },
    };
  }

  const headers = table.headers;
  const rows = table.rows;
  // Strictly ignore parasitic Web Scraper columns: web_scraper_order, web_scraper_start_url, link1, image2, data3, etc.
  const ignoreHeaderRe =
    /^(web[-_]?scraper[-_]?order|web[-_]?scraper[-_]?start[-_]?url|pagination|link\d*|image2|image[2-9]\d*|data3|.*[-_]href)$/i;

  const isUrlLike = (v: string) => /^https?:\/\//i.test(v.trim());
  const isImageUrl = (v: string) =>
    /https?:\/\/[^\s"'<>]+/i.test(v) &&
    (/\.(jpe?g|png|webp|avif|gif)(\?|$)/i.test(v) ||
      /[?&](?:width|w|format)=/i.test(v) ||
      /\/(?:cdn\/shop|images|media|img|uploads)\//i.test(v));

  const findHeaderByPatterns = (patterns: RegExp[]): string => {
    for (const pat of patterns) {
      const hit = headers.find(
        (h) => !ignoreHeaderRe.test(h) && pat.test(normalizeHeaderToken(h))
      );
      if (hit) return hit;
    }
    return '';
  };

  // Detect image columns: if "image1" exists, strictly use ONLY "image1" (ignoring image2 / link1)
  const exactImage1Col = headers.find(
    (h) => normalizeHeaderToken(h) === 'image1'
  );
  const imageColsSet = new Set<string>();
  if (exactImage1Col) {
    imageColsSet.add(exactImage1Col);
  } else {
    for (const h of headers) {
      if (ignoreHeaderRe.test(h)) continue;
      const norm = normalizeHeaderToken(h);
      if (/(image|img|photo|gallery|thumbnail|visuel|pic)/i.test(norm)) {
        const hasAnyUrl = rows.some((r) => /https?:\/\//i.test(r[h] || ''));
        if (hasAnyUrl) imageColsSet.add(h);
      } else {
        const sampleImgCount = rows
          .slice(0, 12)
          .filter((r) => isImageUrl(r[h] || '')).length;
        if (sampleImgCount > 0) imageColsSet.add(h);
      }
    }
  }
  const imageCols = Array.from(imageColsSet);

  const skuCol = findHeaderByPatterns([
    /^sku$/,
    /^ref/,
    /^reference$/,
    /^code/,
    /^ean$/,
  ]);
  const categoryCol = findHeaderByPatterns([
    /categorie/,
    /category/,
    /univers/,
    /segment/,
    /type/,
  ]);

  let nameCol = findHeaderByPatterns([
    /^nom$/,
    /^name$/,
    /^data1$/,
    /titre/,
    /title/,
    /produit/,
    /product/,
    /^h1$/,
    /designation/,
  ]);

  let priceCol = findHeaderByPatterns([
    /prix ttc/,
    /price_ttc/,
    /prix/,
    /price/,
    /tarif/,
    /montant/,
    /cost/,
  ]);
  const exactData2Col = findHeaderByPatterns([/^data2$/]);

  if (!priceCol) {
    if (
      exactData2Col &&
      rows.some((r) => /(?:\d[\d\s.,]*\s*(?:€|eur)|(?:€|eur)\s*\d)/i.test(r[exactData2Col] || ''))
    ) {
      priceCol = exactData2Col;
    } else {
      priceCol =
        headers.find(
          (h) =>
            !ignoreHeaderRe.test(h) &&
            !imageColsSet.has(h) &&
            h !== nameCol &&
            rows.some((r) =>
              /(?:\d[\d\s.,]*\s*(?:€|eur)|(?:€|eur)\s*\d)/i.test(r[h] || '')
            )
        ) || '';
    }
  }

  let specsCol = findHeaderByPatterns([
    /caracteristiques/,
    /specs/,
    /technique/,
    /fiche/,
    /attributs/,
    /details/,
    /^data2$/,
  ]);
  const descCol = findHeaderByPatterns([
    /description/,
    /resume/,
    /texte/,
    /about/,
    /detail/,
    /^data2$/,
  ]);

  if (!nameCol) {
    nameCol =
      headers.find((h) => {
        if (
          ignoreHeaderRe.test(h) ||
          imageColsSet.has(h) ||
          h === priceCol ||
          h === specsCol ||
          h === skuCol
        ) {
          return false;
        }
        const vals = rows.map((r) => (r[h] || '').trim()).filter(Boolean);
        if (vals.length === 0) return false;
        const avgLen = vals.reduce((s, v) => s + v.length, 0) / vals.length;
        return !isUrlLike(vals[0]) && avgLen >= 4 && avgLen <= 140;
      }) || '';
  }

  if (!specsCol && descCol) {
    const looksStructured = rows.some((r) => /[:\n]/.test(r[descCol] || ''));
    if (looksStructured) specsCol = descCol;
  }
  if (!specsCol) {
    const candidate = headers.find((h) => {
      if (
        ignoreHeaderRe.test(h) ||
        imageColsSet.has(h) ||
        h === nameCol ||
        h === priceCol ||
        h === skuCol
      ) {
        return false;
      }
      const vals = rows.map((r) => (r[h] || '').trim()).filter(Boolean);
      return vals.some((v) => v.includes('\n') || (v.includes(':') && v.length > 30));
    });
    if (candidate) specsCol = candidate;
  }

  const outHeaders = [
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

  const weightCol = findHeaderByPatterns([/poids/, /weight/, /masse/]);
  const stockCol = findHeaderByPatterns([/stock/, /qty/, /quantite/, /dispo/]);
  const dimCol = findHeaderByPatterns([/dimension/, /taille/, /format/]);
  const eanCol = findHeaderByPatterns([/^ean/, /gtin/, /barcode/]);
  const vatCol = findHeaderByPatterns([/^tva/, /^vat/, /mwst/]);

  let productsCleaned = 0;
  let hdPhotosConverted = 0;
  let totalPhotos = 0;
  let skusGenerated = 0;

  const cleanedRows: string[][] = [];

  for (let i = 0; i < rows.length; i++) {
    const rawRow = rows[i];
    const rawName = nameCol ? rawRow[nameCol] || '' : '';
    const nameVal = cleanScrapedProductName(rawName);
    if (!nameVal) continue;

    productsCleaned += 1;

    // 1. SKU (auto IMP-001, IMP-002 if missing or empty)
    const rawSku = skuCol ? (rawRow[skuCol] || '').trim() : '';
    let finalSku = rawSku;
    if (!finalSku) {
      skusGenerated += 1;
      finalSku = `IMP-${String(productsCleaned).padStart(3, '0')}`;
    }

    const eanVal = eanCol ? (rawRow[eanCol] || '').trim() : '';

    // 2. Category (use defaultCategory if column absent or empty)
    const rawCat = categoryCol ? (rawRow[categoryCol] || '').trim() : '';
    const finalCat = rawCat || defaultCategory || 'Vélo électrique';

    // 3. Real price cleaning (prioritize "Prix..." / "dès...", ignore LOA & mise-à-la-route fees)
    const parsedVat = vatCol ? parseFrenchDecimal(rawRow[vatCol]) : null;
    const vatPct =
      parsedVat !== null && parsedVat >= 0 && parsedVat <= 50 ? parsedVat : 20;

    const rawPriceVal = priceCol ? rawRow[priceCol] || '' : exactData2Col ? rawRow[exactData2Col] || '' : '';
    const cleanedPriceTtc = extractRealPriceFromRawText(rawPriceVal);
    const priceTtc =
      cleanedPriceTtc !== null && cleanedPriceTtc > 0
        ? Number(cleanedPriceTtc.toFixed(2))
        : 490;
    const priceHt = Number((priceTtc / (1 + vatPct / 100)).toFixed(2));

    // 4. Stock, weight, dimensions
    const parsedStock = stockCol ? parseFrenchDecimal(rawRow[stockCol]) : null;
    const stockVal =
      parsedStock !== null && parsedStock >= 0 ? Math.round(parsedStock) : 5;

    // 5. Clean Technical Specs & Clean Narrative Description from data2 / specsCol / descCol
    const rawSpecsText = specsCol ? (rawRow[specsCol] || '').trim() : '';
    const rawDescText = descCol ? (rawRow[descCol] || '').trim() : '';
    const combinedTechText =
      rawSpecsText && rawDescText && rawSpecsText !== rawDescText
        ? `${rawDescText}\n${rawSpecsText}`
        : rawSpecsText || rawDescText;

    const extracted = extractCleanVehicleSpecsAndDescription(
      combinedTechText,
      nameVal,
      finalCat
    );
    const finalDesc = extracted.description;
    const specsJson =
      Object.keys(extracted.specsObj).length > 0
        ? JSON.stringify(extracted.specsObj)
        : buildSpecsJsonFromTechBlock(combinedTechText, nameVal, finalCat);

    const parsedWeight = weightCol ? parseFrenchDecimal(rawRow[weightCol]) : null;
    const weightVal =
      parsedWeight !== null && parsedWeight > 0
        ? Number(parsedWeight.toFixed(2))
        : extracted.weightKg || 20;

    const dimVal =
      (dimCol ? (rawRow[dimCol] || '').trim() : '') || extracted.dimensions || '';

    // 6. HD Images extraction (strictly from image1 when present) & thumbnail cleanup
    const seenUrls = new Set<string>();
    const hdUrls: string[] = [];
    const colsToCheck = imageCols.length > 0 ? imageCols : headers.filter((h) => !ignoreHeaderRe.test(h));
    for (const col of colsToCheck) {
      const cellVal = rawRow[col] || '';
      if (!cellVal || !/https?:\/\//i.test(cellVal)) continue;
      const fragments = cellVal
        .split(/[\r\n|]+|\s+(?=https?:\/\/)/)
        .flatMap((part) => part.split(/(?<=\S),(?=https?:\/\/)/))
        .map((s) => s.replace(/^["'\[\s]+|["'\]\s]+$/g, '').trim())
        .filter((s) => /^https?:\/\//i.test(s));

      for (const frag of fragments) {
        const { url: hdUrl, upgraded } = upgradeImageUrlToHd(frag);
        if (hdUrl && !seenUrls.has(hdUrl)) {
          seenUrls.add(hdUrl);
          hdUrls.push(hdUrl);
          totalPhotos += 1;
          if (upgraded) hdPhotosConverted += 1;
        }
      }
    }

    cleanedRows.push([
      finalSku,
      eanVal,
      nameVal,
      finalCat,
      priceHt.toFixed(2),
      String(vatPct),
      priceTtc.toFixed(2),
      String(stockVal),
      String(weightVal),
      dimVal,
      finalDesc,
      specsJson,
      hdUrls.join('|'),
    ]);
  }

  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const cleanedCsv = [
    outHeaders.map(esc).join(';'),
    ...cleanedRows.map((r) => r.map(esc).join(';')),
  ].join('\n');

  return {
    cleanedCsv,
    stats: {
      productsCleaned,
      hdPhotosConverted,
      totalPhotos,
      skusGenerated,
      detectedColumns: {
        nameCol: nameCol || undefined,
        priceCol: priceCol || undefined,
        specsCol: specsCol || undefined,
        descCol: descCol || undefined,
        skuCol: skuCol || undefined,
        categoryCol: categoryCol || undefined,
        imageCols,
      },
    },
  };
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
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const obj = entry as Record<string, unknown>;
        const label = (obj.label ?? obj.key ?? obj.name) as
          | Record<string, string>
          | string
          | undefined;
        const val = (obj.value ?? obj.val) as
          | Record<string, string>
          | string
          | number
          | undefined;
        const labelFr =
          typeof label === 'string'
            ? label.trim()
            : (label?.fr || label?.en || label?.de || '').trim();
        const valFr =
          typeof val === 'string' || typeof val === 'number'
            ? String(val).trim()
            : (val?.fr || val?.en || val?.de || '').trim();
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

  // Handle plain Record<string, string | number> object directly
  if (typeof raw === 'object') {
    return Object.entries(raw as Record<string, unknown>)
      .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
      .map(([k, v]) => {
        const keyClean = k.trim();
        const val =
          typeof v === 'object' && v !== null
            ? String(
                (v as Record<string, unknown>).fr ||
                  (v as Record<string, unknown>).en ||
                  (v as Record<string, unknown>).de ||
                  ''
              ).trim()
            : String(v).trim();
        if (!keyClean || !val) return null;
        return {
          label: { fr: keyClean, de: keyClean, en: keyClean },
          value: { fr: val, de: val, en: val },
        } satisfies ProductSpec;
      })
      .filter((s): s is ProductSpec => Boolean(s));
  }

  const text = String(raw).trim();
  if (!text) return [];
  try {
    const decoded = JSON.parse(text) as unknown;
    if (decoded && typeof decoded === 'object') {
      return parseSpecsJsonSafe(decoded);
    }
  } catch {
    // Fallback pipe / newline / semicolon syntax: "Moteur: 250W | Batterie: 625Wh" or "Moteur: 250W\nBatterie: 625Wh"
    if (text.includes(':')) {
      return text
        .split(/[|\r\n;]+/)
        .map((pair) => {
          const idx = pair.indexOf(':');
          if (idx <= 0) return null;
          const k = pair.slice(0, idx).replace(/^[-*•\s]+/, '').trim();
          const v = pair.slice(idx + 1).trim();
          if (!k || !v || k.length > 60) return null;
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
  const isElectricScooterMatch =
    !norm.includes('trottinette') &&
    (norm.includes('electric_scooter') ||
      norm.includes('scooter electrique') ||
      norm.includes('scooters electriques') ||
      norm.includes('scooter urbain') ||
      norm.includes('50cc') ||
      norm.includes('125cc') ||
      norm.includes('l1e') ||
      norm.includes('l3e') ||
      norm.includes('elektroroller') ||
      norm.includes('moped'));

  if (isElectricScooterMatch) {
    const subCategory =
      norm.includes('125cc') || norm.includes('l3e')
        ? 'Scooters 125cc équiv.'
        : norm.includes('accessoire') || norm.includes('batterie')
        ? 'Accessoires & Batteries Scooters'
        : 'Scooters Urbains 50cc équiv.';
    return {
      category: 'electric_scooters',
      subCategory,
      isDropship: false,
    };
  }
  if (norm.includes('trottinette') || norm.includes('scooter')) {
    return { category: 'scooters', subCategory: 'trottinettes', isDropship: false };
  }
  if (
    norm.includes('evolutif') ||
    norm.includes('kiddymove') ||
    norm.includes('4-en-1') ||
    norm.includes('6-en-1')
  ) {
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
      'caractéristiques',
      'technical_specs',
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

  const brandFromSpec = specs.find((s) => /^(?:marque|brand)$/i.test(s.label.fr))?.value.fr;
  const brand = String(row.brand || row.Marque || brandFromSpec || '').trim() || undefined;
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

  const explicitSubCategory = String(row.subCategory || '').trim();
  const finalSubCategory = explicitSubCategory || subCategory;

  return {
    id,
    sku,
    ean,
    brand,
    category,
    subCategory: finalSubCategory,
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
  const chargeSpec = n.specs.find((s) => /recharge|charge/i.test(s.label.fr))?.value.fr;
  const homologSpec = n.specs.find((s) => /homolog|cat[eé]gorie/i.test(s.label.fr))?.value.fr;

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
      fr:
        homologSpec ||
        (n.isDropship
          ? 'Expédition directe fournisseur européen · Homologation CE L6e'
          : 'Import catalogue certifié CE · Préparé en France'),
      de: homologSpec || 'CE-geprüftes Elektromodell · Direktversand / Lager DE-FR',
      en: homologSpec || 'CE Certified Electric Mobility',
    },
    description: { fr: n.descriptionFr, de: n.descriptionFr, en: n.descriptionFr },
    priceEur: n.priceEur,
    priceHtEur: n.priceHtEur,
    vatRatePercent: n.vatRatePercent,
    weightKg: n.weightKg,
    isBulky:
      n.category === 'quadricycles' ||
      n.category === 'ebikes' ||
      n.category === 'electric_scooters',
    dimensions: n.dimensions,
    image: n.image,
    gallery: n.gallery,
    videoUrl: n.videoUrl,
    inStock: n.stockCount > 0,
    stockCount: n.stockCount,
    rating: 4.9,
    reviewCount: 1,
    homologation: {
      fr:
        homologSpec ||
        (n.category === 'quadricycles'
          ? 'CE L6e sans permis'
          : n.category === 'electric_scooters'
          ? 'CE L1e-B / L3e · Équivalent 50cc/125cc'
          : 'CE EN 15194 / CE Certifié'),
      de: homologSpec || 'EU/CE Zertifiziert',
      en: homologSpec || 'EU CE Certified',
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
        fr:
          speedSpec ||
          (n.category === 'quadricycles' || n.category === 'electric_scooters'
            ? '45 km/h'
            : '25 km/h'),
        de:
          speedSpec ||
          (n.category === 'quadricycles' || n.category === 'electric_scooters'
            ? '45 km/h'
            : '25 km/h'),
        en:
          speedSpec ||
          (n.category === 'quadricycles' || n.category === 'electric_scooters'
            ? '45 km/h'
            : '25 km/h'),
      },
      power: {
        fr:
          powerSpec ||
          (n.category === 'quadricycles'
            ? '6 kW'
            : n.category === 'electric_scooters'
            ? '3 kW'
            : '250 W'),
        de:
          powerSpec ||
          (n.category === 'quadricycles'
            ? '6 kW'
            : n.category === 'electric_scooters'
            ? '3 kW'
            : '250 W'),
        en:
          powerSpec ||
          (n.category === 'quadricycles'
            ? '6 kW'
            : n.category === 'electric_scooters'
            ? '3 kW'
            : '250 W'),
      },
      weight: { fr: `${n.weightKg} kg`, de: `${n.weightKg} kg`, en: `${n.weightKg} kg` },
      chargingTime: {
        fr: chargeSpec || '4h00',
        de: chargeSpec || '4h00',
        en: chargeSpec || '4h00',
      },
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
