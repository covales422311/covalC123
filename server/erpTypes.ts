export type ErpMarketCode = 'FR' | 'DE' | 'BE' | 'ES' | 'IT' | 'NL';

export type ErpWarehouseCode = 'FR-SEL' | 'DE-MUN';

export type ErpLocale = 'fr' | 'de' | 'en';

export type ErpPaymentChannel =
  | 'card'
  | 'paypal'
  | 'mobile_money'
  | 'sepa_transfer';

export interface ErpLocalizedText {
  fr: string;
  de: string;
  en: string;
}

export interface SerializedUnit {
  id: string;
  sku: string;
  warehouse: ErpWarehouseCode;
  homologationMarkets: ErpMarketCode[];
  status: 'available' | 'reserved' | 'allocated' | 'delivered';
  vin?: string;
  batterySerial?: string;
  chargerSerial?: string;
  passportId?: string;
  reservedById?: string;
  orderNumber?: string;
  createdAt: string;
}

export interface BatteryPassport {
  passportId: string;
  batterySerial: string;
  sku: string;
  modelName: string;
  regulationRef: string;
  effectiveDate: string;
  manufacturer: string;
  manufacturingPlant: string;
  manufacturingDate: string;
  chemistry: string;
  capacityKwh: number;
  nominalVoltageV: number;
  carbonFootprintKgCo2ePerKwh: number;
  recycledCobaltPct: number;
  recycledLithiumPct: number;
  recycledNickelPct: number;
  expectedCycles: number;
  stateOfHealthPct: number;
  safetyCompliance: string[];
  recyclingInstructions: ErpLocalizedText;
  linkedOrderNumber: string | null;
  linkedVin: string | null;
  qrPayload: string;
}

export interface ReservationItem {
  sku: string;
  variantLabel: string;
  quantity: number;
  unitPriceHtEur: number;
  allocatedUnitIds: string[];
  allocatedComponentUnitIds: string[];
}

export interface StockReservation {
  id: string;
  idempotencyKey?: string;
  paymentChannel: ErpPaymentChannel;
  market: ErpMarketCode;
  warehouse: ErpWarehouseCode;
  items: ReservationItem[];
  status: 'active' | 'converted' | 'expired' | 'released';
  createdAt: string;
  expiresAt: string;
  orderNumber?: string;
}

export interface GarageVehicleDossier {
  id: string;
  orderNumber: string;
  customerEmail: string;
  sku: string;
  name: string;
  imageUrl: string | null;
  homologation: string;
  vin: string;
  batterySerial: string;
  chargerSerial: string;
  passportId: string;
  cocNumber: string;
  purchaseDate: string;
  warrantyUntil: string;
  market: ErpMarketCode;
  warehouse: ErpWarehouseCode;
  maintenanceHistory: Array<{
    id: string;
    date: string;
    service: string;
    workshop: string;
    notes: string;
  }>;
}

export interface ErpIdempotencyEvent {
  id: string;
  idempotencyKey: string;
  eventType:
    | 'payment_confirmed'
    | 'reservation_created'
    | 'shipment_dispatched'
    | 'order_cancelled'
    | 'order_returned';
  orderNumber?: string;
  provider: string;
  status: 'processed' | 'duplicate_ignored';
  summary: string;
  receivedAt: string;
}

export interface ErpThresholdConfig {
  sharedBatteryWarning: number;
  sharedBatteryCritical: number;
  vehiclePerWarehouseWarning: number;
  accessoryWarning: number;
}

export interface ErpStockThresholdAlert {
  id: string;
  sku: string;
  productName: string;
  categoryType: 'battery' | 'vehicle' | 'accessory';
  warehouse: ErpWarehouseCode | 'ALL';
  availableQty: number;
  threshold: number;
  severity: 'warning' | 'critical';
  message: string;
  createdAt: string;
  acknowledged: boolean;
}

export interface ErpAuditEntry {
  id: string;
  actor: string;
  action: string;
  entity: string;
  details: string;
  createdAt: string;
}

export interface ErpState {
  cumulativeEuCrossBorderHt: number;
  thresholds: ErpThresholdConfig;
  serializedUnits: SerializedUnit[];
  batteryPassports: Record<string, BatteryPassport>;
  reservations: StockReservation[];
  garageDossiers: GarageVehicleDossier[];
  idempotencyEvents: ErpIdempotencyEvent[];
  thresholdAlerts: ErpStockThresholdAlert[];
  auditLogs: ErpAuditEntry[];
  updatedAt: string;
}

export interface ProductBomAvailability {
  sku: string;
  physicalAvailableFr: number;
  physicalAvailableDe: number;
  physicalTotalAvailable: number;
  bomConstrainedAvailable: number;
  reservedCount: number;
  limitingComponentSku: string | null;
  preferredWarehouse: ErpWarehouseCode;
  leadTimeDays: number;
}
