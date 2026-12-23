/**
 * Automatic sanitization & rebranding pipeline for externally extracted catalog items.
 * Strips source store branding, domain names, URLs, emails, phone numbers, social handles,
 * copyright/legal notices, promo codes, external shipping references, and raw HTML,
 * then adapts copy cleanly to the store's own brand identity.
 */

export interface RawImportedSpec {
  label: string;
  value: string;
}

export interface SanitizeProductInput {
  title: string;
  description?: string | null;
  sourceUrl?: string | null;
  specs?: RawImportedSpec[];
  companyName: string;
  categoryLabel?: string;
}

export interface SanitizedProductOutput {
  title: string;
  subtitle: string;
  description: string;
  specs: RawImportedSpec[];
  strippedTokens: string[];
  changesApplied: number;
}

const GENERIC_DOMAIN_WORDS = new Set([
  'www',
  'shop',
  'store',
  'boutique',
  'market',
  'online',
  'official',
  'officiel',
  'france',
  'paris',
  'europe',
  'direct',
  'group',
  'groupe',
  'velo',
  'velos',
  'bike',
  'bikes',
  'ebike',
  'ebikes',
  'scooter',
  'scooters',
  'trottinette',
  'trottinettes',
  'mobility',
  'mobilite',
  'electrique',
  'electric',
  'sport',
  'sports',
  'cycle',
  'cycles',
  'ride',
  'auto',
  'moto',
  'parts',
  'pieces',
  'tech',
  'pro',
  'eco',
]);

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractSourceBrandTokens(sourceUrl?: string | null): string[] {
  if (!sourceUrl) return [];
  const tokens = new Set<string>();
  try {
    const parsed = new URL(sourceUrl.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host.length >= 4) {
      tokens.add(host);
    }
    const parts = host.split('.');
    // Drop TLD(s) like .com, .fr, .co.uk
    const domainParts = parts.length > 1 ? parts.slice(0, -1) : parts;
    for (const dp of domainParts) {
      if (dp.length >= 3 && !GENERIC_DOMAIN_WORDS.has(dp)) {
        tokens.add(dp);
      }
      // Split hyphenated domain words (only keep distinctive ones >= 4 chars)
      const subParts = dp.split(/[-_]+/);
      if (subParts.length > 1) {
        const joined = subParts.join(' ');
        if (joined.length >= 5) tokens.add(joined);
        for (const sp of subParts) {
          if (sp.length >= 4 && !GENERIC_DOMAIN_WORDS.has(sp)) {
            tokens.add(sp);
          }
        }
      }
    }
  } catch {
    // ignore malformed URLs
  }
  // Sort longest first so multi-word names strip before sub-tokens
  return Array.from(tokens).sort((a, b) => b.length - a.length);
}

function stripHtmlAndEntities(raw: string): string {
  let text = raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '. ')
    .replace(/<[^>]+>/g, ' ');

  const entities: Record<string, string> = {
    '&nbsp;': ' ',
    '&amp;': '&',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&lt;': '<',
    '&gt;': '>',
    '&euro;': '€',
    '&copy;': '©',
    '&reg;': '®',
    '&trade;': '™',
    '&ndash;': '-',
    '&mdash;': '-',
  };
  for (const [ent, rep] of Object.entries(entities)) {
    text = text.replace(new RegExp(ent, 'gi'), rep);
  }
  return text;
}

