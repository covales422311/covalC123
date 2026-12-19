import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Product, StoreSettings } from '../src/types/store.ts';
import { resolveServerDataDir } from './dataDir.ts';
import type {
  BatteryPassport,
  ErpMarketCode,
  ErpPaymentChannel,
  ErpState,
  ErpStockThresholdAlert,
  ErpWarehouseCode,
  GarageVehicleDossier,
  ProductBomAvailability,
  SerializedUnit,
  StockReservation,
} from './erpTypes.ts';
import {
  EU_MARKET_TAX_CONFIG,
  createBatteryPassportForUnit,
  generateCocCertificateNumber,
  normalizeEuMarketCode,
  resolveEuVat,
} from './taxAndCompliance.ts';

const DATA_DIR = resolveServerDataDir();
const ERP_STATE_FILE = path.join(DATA_DIR, 'erp-state.json');

export const CARD_RESERVATION_TTL_MS = 15 * 60 * 1000; // 15 minutes for Card / PayPal / Mobile Money
export const SEPA_RESERVATION_BUSINESS_HOURS = 48; // 48 business hours for SEPA bank transfer

export function addBusinessHours(fromDate: Date, hoursToAdd: number): Date {
  const cursor = new Date(fromDate.getTime());
  let remainingMs = hoursToAdd * 60 * 60 * 1000;
  const stepMs = 30 * 60 * 1000;
  while (remainingMs > 0) {
    cursor.setTime(cursor.getTime() + stepMs);
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      remainingMs -= stepMs;
    }
  }
  return cursor;
}

export function resolveReservationExpiresAt(
  channel: ErpPaymentChannel,
  fromDate = new Date()
): string {
  if (channel === 'sepa_transfer') {
    return addBusinessHours(fromDate, SEPA_RESERVATION_BUSINESS_HOURS).toISOString();
  }
  return new Date(fromDate.getTime() + CARD_RESERVATION_TTL_MS).toISOString();
}

function createInitialErpState(): ErpState {
  return {
    cumulativeEuCrossBorderHt: 0,
    thresholds: {
      sharedBatteryWarning: 5,
      sharedBatteryCritical: 2,
      vehiclePerWarehouseWarning: 2,
      accessoryWarning: 8,
    },
    serializedUnits: [],
    batteryPassports: {},
    reservations: [],
    garageDossiers: [],
    idempotencyEvents: [],
    thresholdAlerts: [],
    auditLogs: [],
    updatedAt: new Date().toISOString(),
  };
}

let erpState: ErpState = createInitialErpState();

