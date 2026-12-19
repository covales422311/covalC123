import fs from 'node:fs/promises';
import path from 'node:path';
import type { Product } from '../src/types/store.ts';

export const MIN_BULK_PRICE_VARIATION = -90;
export const MAX_BULK_PRICE_VARIATION = 200;
const MAX_HISTORY_SNAPSHOTS = 20;

export interface PricingSnapshotEntry {
  productId: string;
  sku: string;
  nameFr: string;
  priceEur: number;
  priceHtEur?: number;
}

export interface PricingRevisionSnapshot {
  id: string;
  appliedAt: string;
  appliedBy: string;
  variationPercent: number;
  previousPrices: PricingSnapshotEntry[];
}

export interface BulkPricingPreviewRow {
  productId: string;
  sku: string;
  nameFr: string;
  currentPriceEur: number;
  newPriceEur: number;
  deltaEur: number;
  deltaPercent: number;
}

export interface BulkPricingPreviewResult {
  variationPercent: number;
  items: BulkPricingPreviewRow[];
  summary: {
    totalCount: number;
    increasedCount: number;
    decreasedCount: number;
    unchangedCount: number;
  };
}

/**
 * Parses numeric or percentage string inputs like 10, -10, "10%", "-10%", "+5,5%".
 * Strictly validates that the resulting value is finite and within [-90, +200].
 */
export function parseVariationPercent(
  raw: unknown
): { ok: true; value: number } | { ok: false; error: string } {
  if (raw === null || raw === undefined) {
    return { ok: false, error: 'Veuillez saisir une variation en pourcentage (ex. 10 ou -10%).' };
  }

  let normalized = '';
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) {
      return { ok: false, error: 'La variation saisie n’est pas un nombre valide.' };
    }
    normalized = String(raw);
  } else if (typeof raw === 'string') {
    normalized = raw.trim().replace(/%/g, '').replace(/\s+/g, '').replace(',', '.');
  } else {
    return { ok: false, error: 'Format de variation invalide.' };
  }

  if (!normalized || !/^[+-]?\d+(\.\d+)?$/.test(normalized)) {
    return {
      ok: false,
      error: 'Format invalide. Utilisez un nombre comme 10, -10, 10% ou -10%.',
    };
  }

  const num = Number(normalized);
  if (!Number.isFinite(num)) {
    return { ok: false, error: 'La variation saisie n’est pas un nombre valide.' };
  }

  if (num < MIN_BULK_PRICE_VARIATION || num > MAX_BULK_PRICE_VARIATION) {
    return {
      ok: false,
      error: `La variation doit être comprise entre ${MIN_BULK_PRICE_VARIATION}% et +${MAX_BULK_PRICE_VARIATION}%.`,
    };
  }

  return { ok: true, value: Math.round(num * 100) / 100 };
}

/**
 * Official integer-euro fixed TTC pricing rule:
 * Math.max(1, Math.round(currentPrice * (1 + variation / 100)))
 */
export function computeAdjustedFixedPriceEur(
  currentPriceEur: number,
  variationPercent: number
): number {
  const safeBase = Number.isFinite(currentPriceEur) && currentPriceEur > 0 ? currentPriceEur : 1;
  return Math.max(1, Math.round(safeBase * (1 + variationPercent / 100)));
}

/**
 * Calculates HT price from TTC integer euro using the product's VAT rate (default 20%).
 */
export function computePriceHtFromTtc(
  priceTtcEur: number,
  vatRatePercent?: number
): number {
  const vatRate =
    typeof vatRatePercent === 'number' && Number.isFinite(vatRatePercent) && vatRatePercent >= 0
      ? vatRatePercent
      : 20;
  return Math.round((priceTtcEur / (1 + vatRate / 100)) * 100) / 100;
}

export function buildBulkPricingPreview(
  products: Product[],
  variationPercent: number
): BulkPricingPreviewResult {
  let increasedCount = 0;
  let decreasedCount = 0;
  let unchangedCount = 0;

  const items: BulkPricingPreviewRow[] = products.map((product) => {
    const currentPriceEur = Math.max(1, Math.round(Number(product.priceEur || 0)));
    const newPriceEur = computeAdjustedFixedPriceEur(currentPriceEur, variationPercent);
    const deltaEur = newPriceEur - currentPriceEur;
    const deltaPercent =
      currentPriceEur > 0
        ? Math.round((deltaEur / currentPriceEur) * 1000) / 10
        : 0;

    if (deltaEur > 0) increasedCount += 1;
    else if (deltaEur < 0) decreasedCount += 1;
    else unchangedCount += 1;

    return {
      productId: product.id,
      sku: product.sku,
      nameFr: product.name?.fr || product.sku,
      currentPriceEur,
      newPriceEur,
      deltaEur,
      deltaPercent,
    };
  });

  return {
    variationPercent,
    items,
    summary: {
      totalCount: items.length,
      increasedCount,
      decreasedCount,
      unchangedCount,
    },
  };
}

export async function readPricingHistory(
  historyFilePath: string
): Promise<PricingRevisionSnapshot[]> {
  try {
    const raw = await fs.readFile(historyFilePath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PricingRevisionSnapshot[]) : [];
  } catch {
    return [];
  }
}

export async function writePricingHistory(
  historyFilePath: string,
  history: PricingRevisionSnapshot[]
): Promise<void> {
  await fs.mkdir(path.dirname(historyFilePath), { recursive: true });
  const capped = history.slice(0, MAX_HISTORY_SNAPSHOTS);
  const tmpPath = `${historyFilePath}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(capped, null, 2), 'utf8');
  await fs.rename(tmpPath, historyFilePath);
}
