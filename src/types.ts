export type Locale = 'fr' | 'de' | 'en';
export type MarketCode = 'FR' | 'DE' | 'BE' | 'ES' | 'IT' | 'NL';

export interface LocalizedText {
  fr: string;
  de: string;
  en: string;
}

export interface ProductVariant {
  id: string;
  label: LocalizedText;
  colorHex: string;
  priceHtDelta: number;
}

export interface ProductAvailability {
  sku: string;
  physicalAvailableFr: number;
  physicalAvailableDe: number;
  physicalTotalAvailable: number;
  bomConstrainedAvailable: number;
  reservedCount: number;
  limitingComponentSku: string | null;
  preferredWarehouse: 'FR-LYO' | 'DE-MUN';
}

export interface TaxInfo {
  market: MarketCode;
  warehouse: 'FR-LYO' | 'DE-MUN';
  vatRatePct: number;
  vatRegime: 'OSS_EU' | 'LOCAL_FR' | 'LOCAL_DE';
  vatRegistrationNumber: string;
  ossThresholdEurHt: number;
  ossThresholdExceeded: boolean;
}

export interface CatalogItem {
  id: string;
  sku: string;
  slug: string;
  name: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  category: string;
  homologation: string;
  homologationMarkets: MarketCode[];
  priceHt: number;
  priceTtc: number;
  shippingHt: number;
  leadTimeDays: number;
  rangeKm: number | null;
  batteryWh: number | null;
  motorPowerW: number | null;
  chargeTimeHours: number | null;
  weightKg: number;
  maxSpeedKmh: number | null;
  shippingClass: 'express_parcel' | 'specialized_carrier' | 'workshop_pickup';
  imageUrl: string | null;
  visualAccent: string;
  isVehicle: boolean;
  requiresBatteryPassport: boolean;
  lithiumClass: 'UN3480' | 'UN3481' | 'NONE';
  bom: Array<{ componentSku: string; quantity: number }>;
  compatibleWithSkus: string[];
  variants: ProductVariant[];
  specs: Record<string, string>;
  availability: ProductAvailability;
  tax: TaxInfo;
  reviewsCount: number;
  avgRating: number | null;
}

export interface CampaignItem {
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
  computedStatus: 'live' | 'scheduled' | 'expired' | 'paused';
}

export interface CartItem {
  sku: string;
  productId: string;
  name: string;
  variantId: string;
  variantLabel: string;
  imageUrl: string | null;
  unitPriceHt: number;
  unitPriceTtc: number;
  shippingClass: 'express_parcel' | 'specialized_carrier' | 'workshop_pickup';
  quantity: number;
  maxStock: number;
}

export interface Reservation {
  id: string;
  market: MarketCode;
  warehouse: 'FR-LYO' | 'DE-MUN';
  status: 'active' | 'converted' | 'expired' | 'released';
  createdAt: string;
  expiresAt: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  market: MarketCode;
  warehouse: 'FR-LYO' | 'DE-MUN';
  vatRatePct: number;
  vatRegime: 'OSS_EU' | 'LOCAL_FR' | 'LOCAL_DE';
  vatRegistrationNumber: string;
  subtotalHt: number;
  shippingHt: number;
  vatAmount: number;
  totalTtc: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  invoiceNumber: string;
  archiveUntilYear: number;
  withdrawalDeadline: string;
  createdAt: string;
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
  shipments: Array<{
    id: string;
    type: string;
    carrier: string;
    trackingNumber: string;
    status: string;
    itemSkus: string[];
    estimatedDelivery: string;
    warehouse: string;
  }>;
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

export interface GarageVehicle {
  id: string;
  orderId: string;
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
  market: MarketCode;
  batteryPassport: BatteryPassport | null;
  maintenanceHistory: Array<{
    id: string;
    date: string;
    service: string;
    workshop: string;
    notes: string;
  }>;
}

export interface ReviewItem {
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

export interface PaymentMethod {
  id: string;
  label: string;
  provider: string;
  mode: 'hosted_redirect' | 'bank_transfer';
  configured: boolean;
  supportedMarkets: string[];
  note: string;
}

export type AppView = 'home' | 'catalog' | 'compare' | 'garage' | 'compliance' | 'admin';