function appendAudit(
  actor: string,
  action: string,
  entity: string,
  details: string
): void {
  erpState.auditLogs.unshift({
    id: `aud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    actor,
    action,
    entity,
    details,
    createdAt: new Date().toISOString(),
  });
  if (erpState.auditLogs.length > 300) {
    erpState.auditLogs = erpState.auditLogs.slice(0, 300);
  }
}

function parseBatteryWhFromProduct(product: Product): number {
  const haystack = [
    product.name.fr,
    product.subtitle.fr,
    ...product.specs.map((s) => `${s.label.fr} ${s.value.fr}`),
  ].join(' ');
  const kwhMatch = haystack.match(/([\d.,]+)\s*kWh/i);
  if (kwhMatch) {
    return Math.round(Number(kwhMatch[1].replace(',', '.')) * 1000);
  }
  const whMatch = haystack.match(/([\d.,]+)\s*Wh/i);
  if (whMatch) {
    return Math.round(Number(whMatch[1].replace(',', '.')));
  }
  if (product.category === 'quadricycles') return 10400;
  if (product.category === 'electric_scooters') return 2400;
  if (product.category === 'ebikes') return 630;
  if (product.category === 'scooters') return 480;
  return 0;
}

function isVehicleCategory(category: Product['category']): boolean {
  return (
    category === 'quadricycles' ||
    category === 'electric_scooters' ||
    category === 'ebikes' ||
    category === 'scooters'
  );
}

function isBatteryProduct(product: Product): boolean {
  const lower = `${product.sku} ${product.name.fr} ${product.subCategory || ''}`.toLowerCase();
  return (
    product.category === 'accessories' &&
    (lower.includes('batterie') ||
      lower.includes('battery') ||
      lower.includes('pack énergie') ||
      lower.includes('kwh') ||
      lower.includes('bat'))
  );
}

function generateDeterministicSerial(prefix: string, sku: string, idx: number): string {
  const cleanSku = sku.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8);
  const hash = crypto
    .createHash('sha1')
    .update(`${prefix}:${sku}:${idx}`)
    .digest('hex')
    .slice(0, 6)
    .toUpperCase();
  return `${prefix}-${cleanSku}-${String(idx).padStart(3, '0')}-${hash}`;
}

export async function persistErpState(): Promise<void> {
  erpState.updatedAt = new Date().toISOString();
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${ERP_STATE_FILE}.${Date.now()}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(erpState, null, 2), 'utf8');
  await fs.rename(tmpFile, ERP_STATE_FILE);
}

export async function loadErpState(
  liveProducts: Product[],
  liveSettings: StoreSettings
): Promise<ErpState> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(ERP_STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ErpState>;
    const base = createInitialErpState();
    erpState = {
      cumulativeEuCrossBorderHt: Number(parsed.cumulativeEuCrossBorderHt) || 0,
      thresholds: {
        ...base.thresholds,
        ...(parsed.thresholds || {}),
      },
      serializedUnits: Array.isArray(parsed.serializedUnits)
        ? parsed.serializedUnits
        : [],
      batteryPassports:
        parsed.batteryPassports && typeof parsed.batteryPassports === 'object'
          ? parsed.batteryPassports
          : {},
      reservations: Array.isArray(parsed.reservations) ? parsed.reservations : [],
      garageDossiers: Array.isArray(parsed.garageDossiers)
        ? parsed.garageDossiers
        : [],
      idempotencyEvents: Array.isArray(parsed.idempotencyEvents)
        ? parsed.idempotencyEvents
        : [],
      thresholdAlerts: Array.isArray(parsed.thresholdAlerts)
        ? parsed.thresholdAlerts
        : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      updatedAt: parsed.updatedAt || base.updatedAt,
    };
  } catch {
    erpState = createInitialErpState();
  }

  const changed = syncSerializedUnitsFromCatalog(liveProducts, liveSettings);
  const expired = await expireStaleReservationsInternal();
  if (changed || expired > 0) {
    await persistErpState().catch(() => undefined);
  }
  return erpState;
}

export function syncSerializedUnitsFromCatalog(
  liveProducts: Product[],
  liveSettings: StoreSettings
): boolean {
  let changed = false;
  const allMarkets: ErpMarketCode[] = ['FR', 'DE', 'BE', 'ES', 'IT', 'NL'];
  const nowIso = new Date().toISOString();

  for (const product of liveProducts) {
    const targetCount = Math.max(0, Math.min(40, Math.round(Number(product.stockCount) || 0)));
    const existingForSku = erpState.serializedUnits.filter(
      (u) => u.sku === product.sku && (u.status === 'available' || u.status === 'reserved')
    );

    if (existingForSku.length < targetCount) {
      const totalExisting = erpState.serializedUnits.filter((u) => u.sku === product.sku).length;
      const toAdd = targetCount - existingForSku.length;
      const batteryWh = parseBatteryWhFromProduct(product);
      const isVehicle = isVehicleCategory(product.category);
      const needsPassport = isVehicle || isBatteryProduct(product);

      for (let i = 0; i < toAdd; i++) {
        const seq = totalExisting + i + 1;
        const warehouse: ErpWarehouseCode = seq % 3 === 0 ? 'DE-MUN' : 'FR-SEL';
        const vin = isVehicle
          ? generateDeterministicSerial('VF7FS', product.sku, seq)
          : undefined;
        const batterySerial = needsPassport
          ? generateDeterministicSerial('BAT', product.sku, seq)
          : undefined;
        const chargerSerial = isVehicle
          ? generateDeterministicSerial('CHG', product.sku, seq)
          : undefined;

        let passportId: string | undefined;
        if (needsPassport && batterySerial && batteryWh > 0) {
          const passport = createBatteryPassportForUnit({
            batterySerial,
            sku: product.sku,
            modelName: product.name.fr,
            batteryWh,
            warehouse,
            manufacturer: liveSettings.legal.companyName,
            vin: vin ?? null,
          });
          erpState.batteryPassports[passport.passportId] = passport;
          passportId = passport.passportId;
        }

        erpState.serializedUnits.push({
          id: `unit-${product.sku}-${seq}-${crypto.randomBytes(2).toString('hex')}`,
          sku: product.sku,
          warehouse,
          homologationMarkets: allMarkets,
          status: 'available',
          vin,
          batterySerial,
          chargerSerial,
          passportId,
          createdAt: nowIso,
        });
        changed = true;
      }
    }
  }

  return changed;
}

async function expireStaleReservationsInternal(): Promise<number> {
  const now = Date.now();
  let expiredCount = 0;

  for (const res of erpState.reservations) {
    if (res.status === 'active' && new Date(res.expiresAt).getTime() <= now) {
      res.status = 'expired';
      for (const item of res.items) {
        const allIds = [...item.allocatedUnitIds, ...item.allocatedComponentUnitIds];
        for (const uid of allIds) {
          const unit = erpState.serializedUnits.find((x) => x.id === uid);
          if (unit && unit.status === 'reserved' && unit.reservedById === res.id) {
            unit.status = 'available';
            unit.reservedById = undefined;
          }
        }
      }
      expiredCount += 1;
      appendAudit(
        'system',
        'RESERVATION_EXPIRED',
        res.id,
        `Expired ${res.paymentChannel} lock and released units back to available stock.`
      );
    }
  }

  return expiredCount;
}

export async function expireStaleReservations(): Promise<number> {
  const expiredCount = await expireStaleReservationsInternal();
  if (expiredCount > 0) {
    await persistErpState().catch(() => undefined);
  }
  return expiredCount;
}

export function computeBomAvailabilityForProduct(
  product: Product,
  liveProducts: Product[],
  market: ErpMarketCode = 'FR'
): ProductBomAvailability {
  const frAvail = erpState.serializedUnits.filter(
    (u) =>
      u.sku === product.sku &&
      u.status === 'available' &&
      u.warehouse === 'FR-SEL' &&
      u.homologationMarkets.includes(market)
  ).length;
  const deAvail = erpState.serializedUnits.filter(
    (u) =>
      u.sku === product.sku &&
      u.status === 'available' &&
      u.warehouse === 'DE-MUN' &&
      u.homologationMarkets.includes(market)
  ).length;
  const reserved = erpState.serializedUnits.filter(
    (u) => u.sku === product.sku && u.status === 'reserved'
  ).length;

  let totalAvail = frAvail + deAvail;
  let limitingComponentSku: string | null = null;

  // Virtual BOM constraint: vehicles using a shared standalone battery SKU reflect its live stock
  if (isVehicleCategory(product.category) && product.category === 'electric_scooters') {
    const sharedBattery = liveProducts.find(
      (p) =>
        isBatteryProduct(p) &&
        (p.compatibiliteTags || []).some((tag) =>
          product.name.fr.toLowerCase().includes(tag.toLowerCase())
        )
    );
    if (sharedBattery) {
      const batAvail = erpState.serializedUnits.filter(
        (u) => u.sku === sharedBattery.sku && u.status === 'available'
      ).length;
      if (batAvail < totalAvail) {
        totalAvail = batAvail;
        limitingComponentSku = sharedBattery.sku;
      }
    }
  }

  const rule = EU_MARKET_TAX_CONFIG[market];
  const preferredWarehouse: ErpWarehouseCode =
    rule.localWarehouse === 'FR-SEL'
      ? frAvail > 0
        ? 'FR-SEL'
        : 'DE-MUN'
      : deAvail > 0
      ? 'DE-MUN'
      : 'FR-SEL';

  return {
    sku: product.sku,
    physicalAvailableFr: frAvail,
    physicalAvailableDe: deAvail,
    physicalTotalAvailable: frAvail + deAvail,
    bomConstrainedAvailable: Math.max(0, totalAvail),
    reservedCount: reserved,
    limitingComponentSku,
    preferredWarehouse,
    leadTimeDays:
      preferredWarehouse === 'DE-MUN' ? rule.leadTimeDeDays : rule.leadTimeFrDays,
  };
}

export async function createCheckoutReservation(input: {
  market?: string;
  paymentChannel?: ErpPaymentChannel;
  idempotencyKey?: string;
  items: Array<{ sku: string; variantLabel?: string; quantity: number }>;
  liveProducts: Product[];
}): Promise<
  | { ok: true; reservation: StockReservation; duplicate?: boolean }
  | { ok: false; error: string; status: number }
> {
  await expireStaleReservationsInternal();

  if (input.idempotencyKey) {
    const existing = erpState.reservations.find(
      (r) => r.idempotencyKey === input.idempotencyKey && r.status === 'active'
    );
    if (existing) {
      return { ok: true, reservation: existing, duplicate: true };
    }
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, error: 'Panier de réservation vide.', status: 400 };
  }

  const market = normalizeEuMarketCode(input.market);
  const channel: ErpPaymentChannel =
    input.paymentChannel === 'sepa_transfer'
      ? 'sepa_transfer'
      : input.paymentChannel === 'paypal'
      ? 'paypal'
      : input.paymentChannel === 'mobile_money'
      ? 'mobile_money'
      : 'card';

  const localWh = EU_MARKET_TAX_CONFIG[market].localWarehouse;
  const pickOrder: ErpWarehouseCode[] =
    localWh === 'FR-SEL' ? ['FR-SEL', 'DE-MUN'] : ['DE-MUN', 'FR-SEL'];
  const reservationId = `res-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const touchedUnitIds: string[] = [];
  const itemsDraft: StockReservation['items'] = [];
  let chosenWarehouse: ErpWarehouseCode = localWh;

  const rollback = () => {
    for (const uid of touchedUnitIds) {
      const unit = erpState.serializedUnits.find((u) => u.id === uid);
      if (unit) {
        unit.status = 'available';
        unit.reservedById = undefined;
      }
    }
  };

  for (const reqItem of input.items) {
    const qty = Math.floor(Number(reqItem.quantity));
    if (!Number.isFinite(qty) || qty <= 0 || qty > 20) {
      rollback();
      return {
        ok: false,
        error: `Quantité invalide pour le SKU ${reqItem.sku}.`,
        status: 400,
      };
    }

    const product = input.liveProducts.find((p) => p.sku === reqItem.sku);
    if (!product) {
      rollback();
      return {
        ok: false,
        error: `Produit introuvable (${reqItem.sku}).`,
        status: 404,
      };
    }

    const matching = erpState.serializedUnits
      .filter(
        (u) =>
          u.sku === reqItem.sku &&
          u.status === 'available' &&
          u.homologationMarkets.includes(market)
      )
      .sort(
        (a, b) => pickOrder.indexOf(a.warehouse) - pickOrder.indexOf(b.warehouse)
      );

    if (matching.length < qty) {
      rollback();
      return {
        ok: false,
        error: `Stock sérialisé insuffisant pour ${product.name.fr} (${matching.length} disponible(s)).`,
        status: 409,
      };
    }

    const picked = matching.slice(0, qty);
    const allocatedUnitIds: string[] = [];
    for (const u of picked) {
      u.status = 'reserved';
      u.reservedById = reservationId;
      allocatedUnitIds.push(u.id);
      touchedUnitIds.push(u.id);
      chosenWarehouse = u.warehouse;
    }

    const vatRate = (product.vatRatePercent ?? 20) / 100;
    const priceHt =
      typeof product.priceHtEur === 'number'
        ? product.priceHtEur
        : Number((product.priceEur / (1 + vatRate)).toFixed(2));

    itemsDraft.push({
      sku: product.sku,
      variantLabel: reqItem.variantLabel || 'Standard',
      quantity: qty,
      unitPriceHtEur: priceHt,
      allocatedUnitIds,
      allocatedComponentUnitIds: [],
    });
  }

  const now = new Date();
  const reservation: StockReservation = {
    id: reservationId,
    idempotencyKey: input.idempotencyKey,
    paymentChannel: channel,
    market,
    warehouse: chosenWarehouse,
    items: itemsDraft,
    status: 'active',
    createdAt: now.toISOString(),
    expiresAt: resolveReservationExpiresAt(channel, now),
  };

  erpState.reservations.unshift(reservation);
  if (input.idempotencyKey) {
    erpState.idempotencyEvents.unshift({
      id: `evt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      idempotencyKey: input.idempotencyKey,
      eventType: 'reservation_created',
      provider: channel,
      status: 'processed',
      summary: `Reservation ${reservationId} (${channel}, ${chosenWarehouse})`,
      receivedAt: now.toISOString(),
    });
  }
  appendAudit(
    'checkout',
    'STOCK_RESERVED',
    reservationId,
    `Reserved ${touchedUnitIds.length} serialized unit(s) in ${chosenWarehouse} for ${market} (${channel}, expires ${reservation.expiresAt}).`
  );

  await persistErpState();
  return { ok: true, reservation };
}

export async function releaseCheckoutReservation(
  reservationId: string
): Promise<boolean> {
  const res = erpState.reservations.find((r) => r.id === reservationId);
  if (!res || res.status !== 'active') return false;

  res.status = 'released';
  for (const item of res.items) {
    for (const uid of [...item.allocatedUnitIds, ...item.allocatedComponentUnitIds]) {
      const unit = erpState.serializedUnits.find((u) => u.id === uid);
      if (unit && unit.status === 'reserved' && unit.reservedById === res.id) {
        unit.status = 'available';
        unit.reservedById = undefined;
      }
    }
  }
  appendAudit(
    'checkout',
    'RESERVATION_RELEASED',
    reservationId,
    'Released serialized units back to available stock.'
  );
  await persistErpState();
  return true;
}

export async function processIdempotentErpEvent(input: {
  idempotencyKey: string;
  eventType:
    | 'payment_confirmed'
    | 'reservation_created'
    | 'shipment_dispatched'
    | 'order_cancelled'
    | 'order_returned';
  provider: string;
  orderNumber?: string;
  reservationId?: string;
  customerEmail?: string;
  items?: Array<{ sku: string; quantity: number }>;
  market?: string;
  liveProducts: Product[];
  liveSettings: StoreSettings;
  onThresholdAlert?: (alert: ErpStockThresholdAlert) => Promise<void> | void;
}): Promise<{
  duplicate: boolean;
  status: 'processed' | 'duplicate_ignored';
  allocatedUnits: SerializedUnit[];
  createdDossiers: GarageVehicleDossier[];
  alertsTriggered: ErpStockThresholdAlert[];
}> {
  const cleanKey = String(input.idempotencyKey || '').trim();
  if (!cleanKey) {
    throw new Error('idempotencyKey requis.');
  }

  const existingEvent = erpState.idempotencyEvents.find(
    (e) => e.idempotencyKey === cleanKey
  );
  if (existingEvent) {
    erpState.idempotencyEvents.unshift({
      id: `evt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      idempotencyKey: `${cleanKey}:dup:${Date.now()}`,
      eventType: input.eventType,
      orderNumber: input.orderNumber,
      provider: input.provider,
      status: 'duplicate_ignored',
      summary: `Duplicate webhook ignored for key ${cleanKey}`,
      receivedAt: new Date().toISOString(),
    });
    await persistErpState();
    return {
      duplicate: true,
      status: 'duplicate_ignored',
      allocatedUnits: [],
      createdDossiers: [],
      alertsTriggered: [],
    };
  }

  const allocatedUnits: SerializedUnit[] = [];
  const createdDossiers: GarageVehicleDossier[] = [];
  const alertsTriggered: ErpStockThresholdAlert[] = [];
  const market = normalizeEuMarketCode(input.market);

  if (input.eventType === 'payment_confirmed') {
    const res = input.reservationId
      ? erpState.reservations.find((r) => r.id === input.reservationId)
      : null;

    if (res && res.status === 'active') {
      res.status = 'converted';
      res.orderNumber = input.orderNumber;
      for (const item of res.items) {
        for (const uid of item.allocatedUnitIds) {
          const unit = erpState.serializedUnits.find((u) => u.id === uid);
          if (unit) {
            unit.status = 'allocated';
            unit.orderNumber = input.orderNumber;
            unit.reservedById = undefined;
            allocatedUnits.push(unit);
          }
        }
      }
    } else if (Array.isArray(input.items)) {
      for (const line of input.items) {
        const avail = erpState.serializedUnits
          .filter((u) => u.sku === line.sku && u.status === 'available')
          .slice(0, Math.max(1, Math.round(Number(line.quantity) || 1)));
        for (const unit of avail) {
          unit.status = 'allocated';
          unit.orderNumber = input.orderNumber;
          allocatedUnits.push(unit);
        }
      }
    }

    let orderCrossBorderHt = 0;
    for (const unit of allocatedUnits) {
      const product = input.liveProducts.find((p) => p.sku === unit.sku);
      if (!product) continue;

      if (unit.passportId && erpState.batteryPassports[unit.passportId]) {
        erpState.batteryPassports[unit.passportId].linkedOrderNumber =
          input.orderNumber ?? null;
        if (unit.vin) {
          erpState.batteryPassports[unit.passportId].linkedVin = unit.vin;
        }
      }

      if (market !== (unit.warehouse === 'DE-MUN' ? 'DE' : 'FR')) {
        orderCrossBorderHt +=
          typeof product.priceHtEur === 'number'
            ? product.priceHtEur
            : Number((product.priceEur / 1.2).toFixed(2));
      }

      if (isVehicleCategory(product.category) && unit.vin) {
        const cocNumber = generateCocCertificateNumber(
          product.homologation.fr || product.category,
          unit.vin
        );
        const purchaseDate = new Date().toISOString().slice(0, 10);
        const warrantyDate = new Date();
        warrantyDate.setFullYear(warrantyDate.getFullYear() + 2);
        const dossier: GarageVehicleDossier = {
          id: `gar-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          orderNumber: input.orderNumber || 'N/A',
          customerEmail: (input.customerEmail || '').trim().toLowerCase(),
          sku: product.sku,
          name: product.name.fr,
          imageUrl: product.image || null,
          homologation: product.homologation.fr || product.category,
          vin: unit.vin,
          batterySerial: unit.batterySerial || 'N/A',
          chargerSerial: unit.chargerSerial || 'N/A',
          passportId: unit.passportId || 'N/A',
          cocNumber,
          purchaseDate,
          warrantyUntil: warrantyDate.toISOString().slice(0, 10),
          market,
          warehouse: unit.warehouse,
          maintenanceHistory: [
            {
              id: `mnt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              date: purchaseDate,
              service: 'Allocation usine & dossier de conformité UE généré',
              workshop:
                unit.warehouse === 'DE-MUN'
                  ? 'Munich Hub DE (DE-MUN)'
                  : 'Sélestat Atelier FR (FR-SEL)',
              notes: `VIN ${unit.vin} associé à la batterie ${unit.batterySerial || 'intégrée'} et au passeport UE 2023/1542 ${unit.passportId || 'en cours'}.`,
            },
          ],
        };
        erpState.garageDossiers.unshift(dossier);
        createdDossiers.push(dossier);
      }
    }

    if (orderCrossBorderHt > 0) {
      erpState.cumulativeEuCrossBorderHt = Number(
        (erpState.cumulativeEuCrossBorderHt + orderCrossBorderHt).toFixed(2)
      );
    }

    const freshAlerts = evaluateStockThresholdAlerts(input.liveProducts);
    for (const a of freshAlerts) {
      alertsTriggered.push(a);
      if (input.onThresholdAlert) {
        await input.onThresholdAlert(a);
      }
    }
  } else if (
    (input.eventType === 'order_cancelled' ||
      input.eventType === 'order_returned') &&
    input.orderNumber
  ) {
    for (const unit of erpState.serializedUnits) {
      if (unit.orderNumber === input.orderNumber) {
        unit.status = 'available';
        unit.orderNumber = undefined;
        unit.reservedById = undefined;
        allocatedUnits.push(unit);
      }
    }
  } else if (input.eventType === 'shipment_dispatched' && input.orderNumber) {
    for (const unit of erpState.serializedUnits) {
      if (unit.orderNumber === input.orderNumber && unit.status === 'allocated') {
        unit.status = 'delivered';
        allocatedUnits.push(unit);
      }
    }
  }

  erpState.idempotencyEvents.unshift({
    id: `evt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    idempotencyKey: cleanKey,
    eventType: input.eventType,
    orderNumber: input.orderNumber,
    provider: input.provider,
    status: 'processed',
    summary: `${input.eventType} (${allocatedUnits.length} unit(s), ${createdDossiers.length} garage dossier(s))`,
    receivedAt: new Date().toISOString(),
  });
  if (erpState.idempotencyEvents.length > 500) {
    erpState.idempotencyEvents = erpState.idempotencyEvents.slice(0, 500);
  }

  appendAudit(
    input.provider,
    `EVENT_${input.eventType.toUpperCase()}`,
    input.orderNumber || cleanKey,
    `Idempotent event ${cleanKey} processed (${allocatedUnits.length} unit(s)).`
  );

  await persistErpState();
  return {
    duplicate: false,
    status: 'processed',
    allocatedUnits,
    createdDossiers,
    alertsTriggered,
  };
}

export function evaluateStockThresholdAlerts(
  liveProducts: Product[]
): ErpStockThresholdAlert[] {
  const { thresholds } = erpState;
  const created: ErpStockThresholdAlert[] = [];
  const nowIso = new Date().toISOString();

  for (const product of liveProducts) {
    if (isBatteryProduct(product)) {
      const avail = erpState.serializedUnits.filter(
        (u) => u.sku === product.sku && u.status === 'available'
      ).length;
      if (avail <= thresholds.sharedBatteryWarning) {
        const severity: 'warning' | 'critical' =
          avail <= thresholds.sharedBatteryCritical ? 'critical' : 'warning';
        const alreadyOpen = erpState.thresholdAlerts.some(
          (a) =>
            !a.acknowledged &&
            a.sku === product.sku &&
            a.warehouse === 'ALL' &&
            a.severity === severity
        );
        if (!alreadyOpen) {
          const alert: ErpStockThresholdAlert = {
            id: `erp-alt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            sku: product.sku,
            productName: product.name.fr,
            categoryType: 'battery',
            warehouse: 'ALL',
            availableQty: avail,
            threshold:
              severity === 'critical'
                ? thresholds.sharedBatteryCritical
                : thresholds.sharedBatteryWarning,
            severity,
            message: `Batterie partagée ${product.sku} : ${avail} unité(s) restante(s) (seuil ${severity === 'critical' ? 'critique ' + thresholds.sharedBatteryCritical : 'alerte ' + thresholds.sharedBatteryWarning}).`,
            createdAt: nowIso,
            acknowledged: false,
          };
          erpState.thresholdAlerts.unshift(alert);
          created.push(alert);
        }
      }
    } else if (isVehicleCategory(product.category)) {
      for (const wh of ['FR-SEL', 'DE-MUN'] as ErpWarehouseCode[]) {
        const availWh = erpState.serializedUnits.filter(
          (u) =>
            u.sku === product.sku &&
            u.warehouse === wh &&
            u.status === 'available'
        ).length;
        if (availWh <= thresholds.vehiclePerWarehouseWarning) {
          const alreadyOpen = erpState.thresholdAlerts.some(
            (a) => !a.acknowledged && a.sku === product.sku && a.warehouse === wh
          );
          if (!alreadyOpen) {
            const alert: ErpStockThresholdAlert = {
              id: `erp-alt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              sku: product.sku,
              productName: product.name.fr,
              categoryType: 'vehicle',
              warehouse: wh,
              availableQty: availWh,
              threshold: thresholds.vehiclePerWarehouseWarning,
              severity: availWh === 0 ? 'critical' : 'warning',
              message: `Véhicule ${product.sku} entrepôt ${wh} : ${availWh} unité(s) (seuil <= ${thresholds.vehiclePerWarehouseWarning}).`,
              createdAt: nowIso,
              acknowledged: false,
            };
            erpState.thresholdAlerts.unshift(alert);
            created.push(alert);
          }
        }
      }
    } else {
      const avail = erpState.serializedUnits.filter(
        (u) => u.sku === product.sku && u.status === 'available'
      ).length;
      if (avail <= thresholds.accessoryWarning) {
        const alreadyOpen = erpState.thresholdAlerts.some(
          (a) => !a.acknowledged && a.sku === product.sku && a.warehouse === 'ALL'
        );
        if (!alreadyOpen) {
          const alert: ErpStockThresholdAlert = {
            id: `erp-alt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            sku: product.sku,
            productName: product.name.fr,
            categoryType: 'accessory',
            warehouse: 'ALL',
            availableQty: avail,
            threshold: thresholds.accessoryWarning,
            severity: avail <= 2 ? 'critical' : 'warning',
            message: `Accessoire/chargeur ${product.sku} : ${avail} unité(s) (seuil <= ${thresholds.accessoryWarning}).`,
            createdAt: nowIso,
            acknowledged: false,
          };
          erpState.thresholdAlerts.unshift(alert);
          created.push(alert);
        }
      }
    }
  }

  if (erpState.thresholdAlerts.length > 250) {
    erpState.thresholdAlerts = erpState.thresholdAlerts.slice(0, 250);
  }
  return created;
}

