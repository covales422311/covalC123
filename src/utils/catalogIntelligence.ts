import type { Product } from '../types/store';
import { PARENT_CATEGORY_ORDER } from '../data/taxonomy';

/**
 * Normalizes a product title into a stable key for duplicate detection.
 * Strips accents, punctuation, redundant whitespace, and common unit noise.
 */
export function normalizeProductMatchKey(rawTitle: string): string {
  return String(rawTitle || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * Counts unique valid media URLs attached to a product.
 */
export function countProductMedia(product: Pick<Product, 'image' | 'gallery'>): number {
  const seen = new Set<string>();
  if (product.image && product.image.trim()) seen.add(product.image.trim());
  if (Array.isArray(product.gallery)) {
    for (const url of product.gallery) {
      if (url && url.trim()) seen.add(url.trim());
    }
  }
  return seen.size;
}

/**
 * Scores a product for automatic Flagship & Showcase selection.
 */
export function scoreFlagshipCandidate(product: Product): number {
  let score = 0;

  // Stock availability matters most
  if (product.inStock && (product.stockCount ?? 0) > 0) score += 35;
  else if (product.inStock) score += 15;

  // Richer multi-media galleries strongly boost conversion
  const mediaCount = countProductMedia(product);
  score += Math.min(6, mediaCount) * 8;
  if (product.videoUrl && product.videoUrl.trim()) score += 8;

  // Description & technical completeness
  const descLen = (product.description?.fr || '').trim().length;
  if (descLen >= 160) score += 12;
  else if (descLen >= 60) score += 6;
  if (Array.isArray(product.specs) && product.specs.length >= 3) score += 8;

  // Promo / eco-bonus attractiveness
  if (
    typeof product.originalPriceEur === 'number' &&
    product.originalPriceEur > product.priceEur
  ) {
    score += 12;
  }

  // Vehicles slightly prioritized over tiny spare parts
  if (product.category !== 'accessories') score += 8;

  // Existing flagship preference for stability
  if (product.isFlagship) score += 14;

  // Review signal
  if ((product.reviewCount ?? 0) > 0 && (product.rating ?? 0) >= 4) score += 6;

  return score;
}

/**
 * Selects the best recommended flagship products up to `targetCount`,
 * ensuring balanced coverage across all 6 parent categories first.
 */
export function detectRecommendedFlagships(
  products: Product[],
  targetCount: number
): Product[] {
  const safeTarget = Math.max(1, Math.min(products.length, Math.round(targetCount)));
  if (products.length === 0) return [];

  const scored = products
    .map((product) => ({ product, score: scoreFlagshipCandidate(product) }))
    .sort((a, b) => b.score - a.score || b.product.priceEur - a.product.priceEur);

  const selected: Product[] = [];
  const selectedIds = new Set<string>();

  // Pass 1: pick top candidate per parent category for balanced storefront showcase
  for (const cat of PARENT_CATEGORY_ORDER) {
    if (selected.length >= safeTarget) break;
    const bestInCat = scored.find(
      (entry) => entry.product.category === cat && !selectedIds.has(entry.product.id)
    );
    if (bestInCat) {
      selected.push(bestInCat.product);
      selectedIds.add(bestInCat.product.id);
    }
  }

  // Pass 2: fill remaining slots with highest global scores
  for (const entry of scored) {
    if (selected.length >= safeTarget) break;
    if (selectedIds.has(entry.product.id)) continue;
    selected.push(entry.product);
    selectedIds.add(entry.product.id);
  }

  return selected;
}

/**
 * Selects which products stay visible in the storefront when enforcing `maxVisibleTotal`:
 * ensures up to 4 top products per category first, then fills remaining slots by score.
 */
export function selectProductsForShowcaseLimit(
  products: Product[],
  maxVisibleTotal: number
): { visibleIds: Set<string>; reserveIds: Set<string> } {
  const safeLimit = Math.max(1, Math.round(maxVisibleTotal));
  const scored = products
    .map((product) => ({
      product,
      score: scoreFlagshipCandidate(product) + (product.isReserveCatalog ? 0 : 10),
    }))
    .sort((a, b) => b.score - a.score);

  const visibleIds = new Set<string>();

  // Pass 1: balanced category floor (up to 4 per category while respecting safeLimit)
  const perCatFloor = safeLimit >= PARENT_CATEGORY_ORDER.length * 4 ? 4 : 1;
  for (let round = 0; round < perCatFloor; round += 1) {
    for (const cat of PARENT_CATEGORY_ORDER) {
      if (visibleIds.size >= safeLimit) break;
      const pick = scored.find(
        (entry) => entry.product.category === cat && !visibleIds.has(entry.product.id)
      );
      if (pick) visibleIds.add(pick.product.id);
    }
    if (visibleIds.size >= safeLimit) break;
  }

  // Pass 2: fill remaining slots with top scored products
  for (const entry of scored) {
    if (visibleIds.size >= safeLimit) break;
    visibleIds.add(entry.product.id);
  }

  const reserveIds = new Set<string>();
  for (const p of products) {
    if (!visibleIds.has(p.id)) reserveIds.add(p.id);
  }

  return { visibleIds, reserveIds };
}
