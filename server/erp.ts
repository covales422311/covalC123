import crypto from 'crypto';
import { CATALOG_PRODUCTS, findProductBySku, MARKET_TAX_CONFIG } from './catalogData.ts';
import { appendAudit, loadStore, saveStore } from './store.ts';
import { createPassportForUnit, generateCocNumber, resolveEuVat } from './taxAndCompliance.ts';
import type {
  Locale,
  MarketCode,
  OrderRecord,
  ShipmentLeg,
  StockReservation,
  StoreState,
  WarehouseCode,
} from './types.ts';

export const RESERVATION_TTL_MS = 15 * 60 * 1000;

export function expireStaleReservations(state: StoreState): number {
  const now = Date.now();
  let expiredCount = 0;
  for (const res of state.reservations) {
    if (res.status === 'active' && new Date(res.expiresAt).getTime() <= now) {
      res.status = 'expired';
      for (const item of res.items) {
        const allIds = [...item.allocatedUnitIds, ...item.allocatedComponentUnitIds];
        for (const uid of allIds) {
          const u = state.serializedUnits.find((x) => x.id === uid);
          if (u && u.status === 'reserved' && u.reservedById === res.id) {
            u.status = 'available';
            u.reservedById = undefined;
          }
        }
      }
      expiredCount += 1;
      appendAudit(state, 'system', 'RESERVATION_EXPIRED', res.id, 'Released serialized units back to available stock.');
    }
  }
  if (expiredCount > 0) {
    saveStore(state);
  }
  return expiredCount;
}

export interface ProductAvailability {
  sku: string;
  physicalAvailableFr: number;
  physicalAvailableDe: number;
  physicalTotalAvailable: number;
  bomConstrainedAvailable: number;
  reservedCount: number;
  limitingComponentSku: string | null;
  preferredWarehouse: WarehouseCode;
}

export function computeProductAvailability(
  state: StoreState,
  sku: string,
  market: MarketCode
): ProductAvailability {
  const product = findProductBySku(sku);
  const directAvailableFr = state.serializedUnits.filter(
    (u) => u.sku === sku && u.status === 'available' && u.warehouse === 'FR-LYO' && u.homologationMarkets.includes(market)
  ).length;
  const directAvailableDe = state.serializedUnits.filter(
    (u) => u.sku === sku && u.status === 'available' && u.warehouse === 'DE-MUN' && u.homologationMarkets.includes(market)
  ).length;
  const directReserved = state.serializedUnits.filter((u) => u.sku === sku && u.status === 'reserved').length;

  let bomConstrained = directAvailableFr + directAvailableDe;
  let limitingComponentSku: string | null = null;

  if (product && product.bom.length > 0) {
    for (const ref of product.bom) {
      const compAvail = state.serializedUnits.filter(
        (u) => u.sku === ref.componentSku && u.status === 'available'
      ).length;
      const maxFromComponent = Math.floor(compAvail / ref.quantity);
      if (maxFromComponent < bomConstrained) {
        bomConstrained = maxFromComponent;
        limitingComponentSku = ref.componentSku;
      }
    }
  }

  const localWh = MARKET_TAX_CONFIG[market].localWarehouse;
  const preferredWarehouse: WarehouseCode =
    localWh === 'FR-LYO'
      ? directAvailableFr > 0
        ? 'FR-LYO'
        : 'DE-MUN'
      : directAvailableDe > 0
        ? 'DE-MUN'
        : 'FR-LYO';

  return {
    sku,
    physicalAvailableFr: directAvailableFr,
    physicalAvailableDe: directAvailableDe,
    physicalTotalAvailable: directAvailableFr + directAvailableDe,
    bomConstrainedAvailable: Math.max(0, bomConstrained),
    reservedCount: directReserved,
    limitingComponentSku,
    preferredWarehouse,
  };
}

export function getAllBomAvailability(market: MarketCode): ProductAvailability[] {
  const state = loadStore();
  expireStaleReservations(state);
  return CATALOG_PRODUCTS.map((p) => computeProductAvailability(state, p.sku, market));
}