export function listBatteryPassports(query?: string): BatteryPassport[] {
  const all = Object.values(erpState.batteryPassports);
  const q = String(query || '').trim().toLowerCase();
  if (!q) return all;
  return all.filter(
    (p) =>
      p.passportId.toLowerCase().includes(q) ||
      p.batterySerial.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.modelName.toLowerCase().includes(q) ||
      (p.linkedVin || '').toLowerCase().includes(q)
  );
}

export function getBatteryPassportById(id: string): BatteryPassport | null {
  return erpState.batteryPassports[id] || null;
}

export function listGarageDossiers(customerEmail?: string): Array<
  GarageVehicleDossier & { batteryPassport: BatteryPassport | null }
> {
  const cleanEmail = String(customerEmail || '').trim().toLowerCase();
  const list = cleanEmail
    ? erpState.garageDossiers.filter(
        (d) => !d.customerEmail || d.customerEmail === cleanEmail
      )
    : erpState.garageDossiers;
  return list.map((d) => ({
    ...d,
    batteryPassport: d.passportId
      ? erpState.batteryPassports[d.passportId] || null
      : null,
  }));
}

export function getErpOverview(liveProducts: Product[], liveSettings: StoreSettings) {
  const ossThresholdEurHt = Math.max(
    0,
    Number(process.env.EU_OSS_THRESHOLD_EUR_HT || 10000)
  );
  const frTax = resolveEuVat(
    'FR',
    'FR-SEL',
    erpState.cumulativeEuCrossBorderHt,
    liveSettings.legal.vatNumber
  );
  const deTax = resolveEuVat(
    'DE',
    'DE-MUN',
    erpState.cumulativeEuCrossBorderHt,
    liveSettings.legal.vatNumber
  );

  return {
    cumulativeEuCrossBorderHt: erpState.cumulativeEuCrossBorderHt,
    ossThresholdEurHt,
    ossActive: erpState.cumulativeEuCrossBorderHt >= ossThresholdEurHt,
    thresholds: erpState.thresholds,
    warehouses: {
      'FR-SEL': frTax,
      'DE-MUN': deTax,
    },
    counts: {
      serializedTotal: erpState.serializedUnits.length,
      available: erpState.serializedUnits.filter((u) => u.status === 'available')
        .length,
      reserved: erpState.serializedUnits.filter((u) => u.status === 'reserved')
        .length,
      allocated: erpState.serializedUnits.filter((u) => u.status === 'allocated')
        .length,
      passports: Object.keys(erpState.batteryPassports).length,
      garageDossiers: erpState.garageDossiers.length,
      activeReservations: erpState.reservations.filter(
        (r) => r.status === 'active'
      ).length,
      thresholdAlertsOpen: erpState.thresholdAlerts.filter((a) => !a.acknowledged)
        .length,
    },
    availabilityBySku: liveProducts.map((p) =>
      computeBomAvailabilityForProduct(p, liveProducts, 'FR')
    ),
    recentReservations: erpState.reservations.slice(0, 20),
    recentIdempotencyEvents: erpState.idempotencyEvents.slice(0, 25),
    thresholdAlerts: erpState.thresholdAlerts.slice(0, 50),
    auditLogs: erpState.auditLogs.slice(0, 40),
  };
}

