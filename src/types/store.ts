export type Language = 'fr' | 'de' | 'en';

export type Currency = 'EUR' | 'USD' | 'GBP' | 'CHF';

export type ProductCategory =
  | 'ebikes'
  | 'quadricycles'
  | 'scooters'
  | 'electric_scooters'
  | 'evolutive'
  | 'accessories';

export const ELECTRIC_SCOOTER_SUBCATEGORIES = [
  'Scooters Urbains 50cc équiv.',
  'Scooters 125cc équiv.',
  'Accessoires & Batteries Scooters',
] as const;

export interface LocalizedText {
  fr: string;
  de: string;
  en: string;
}

export interface ProductSpec {
  label: LocalizedText;
  value: LocalizedText;
}

export interface ColorOption {
  id: string;
  label: LocalizedText;
  colorHex: string;
  priceDeltaEur: number;
  inStock: boolean;
}

export interface BatteryOption {
  id: string;
  label: LocalizedText;
  rangeOverride?: LocalizedText;
  priceDeltaEur: number;
  inStock: boolean;
}

export interface CustomerReview {
  id: string;
  author: string;
  location: string;
  rating: number;
  date: string;
  verified: boolean;
  title: LocalizedText;
  comment: LocalizedText;
}

export interface Product {
  id: string;
  sku: string;
  ean?: string;
  brand?: string;
  subCategory?: string;
  category: ProductCategory;
  extraCategories?: ProductCategory[];
  name: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  priceEur: number;
  originalPriceEur?: number;
  priceHtEur?: number;
  vatRatePercent?: number;
  weightKg: number;
  isBulky?: boolean;
  dimensions?: string;
  image: string;
  gallery?: string[];
  videoUrl?: string;
  isDropship?: boolean;
  modeExpedition?: ExpeditionMode;
  emailFabricant?: string;
  inStock: boolean;
  stockCount: number;
  reserveStockCount?: number;
  rating: number;
  reviewCount: number;
  homologation: LocalizedText;
  deliveryWindow: LocalizedText;
  warranty: LocalizedText;
  highlights: {
    range: LocalizedText;
    maxSpeed: LocalizedText;
    power: LocalizedText;
    weight: LocalizedText;
    chargingTime?: LocalizedText;
  };
  colorOptions: ColorOption[];
  batteryOptions: BatteryOption[];
  specs: ProductSpec[];
  reviews: CustomerReview[];
  supplierId?: string;
  supplierContactUrl?: string;
  compatibiliteTags?: string[];
  isFlagship?: boolean;
  isReserveCatalog?: boolean;
  createdAt?: string;
}

export interface AdminStockAlert {
  id: string;
  productId: string;
  sku: string;
  productName: string;
  supplierName: string;
  supplierContact: string;
  message: string;
  orderNumber?: string;
  acknowledged: boolean;
  createdAt: string;
  acknowledgedAt?: string;
}

export interface SupplierPartner {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  specialty: string;
  leadTimeDays: number;
  active: boolean;
}

export type ExpeditionMode = 'stock_propre' | 'dropshipping';

export interface EmailNotificationConfig {
  enabled: boolean;
  zohoReplyToEmail?: string;
}

export type EmailJsConfig = EmailNotificationConfig;

export interface EmailDispatchLog {
  id: string;
  orderNumber: string;
  recipientType: 'customer' | 'supplier' | 'contact';
  recipientEmail: string;
  recipientName: string;
  subject: string;
  htmlPreview: string;
  mode: 'live' | 'sandbox-preview';
  sentAt: string;
}

export interface CartItem {
  product: Product;
  colorId: string;
  batteryId: string;
  quantity: number;
}

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating-desc';

export type OrderPaymentStatus =
  | 'En attente de virement bancaire'
  | 'En attente de règlement'
  | 'En attente de virement'
  | 'Acompte payé'
  | 'Payé intégralement';

export type OrderFulfillmentStatus =
  | 'En préparation'
  | 'Sur réservation (15 j.)'
  | 'Expédiée'
  | 'Livrée';

export interface OrderLineItem {
  sku: string;
  name: string;
  variantLabel: string;
  quantity: number;
  unitPriceTtcEur: number;
  image?: string;
  isReservation: boolean;
  supplierId?: string;
  modeExpedition?: ExpeditionMode;
  emailFabricant?: string;
}