const CONTACT_AND_NOISE_PATTERNS: RegExp[] = [
  // Full URLs & www links
  /https?:\/\/[^\s)>,;"']+/gi,
  /\bwww\.[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\/[^\s)>,;"']*)?/gi,
  // Email addresses
  /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi,
  // Social handles
  /(?:^|\s)@[a-z0-9._]{3,30}\b/gi,
  // Phone numbers (international + FR/DE/EU formats)
  /(?:\+|00)\d{1,3}[\s.-]?(?:\(0\))?[\d\s.-]{7,16}\d/g,
  /\b0[1-9](?:[\s.-]?\d{2}){4}\b/g,
  // Copyright / trademark / all rights reserved lines
  /©\s*[^.!?\n]{0,100}/gi,
  /tous droits r[eé]serv[eé]s[^.!?\n]{0,60}/gi,
  /all rights reserved[^.!?\n]{0,60}/gi,
  /alle rechte vorbehalten[^.!?\n]{0,60}/gi,
  // WhatsApp / social / promo code CTAs
  /(?:contactez[- ]nous|appelez[- ]nous|disponible sur|suivez[- ]nous|rejoignez[- ]nous|écrivez[- ]nous)\s*(?:sur|au|par|via|:)?[^.!?\n]{0,120}/gi,
  /\bwhatsapp\b[^.!?\n]{0,80}/gi,
  /\bcode\s*promo\s*[:=-]?\s*[A-Z0-9_-]{3,20}/gi,
  /\bpromo\s*code\s*[:=-]?\s*[A-Z0-9_-]{3,20}/gi,
  /\b(?:livraison gratuite|exp[eé]di[eé]|vendu et exp[eé]di[eé]|exclusivit[eé]|garantie)\s+(?:par|chez|via|sur)\s+[^.!?\n,]{2,60}/gi,
  /\b(?:sold by|shipped by|available at|visit us at|follow us on)\s+[^.!?\n,]{2,60}/gi,
  /\b(?:verkauft durch|versand durch|besuchen sie uns)\s+[^.!?\n,]{2,60}/gi,
  /\b(?:instagram|facebook|tiktok|youtube|pinterest|twitter|linkedin|telegram)\s*[:/-]?\s*[^\s.!?,]{0,40}/gi,
];

function cleanTrailingBrandSuffix(title: string, brandTokens: string[]): { text: string; changed: number } {
  let text = title.trim();
  let changed = 0;

  // Strip trailing " | Boutique", " - Boutique.fr", " – Official Store", " chez X"
  const suffixParts = text.split(/\s+(?:\||–|—|\s-\s)\s+/);
  if (suffixParts.length > 1) {
    const last = suffixParts[suffixParts.length - 1].toLowerCase().trim();
    const matchesBrand = brandTokens.some((tok) => last.includes(tok));
    const matchesGenericStore =
      /(boutique|official\s*store|shop\s*online|magasin|livraison|promo|pas\s*cher|\.[a-z]{2,4}$)/i.test(
        last
      );
    if (matchesBrand || matchesGenericStore) {
      text = suffixParts.slice(0, -1).join(' - ').trim();
      changed += 1;
    }
  }

  // Strip "chez <brand>" / "par <brand>" / "by <brand>"
  for (const tok of brandTokens) {
    if (tok.length < 3) continue;
    const rx = new RegExp(
      `\\b(?:chez|par|via|by|from|at|de)\\s+${escapeRegExp(tok)}\\b`,
      'gi'
    );
    if (rx.test(text)) {
      text = text.replace(rx, ' ');
      changed += 1;
    }
    const standalone = new RegExp(`\\b${escapeRegExp(tok)}\\b`, 'gi');
    if (standalone.test(text)) {
      text = text.replace(standalone, ' ');
      changed += 1;
    }
  }

  text = text
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-–—|,.:;]+|[\s\-–—|,.:;]+$/g, '')
    .trim();

  return { text, changed };
}

function scrubBodyText(raw: string, brandTokens: string[], companyName: string): { text: string; changed: number } {
  let text = stripHtmlAndEntities(raw);
  let changed = 0;

  for (const pattern of CONTACT_AND_NOISE_PATTERNS) {
    const next = text.replace(pattern, ' ');
    if (next !== text) {
      changed += 1;
      text = next;
    }
  }

  for (const tok of brandTokens) {
    if (tok.length < 3) continue;
    const rx = new RegExp(`\\b${escapeRegExp(tok)}\\b`, 'gi');
    const next = text.replace(rx, companyName);
    if (next !== text) {
      changed += 1;
      text = next;
    }
  }

  // Deduplicate accidental consecutive brand repetitions
  const brandEsc = escapeRegExp(companyName);
  text = text
    .replace(new RegExp(`(${brandEsc})(?:\\s*[-·,|/]\\s*\\1)+`, 'gi'), '$1')
    .replace(/\(\s*\)/g, ' ')
    .replace(/\[\s*\]/g, ' ')
    .replace(/\s*\.\s*\.+/g, '. ')
    .replace(/([!?])\s*\./g, '$1')
    .replace(/\s+,/g, ',')
    .replace(/\s+\./g, '.')
    .replace(/\s+([!?])/g, '$1')
    .replace(/\n{2,}/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  // Remove orphaned sentences that became mostly empty or just punctuation/brand name
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => {
      if (s.length < 12) return false;
      const alpha = s.replace(/[^a-zA-ZÀ-ÿ0-9]/g, '');
      if (alpha.length < 10) return false;
      if (s.toLowerCase() === companyName.toLowerCase()) return false;
      return true;
    });

  return {
    text: sentences.join(' ').trim(),
    changed,
  };
}