function escapeXml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildGoogleMerchantFeedXml(params: {
  products: Product[];
  settings: StoreSettings;
  baseUrl: string;
}): string {
  const { products, settings, baseUrl } = params;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const company = settings.legal.companyName;

  const itemsXml = products
    .map((p) => {
      const avail = computeBomAvailabilityForProduct(p, products, 'FR');
      const liveQty =
        avail.bomConstrainedAvailable > 0
          ? avail.bomConstrainedAvailable
          : p.inStock && p.stockCount > 0
          ? p.stockCount
          : 0;
      const availability = liveQty > 0 ? 'in_stock' : 'out_of_stock';
      const imageUrl = p.image?.startsWith('http')
        ? p.image
        : `${cleanBase}${p.image?.startsWith('/') ? '' : '/'}${p.image || ''}`;
      const linkUrl = `${cleanBase}/?sku=${encodeURIComponent(p.sku)}`;
      const priceStr = `${Math.max(1, Math.round(Number(p.priceEur))).toFixed(2)} EUR`;
      const shippingEur =
        p.category === 'quadricycles'
          ? 0
          : p.weightKg > 15
          ? 49
          : p.priceEur >= (settings.logistics.freeShippingThresholdEur || 500)
          ? 0
          : 15;
      const gtinTag =
        p.ean && /^\d{8,14}$/.test(p.ean.trim())
          ? `      <g:gtin>${escapeXml(p.ean.trim())}</g:gtin>\n`
          : `      <g:identifier_exists>yes</g:identifier_exists>\n`;

      return [
        '    <item>',
        `      <g:id>${escapeXml(p.sku)}</g:id>`,
        `      <g:title>${escapeXml(p.name.fr.slice(0, 150))}</g:title>`,
        `      <g:description>${escapeXml((p.description.fr || p.subtitle.fr).slice(0, 4000))}</g:description>`,
        `      <g:link>${escapeXml(linkUrl)}</g:link>`,
        `      <g:image_link>${escapeXml(imageUrl)}</g:image_link>`,
        `      <g:condition>new</g:condition>`,
        `      <g:availability>${availability}</g:availability>`,
        `      <g:price>${escapeXml(priceStr)}</g:price>`,
        `      <g:brand>${escapeXml(p.brand || company)}</g:brand>`,
        `      <g:mpn>${escapeXml(p.sku)}</g:mpn>`,
        gtinTag.trimEnd(),
        `      <g:shipping>`,
        `        <g:country>FR</g:country>`,
        `        <g:service>Standard</g:service>`,
        `        <g:price>${shippingEur.toFixed(2)} EUR</g:price>`,
        `      </g:shipping>`,
        `      <g:shipping>`,
        `        <g:country>DE</g:country>`,
        `        <g:service>EU Carrier</g:service>`,
        `        <g:price>${shippingEur.toFixed(2)} EUR</g:price>`,
        `      </g:shipping>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    '  <channel>',
    `    <title>${escapeXml(company)} — Flux Produits Google Merchant Center</title>`,
    `    <link>${escapeXml(cleanBase)}</link>`,
    `    <description>Catalogue temps réel synchronisé avec le stock sérialisé FR/DE (sans survente).</description>`,
    itemsXml,
    '  </channel>',
    '</rss>',
  ].join('\n');
}