export interface ShippingBreakdown {
  quadricycles: number;
  ebikes: number;
  scooters: number;
  electric_scooters?: number;
  evolutive: number;
  accessories: number;
  accessoriesFreeViaVehicle: boolean;
  registrationFeeEur: number;
  bulkySurchargeEur?: number;
}

export interface OrderAddressSnapshot {
  firstName?: string;
  lastName?: string;
  fullName: string;
  streetNumber?: string;
  streetName?: string;
  address: string;
  addressComplement?: string;
  postalCode: string;
  city: string;
  countryCode: string;
  countryLabel: string;
}

export interface OrderRecord {
  orderNumber: string;
  transactionId: string;
  createdAt: string;
  provider: string;
  paymentPlan: 'full' | 'deposit30';
  paymentStatus: OrderPaymentStatus;
  fulfillmentStatus: OrderFulfillmentStatus;
  currency: Currency;
  deliveryMode: 'pickup' | 'local_courier' | 'shipping';
  totalWeightKg: number;
  itemsExclVatEur: number;
  vatRate: number;
  vatAmountEur: number;
  deliveryFeeEur: number;
  registrationFeeEur?: number;
  bulkySurchargeEur?: number;
  discountEur?: number;
  promoCodeApplied?: string;
  shippingBreakdown?: ShippingBreakdown;
  trackingNumber?: string;
  trackingUrl?: string;
  promoCodeIssued?: string;
  estimatedDeliveryText?: string;
  newsletterOptIn?: boolean;
  grandTotalEur: number;
  paidNowEur: number;
  balanceOnDeliveryEur: number;
  customer: {
    firstName?: string;
    lastName?: string;
    fullName: string;
    email: string;
    phone: string;
    streetNumber?: string;
    streetName?: string;
    address: string;
    addressComplement?: string;
    postalCode: string;
    city: string;
    countryCode: string;
    countryLabel: string;
  };
  shippingAddress?: OrderAddressSnapshot;
  bankTransferDetails?: {
    beneficiaryName: string;
    bankName: string;
    iban: string;
    bic: string;
  };
  items: OrderLineItem[];
}

export interface WeightTierRates {
  under30: number;
  between30And60: number;
  over60: number;
}

export type ThemePresetId =
  | 'coval-emerald'
  | 'cobalt-tech'
  | 'obsidian-gold'
  | 'terracotta-motion'
  | 'custom';

export interface HeroSlide {
  id: string;
  url: string;
  caption?: string;
}

export interface HeroMediaSettings {
  mode: 'carousel' | 'video';
  slides: HeroSlide[];
  videoUrl: string;
  videoPosterUrl?: string;
  autoplaySeconds: number;
}

export type HomeSectionId =
  | 'hero'
  | 'campaign_banner'
  | 'promo_carousel'
  | 'universes_spotlight';

export type HomeHeightPreset = 'compact' | 'normal' | 'large' | 'custom';
export type HomeContainerWidth = 'full' | 'wide_1400' | 'standard_1200';
export type HomeDesktopColumns = 3 | 4 | 5 | 6;

export interface HomeSectionLayoutConfig {
  id: HomeSectionId;
  visible: boolean;
  heightPreset: HomeHeightPreset;
  customHeightPx: number;
  containerWidth: HomeContainerWidth;
  desktopColumns: HomeDesktopColumns;
  verticalPaddingPx: number;
}

export interface HomeLayoutSettings {
  sections: HomeSectionLayoutConfig[];
  updatedAt?: string;
}

export interface BrandingSettings {
  logoUrl: string;
  logoAlt: string;
  logoHeightPx: number;
  logoPosition?: 'left' | 'center' | 'right';
  logoTransparentBg?: boolean;
  headingFont?: string;
  bodyFont?: string;
  themePreset: ThemePresetId;
  primaryColor: string;
  accentColor: string;
  highlightColor: string;
  surfaceColor: string;
  heroMedia: HeroMediaSettings;
}

export interface InvoiceTemplateSettings {
  showLogo: boolean;
  borderColor: string;
  accentColor: string;
  backgroundImageUrl: string;
  watermarkText: string;
  watermarkOpacity: number;
}

export interface TrackingSettings {
  gaMeasurementId: string;
  fbPixelId: string;
}

export interface HostedMediaItem {
  filename: string;
  url: string;
  mediaType: 'image' | 'video';
  sizeBytes: number;
  uploadedAt: string;
}

export interface StaffPermissions {
  viewOrders: boolean;
  editOrders: boolean;
  hideRevenue: boolean;
  hideCatalog: boolean;
  editCatalog: boolean;
  manageXpAkontche: boolean;
  viewCustomers: boolean;
  manageBranding: boolean;
  manageSettings: boolean;
  managePayments: boolean;
  manageCommunications: boolean;
}