const SPEC_SKIP_LABEL_RX =
  /(marque\s*boutique|vendeur|seller|merchant|store|boutique|site\s*web|website|url|email|e-mail|t[eé]l[eé]phone|phone|adresse|address|whatsapp|contact|r[eé]f[eé]rence\s*fournisseur|vendor|sku\s*externe|handle)/i;

export function sanitizeImportedProduct(
  input: SanitizeProductInput
): SanitizedProductOutput {
  const company = (input.companyName || 'FREIHEITSSPORT / LIBERTY SPORT').trim();
  const brandTokens = extractSourceBrandTokens(input.sourceUrl);
  let changesApplied = 0;

  // 1. Clean Title
  const cleanedTitleHtml = stripHtmlAndEntities(String(input.title || ''));
  const titlePass = cleanTrailingBrandSuffix(cleanedTitleHtml, brandTokens);
  changesApplied += titlePass.changed;
  const finalTitle = (titlePass.text || 'Modèle mobilité électrique').slice(0, 140);

  // 2. Clean Description & adapt to our brand
  const rawDesc = String(input.description || '').trim();
  const descPass = scrubBodyText(rawDesc, brandTokens, company);
  changesApplied += descPass.changed;

  let finalDescription = descPass.text;
  if (!finalDescription || finalDescription.length < 25) {
    finalDescription = `${finalTitle} — Sélection mobilité électrique contrôlée, préparée et garantie 2 ans par ${company}. Support client FR/DE/EN et pièces détachées suivies.`;
  } else if (!finalDescription.toLowerCase().includes(company.toLowerCase().split('/')[0].trim())) {
    finalDescription = `${finalDescription} Distribué et suivi par ${company} (contrôle qualité avant expédition et garantie 24 mois).`;
  }
  finalDescription = finalDescription.slice(0, 1800);

  // 3. Clean & filter Technical Specs
  const cleanSpecs: RawImportedSpec[] = [];
  if (Array.isArray(input.specs)) {
    for (const sp of input.specs) {
      const label = stripHtmlAndEntities(String(sp.label || '')).trim();
      const rawValue = stripHtmlAndEntities(String(sp.value || '')).trim();
      if (!label || !rawValue) continue;
      if (SPEC_SKIP_LABEL_RX.test(label)) {
        changesApplied += 1;
        continue;
      }
      // Skip any spec value containing external URLs, emails, phones, or source store tokens
      if (/https?:\/\/|www\.|@[a-z0-9.-]+\.[a-z]{2,}/i.test(rawValue)) {
        changesApplied += 1;
        continue;
      }
      let safeValue = rawValue;
      for (const tok of brandTokens) {
        if (tok.length >= 3) {
          const rx = new RegExp(`\\b${escapeRegExp(tok)}\\b`, 'gi');
          if (rx.test(safeValue)) {
            safeValue = safeValue.replace(rx, company);
            changesApplied += 1;
          }
        }
      }
      cleanSpecs.push({
        label: label.slice(0, 80),
        value: safeValue.slice(0, 220),
      });
    }
  }

  // 4. Clean standardized subtitle for our storefront
  const categoryPart = input.categoryLabel ? `${input.categoryLabel} · ` : '';
  const subtitle = `${categoryPart}Contrôlé & garanti 2 ans · ${company}`;

  return {
    title: finalTitle,
    subtitle,
    description: finalDescription,
    specs: cleanSpecs,
    strippedTokens: brandTokens,
    changesApplied,
  };
}
