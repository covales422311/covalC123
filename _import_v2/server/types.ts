export type Locale = 'fr' | 'de' | 'en';

export type MarketCode = 'FR' | 'DE' | 'BE' | 'ES' | 'IT' | 'NL';

export type ProductCategory =
  | 'ebike_urban'
  | 'ebike_mtb'
  | 'ebike_cargo'
  | 'escooter_l1e'
  | 'escooter_l3e'
  | 'emoto'
  | 'kickscooter'
  | 'quadricycle_l6e'
  | 'quadricycle_l7e'
  | 'battery'
  | 'charger'
  | 'safety'
  | 'accessory';

export type HomologationClass =
  | 'EPAC_25'
  | 'AM_L1e'
  | 'A1_L3e'
  | 'A2_L3e'
  | 'EDPM_ABE'
  | 'L6e'
  | 'L7e'
  | 'CE_UN38_3'
  | 'ECE_22_06'
  | 'NONE';

export type WarehouseCode = 'FR-LYO' | 'DE-MUN';

export interface LocalizedText {
  fr: string;
  de: string;
  en: string;
}

export interface BomComponentRef {
  componentSku: string;
  quantity: number;
}

export interface ProductVariant {
  id: string;
  label: LocalizedText;
  colorHex: string;
  priceHtDelta: number;
}

export interface CatalogProduct {
  id: string;
  sku: string;
  slug: string;
  name: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  category: ProductCategory;
  homologation: HomologationClass;
  homologationMarkets: MarketCode[];
  priceHt: number;
  rangeKm: number | null;
  batteryWh: number | null;
  motorPowerW: number | null;
  chargeTimeHours: number | null;
  weightKg: number;
  maxSpeedKmh: number | null;
  shippingClass: 'express_parcel' | 'specialized_carrier' | 'workshop_pickup';
  leadTimeDaysFr: number;
  leadTimeDaysDe: number;
  imageUrl: string | null;
  visualAccent: string;
  isVehicle: boolean;
  requiresBatteryPassport: boolean;
  lithiumClass: 'UN3480' | 'UN3481' | 'NONE';
  bom: BomComponentRef[];
  compatibleWithSkus: string[];
  variants: ProductVariant[];
  specs: Record<string, string>;
}

export interface SerializedUnit {
  id: string;
  sku: string;
  warehouse: WarehouseCode;
  homologationMarkets: MarketCode[];
  status: 'available' | 'reserved' | 'allocated' | 'delivered';
  vin?: string;
  batterySerial?: string;
  chargerSerial?: string;
  passportId?: string;
  reservedById?: string;
  orderId?: string;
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
  recyclingInstructions: LocalizedText;
  linkedOrderId: string | null;
  linkedVin: string | null;
  qrPayload: string;
}

export interface ReservationItem {
  sku: string;
  variantId: string;
  quantity: number;
  unitPriceHt: number;
  allocatedUnitIds: string[];
  allocatedComponentUnitIds: string[];
}

export interface StockReservation {
  id: string;
  market: MarketCode;
  warehouse: WarehouseCode;
  items: ReservationItem[];
  status: 'active' | 'converted' | 'expired' | 'released';
  createdAt: string;
  expiresAt: string;
  orderId?: string;
}

export interface ShipmentLeg {
  id: string;
  type: 'express_parcel' | 'specialized_carrier' | 'workshop_pickup';
  carrier: string;
  trackingNumber: string;
  status: 'preparing' | 'dispatched' | 'in_transit' | 'delivered';
  itemSkus: string[];
  estimatedDelivery: string;
  warehouse: WarehouseCode;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  reservationId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  market: MarketCode;
  locale: Locale;
  warehouse: WarehouseCode;
  currency: 'EUR';
  vatRatePct: number;
  vatRegime: 'OSS_EU' | 'LOCAL_FR' | 'LOCAL_DE';
  vatRegistrationNumber: string;
  subtotalHt: number;
  shippingHt: number;
  vatAmount: number;
  totalTtc: number;
  paymentMethod: string;
  paymentStatus: 'paid' | 'pending_transfer' | 'refunded';
  orderStatus: 'confirmed' | 'shipped' | 'delivered' | 'return_requested' | 'returned';
  items: Array<{
    sku: string;
    name: string;
    variantLabel: string;
    quantity: number;
    unitPriceHt: number;
    unitPriceTtc: number;
    isVehicle: boolean;
    vin?: string;
    batterySerial?: string;
    chargerSerial?: string;
    passportId?: string;
    cocNumber?: string;
  }>;
  shipments: ShipmentLeg[];
  invoiceNumber: string;
  archiveUntilYear: number;
  withdrawalDeadline: string;
  createdAt: string;
  returnReason?: string;
}

export interface GarageVehicle {
  id: string;
  orderId: string;
  sku: string;
  name: string;
  imageUrl: string | null;
  homologation: HomologationClass;
  vin: string;
  batterySerial: string;
  chargerSerial: string;
  passportId: string;
  cocNumber: string;
  purchaseDate: string;
  warrantyUntil: string;
  market: MarketCode;
  maintenanceHistory: Array<{
    id: string;
    date: string;
    service: string;
    workshop: string;
    notes: string;
  }>;
}

export interface CampaignBanner {
  id: string;
  slug: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  ctaLabel: LocalizedText;
  targetCategory: string;
  imageUrl: string;
  startsAt: string;
  endsAt: string;
  active: boolean;
  seasonTag: LocalizedText;
}

export interface ProductReview {
  id: string;
  productSku: string;
  orderId: string;
  authorName: string;
  market: MarketCode;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface WebhookLogEntry {
  id: string;
  idempotencyKey: string;
  provider: string;
  eventType: string;
  status: 'processed' | 'duplicate_ignored';
  payloadSummary: string;
  receivedAt: string;
}

export interface AbandonedCartRecord {
  id: string;
  email: string;
  locale: Locale;
  market: MarketCode;
  itemsCount: number;
  totalTtc: number;
  reminderScheduledAt: string;
  status: 'scheduled' | 'sent' | 'recovered';
  createdAt: string;
}

export interface ReplenishmentOrder {
  id: string;
  sku: string;
  warehouse: WarehouseCode;
  quantity: number;
  status: 'planned' | 'in_transit' | 'received';
  eta: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actor: string;
  action: string;
  entity: string;
  details: string;
  createdAt: string;
}

export interface StoreState {
  adminCredential: {
    salt: string;
    hash: string;
    claimedAt: string;
  } | null;
  cumulativeEuCrossBorderHt: number;
  serializedUnits: SerializedUnit[];
  batteryPassports: Record<string, BatteryPassport>;
  reservations: StockReservation[];
  orders: OrderRecord[];
  garage: GarageVehicle[];
  campaigns: CampaignBanner[];
  reviews: ProductReview[];
  webhookLogs: WebhookLogEntry[];
  abandonedCarts: AbandonedCartRecord[];
  replenishmentOrders: ReplenishmentOrder[];
  auditLogs: AuditLogEntry[];
}