export interface StaffAccountView {
  id: string;
  identifier: string;
  displayName: string;
  active: boolean;
  mustChangePassword: boolean;
  permissions: StaffPermissions;
  createdAt: string;
  lastLoginAt?: string;
}

export interface AdminSessionInfo {
  role: 'root' | 'staff';
  identifier: string;
  displayName: string;
  mustChangePassword: boolean;
  permissions: StaffPermissions;
}

export interface CustomerAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  street: string;
  postalCode: string;
  city: string;
  countryCode: string;
  freightInstructions?: string;
  isDefault: boolean;
}

export interface CustomerPaymentMethod {
  id: string;
  brand: string;
  last4: string;
  expiry: string;
  holderName: string;
  isDefault: boolean;
}

export interface CustomerPortalData {
  email: string;
  fullName: string;
  twoFactorEnabled: boolean;
  garageModels: string[];
  addresses: CustomerAddress[];
  paymentMethods: CustomerPaymentMethod[];
  promoCodes: Array<{
    code: string;
    discountPercent: number;
    scope: string;
    expiresAt: string;
  }>;
}

export interface CommunicationJobRecord {
  id: string;
  type: 'T1_ORDER_CONFIRMATION' | 'T2_DISPATCH_TRACKING' | 'T3_SAFETY_J7' | 'T4_REVIEW_PROMO_J21';
  orderNumber: string;
  customerEmail: string;
  customerName: string;
  subject: string;
  htmlBody: string;
  status: 'scheduled' | 'sent';
  scheduledFor: string;
  sentAt?: string;
  promoCode?: string;
  trackingUrl?: string;
}

export interface StoreSettings {
  legal: {
    companyName: string;
    legalForm: string;
    capital: string;
    siret: string;
    rcs: string;
    vatNumber: string;
    hqAddress: string;
    email: string;
    phone: string;
    whatsappNumber: string;
    socialLinks: {
      facebook: string;
      instagram: string;
      linkedin: string;
      youtube: string;
    };
    adminEmails?: string[];
    legalTexts: {
      mentions: string;
      cgv: string;
      returns: string;
      privacy: string;
    };
  };
  branding: BrandingSettings;
  invoiceTemplate?: InvoiceTemplateSettings;
  tracking: TrackingSettings;
  payments: {
    depositPercent: number;
    demoEnabled: boolean;
    stripe: {
      enabled: boolean;
      mode: 'test' | 'live';
      publishableKey: string;
      secretKey: string;
    };
    mollie: {
      enabled: boolean;
      mode: 'test' | 'live';
      apiKey: string;
    };
    paypal: {
      enabled: boolean;
      mode: 'sandbox' | 'live';
      clientId: string;
      clientSecret: string;
    };
  };
  logistics: {
    pickupAddress: string;
    vatRateEu: number;
    vatRateNonEu: number;
    freeShippingThresholdEur: number;
    bulkySurchargeEur?: number;
    courierRates: {
      metroLyon: number;
      rhone: number;
      rhoneAlpes: number;
    };
    weightTiers: {
      FR: WeightTierRates;
      DE: WeightTierRates;
      EU: WeightTierRates;
      WORLD: WeightTierRates;
    };
  };
  suppliers: SupplierPartner[];
  emailjs: EmailJsConfig;
  homeLayout?: HomeLayoutSettings;
  catalogDisplay?: {
    maxFlagship: number;
    maxVisibleTotal: number;
  };
}

export interface SeasonalCampaign {
  id: string;
  title: string;
  subtitle: string;
  seasonType: string;
  badgeText: string;
  promoCode: string;
  discountPercent: number;
  bannerImageUrl: string;
  bannerGradientFrom: string;
  bannerGradientTo: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  promotedProductIds: string[];
  createdAt?: string;
  updatedAt?: string;
}

export type EmailTemplateKey = 'order_ack' | 'bank_transfer' | 'newsletter_optin';

export interface EmailTemplateConfig {
  templateKey: EmailTemplateKey;
  label: string;
  subject: string;
  bodyHtml: string;
  legalFooterHtml: string;
  bankHolder?: string;
  bankIban?: string;
  bankBic?: string;
  bankAccountNumber?: string;
  bankCode?: string;
  bankName?: string;
  legalNoticeText?: string;
  updatedAt?: string;
}