export function createReservation(input: {
  market: MarketCode;
  items: Array<{ sku: string; variantId: string; quantity: number }>;
}): { ok: true; reservation: StockReservation } | { ok: false; error: string; status: number } {
  const state = loadStore();
  expireStaleReservations(state);

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, error: 'Reservation items cannot be empty.', status: 400 };
  }

  const localWh = MARKET_TAX_CONFIG[input.market].localWarehouse;
  const pickOrder: WarehouseCode[] = localWh === 'FR-LYO' ? ['FR-LYO', 'DE-MUN'] : ['DE-MUN', 'FR-LYO'];
  const reservationId = `res-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const allocatedDrafts: StockReservation['items'] = [];
  const touchedUnitIds: string[] = [];
  let chosenWarehouse: WarehouseCode = localWh;

  const rollback = () => {
    for (const id of touchedUnitIds) {
      const unit = state.serializedUnits.find((u) => u.id === id);
      if (unit) {
        unit.status = 'available';
        unit.reservedById = undefined;
      }
    }
  };

  for (const req of input.items) {
    const qty = Math.floor(Number(req.quantity));
    if (!Number.isFinite(qty) || qty <= 0 || qty > 10) {
      rollback();
      return { ok: false, error: `Invalid quantity for SKU ${req.sku}.`, status: 400 };
    }
    const product = findProductBySku(req.sku);
    if (!product) {
      rollback();
      return { ok: false, error: `Unknown SKU ${req.sku}.`, status: 404 };
    }
    if (!product.homologationMarkets.includes(input.market)) {
      rollback();
      return {
        ok: false,
        error: `${product.name.en} is not road-homologated for market ${input.market}.`,
        status: 409,
      };
    }

    const variant = product.variants.find((v) => v.id === req.variantId) ?? product.variants[0];
    const unitPriceHt = Number((product.priceHt + variant.priceHtDelta).toFixed(2));

    const matchingDirect = state.serializedUnits
      .filter((u) => u.sku === req.sku && u.status === 'available' && u.homologationMarkets.includes(input.market))
      .sort((a, b) => pickOrder.indexOf(a.warehouse) - pickOrder.indexOf(b.warehouse));

    if (matchingDirect.length < qty) {
      rollback();
      return {
        ok: false,
        error: `Insufficient serialized stock for ${product.name.en} (${matchingDirect.length} available).`,
        status: 409,
      };
    }

    const pickedDirect = matchingDirect.slice(0, qty);
    const allocatedUnitIds: string[] = [];
    for (const u of pickedDirect) {
      u.status = 'reserved';
      u.reservedById = reservationId;
      allocatedUnitIds.push(u.id);
      touchedUnitIds.push(u.id);
      chosenWarehouse = u.warehouse;
    }

    // Reserve shared BOM component units atomically (prevents concurrent oversell!)
    const allocatedComponentUnitIds: string[] = [];
    for (const bomRef of product.bom) {
      const needed = bomRef.quantity * qty;
      const matchingComp = state.serializedUnits
        .filter((u) => u.sku === bomRef.componentSku && u.status === 'available')
        .sort((a, b) => (a.warehouse === chosenWarehouse ? -1 : 1) - (b.warehouse === chosenWarehouse ? -1 : 1));
      if (matchingComp.length < needed) {
        rollback();
        return {
          ok: false,
          error: `Shared component ${bomRef.componentSku} out of stock for ${product.name.en} (only ${matchingComp.length} left across standalone & kits).`,
          status: 409,
        };
      }
      for (const comp of matchingComp.slice(0, needed)) {
        comp.status = 'reserved';
        comp.reservedById = reservationId;
        allocatedComponentUnitIds.push(comp.id);
        touchedUnitIds.push(comp.id);
      }
    }

    allocatedDrafts.push({
      sku: req.sku,
      variantId: variant.id,
      quantity: qty,
      unitPriceHt,
      allocatedUnitIds,
      allocatedComponentUnitIds,
    });
  }

  const now = Date.now();
  const reservation: StockReservation = {
    id: reservationId,
    market: input.market,
    warehouse: chosenWarehouse,
    items: allocatedDrafts,
    status: 'active',
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + RESERVATION_TTL_MS).toISOString(),
  };

  state.reservations.unshift(reservation);
  appendAudit(
    state,
    'checkout',
    'STOCK_RESERVED',
    reservationId,
    `Reserved ${touchedUnitIds.length} serialized unit(s) in ${chosenWarehouse} for ${input.market}.`
  );
  saveStore(state);
  return { ok: true, reservation };
}

export function releaseReservation(reservationId: string): boolean {
  const state = loadStore();
  const res = state.reservations.find((r) => r.id === reservationId);
  if (!res || res.status !== 'active') {
    return false;
  }
  res.status = 'released';
  for (const item of res.items) {
    for (const uid of [...item.allocatedUnitIds, ...item.allocatedComponentUnitIds]) {
      const unit = state.serializedUnits.find((u) => u.id === uid);
      if (unit && unit.status === 'reserved' && unit.reservedById === res.id) {
        unit.status = 'available';
        unit.reservedById = undefined;
      }
    }
  }
  appendAudit(state, 'checkout', 'RESERVATION_RELEASED', reservationId, 'Manually released stock lock.');
  saveStore(state);
  return true;
}

export function finalizeOrderFromReservation(input: {
  reservationId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  locale: Locale;
  paymentMethod: string;
}): { ok: true; order: OrderRecord } | { ok: false; error: string; status: number } {
  const state = loadStore();
  expireStaleReservations(state);

  const res = state.reservations.find((r) => r.id === input.reservationId);
  if (!res) {
    return { ok: false, error: 'Reservation not found.', status: 404 };
  }
  if (res.status === 'converted' && res.orderId) {
    const existing = state.orders.find((o) => o.id === res.orderId);
    if (existing) return { ok: true, order: existing };
  }
  if (res.status !== 'active') {
    return { ok: false, error: `Reservation is ${res.status}. Please reserve stock again.`, status: 409 };
  }

  const tax = resolveEuVat(res.market, res.warehouse, state.cumulativeEuCrossBorderHt);
  const marketCfg = MARKET_TAX_CONFIG[res.market];
  const orderId = `ord-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
  const orderSeq = 1002 + state.orders.length;
  const orderNumber = `EMP-${new Date().getFullYear()}-${orderSeq}`;
  const invoiceNumber = `INV-${res.warehouse.slice(0, 2)}-${new Date().getFullYear()}-${orderSeq}`;

  let subtotalHt = 0;
  let hasHeavyVehicle = false;
  const orderItems: OrderRecord['items'] = [];
  const expressSkus: string[] = [];
  const carrierSkus: string[] = [];
  const workshopSkus: string[] = [];

  for (const rItem of res.items) {
    const product = findProductBySku(rItem.sku);
    if (!product) continue;
    const variant = product.variants.find((v) => v.id === rItem.variantId) ?? product.variants[0];
    subtotalHt += rItem.unitPriceHt * rItem.quantity;

    if (product.shippingClass === 'express_parcel') expressSkus.push(product.sku);
    else if (product.shippingClass === 'workshop_pickup') {
      workshopSkus.push(product.sku);
      hasHeavyVehicle = true;
    } else {
      carrierSkus.push(product.sku);
      hasHeavyVehicle = true;
    }

    const primaryUnits = rItem.allocatedUnitIds
      .map((id) => state.serializedUnits.find((u) => u.id === id))
      .filter((u): u is NonNullable<typeof u> => Boolean(u));
    const compUnits = rItem.allocatedComponentUnitIds
      .map((id) => state.serializedUnits.find((u) => u.id === id))
      .filter((u): u is NonNullable<typeof u> => Boolean(u));

    primaryUnits.forEach((unit, idx) => {
      unit.status = 'allocated';
      unit.orderId = orderId;
      unit.reservedById = undefined;

      const attachedBatteryUnit = compUnits[idx];
      if (attachedBatteryUnit) {
        attachedBatteryUnit.status = 'allocated';
        attachedBatteryUnit.orderId = orderId;
        attachedBatteryUnit.reservedById = undefined;
      }

      const batterySerial = unit.batterySerial ?? attachedBatteryUnit?.batterySerial;
      let passportId = unit.passportId ?? attachedBatteryUnit?.passportId;

      if (product.requiresBatteryPassport && batterySerial && !passportId) {
        const passport = createPassportForUnit({
          batterySerial,
          sku: product.sku,
          modelName: product.name.en,
          batteryWh: product.batteryWh ?? 2400,
          warehouse: unit.warehouse,
          orderId,
          vin: unit.vin ?? null,
        });
        state.batteryPassports[passport.passportId] = passport;
        passportId = passport.passportId;
        unit.passportId = passportId;
      } else if (passportId && state.batteryPassports[passportId]) {
        state.batteryPassports[passportId].linkedOrderId = orderId;
        if (unit.vin) state.batteryPassports[passportId].linkedVin = unit.vin;
      }

      const cocNumber = product.isVehicle && unit.vin ? generateCocNumber(product.homologation, unit.vin) : undefined;
      const unitPriceTtc = Number((rItem.unitPriceHt * (1 + tax.vatRatePct / 100)).toFixed(2));

      orderItems.push({
        sku: product.sku,
        name: product.name[input.locale] || product.name.en,
        variantLabel: variant.label[input.locale] || variant.label.en,
        quantity: 1,
        unitPriceHt: rItem.unitPriceHt,
        unitPriceTtc,
        isVehicle: product.isVehicle,
        vin: unit.vin,
        batterySerial,
        chargerSerial: unit.chargerSerial,
        passportId,
        cocNumber,
      });

      if (product.isVehicle && unit.vin) {
        const purchaseDate = new Date().toISOString().slice(0, 10);
        const warrantyDate = new Date();
        warrantyDate.setFullYear(warrantyDate.getFullYear() + 3);
        state.garage.unshift({
          id: `gar-${Date.now()}-${idx}-${crypto.randomBytes(2).toString('hex')}`,
          orderId,
          sku: product.sku,
          name: product.name[input.locale] || product.name.en,
          imageUrl: product.imageUrl,
          homologation: product.homologation,
          vin: unit.vin,
          batterySerial: batterySerial ?? 'N/A',
          chargerSerial: unit.chargerSerial ?? 'N/A',
          passportId: passportId ?? 'N/A',
          cocNumber: cocNumber ?? 'N/A',
          purchaseDate,
          warrantyUntil: warrantyDate.toISOString().slice(0, 10),
          market: res.market,
          maintenanceHistory: [
            {
              id: `mnt-${Date.now()}-${idx}`,
              date: purchaseDate,
              service: 'Factory allocation & EU conformity dossier generated',
              workshop: res.warehouse === 'DE-MUN' ? 'Munich Assembly DE' : 'Lyon Atelier FR',
              notes: `VIN paired with battery ${batterySerial ?? 'integrated'} and EU 2023/1542 passport ${passportId ?? 'pending'}.`,
            },
          ],
        });
      }
    });
  }

  const shippingHt = hasHeavyVehicle ? marketCfg.vehicleCarrierHt : marketCfg.shippingBaseHt;
  const taxableBase = Number((subtotalHt + shippingHt).toFixed(2));
  const vatAmount = Number(((taxableBase * tax.vatRatePct) / 100).toFixed(2));
  const totalTtc = Number((taxableBase + vatAmount).toFixed(2));

  const addDays = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const shipments: ShipmentLeg[] = [];
  if (expressSkus.length > 0) {
    shipments.push({
      id: `shp-exp-${orderSeq}`,
      type: 'express_parcel',
      carrier: 'DHL Express Europe',
      trackingNumber: `DHL${Math.floor(100000000 + Math.random() * 899999999)}`,
      status: 'preparing',
      itemSkus: Array.from(new Set(expressSkus)),
      estimatedDelivery: addDays(2),
      warehouse: res.warehouse,
    });
  }
  if (carrierSkus.length > 0) {
    shipments.push({
      id: `shp-car-${orderSeq}`,
      type: 'specialized_carrier',
      carrier: res.warehouse === 'DE-MUN' ? 'DB Schenker E-Mobility' : 'Geodis Specialized Two-Wheel',
      trackingNumber: `GEO${Math.floor(10000000 + Math.random() * 89999999)}`,
      status: 'preparing',
      itemSkus: Array.from(new Set(carrierSkus)),
      estimatedDelivery: addDays(5),
      warehouse: res.warehouse,
    });
  }
  if (workshopSkus.length > 0) {
    shipments.push({
      id: `shp-wrk-${orderSeq}`,
      type: 'workshop_pickup',
      carrier: res.warehouse === 'DE-MUN' ? 'Munich Partner Atelier' : 'Lyon Flagship Atelier',
      trackingNumber: `WRK-${orderSeq}`,
      status: 'preparing',
      itemSkus: Array.from(new Set(workshopSkus)),
      estimatedDelivery: addDays(10),
      warehouse: res.warehouse,
    });
  }

  const order: OrderRecord = {
    id: orderId,
    orderNumber,
    reservationId: res.id,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim(),
    shippingAddress: input.shippingAddress.trim(),
    city: input.city.trim(),
    postalCode: input.postalCode.trim(),
    market: res.market,
    locale: input.locale,
    warehouse: res.warehouse,
    currency: 'EUR',
    vatRatePct: tax.vatRatePct,
    vatRegime: tax.vatRegime,
    vatRegistrationNumber: tax.vatRegistrationNumber,
    subtotalHt: Number(subtotalHt.toFixed(2)),
    shippingHt,
    vatAmount,
    totalTtc,
    paymentMethod: input.paymentMethod,
    paymentStatus: input.paymentMethod === 'sepa_transfer' ? 'pending_transfer' : 'paid',
    orderStatus: 'confirmed',
    items: orderItems,
    shipments,
    invoiceNumber,
    archiveUntilYear: new Date().getFullYear() + 10,
    withdrawalDeadline: addDays(14),
    createdAt: new Date().toISOString(),
  };

  res.status = 'converted';
  res.orderId = orderId;
  if (res.market !== (res.warehouse === 'DE-MUN' ? 'DE' : 'FR')) {
    state.cumulativeEuCrossBorderHt = Number((state.cumulativeEuCrossBorderHt + subtotalHt).toFixed(2));
  }
  state.orders.unshift(order);
  appendAudit(
    state,
    input.customerEmail,
    'ORDER_CONFIRMED',
    order.orderNumber,
    `Allocated ${order.items.length} serialized item(s) via ${order.warehouse} (${order.vatRegime} ${order.vatRatePct}%).`
  );
  saveStore(state);
  return { ok: true, order };
}
