import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import type { AdminStockAlert, Product, StoreSettings } from '../src/types/store.ts';
import { pushProductToSupabase } from './supabaseSync.ts';
import { resolveServerDataDir } from './dataDir.ts';

const DATA_DIR = resolveServerDataDir();
const ALERTS_FILE = path.join(DATA_DIR, 'stock-alerts.json');

interface StockAlertsState {
  alerts: AdminStockAlert[];
  processedOrderNumbers: string[];
}

let state: StockAlertsState = {
  alerts: [],
  processedOrderNumbers: [],
};

async function persistAlertsState(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${ALERTS_FILE}.${Date.now()}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  await fs.rename(tmpFile, ALERTS_FILE);
}

export async function loadStockAlerts(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(ALERTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StockAlertsState>;
    state = {
      alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
      processedOrderNumbers: Array.isArray(parsed.processedOrderNumbers)
        ? parsed.processedOrderNumbers
        : [],
    };
  } catch {
    state = { alerts: [], processedOrderNumbers: [] };
    await persistAlertsState();
  }
}

export function ensureReserveStockDefaults(products: Product[]): boolean {
  let changed = false;
  for (const p of products) {
    if (typeof p.reserveStockCount !== 'number' || !Number.isFinite(p.reserveStockCount)) {
      p.reserveStockCount = 10;
      changed = true;
    } else if (p.reserveStockCount < 0) {
      p.reserveStockCount = 0;
      changed = true;
    }
  }
  return changed;
}

export function listStockAlerts(): AdminStockAlert[] {
  return [...state.alerts];
}

export async function ackStockAlert(id: string): Promise<AdminStockAlert[]> {
  const target = state.alerts.find((a) => a.id === id);
  if (target && !target.acknowledged) {
    target.acknowledged = true;
    target.acknowledgedAt = new Date().toISOString();
    await persistAlertsState();
  }
  return listStockAlerts();
}

export async function ackAllStockAlerts(): Promise<AdminStockAlert[]> {
  const now = new Date().toISOString();
  let changed = false;
  for (const a of state.alerts) {
    if (!a.acknowledged) {
      a.acknowledged = true;
      a.acknowledgedAt = now;
      changed = true;
    }
  }
  if (changed) {
    await persistAlertsState();
  }
  return listStockAlerts();
}

export async function applyOrderInventoryReplenishment(input: {
  orderNumber: string;
  items: { sku: string; quantity: number }[];
  liveProducts: Product[];
  liveSettings: StoreSettings;
  onExternalNotification?: (payload: {
    level: 'warning' | 'error';
    title: string;
    message: string;
    orderNumber?: string;
  }) => Promise<void> | void;
}): Promise<{ updated: boolean; createdAlerts: AdminStockAlert[] }> {
  const cleanOrderNo = String(input.orderNumber || '').trim();
  if (!cleanOrderNo || !Array.isArray(input.items) || input.items.length === 0) {
    return { updated: false, createdAlerts: [] };
  }

  if (state.processedOrderNumbers.includes(cleanOrderNo)) {
    return { updated: false, createdAlerts: [] };
  }

  state.processedOrderNumbers.unshift(cleanOrderNo);
  state.processedOrderNumbers = state.processedOrderNumbers.slice(0, 500);

  let anyProductModified = false;
  const createdAlerts: AdminStockAlert[] = [];

  for (const line of input.items) {
    const prod = input.liveProducts.find((p) => p.sku === line.sku);
    if (!prod) continue;

    if (typeof prod.reserveStockCount !== 'number' || !Number.isFinite(prod.reserveStockCount)) {
      prod.reserveStockCount = 10;
    }

    const orderedQty = Math.max(1, Math.round(Number(line.quantity) || 1));
    prod.stockCount = Math.max(0, Number(prod.stockCount || 0) - orderedQty);

    // Automatic replenishment rule: transfer 1 unit from Stock en Réserve -> Stock Visible
    if (prod.reserveStockCount > 0) {
      prod.reserveStockCount = Math.max(0, prod.reserveStockCount - 1);
      prod.stockCount = prod.stockCount + 1;
    }

    prod.inStock = prod.stockCount > 0;
    prod.deliveryWindow = prod.inStock
      ? {
          fr: 'Livraison assurée en 48–72h ouvrées',
          de: 'Versicherter Versand in 48–72 Std.',
          en: 'Insured delivery in 48–72 business hours',
        }
      : {
          fr: 'Disponible sur réservation / précommande (15 jours)',
          de: 'Auf Vorbestellung / Reservierung verfügbar (15 Tage)',
          en: 'Available on reservation / pre-order (15 days)',
        };

    anyProductModified = true;
    void pushProductToSupabase(prod);

    // Trigger Admin Push Alert when Stock en Réserve reaches 0
    if (prod.reserveStockCount === 0) {
      const sup = input.liveSettings.suppliers.find((s) => s.id === prod.supplierId);
      const supplierName = sup?.name || 'Fournisseur principal LIBERTY SPORT';
      const contactParts = [
        prod.supplierContactUrl?.trim(),
        sup?.email?.trim(),
        sup?.phone?.trim(),
      ].filter(Boolean);
      const supplierContact =
        contactParts.join(' · ') || input.liveSettings.legal.email;

      const alertMessage = `Alerte Stock : Veuillez contacter le fournisseur ${supplierName} (Contact : ${supplierContact}) pour réapprovisionner l'article.`;

      const alreadyUnacked = state.alerts.some(
        (a) => !a.acknowledged && a.productId === prod.id
      );

      if (!alreadyUnacked) {
        const alert: AdminStockAlert = {
          id: `stk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
          productId: prod.id,
          sku: prod.sku,
          productName: prod.name.fr,
          supplierName,
          supplierContact,
          message: alertMessage,
          orderNumber: cleanOrderNo,
          acknowledged: false,
          createdAt: new Date().toISOString(),
        };
        state.alerts.unshift(alert);
        state.alerts = state.alerts.slice(0, 200);
        createdAlerts.push(alert);

        if (input.onExternalNotification) {
          await input.onExternalNotification({
            level: 'warning',
            title: `Rupture Réserve · ${prod.name.fr} (${prod.sku})`,
            message: alertMessage,
            orderNumber: cleanOrderNo,
          });
        }
      }
    }
  }

  await persistAlertsState();
  return { updated: anyProductModified, createdAlerts };
}
