import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import express from 'express';
import compression from 'compression';
import type { NextFunction, Request, Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveServerDataDir } from './server/dataDir.ts';
import { assertSafeExternalHttpUrl } from './server/networkGuard.ts';
import {
  generateJsonWithFallback,
  getPublicAiConfigStatus,
  loadAiConfig,
  saveAiConfig,
  type AiProviderId,
} from './server/aiProvider.ts';
import {
  DEFAULT_STORE_SETTINGS,
  sanitizePublicSettings,
} from './src/data/defaultSettings.ts';
import { PRODUCTS } from './src/data/products.ts';
import type {
  AdminSessionInfo,
  OrderFulfillmentStatus,
  OrderPaymentStatus,
  OrderRecord,
  Product,
  ProductCategory,
  StaffPermissions,
  StoreSettings,
} from './src/types/store.ts';
import {
  addExternalPaymentNotification,
  getPublicBankDetails,
  initPaymentStore,
} from './server/payments/paymentStore.ts';
import { mountPaymentHubRoutes } from './server/payments/routes.ts';
import {
  ackAllStockAlerts,
  ackStockAlert,
  applyOrderInventoryReplenishment,
  ensureReserveStockDefaults,
  listStockAlerts,
  loadStockAlerts,
} from './server/inventoryReplenishment.ts';
import {
  analyzeCategorySourcing,
  getSourcingCache,
  loadSourcingCache,
  scanMarketOpportunities,
  updateSourcingConnectorConfig,
  type SourcingConnectorConfig,
  type SourcingVehicleCategory,
} from './server/aiSourcingService.ts';
import {
  ROOT_EMAIL,
  ROOT_PERMISSIONS,
  authenticateStaffMember,
  changeStaffOwnPassword,
  createStaffAccount,
  deleteStaffAccount,
  getCustomerPortalOverview,
  initRbacAndWorkflows,
  isRootEmailIdentifier,
  issueAdminToken,
  listCommunicationJobs,
  listStaffAccounts,
  processDueCommunicationJobs,
  resolveAdminSessionFromToken,
  revokeAdminToken,
  scheduleOrderCommunicationsT1,
  triggerOrderDispatchT2,
  triggerSpecificCommunicationJob,
  updateCustomerAddresses,
  updateCustomerGarage,
  updateCustomerPaymentMethods,
  updateCustomerSecurity,
  updateStaffAccount,
} from './server/rbacAndWorkflows.ts';
import {
  checkLiveSupabaseConnectivity,
  deleteProductInSupabase,
  deleteProductsInSupabase,
  getSupabaseConnectionInfo,
  getSupabaseServiceClient,
  initSupabaseClients,
  pullSupabaseOrdersIntoMemory,
  pullSupabaseProductsIntoMemory,
  pullSupabaseSettingsIntoMemory,
  pushOrderStatusToSupabase,
  pushOrderToSupabase,
  pushProductToSupabase,
  pushSettingsToSupabase,
  updateProductImagesInSupabase,
} from './server/supabaseSync.ts';
import { normalizeHomeLayoutSettings } from './src/utils/homeLayout.ts';
import {
  autoDetectCsvMapping,
  buildProductFromNormalizedRow,
  cleanWebScraperRawCsv,
  isWebScraperRawCsvHeaders,
  normalizeImportRow,
  parseCsvTable,
  type CsvColumnMapping,
} from './src/utils/csvCatalogImport.ts';
import {
  dispatchBankTransferEmail,
  dispatchContactEmail,
  dispatchNewsletterOptInEmail,
  dispatchOrderConfirmationEmail,
  escapeHtml,
  getNotificationsServerStatus,
  isValidEmail,
  triggerMakeOrderWebhook,
} from './server/notifications.ts';
import {
  confirmNewsletterSubscriberByToken,
  createOrRefreshNewsletterSubscriber,
  deleteCampaign,
  initCampaignsAndEmails,
  listCampaigns,
  listEmailTemplates,
  listNewsletterSubscribers,
  updateEmailTemplate,
  upsertCampaign,
} from './server/campaignsAndEmails.ts';
import { detectSeasonalPeriodPreset } from './src/utils/seasonalCampaigns.ts';
import {
  deleteVideoFlowProject,
  generateAdScriptWithGemini,
  listVideoFlowProjects,
  loadVideoFlowProjects,
  recordVideoProjectAttachment,
  upsertVideoFlowProject,
} from './server/videoFlowService.ts';
import {
  expireStaleReservations,
  loadErpState,
  processIdempotentErpEvent,
} from './server/erp.ts';
import { mountErpAndComplianceRoutes } from './server/erpRoutes.ts';
import {
  buildBulkPricingPreview,
  computeAdjustedFixedPriceEur,
  computePriceHtFromTtc,
  parseVariationPercent,
  readPricingHistory,
  writePricingHistory,
  type PricingRevisionSnapshot,
} from './server/pricingAdjust.ts';

const __filename =
  typeof import.meta !== 'undefined' && import.meta.url
    ? fileURLToPath(import.meta.url)
    : path.resolve(process.cwd(), 'server.ts');
const __dirname = path.dirname(__filename);

function resolveServerPort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--port' && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }
  const envPort = Number(process.env.PORT || 0);
  const nginxPort = Number(process.env.NGINX_PORT || 0);
  const defaultAppPort = Number(process.env.DEFAULT_APP_PORT || 3000);
  if (envPort > 0 && envPort !== nginxPort) {
    return envPort;
  }
  return Number.isFinite(defaultAppPort) && defaultAppPort > 0 ? defaultAppPort : 3000;
}

const PORT = resolveServerPort();
const IS_VERCEL_RUNTIME =
  process.env.VERCEL === '1' ||
  Boolean(process.env.VERCEL_ENV) ||
  Boolean(process.env.AWS_LAMBDA_FUNCTION_NAME);
const DATA_DIR = resolveServerDataDir();
const STATE_FILE = path.join(DATA_DIR, 'store-state.json');
const PRICING_HISTORY_FILE = path.join(DATA_DIR, 'pricing-history.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

const ALLOWED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg']);
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm', '.ogg', '.mov']);

function isConfiguredSecret(
  val: string | undefined,
  placeholderPrefixes: string[]
): boolean {
  if (!val || !val.trim()) return false;
  return !placeholderPrefixes.some((prefix) => val.startsWith(prefix));
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getEnvAdminPassword(): string | null {
  const envPass = process.env.ADMIN_PASSWORD;
  if (isConfiguredSecret(envPass, ['your_admin_', 'MY_'])) {
    return envPass!.trim();
  }
  return null;
}

function isAdminPasswordConfigured(): boolean {
  return Boolean(getEnvAdminPassword());
}

function verifyRootAdminPassword(candidate: string): boolean {
  if (!candidate) return false;
  const envPass = getEnvAdminPassword();
  if (!envPass) return false;
  return timingSafeCompareStrings(candidate, envPass);
}

function formatAmountString(amount: number): string {
  return amount.toFixed(2);
}

// Live server store seeded with demo products, orders, and turnkey StoreSettings
let liveProducts: Product[] = structuredClone(PRODUCTS);
let liveSettings: StoreSettings = structuredClone(DEFAULT_STORE_SETTINGS);
let deletedProductIds: string[] = [];

function mergeServerSettings(
  base: StoreSettings,
  incoming: Partial<StoreSettings> | null | undefined
): StoreSettings {
  if (!incoming) return base;
  const rawHeight = Number(incoming.branding?.logoHeightPx);
  const clampedLogoHeight =
    Number.isFinite(rawHeight) && rawHeight > 0
      ? Math.min(96, Math.max(24, Math.round(rawHeight)))
      : base.branding.logoHeightPx;

  const incomingHero = incoming.branding?.heroMedia;
  const rawAutoplay = Number(incomingHero?.autoplaySeconds);

  return {
    legal: {
      ...base.legal,
      ...(incoming.legal || {}),
      socialLinks: {
        ...base.legal.socialLinks,
        ...(incoming.legal?.socialLinks || {}),
      },
      adminEmails: Array.isArray(incoming.legal?.adminEmails)
        ? Array.from(
            new Set(
              incoming.legal.adminEmails
                .map((e) => String(e).trim().toLowerCase())
                .filter(Boolean)
            )
          )
        : base.legal.adminEmails || [],
      legalTexts: {
        ...base.legal.legalTexts,
        ...(incoming.legal?.legalTexts || {}),
      },
    },
    branding: {
      ...base.branding,
      ...(incoming.branding || {}),
      logoHeightPx: clampedLogoHeight,
      heroMedia: {
        mode:
          incomingHero?.mode === 'video' ? 'video' : base.branding.heroMedia.mode,
        autoplaySeconds:
          Number.isFinite(rawAutoplay) && rawAutoplay >= 2
            ? Math.min(30, Math.round(rawAutoplay))
            : base.branding.heroMedia.autoplaySeconds,
        videoUrl:
          typeof incomingHero?.videoUrl === 'string'
            ? incomingHero.videoUrl
            : base.branding.heroMedia.videoUrl,
        videoPosterUrl:
          typeof incomingHero?.videoPosterUrl === 'string' &&
          incomingHero.videoPosterUrl.trim()
            ? incomingHero.videoPosterUrl
            : base.branding.heroMedia.videoPosterUrl,
        slides:
          Array.isArray(incomingHero?.slides) && incomingHero.slides.length > 0
            ? incomingHero.slides
            : base.branding.heroMedia.slides,
      },
    },
    invoiceTemplate: {
      ...(base.invoiceTemplate || {
        showLogo: true,
        borderColor: '#003314',
        accentColor: '#C2410C',
        backgroundImageUrl: '',
        watermarkText: 'FACTURE',
        watermarkOpacity: 0.08,
      }),
      ...(incoming.invoiceTemplate || {}),
    },
    tracking: {
      ...base.tracking,
      ...(incoming.tracking || {}),
    },
    payments: {
      ...base.payments,
      ...(incoming.payments || {}),
      stripe: {
        ...base.payments.stripe,
        ...(incoming.payments?.stripe || {}),
      },
      mollie: {
        ...base.payments.mollie,
        ...(incoming.payments?.mollie || {}),
      },
      paypal: {
        ...base.payments.paypal,
        ...(incoming.payments?.paypal || {}),
      },
    },
    logistics: {
      ...base.logistics,
      ...(incoming.logistics || {}),
      courierRates: {
        ...base.logistics.courierRates,
        ...(incoming.logistics?.courierRates || {}),
      },
      weightTiers: {
        FR: {
          ...base.logistics.weightTiers.FR,
          ...(incoming.logistics?.weightTiers?.FR || {}),
        },
        DE: {
          ...base.logistics.weightTiers.DE,
          ...(incoming.logistics?.weightTiers?.DE || {}),
        },
        EU: {
          ...base.logistics.weightTiers.EU,
          ...(incoming.logistics?.weightTiers?.EU || {}),
        },
        WORLD: {
          ...base.logistics.weightTiers.WORLD,
          ...(incoming.logistics?.weightTiers?.WORLD || {}),
        },
      },
    },
    suppliers:
      Array.isArray(incoming.suppliers) && incoming.suppliers.length > 0
        ? incoming.suppliers
        : base.suppliers,
    emailjs: {
      ...base.emailjs,
      ...(incoming.emailjs || {}),
    },
    homeLayout: normalizeHomeLayoutSettings(
      incoming.homeLayout || base.homeLayout
    ),
    catalogDisplay: {
      maxFlagship: Math.max(
        5,
        Math.min(
          20,
          Math.round(
            Number(incoming.catalogDisplay?.maxFlagship) ||
              base.catalogDisplay?.maxFlagship ||
              12
          )
        )
      ),
      maxVisibleTotal: Math.max(
        5,
        Math.min(
          500,
          Math.round(
            Number(incoming.catalogDisplay?.maxVisibleTotal) ||
              base.catalogDisplay?.maxVisibleTotal ||
              60
          )
        )
      ),
    },
  };
}

function mergeSupabaseSettingsPreservingSecrets(
  base: StoreSettings,
  remote: Partial<StoreSettings> | null | undefined
): StoreSettings {
  if (!remote) return base;
  const merged = mergeServerSettings(base, remote);
  const remoteAdminEmails = Array.isArray(remote.legal?.adminEmails)
    ? remote.legal.adminEmails.filter(Boolean)
    : [];
  if (remoteAdminEmails.length === 0 && (base.legal.adminEmails?.length || 0) > 0) {
    merged.legal.adminEmails = base.legal.adminEmails;
  }
  if (!remote.payments?.stripe?.secretKey && base.payments.stripe.secretKey) {
    merged.payments.stripe.secretKey = base.payments.stripe.secretKey;
  }
  if (!remote.payments?.mollie?.apiKey && base.payments.mollie.apiKey) {
    merged.payments.mollie.apiKey = base.payments.mollie.apiKey;
  }
  if (!remote.payments?.paypal?.clientSecret && base.payments.paypal.clientSecret) {
    merged.payments.paypal.clientSecret = base.payments.paypal.clientSecret;
  }
  return merged;
}

// Hydrate initial env secrets into liveSettings if present
if (
  isConfiguredSecret(process.env.VITE_STRIPE_PUBLISHABLE_KEY, ['pk_test_your_', 'MY_'])
) {
  liveSettings.payments.stripe.publishableKey =
    process.env.VITE_STRIPE_PUBLISHABLE_KEY!.trim();
}
if (isConfiguredSecret(process.env.STRIPE_SECRET_KEY, ['sk_test_your_', 'MY_'])) {
  liveSettings.payments.stripe.secretKey = process.env.STRIPE_SECRET_KEY!.trim();
}
if (isConfiguredSecret(process.env.MOLLIE_API_KEY, ['test_your_', 'MY_'])) {
  liveSettings.payments.mollie.apiKey = process.env.MOLLIE_API_KEY!.trim();
}
if (isConfiguredSecret(process.env.PAYPAL_CLIENT_ID, ['your_paypal_', 'MY_'])) {
  liveSettings.payments.paypal.clientId = process.env.PAYPAL_CLIENT_ID!.trim();
}
if (
  isConfiguredSecret(process.env.PAYPAL_CLIENT_SECRET, ['your_paypal_', 'MY_'])
) {
  liveSettings.payments.paypal.clientSecret =
    process.env.PAYPAL_CLIENT_SECRET!.trim();
}
if (process.env.PAYPAL_MODE === 'live') {
  liveSettings.payments.paypal.mode = 'live';
}

let liveOrders: OrderRecord[] = [
  {
    orderNumber: 'CEC-2026-104821',
    transactionId: 'tr_mollie_demo_98421',
    createdAt: '2026-11-18T14:22:00.000Z',
    provider: 'Mollie · Carte bancaire',
    paymentPlan: 'deposit30',
    paymentStatus: 'Acompte payé',
    fulfillmentStatus: 'En préparation',
    currency: 'EUR',
    deliveryMode: 'shipping',
    totalWeightKg: 425,
    itemsExclVatEur: 7491.67,
    vatRate: 0.2,
    vatAmountEur: 1498.33,
    deliveryFeeEur: 0,
    grandTotalEur: 8990,
    paidNowEur: 2697,
    balanceOnDeliveryEur: 6293,
    customer: {
      fullName: 'Jean-Philippe Laurent',
      email: 'jp.laurent@exemple-fr.org',
      phone: '+33 6 42 88 19 04',
      address: '18 Rue du Palais Gallien',
      postalCode: '33000',
      city: 'Bordeaux',
      countryCode: 'FR',
      countryLabel: 'France',
    },
    items: [
      {
        sku: 'CEC-L6E-E2',
        name: 'Quad City E2 — Quadricycle Léger L6e',
        variantLabel: 'Bleu Nuit Métallisé · LFP 10,4 kWh (150 km)',
        quantity: 1,
        unitPriceTtcEur: 8990,
        isReservation: false,
      },
    ],
  },
  {
    orderNumber: 'CEC-2026-104792',
    transactionId: 'PP_BIZ_DEMO_77310',
    createdAt: '2026-11-17T09:45:00.000Z',
    provider: 'PayPal Business',
    paymentPlan: 'full',
    paymentStatus: 'Payé intégralement',
    fulfillmentStatus: 'Expédiée',
    currency: 'EUR',
    deliveryMode: 'shipping',
    totalWeightKg: 22.24,
    itemsExclVatEur: 2215.83,
    vatRate: 0.2,
    vatAmountEur: 443.17,
    deliveryFeeEur: 79,
    grandTotalEur: 2738,
    paidNowEur: 2738,
    balanceOnDeliveryEur: 0,
    customer: {
      fullName: 'Katrin Weber',
      email: 'k.weber@beispiel-de.org',
      phone: '+49 171 5542910',
      address: 'Kaiser-Joseph-Straße 114',
      postalCode: '79098',
      city: 'Freiburg im Breisgau',
      countryCode: 'DE',
      countryLabel: 'Allemagne (UE)',
    },
    items: [
      {
        sku: 'CEC-EB-S7',
        name: 'Urban Glide S7 — Courroie Carbone',
        variantLabel: 'Gris Anthracite Mat · 630 Wh (120 km)',
        quantity: 1,
        unitPriceTtcEur: 2490,
        isReservation: false,
      },
      {
        sku: 'CEC-AC-SEC1',
        name: 'Pack Sécurité Urbain : Casque LED + Antivol Pliant',
        variantLabel: 'Noir Carbone Mat · Taille M (54–58 cm)',
        quantity: 1,
        unitPriceTtcEur: 169,
        isReservation: false,
      },
    ],
  },
  {
    orderNumber: 'CEC-2026-104650',
    transactionId: 'cs_test_stripe_demo_71204',
    createdAt: '2026-11-15T16:10:00.000Z',
    provider: 'Stripe · Carte bancaire',
    paymentPlan: 'deposit30',
    paymentStatus: 'Acompte payé',
    fulfillmentStatus: 'Sur réservation (15 j.)',
    currency: 'CHF',
    deliveryMode: 'shipping',
    totalWeightKg: 425,
    itemsExclVatEur: 8241.67,
    vatRate: 0,
    vatAmountEur: 0,
    deliveryFeeEur: 0,
    grandTotalEur: 8241.67,
    paidNowEur: 2472.5,
    balanceOnDeliveryEur: 5769.17,
    customer: {
      fullName: 'Thomas Baumann',
      email: 't.baumann@beispiel-ch.org',
      phone: '+41 79 312 44 80',
      address: 'Bahnhofstrasse 45',
      postalCode: '8001',
      city: 'Zürich',
      countryCode: 'CH',
      countryLabel: 'Suisse (Hors UE · TVA 0 %)',
    },
    items: [
      {
        sku: 'CEC-L6E-GT4',
        name: 'Quad Touring GT4 — Coupé L6e',
        variantLabel: 'Blanc Nacré / Toit Noir · LFP 12,0 kWh (175 km)',
        quantity: 1,
        unitPriceTtcEur: 9890,
        isReservation: true,
      },
    ],
  },
];

async function ensureDataDirs(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

async function persistStoreState(): Promise<void> {
  await ensureDataDirs();
  const tmpFile = `${STATE_FILE}.tmp`;
  const payload = JSON.stringify(
    {
      settings: liveSettings,
      products: liveProducts,
      orders: liveOrders,
      deletedProductIds,
      updatedAt: new Date().toISOString(),
    },
    null,
    2
  );
  await fs.writeFile(tmpFile, payload, 'utf8');
  await fs.rename(tmpFile, STATE_FILE);
}

async function loadPersistedState(): Promise<void> {
  await ensureDataDirs();
  try {
    const raw = await fs.readFile(STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as {
      settings?: Partial<StoreSettings>;
      products?: Product[];
      orders?: OrderRecord[];
      deletedProductIds?: string[];
    };
    if (Array.isArray(parsed.deletedProductIds)) {
      deletedProductIds = Array.from(
        new Set(parsed.deletedProductIds.map((id) => String(id)))
      );
    }
    const deletedSet = new Set(deletedProductIds);

    if (parsed.settings) {
      liveSettings = mergeServerSettings(liveSettings, parsed.settings);
    }
    if (Array.isArray(parsed.products)) {
      // Preserve every existing product on disk and append any newly introduced seed products not intentionally deleted
      const byId = new Map<string, Product>(parsed.products.map((p) => [p.id, p]));
      let catalogUpgraded = false;
      for (const seed of PRODUCTS) {
        if (deletedSet.has(seed.id)) continue;
        const existing = byId.get(seed.id);
        if (!existing) {
          parsed.products.push(structuredClone(seed));
          catalogUpgraded = true;
        } else {
          if (
            (!existing.compatibiliteTags || existing.compatibiliteTags.length === 0) &&
            seed.compatibiliteTags &&
            seed.compatibiliteTags.length > 0
          ) {
            existing.compatibiliteTags = [...seed.compatibiliteTags];
            catalogUpgraded = true;
          }
          if (!existing.subCategory && seed.subCategory) {
            existing.subCategory = seed.subCategory;
            catalogUpgraded = true;
          }
        }
      }
      liveProducts = parsed.products;
      if (catalogUpgraded) {
        await persistStoreState();
      }
    }
    if (Array.isArray(parsed.orders)) {
      liveOrders = parsed.orders;
    }
  } catch {
    // First boot without store-state.json: seed disk snapshot
    await persistStoreState();
  }
}

function resolveSafeUploadExt(filename: string, contentType: string): { ext: string; mediaType: 'image' | 'video' } | null {
  const baseExt = path.extname(filename || '').toLowerCase();
  const mime = (contentType || '').toLowerCase().split(';')[0].trim();

  if (ALLOWED_IMAGE_EXTS.has(baseExt)) {
    return { ext: baseExt, mediaType: 'image' };
  }
  if (ALLOWED_VIDEO_EXTS.has(baseExt)) {
    return { ext: baseExt, mediaType: 'video' };
  }

  const mimeMap: Record<string, { ext: string; mediaType: 'image' | 'video' }> = {
    'image/jpeg': { ext: '.jpg', mediaType: 'image' },
    'image/jpg': { ext: '.jpg', mediaType: 'image' },
    'image/png': { ext: '.png', mediaType: 'image' },
    'image/webp': { ext: '.webp', mediaType: 'image' },
    'image/gif': { ext: '.gif', mediaType: 'image' },
    'image/svg+xml': { ext: '.svg', mediaType: 'image' },
    'video/mp4': { ext: '.mp4', mediaType: 'video' },
    'video/webm': { ext: '.webm', mediaType: 'video' },
    'video/ogg': { ext: '.ogg', mediaType: 'video' },
    'video/quicktime': { ext: '.mov', mediaType: 'video' },
  };
  return mimeMap[mime] || null;
}

function getExtMimeType(ext: string, mediaType: 'image' | 'video'): string {
  switch (ext.toLowerCase()) {
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.svg':
      return 'image/svg+xml';
    case '.mp4':
      return 'video/mp4';
    case '.webm':
      return 'video/webm';
    case '.ogg':
      return 'video/ogg';
    case '.mov':
      return 'video/quicktime';
    default:
      return mediaType === 'video' ? 'video/mp4' : 'image/jpeg';
  }
}

function optimizeCloudinaryImageUrl(url: string, mediaType: 'image' | 'video'): string {
  if (
    mediaType === 'image' &&
    url.includes('res.cloudinary.com/') &&
    url.includes('/upload/') &&
    !url.includes('/upload/f_auto,q_auto/')
  ) {
    return url.replace('/upload/', '/upload/f_auto,q_auto/');
  }
  return url;
}

function isAlreadyCloudHostedMediaUrl(url: string): boolean {
  const clean = url.trim().toLowerCase();
  return (
    clean.includes('res.cloudinary.com/') ||
    clean.includes('.supabase.co/storage/v1/object/public/')
  );
}

function isEmbeddableVideoPlatformUrl(url: string): boolean {
  const clean = url.trim().toLowerCase();
  return (
    clean.includes('youtube.com') ||
    clean.includes('youtu.be') ||
    clean.includes('vimeo.com')
  );
}

async function uploadBufferToCloud(params: {
  buffer: Buffer;
  safeName: string;
  ext: string;
  mediaType: 'image' | 'video';
}): Promise<{
  url: string;
  provider: 'cloudinary' | 'supabase' | 'server';
  hosted: boolean;
}> {
  const { buffer, safeName, ext, mediaType } = params;
  const mime = getExtMimeType(ext, mediaType);

  const cloudName = (
    process.env.CLOUDINARY_CLOUD_NAME ||
    process.env.VITE_CLOUDINARY_CLOUD_NAME ||
    ''
  ).trim();
  const uploadPreset = (
    process.env.CLOUDINARY_UPLOAD_PRESET ||
    process.env.VITE_CLOUDINARY_UPLOAD_PRESET ||
    ''
  ).trim();
  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();

  if (cloudName && (uploadPreset || (apiKey && apiSecret))) {
    try {
      const form = new FormData();
      const blob = new Blob([new Uint8Array(buffer)], { type: mime });
      form.append('file', blob, safeName);
      form.append('folder', 'libertysport/catalog');

      if (uploadPreset) {
        form.append('upload_preset', uploadPreset);
      } else {
        const timestamp = Math.floor(Date.now() / 1000);
        const signatureBase = `folder=libertysport/catalog&timestamp=${timestamp}${apiSecret}`;
        const signature = crypto
          .createHash('sha1')
          .update(signatureBase)
          .digest('hex');
        form.append('api_key', apiKey);
        form.append('timestamp', String(timestamp));
        form.append('signature', signature);
      }

      const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
        cloudName
      )}/${mediaType}/upload`;
      const res = await fetch(endpoint, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(30000),
      });
      if (res.ok) {
        const data = (await res.json()) as { secure_url?: string; url?: string };
        const rawUrl = data.secure_url || data.url || '';
        if (rawUrl) {
          return {
            url: optimizeCloudinaryImageUrl(rawUrl, mediaType),
            provider: 'cloudinary',
            hosted: true,
          };
        }
      }
    } catch {
      // Fallback to Supabase Storage below
    }
  }

  const serviceDb = getSupabaseServiceClient();
  if (serviceDb) {
    try {
      const storagePath = `products/${safeName}`;
      let uploadRes = await serviceDb.storage
        .from('media')
        .upload(storagePath, buffer, { contentType: mime, upsert: true });

      if (uploadRes.error) {
        await serviceDb.storage.createBucket('media', { public: true }).catch(() => {});
        uploadRes = await serviceDb.storage
          .from('media')
          .upload(storagePath, buffer, { contentType: mime, upsert: true });
      }

      if (!uploadRes.error) {
        const { data: pubData } = serviceDb.storage
          .from('media')
          .getPublicUrl(storagePath);
        if (pubData?.publicUrl) {
          return {
            url: pubData.publicUrl,
            provider: 'supabase',
            hosted: true,
          };
        }
      }
    } catch {
      // Fallback to local server storage below
    }
  }

  if (IS_VERCEL_RUNTIME) {
    throw new Error(
      'Aucun fournisseur de stockage cloud disponible (configurez Cloudinary ou Supabase Storage bucket "media").'
    );
  }

  const destPath = path.resolve(UPLOADS_DIR, safeName);
  if (!destPath.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Chemin de destination invalide.');
  }
  await ensureDataDirs();
  await fs.writeFile(destPath, buffer);
  return {
    url: `/uploads/${safeName}`,
    provider: 'server',
    hosted: false,
  };
}

interface AdminRequest extends Request {
  adminSession?: AdminSessionInfo;
}

interface VerifiedSupabaseUser {
  id: string;
  email: string;
  app_metadata?: { role?: string };
  user_metadata?: Record<string, unknown>;
}

async function verifySupabaseAccessToken(
  accessToken: string
): Promise<VerifiedSupabaseUser | null> {
  const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseKey = (
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();

  if (
    !supabaseUrl ||
    !supabaseKey ||
    (!supabaseUrl.startsWith('https://') && !supabaseUrl.startsWith('http://'))
  ) {
    return null;
  }

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!response.ok) return null;
    const data = (await response.json()) as {
      id?: string;
      email?: string;
      app_metadata?: { role?: string };
      user_metadata?: Record<string, unknown>;
    };
    if (!data?.id || !data?.email) return null;
    return {
      id: data.id,
      email: data.email.trim().toLowerCase(),
      app_metadata: data.app_metadata,
      user_metadata: data.user_metadata,
    };
  } catch {
    return null;
  }
}

function isSupabaseAdminAuthorized(user: VerifiedSupabaseUser): boolean {
  if (user.app_metadata?.role === 'admin') return true;

  const email = user.email.trim().toLowerCase();
  if (isRootEmailIdentifier(email)) return true;

  const envAdmins = String(process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (envAdmins.includes(email)) return true;

  const configuredAdmins = (liveSettings.legal.adminEmails || [])
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (configuredAdmins.includes(email)) return true;

  if (
    liveSettings.legal.email &&
    liveSettings.legal.email.trim().toLowerCase() === email
  ) {
    return true;
  }

  return false;
}

async function requireAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const session = await resolveAdminSessionFromToken(token);
  if (!session) {
    res.status(401).json({ error: 'Session administrateur invalide ou expirée.' });
    return;
  }
  (req as AdminRequest).adminSession = session;
  next();
}

function requireRootAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const session = (req as AdminRequest).adminSession;
  if (!session || session.role !== 'root') {
    res.status(403).json({
      error: 'Accès strictement réservé à l’Admin Principal (compte racine verrouillé).',
    });
    return;
  }
  next();
}

function requirePermission(perm: keyof StaffPermissions) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const session = (req as AdminRequest).adminSession;
    if (!session) {
      res.status(401).json({ error: 'Session requise.' });
      return;
    }
    if (session.role === 'root') {
      next();
      return;
    }
    if (session.mustChangePassword) {
      res.status(403).json({
        error: 'Veuillez modifier votre mot de passe temporaire avant d’accéder aux modules.',
        code: 'MUST_CHANGE_PASSWORD',
      });
      return;
    }
    if (!session.permissions[perm]) {
      res.status(403).json({
        error: `Permission insuffisante (${perm}) pour ce compte collaborateur.`,
      });
      return;
    }
    next();
  };
}

interface PaymentRequestPayload {
  orderNumber: string;
  provider: 'stripe' | 'mollie' | 'paypal' | 'demo';
  mollieMethod?: 'creditcard' | 'klarna' | 'sofort' | 'giropay' | 'applepay';
  currency: 'EUR' | 'USD' | 'GBP' | 'CHF';
  amountDueNow: number;
  grandTotal: number;
  balanceOnDelivery: number;
  paymentPlan: 'full' | 'deposit30';
  vatRate: number;
  vatAmount: number;
  deliveryMode: 'pickup' | 'local_courier' | 'shipping';
  deliveryFee: number;
  totalWeightKg: number;
  customer: {
    fullName: string;
    email: string;
    phone: string;
    address: string;
    postalCode: string;
    city: string;
    countryCode: string;
  };
}

export async function createApp(): Promise<express.Express> {
  initSupabaseClients();
  try {
    await loadPersistedState();
  } catch {
    // Non-blocking on read-only / ephemeral serverless runtime
  }
  try {
    const pulledSupabaseSettings = await pullSupabaseSettingsIntoMemory();
    if (pulledSupabaseSettings) {
      liveSettings = mergeSupabaseSettingsPreservingSecrets(
        liveSettings,
        pulledSupabaseSettings
      );
      await persistStoreState().catch(() => undefined);
    }
  } catch {
    // Non-blocking
  }
  try {
    const pulledProductsFromSupabase = await pullSupabaseProductsIntoMemory(liveProducts);
    if (pulledProductsFromSupabase) {
      await persistStoreState().catch(() => undefined);
    }
  } catch {
    // Non-blocking
  }
  try {
    await loadStockAlerts();
    await loadAiConfig();
    await loadSourcingCache();
    await loadVideoFlowProjects();
    if (ensureReserveStockDefaults(liveProducts)) {
      await persistStoreState().catch(() => undefined);
    }
  } catch {
    // Non-blocking
  }
  await initRbacAndWorkflows();
  try {
    const pulledOrdersFromSupabase = await pullSupabaseOrdersIntoMemory(liveOrders);
    if (pulledOrdersFromSupabase) {
      await persistStoreState().catch(() => undefined);
    }
  } catch {
    // Non-blocking
  }
  try {
    await initCampaignsAndEmails(liveSettings);
  } catch {
    // Non-blocking
  }
  try {
    await initPaymentStore(liveOrders, liveSettings);
  } catch {
    // Non-blocking
  }
  try {
    await loadErpState(liveProducts, liveSettings);
  } catch {
    // Non-blocking ERP initialization
  }
  if (!IS_VERCEL_RUNTIME) {
    setInterval(() => {
      void processDueCommunicationJobs();
    }, 60 * 60 * 1000);
    setInterval(() => {
      void expireStaleReservations();
    }, 60 * 1000);
  }
  const app = express();
  app.use(compression({ threshold: 1024 }));
  app.use(
    express.json({
      limit: '16mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  // Serve hosted images & videos automatically stored under /data/uploads
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '30d',
      setHeaders: (res, filePath) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (path.extname(filePath).toLowerCase() === '.svg') {
          res.setHeader(
            'Content-Security-Policy',
            "default-src 'none'; style-src 'unsafe-inline'"
          );
        }
      },
    })
  );
  app.use('/uploads', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Fichier introuvable.' });
  });

  // Visitor Geo-Localization API (maps proxy IP country headers or Accept-Language to language & currency)
  app.get('/api/geo', (req: Request, res: Response) => {
    const queryCountry =
      typeof req.query.country === 'string'
        ? req.query.country.trim().toUpperCase()
        : '';
    const headerCountry = String(
      req.headers['x-appengine-country'] ||
        req.headers['cf-ipcountry'] ||
        req.headers['x-vercel-ip-country'] ||
        req.headers['x-country-code'] ||
        req.headers['x-geo-country'] ||
        ''
    )
      .trim()
      .toUpperCase();

    const acceptLang = String(req.headers['accept-language'] || '').toLowerCase();
    const rawCountry =
      queryCountry ||
      (headerCountry && headerCountry !== 'ZZ' && headerCountry !== 'XX'
        ? headerCountry
        : '');

    const resolveFromCode = (code: string) => {
      if (['FR', 'MC', 'RE', 'GP', 'MQ'].includes(code)) {
        return { countryCode: code, language: 'fr', currency: 'EUR' };
      }
      if (['BE', 'LU'].includes(code)) {
        return {
          countryCode: code,
          language: acceptLang.startsWith('de') ? 'de' : 'fr',
          currency: 'EUR',
        };
      }
      if (['DE', 'AT'].includes(code)) {
        return { countryCode: code, language: 'de', currency: 'EUR' };
      }
      if (code === 'CH') {
        return {
          countryCode: 'CH',
          language: acceptLang.startsWith('fr') ? 'fr' : 'de',
          currency: 'CHF',
        };
      }
      if (code === 'GB' || code === 'UK') {
        return { countryCode: 'GB', language: 'en', currency: 'GBP' };
      }
      if (['US', 'CA', 'AU', 'NZ'].includes(code)) {
        return { countryCode: code, language: 'en', currency: 'USD' };
      }
      if (code) {
        return { countryCode: code, language: 'en', currency: 'EUR' };
      }
      if (acceptLang.startsWith('de')) {
        return { countryCode: 'DE', language: 'de', currency: 'EUR' };
      }
      if (acceptLang.startsWith('en')) {
        return {
          countryCode: acceptLang.includes('gb') ? 'GB' : 'US',
          language: 'en',
          currency: acceptLang.includes('gb') ? 'GBP' : 'USD',
        };
      }
      return { countryCode: 'FR', language: 'fr', currency: 'EUR' };
    };

    const resolved = resolveFromCode(rawCountry);
    res.json({
      ...resolved,
      source: queryCountry
        ? 'query'
        : rawCountry
        ? 'geo-header'
        : 'accept-language',
    });
  });

  // Public Store Settings API (pulls latest Supabase store_settings when available, no secret keys exposed)
  app.get('/api/settings', async (_req: Request, res: Response) => {
    const remoteSettings = await pullSupabaseSettingsIntoMemory();
    if (remoteSettings) {
      liveSettings = mergeSupabaseSettingsPreservingSecrets(
        liveSettings,
        remoteSettings
      );
    }
    res.json({ settings: sanitizePublicSettings(liveSettings) });
  });

  // Safe Read-Only Supabase Connectivity Diagnostics (no secrets exposed)
  app.get('/api/supabase/status', async (_req: Request, res: Response) => {
    const conn = getSupabaseConnectionInfo();
    const live = await checkLiveSupabaseConnectivity();
    res.json({
      url: conn.url,
      storeClientConnected: conn.storeClientConnected,
      serviceRoleConfigured: conn.serviceRoleConfigured,
      ...live,
    });
  });

  // Downloadable Step-by-Step Supabase + Bolt.new + Payments Guide (.txt)
  app.get('/api/guide-txt', async (_req: Request, res: Response) => {
    const guidePath = path.resolve(
      __dirname,
      'public',
      'guide-supabase-boltnew-paiements.txt'
    );
    try {
      const content = await fs.readFile(guidePath, 'utf-8');
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="guide-supabase-boltnew-paiements.txt"'
      );
      res.send(content);
    } catch {
      res.status(404).json({ error: 'Guide introuvable.' });
    }
  });

  // Public Catalog & Home Layout API
  app.get('/api/products', (_req: Request, res: Response) => {
    res.json({ products: liveProducts });
  });

  app.get('/api/home-layout', (_req: Request, res: Response) => {
    res.json({
      homeLayout: normalizeHomeLayoutSettings(liveSettings.homeLayout),
    });
  });

  // Persist customer product reviews
  app.post(
    '/api/products/:id/reviews',
    async (req: Request, res: Response) => {
      const { id } = req.params;
      const product = liveProducts.find((p) => p.id === id);
      if (!product) {
        res.status(404).json({ error: 'Produit introuvable.' });
        return;
      }
      const body = (req.body || {}) as {
        author?: string;
        location?: string;
        rating?: number;
        title?: { fr?: string; de?: string; en?: string } | string;
        comment?: { fr?: string; de?: string; en?: string } | string;
      };
      const author = String(body.author || '').trim().slice(0, 80);
      const location = String(body.location || 'France').trim().slice(0, 80);
      const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5)));
      const rawTitle =
        typeof body.title === 'string'
          ? body.title
          : body.title?.fr || body.title?.en || body.title?.de || '';
      const rawComment =
        typeof body.comment === 'string'
          ? body.comment
          : body.comment?.fr || body.comment?.en || body.comment?.de || '';
      const cleanTitle = String(rawTitle).trim().slice(0, 140);
      const cleanComment = String(rawComment).trim().slice(0, 1200);

      if (!author || !cleanComment) {
        res
          .status(400)
          .json({ error: 'Nom et commentaire requis pour publier un avis.' });
        return;
      }

      const newReview = {
        id: `rev-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
        author,
        location: location || 'France',
        rating,
        date: new Date().toISOString().slice(0, 10),
        verified: true,
        title: {
          fr: cleanTitle || `${rating}/5`,
          de: cleanTitle || `${rating}/5`,
          en: cleanTitle || `${rating}/5`,
        },
        comment: {
          fr: cleanComment,
          de: cleanComment,
          en: cleanComment,
        },
      };

      const prevCount = Math.max(0, Number(product.reviewCount) || 0);
      const nextCount = prevCount + 1;
      const nextRating = Number(
        (((Number(product.rating) || 5) * prevCount + rating) / nextCount).toFixed(1)
      );

      product.reviews = [newReview, ...(product.reviews || [])].slice(0, 50);
      product.reviewCount = nextCount;
      product.rating = nextRating;

      await persistStoreState();
      void pushProductToSupabase(product);
      res.status(201).json({ product, review: newReview });
    }
  );

  // Transactional Emails via Resend (Contact form & Order confirmation)
  app.post('/api/send-email', async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      type?: string;
      kind?: string;
      order?: OrderRecord;
      name?: string;
      email?: string;
      phone?: string;
      subject?: string;
      message?: string;
    };
    const emailType = (body.type || body.kind || '').trim();

    try {
      if (emailType === 'contact') {
        const result = await dispatchContactEmail(body, liveSettings);
        res.status(200).json(result);
        return;
      }

      if (emailType === 'order_confirmation') {
        if (!body.order || !body.order.orderNumber) {
          res.status(400).json({ error: 'Données de commande manquantes.' });
          return;
        }
        const storedOrder = liveOrders.find(
          (o) => o.orderNumber === body.order?.orderNumber
        );
        if (!storedOrder) {
          res.status(404).json({
            error: 'Commande introuvable pour l’envoi de confirmation.',
          });
          return;
        }
        const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
        const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
        const appBaseUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '') || `${proto}://${host}`;
        const bankDetails = getPublicBankDetails();

        const result = await dispatchOrderConfirmationEmail(
          storedOrder,
          liveSettings,
          liveProducts,
          appBaseUrl,
          bankDetails
        );
        const logs = result.log ? [result.log] : [];

        const isBankTransfer =
          storedOrder.provider.toLowerCase().includes('virement') ||
          storedOrder.paymentStatus === 'En attente de virement bancaire' ||
          storedOrder.paymentStatus === 'En attente de virement';
        if (isBankTransfer) {
          try {
            const bankResult = await dispatchBankTransferEmail(
              storedOrder,
              liveSettings,
              liveProducts,
              appBaseUrl,
              bankDetails
            );
            if (bankResult.log) logs.push(bankResult.log);
          } catch {
            // Non-blocking fallback
          }
        }

        res.status(200).json({ ...result, logs });
        return;
      }

      res.status(400).json({
        error: "Type de message non pris en charge.",
      });
    } catch (err) {
      res.status(400).json({
        error:
          err instanceof Error
            ? err.message
            : "Impossible d'envoyer votre message pour le moment.",
      });
    }
  });

  app.get(
    '/api/admin/notifications/status',
    requireAdmin,
    (_req: Request, res: Response) => {
      res.json(getNotificationsServerStatus(liveSettings));
    }
  );

  // Seasonal Campaigns Public & Admin APIs
  app.get('/api/campaigns', (_req: Request, res: Response) => {
    res.json({ campaigns: listCampaigns() });
  });

  app.post('/api/admin/campaigns', requireAdmin, async (req: Request, res: Response) => {
    try {
      const result = await upsertCampaign(req.body || {});
      if (result.supabaseError) {
        res.status(502).json({
          error: `Échec de l’enregistrement Supabase : ${result.supabaseError}`,
        });
        return;
      }
      res.status(201).json({
        campaign: result.campaign,
        campaigns: listCampaigns(),
        supabaseSynced: result.supabaseSynced,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Création campagne impossible.',
      });
    }
  });

  app.put('/api/admin/campaigns/:id', requireAdmin, async (req: Request, res: Response) => {
    try {
      const result = await upsertCampaign({ ...(req.body || {}), id: String(req.params.id) });
      if (result.supabaseError) {
        res.status(502).json({
          error: `Échec de la mise à jour Supabase : ${result.supabaseError}`,
        });
        return;
      }
      res.json({
        campaign: result.campaign,
        campaigns: listCampaigns(),
        supabaseSynced: result.supabaseSynced,
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Mise à jour campagne impossible.',
      });
    }
  });

  app.delete('/api/admin/campaigns/:id', requireAdmin, async (req: Request, res: Response) => {
    const result = await deleteCampaign(String(req.params.id));
    if (result.supabaseError) {
      res.status(502).json({
        error: `Échec de la suppression Supabase : ${result.supabaseError}`,
      });
      return;
    }
    res.json({
      campaigns: result.campaigns,
      supabaseSynced: result.supabaseSynced,
    });
  });

  // Persistent Free-Tier AI Provider Configuration (Admin — never returns secret keys)
  app.get('/api/admin/ai/config', requireAdmin, (_req: Request, res: Response) => {
    res.json(getPublicAiConfigStatus());
  });

  app.put('/api/admin/ai/config', requireAdmin, async (req: Request, res: Response) => {
    const body = (req.body || {}) as {
      preferredProvider?: AiProviderId;
      openrouterModel?: string;
      groqModel?: string;
      geminiModel?: string;
    };
    const allowed: readonly AiProviderId[] = ['openrouter', 'groq', 'gemini', 'fallback'];
    if (body.preferredProvider && !allowed.includes(body.preferredProvider)) {
      res.status(400).json({ error: 'Fournisseur IA invalide.' });
      return;
    }
    await saveAiConfig({
      preferredProvider: body.preferredProvider,
      openrouterModel: body.openrouterModel,
      groqModel: body.groqModel,
      geminiModel: body.geminiModel,
    });
    res.json(getPublicAiConfigStatus());
  });

  // Executive Admin Overview KPI Snapshot (RBAC-aware: hides revenue/catalog per staff permissions)
  app.get('/api/admin/overview', requireAdmin, (req: Request, res: Response) => {
    const session = (req as AdminRequest).adminSession!;
    const isRoot = session.role === 'root';
    const perms = session.permissions;
    const hideRevenue = !isRoot && Boolean(perms.hideRevenue);
    const hideCatalog = !isRoot && Boolean(perms.hideCatalog);
    const canViewOrders = isRoot || Boolean(perms.viewOrders);

    const nowMs = Date.now();
    const allCampaigns = listCampaigns();
    const activeCampaignsCount = allCampaigns.filter((c) => {
      if (!c.isActive) return false;
      const start = c.startDate ? Date.parse(c.startDate) : 0;
      const end = c.endDate ? Date.parse(c.endDate) : Infinity;
      return (Number.isNaN(start) || nowMs >= start) && (Number.isNaN(end) || nowMs <= end);
    }).length;

    const alerts = listStockAlerts();
    const unreadAlertsCount = alerts.filter((a) => !a.acknowledged).length;

    const subscribers = listNewsletterSubscribers();
    const confirmedSubscribers = subscribers.filter((s) => s.status === 'confirmed').length;

    const comms = listCommunicationJobs();
    const pendingCommsCount = comms.filter((j) => j.status === 'scheduled').length;

    const totalRevenueEur = liveOrders.reduce(
      (sum, o) => sum + (Number(o.grandTotalEur) || 0),
      0
    );
    const avgOrderEur =
      liveOrders.length > 0 ? Math.round(totalRevenueEur / liveOrders.length) : 0;

    const categoryCounts: Record<string, number> = {};
    let lowStockCount = 0;
    let outOfStockCount = 0;
    for (const p of liveProducts) {
      categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
      const reserve = Number(p.reserveStockCount ?? p.stockCount ?? 0);
      if (reserve <= 0) outOfStockCount += 1;
      else if (reserve <= 3) lowStockCount += 1;
    }

    res.json({
      orders: canViewOrders
        ? {
            count: liveOrders.length,
            revenueEur: hideRevenue ? null : Math.round(totalRevenueEur),
            avgOrderEur: hideRevenue ? null : avgOrderEur,
            revenueHidden: hideRevenue,
            pendingCount: liveOrders.filter(
              (o) =>
                o.fulfillmentStatus === 'En préparation' ||
                o.paymentStatus.toLowerCase().includes('attente')
            ).length,
          }
        : null,
      catalog: hideCatalog
        ? null
        : {
            totalProducts: liveProducts.length,
            lowStockCount,
            outOfStockCount,
            categoryCounts,
          },
      alerts: {
        total: alerts.length,
        unread: unreadAlertsCount,
      },
      campaigns: {
        total: allCampaigns.length,
        active: activeCampaignsCount,
      },
      communications: {
        total: comms.length,
        pending: pendingCommsCount,
      },
      newsletter: {
        total: subscribers.length,
        confirmed: confirmedSubscribers,
      },
      ai: getPublicAiConfigStatus(),
      supabaseConnected: Boolean(getSupabaseConnectionInfo().storeClientConnected),
    });
  });

  app.post('/api/admin/campaigns/generate-ai', requireAdmin, async (req: Request, res: Response) => {
    const { promptHint, seasonType } = (req.body || {}) as {
      promptHint?: string;
      seasonType?: string;
    };
    const preset = detectSeasonalPeriodPreset();
    const fallback = {
      title: promptHint?.trim() ? `${preset.label} — ${promptHint.trim()}` : preset.title,
      subtitle: preset.subtitle,
      badgeText: preset.badgeText,
      promoCode: preset.promoCode,
      discountPercent: preset.discountPercent,
      seasonType: seasonType || preset.seasonType,
      bannerGradientFrom: preset.bannerGradientFrom,
      bannerGradientTo: preset.bannerGradientTo,
    };

    const result = await generateJsonWithFallback({
      taskLabel: 'CampaignSuggestion',
      systemInstruction:
        'Tu génères des campagnes promotionnelles saisonnières e-commerce en français. Réponds uniquement en JSON valide avec les clés title, subtitle, badgeText, promoCode, discountPercent, bannerGradientFrom, bannerGradientTo.',
      prompt: `Génère une campagne promotionnelle saisonnière pour ${liveSettings.legal.companyName} (vélos électriques, trottinettes, quadricycles). Période demandée : ${seasonType || preset.label}. Consigne admin : ${promptHint || 'Offre saisonnière harmonisée et lisible'}.`,
      fallbackData: () => fallback,
      timeoutMs: 14000,
      validate: (raw) => {
        if (!raw || typeof raw !== 'object') return null;
        const parsed = raw as Record<string, unknown>;
        return {
          title: String(parsed.title || fallback.title),
          subtitle: String(parsed.subtitle || fallback.subtitle),
          badgeText: String(parsed.badgeText || fallback.badgeText).toUpperCase(),
          promoCode: String(parsed.promoCode || fallback.promoCode)
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '')
            .slice(0, 16),
          discountPercent: Math.max(
            5,
            Math.min(50, Number(parsed.discountPercent || fallback.discountPercent))
          ),
          seasonType: seasonType || preset.seasonType,
          bannerGradientFrom: String(parsed.bannerGradientFrom || preset.bannerGradientFrom),
          bannerGradientTo: String(parsed.bannerGradientTo || preset.bannerGradientTo),
        };
      },
    });

    res.json({
      suggestion: result.data,
      source: result.providerUsed === 'fallback' ? 'calendar-preset' : `${result.providerUsed}-ai`,
      provider: result.providerUsed,
      model: result.modelUsed,
    });
  });

  // Editable Transactional Email Templates (Admin)
  app.get('/api/admin/email-templates', requireAdmin, (_req: Request, res: Response) => {
    res.json({ templates: listEmailTemplates(liveSettings) });
  });

  app.put('/api/admin/email-templates/:key', requireAdmin, async (req: Request, res: Response) => {
    const key = String(req.params.key || '');
    if (key !== 'order_ack' && key !== 'bank_transfer' && key !== 'newsletter_optin') {
      res.status(400).json({ error: 'Clé de modèle d’e-mail invalide.' });
      return;
    }
    const result = await updateEmailTemplate(key, req.body || {}, liveSettings);
    if (result.supabaseError) {
      res.status(502).json({
        error: `Échec de la sauvegarde Supabase du modèle e-mail : ${result.supabaseError}`,
      });
      return;
    }
    res.json({
      template: result.template,
      templates: listEmailTemplates(liveSettings),
      supabaseSynced: result.supabaseSynced,
    });
  });

  // Newsletter Double Opt-In Endpoints
  app.post('/api/newsletter/subscribe', async (req: Request, res: Response) => {
    const body = (req.body || {}) as { email?: string; source?: 'footer' | 'checkout' };
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Veuillez saisir une adresse e-mail valide.' });
      return;
    }

    const sub = await createOrRefreshNewsletterSubscriber(
      email,
      body.source === 'checkout' ? 'checkout' : 'footer'
    );
    const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
    const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
    const appBaseUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '') || `${proto}://${host}`;
    const confirmUrl = `${appBaseUrl}/api/newsletter/confirm?token=${encodeURIComponent(sub.token)}`;

    let sentLive = false;
    try {
      const dispatch = await dispatchNewsletterOptInEmail(
        sub.email,
        confirmUrl,
        liveSettings,
        appBaseUrl
      );
      sentLive = dispatch.sentLive;
    } catch {
      // Non-blocking
    }

    res.status(201).json({
      ok: true,
      status: sub.status,
      sentLive,
      message:
        sub.status === 'confirmed'
          ? 'Votre adresse est déjà inscrite à notre newsletter.'
          : 'Un e-mail de confirmation vient de vous être envoyé.',
    });
  });

  app.get('/api/newsletter/confirm', async (req: Request, res: Response) => {
    const token = String(req.query.token || '').trim();
    const confirmed = await confirmNewsletterSubscriberByToken(token);
    const company = escapeHtml(liveSettings.legal.companyName);
    if (!confirmed) {
      res.status(404).send(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Confirmation Newsletter</title></head><body style="font-family:sans-serif;text-align:center;padding:60px 20px;background:#f8fafc;color:#0f172a;"><h1>Lien expiré ou invalide</h1><p>Ce lien de confirmation newsletter n’est plus valide.</p><a href="/" style="display:inline-block;margin-top:20px;padding:12px 24px;background:#003314;color:#fff;text-decoration:none;border-radius:8px;">Retour à la boutique</a></body></html>`);
      return;
    }
    res.status(200).send(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Abonnement confirmé — ${company}</title></head><body style="font-family:sans-serif;text-align:center;padding:60px 20px;background:#f0fdf4;color:#0f172a;"><div style="max-width:520px;margin:0 auto;background:#fff;padding:36px;border-radius:16px;border:1px solid #bbf7d0;"><div style="font-size:44px;color:#059669;">✓</div><h1 style="color:#003314;">Abonnement confirmé !</h1><p>Merci, votre adresse <strong>${escapeHtml(confirmed.email)}</strong> est désormais inscrite à la newsletter ${company}.</p><a href="/" style="display:inline-block;margin-top:18px;padding:12px 28px;background:#003314;color:#fff;text-decoration:none;border-radius:8px;font-weight:700;">Découvrir la boutique</a></div></body></html>`);
  });

  app.get('/api/admin/newsletter/subscribers', requireAdmin, (_req: Request, res: Response) => {
    res.json({ subscribers: listNewsletterSubscribers() });
  });

  // Public Order Persistence API
  app.post('/api/orders', async (req: Request, res: Response) => {
    const order = req.body as OrderRecord;
    if (!order || !order.orderNumber || !Array.isArray(order.items) || order.items.length === 0) {
      res.status(400).json({ error: 'Invalid order payload' });
      return;
    }
    if (!order.customer?.email || !isValidEmail(order.customer.email)) {
      res.status(400).json({ error: 'Adresse e-mail client invalide.' });
      return;
    }
    order.items = order.items.slice(0, 50).map((it) => ({
      ...it,
      quantity: Math.max(1, Math.min(99, Math.round(Number(it.quantity) || 1))),
    }));

    const exists = liveOrders.find((o) => o.orderNumber === order.orderNumber);
    if (!exists) {
      const bankDetails = getPublicBankDetails();
      const isBankTransfer =
        order.provider.toLowerCase().includes('virement') ||
        order.paymentStatus === 'En attente de virement bancaire' ||
        order.paymentStatus === 'En attente de virement';
      if (isBankTransfer && !order.bankTransferDetails) {
        order.bankTransferDetails = {
          beneficiaryName: bankDetails.beneficiaryName,
          bankName: bankDetails.bankName,
          iban: bankDetails.iban,
          bic: bankDetails.bic,
        };
      }

      liveOrders.unshift(order);
      await applyOrderInventoryReplenishment({
        orderNumber: order.orderNumber,
        items: order.items,
        liveProducts,
        liveSettings,
        onExternalNotification: addExternalPaymentNotification,
      });
      await persistStoreState();
      await pushOrderToSupabase(order);

      const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
      const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
      const appBaseUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '') || `${proto}://${host}`;

      void (async () => {
        try {
          await triggerMakeOrderWebhook(order, liveProducts);
        } catch {
          // Non-blocking
        }
        try {
          if (isValidEmail(order.customer?.email)) {
            await dispatchOrderConfirmationEmail(
              order,
              liveSettings,
              liveProducts,
              appBaseUrl,
              bankDetails
            );
            if (isBankTransfer) {
              await dispatchBankTransferEmail(
                order,
                liveSettings,
                liveProducts,
                appBaseUrl,
                bankDetails
              );
            }
          }
        } catch {
          // Non-blocking
        }
        try {
          await scheduleOrderCommunicationsT1(order, liveSettings);
        } catch {
          // Non-blocking
        }
        if (order.newsletterOptIn && isValidEmail(order.customer?.email)) {
          try {
            const sub = await createOrRefreshNewsletterSubscriber(
              order.customer.email,
              'checkout'
            );
            const confirmUrl = `${appBaseUrl}/api/newsletter/confirm?token=${encodeURIComponent(sub.token)}`;
            await dispatchNewsletterOptInEmail(
              sub.email,
              confirmUrl,
              liveSettings,
              appBaseUrl
            );
          } catch {
            // Non-blocking
          }
        }
      })();
    }

    res.status(201).json({ order });
  });

  // Customer Modular Portal APIs
  app.get('/api/customer/overview', async (req: Request, res: Response) => {
    const email = String(req.query.email || '').trim().toLowerCase();
    const fullName = String(req.query.fullName || '').trim();
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Adresse e-mail client requise.' });
      return;
    }
    const portal = await getCustomerPortalOverview(email, fullName);
    const customerOrders = liveOrders.filter(
      (o) => o.customer.email.trim().toLowerCase() === email
    );
    const customerComms = listCommunicationJobs().filter(
      (j) => j.customerEmail.trim().toLowerCase() === email
    );
    res.json({ portal, orders: customerOrders, communications: customerComms });
  });

  app.put('/api/customer/garage', async (req: Request, res: Response) => {
    const { email, garageModels } = (req.body || {}) as {
      email?: string;
      garageModels?: string[];
    };
    if (!email || !Array.isArray(garageModels)) {
      res.status(400).json({ error: 'Paramètres garage invalides.' });
      return;
    }
    const portal = await updateCustomerGarage(email, garageModels);
    res.json({ portal });
  });

  app.put('/api/customer/addresses', async (req: Request, res: Response) => {
    const { email, addresses } = (req.body || {}) as {
      email?: string;
      addresses?: Parameters<typeof updateCustomerAddresses>[1];
    };
    if (!email || !Array.isArray(addresses)) {
      res.status(400).json({ error: 'Paramètres adresses invalides.' });
      return;
    }
    const portal = await updateCustomerAddresses(email, addresses);
    res.json({ portal });
  });

  app.put('/api/customer/payment-methods', async (req: Request, res: Response) => {
    const { email, paymentMethods } = (req.body || {}) as {
      email?: string;
      paymentMethods?: Parameters<typeof updateCustomerPaymentMethods>[1];
    };
    if (!email || !Array.isArray(paymentMethods)) {
      res.status(400).json({ error: 'Paramètres moyens de paiement invalides.' });
      return;
    }
    const portal = await updateCustomerPaymentMethods(email, paymentMethods);
    res.json({ portal });
  });

  app.post('/api/customer/security', async (req: Request, res: Response) => {
    const { email, twoFactorEnabled } = (req.body || {}) as {
      email?: string;
      twoFactorEnabled?: boolean;
    };
    if (!email) {
      res.status(400).json({ error: 'Adresse e-mail requise.' });
      return;
    }
    const portal = await updateCustomerSecurity(email, Boolean(twoFactorEnabled));
    res.json({ portal });
  });

  // Admin setup status (initial setup / reset on reload disabled)
  app.get('/api/admin/auth-status', (_req: Request, res: Response) => {
    res.json({
      needsInitialSetup: false,
    });
  });

  app.post('/api/admin/setup-password', (_req: Request, res: Response) => {
    res.status(403).json({
      error: 'Le mot de passe administrateur est déjà configuré.',
    });
  });

  function isAuthorizedRootLoginIdentifier(cleanId: string): boolean {
    if (!cleanId) return true;
    if (isRootEmailIdentifier(cleanId)) return true;
    if (
      cleanId === 'admin' ||
      cleanId === 'direction' ||
      cleanId === 'directeur' ||
      cleanId === 'admin principal'
    ) {
      return true;
    }
    if (
      liveSettings.legal.email &&
      liveSettings.legal.email.trim().toLowerCase() === cleanId
    ) {
      return true;
    }
    const configuredAdmins = (liveSettings.legal.adminEmails || [])
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (configuredAdmins.includes(cleanId)) return true;

    const envAdmins = String(process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (envAdmins.includes(cleanId)) return true;

    return false;
  }

  // Admin & Staff Authentication (mounted on both /api/admin-login and /api/admin/login)
  const handleAdminLogin = async (req: Request, res: Response): Promise<void> => {
    const { identifier, password } = (req.body || {}) as {
      identifier?: string;
      password?: string;
    };
    if (!password) {
      res.status(401).json({ error: 'Mot de passe requis.' });
      return;
    }

    const cleanId = String(identifier || '').trim().toLowerCase();

    // 1. Primary Root Admin login (no identifier, ROOT_EMAIL, shop admin emails, or direction aliases)
    if (isAuthorizedRootLoginIdentifier(cleanId)) {
      if (verifyRootAdminPassword(password)) {
        const resolvedId = cleanId.includes('@') ? cleanId : ROOT_EMAIL;
        const token = await issueAdminToken({
          role: 'root',
          identifier: resolvedId,
        });
        res.json({
          token,
          session: {
            role: 'root',
            identifier: resolvedId,
            displayName: 'Admin Principal (Direction)',
            mustChangePassword: false,
            permissions: ROOT_PERMISSIONS,
          } satisfies AdminSessionInfo,
        });
        return;
      }

      if (!cleanId || isRootEmailIdentifier(cleanId)) {
        res.status(401).json({ error: 'Mot de passe Admin Principal invalide.' });
        return;
      }
    }

    // 2. Secondary Staff login
    const staffAuth = await authenticateStaffMember(cleanId, password);
    if (!staffAuth) {
      res.status(401).json({
        error: isAuthorizedRootLoginIdentifier(cleanId)
          ? 'Mot de passe Admin Principal invalide.'
          : 'Identifiant ou mot de passe collaborateur invalide.',
      });
      return;
    }
    res.json({
      token: staffAuth.token,
      session: {
        role: 'staff',
        identifier: staffAuth.account.identifier,
        displayName: staffAuth.account.displayName,
        mustChangePassword: staffAuth.account.mustChangePassword,
        permissions: staffAuth.account.permissions,
      } satisfies AdminSessionInfo,
    });
  };

  app.post('/api/admin/login', handleAdminLogin);
  app.post('/api/admin-login', handleAdminLogin);

  app.post('/api/admin/supabase-login', async (req: Request, res: Response) => {
    const { accessToken, adminPassword } = (req.body || {}) as {
      accessToken?: string;
      adminPassword?: string;
    };

    if (!accessToken || typeof accessToken !== 'string' || !accessToken.trim()) {
      res.status(400).json({ error: 'Jeton Supabase manquant.' });
      return;
    }

    const user = await verifySupabaseAccessToken(accessToken.trim());
    if (!user) {
      res.status(401).json({
        error:
          'Session invalide ou expirée. Vérifiez vos identifiants.',
      });
      return;
    }

    if (!isSupabaseAdminAuthorized(user)) {
      if (typeof adminPassword === 'string' && adminPassword.length > 0) {
        if (!isAdminPasswordConfigured() || !verifyRootAdminPassword(adminPassword)) {
          res.status(401).json({ error: 'Mot de passe boutique invalide.' });
          return;
        }
        const existing = liveSettings.legal.adminEmails || [];
        if (!existing.includes(user.email)) {
          liveSettings.legal.adminEmails = [...existing, user.email];
          await persistStoreState();
          void pushSettingsToSupabase(liveSettings);
        }
      } else {
        res.status(403).json({
          error: `Le compte "${user.email}" est authentifié mais n’est pas autorisé comme administrateur.`,
          code: 'ADMIN_APPROVAL_REQUIRED',
          email: user.email,
        });
        return;
      }
    }

    const isRoot = isRootEmailIdentifier(user.email) || (liveSettings.legal.adminEmails || []).includes(user.email);
    const token = await issueAdminToken({
      role: 'root',
      identifier: isRoot ? user.email : ROOT_EMAIL,
    });
    res.json({
      token,
      session: {
        role: 'root',
        identifier: user.email,
        displayName: 'Admin Principal (Direction)',
        mustChangePassword: false,
        permissions: ROOT_PERMISSIONS,
      } satisfies AdminSessionInfo,
      user: {
        id: user.id,
        email: user.email,
      },
    });
  });

  app.get('/api/admin/me', requireAdmin, (req: Request, res: Response) => {
    res.json({ session: (req as AdminRequest).adminSession });
  });

  app.post('/api/admin/staff/change-password', requireAdmin, async (req: Request, res: Response) => {
    const session = (req as AdminRequest).adminSession!;
    if (session.role === 'root') {
      res.status(403).json({
        error: 'Le compte Admin Principal est verrouillé et protégé.',
      });
      return;
    }
    const { currentPassword, newPassword } = (req.body || {}) as {
      currentPassword?: string;
      newPassword?: string;
    };
    try {
      const updated = await changeStaffOwnPassword(
        session.identifier,
        String(currentPassword || ''),
        String(newPassword || '')
      );
      res.json({
        staff: updated,
        session: {
          ...session,
          mustChangePassword: false,
        } satisfies AdminSessionInfo,
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Erreur changement mot de passe.' });
    }
  });

  // Root-Only Staff Management (RBAC)
  app.get('/api/admin/staff', requireAdmin, requireRootAdmin, (_req: Request, res: Response) => {
    res.json({ staff: listStaffAccounts(), rootIdentifier: ROOT_EMAIL });
  });

  app.post('/api/admin/staff', requireAdmin, requireRootAdmin, async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as {
        identifier?: string;
        displayName?: string;
        tempPassword?: string;
        permissions?: Partial<StaffPermissions>;
      };
      const account = await createStaffAccount({
        identifier: String(body.identifier || ''),
        displayName: String(body.displayName || ''),
        tempPassword: String(body.tempPassword || ''),
        permissions: body.permissions,
      });
      res.status(201).json({ account, staff: listStaffAccounts() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Création staff impossible.' });
    }
  });

  app.patch('/api/admin/staff/:id', requireAdmin, requireRootAdmin, async (req: Request, res: Response) => {
    try {
      const account = await updateStaffAccount(String(req.params.id), req.body || {});
      res.json({ account, staff: listStaffAccounts() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Mise à jour impossible.' });
    }
  });

  app.delete('/api/admin/staff/:id', requireAdmin, requireRootAdmin, async (req: Request, res: Response) => {
    try {
      await deleteStaffAccount(String(req.params.id));
      res.json({ staff: listStaffAccounts() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Suppression impossible.' });
    }
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    if (token) {
      revokeAdminToken(token);
    }
    res.json({ ok: true });
  });

  // Admin Settings Management (full settings including API keys - root or settings/branding roles)
  app.get('/api/admin/settings', requireAdmin, async (req: Request, res: Response) => {
    const remoteSettings = await pullSupabaseSettingsIntoMemory();
    if (remoteSettings) {
      liveSettings = mergeSupabaseSettingsPreservingSecrets(
        liveSettings,
        remoteSettings
      );
    }
    const session = (req as AdminRequest).adminSession!;
    if (session.role === 'root') {
      res.json({ settings: liveSettings });
      return;
    }
    // Never expose root emails or secret payment keys to non-root staff without managePayments
    const safeForStaff = sanitizePublicSettings(liveSettings);
    res.json({ settings: safeForStaff });
  });

  app.put(
    '/api/admin/settings',
    requireAdmin,
    async (req: Request, res: Response) => {
      const session = (req as AdminRequest).adminSession!;
      const incoming = req.body as Partial<StoreSettings>;
      if (!incoming) {
        res.status(400).json({ error: 'Invalid settings payload' });
        return;
      }
      if (session.role !== 'root') {
        if (!session.permissions.manageBranding && !session.permissions.manageSettings) {
          res.status(403).json({ error: 'Permission requise pour modifier les paramètres ou le style.' });
          return;
        }
        // Secondary staff can NEVER change root adminEmails or payment secrets
        const restrictedPatch: Partial<StoreSettings> = {};
        if (session.permissions.manageBranding) {
          if (incoming.branding) restrictedPatch.branding = incoming.branding;
          if (incoming.invoiceTemplate) restrictedPatch.invoiceTemplate = incoming.invoiceTemplate;
          if (incoming.homeLayout) restrictedPatch.homeLayout = incoming.homeLayout;
        }
        if (session.permissions.manageSettings) {
          if (incoming.logistics) restrictedPatch.logistics = incoming.logistics;
          if (incoming.suppliers) restrictedPatch.suppliers = incoming.suppliers;
          if (incoming.tracking) restrictedPatch.tracking = incoming.tracking;
          if (incoming.homeLayout) restrictedPatch.homeLayout = incoming.homeLayout;
          if (incoming.catalogDisplay) restrictedPatch.catalogDisplay = incoming.catalogDisplay;
        }
        liveSettings = mergeServerSettings(liveSettings, restrictedPatch);
      } else {
        liveSettings = mergeServerSettings(liveSettings, incoming);
      }
      await persistStoreState();
      const syncRes = await pushSettingsToSupabase(liveSettings);
      if (syncRes.error) {
        res.status(502).json({
          error: `Échec de la synchronisation Supabase des paramètres : ${syncRes.error}`,
        });
        return;
      }
      res.json({
        settings:
          session.role === 'root' ? liveSettings : sanitizePublicSettings(liveSettings),
        supabaseSynced: syncRes.ok,
      });
    }
  );

  // Admin Home Layout Manager Endpoint
  app.put(
    '/api/admin/home-layout',
    requireAdmin,
    async (req: Request, res: Response) => {
      const session = (req as AdminRequest).adminSession!;
      if (
        session.role !== 'root' &&
        !session.permissions.manageBranding &&
        !session.permissions.manageSettings
      ) {
        res.status(403).json({
          error: 'Permission requise pour modifier la mise en page de l’accueil.',
        });
        return;
      }
      const body = req.body as {
        homeLayout?: StoreSettings['homeLayout'];
        sections?: StoreSettings['homeLayout'] extends infer T
          ? T extends { sections: infer S }
            ? S
            : never
          : never;
      };
      const rawLayout = body?.homeLayout
        ? body.homeLayout
        : Array.isArray(body?.sections)
        ? { sections: body.sections }
        : null;
      if (!rawLayout) {
        res.status(400).json({ error: 'Configuration de mise en page invalide.' });
        return;
      }
      const normalized = normalizeHomeLayoutSettings({
        ...rawLayout,
        updatedAt: new Date().toISOString(),
      });
      liveSettings = mergeServerSettings(liveSettings, {
        homeLayout: normalized,
      });
      await persistStoreState();
      const syncRes = await pushSettingsToSupabase(liveSettings);
      if (syncRes.error) {
        res.status(502).json({
          error: `Échec de la sauvegarde Supabase de la mise en page : ${syncRes.error}`,
        });
        return;
      }
      res.json({
        homeLayout: liveSettings.homeLayout,
        supabaseSynced: syncRes.ok,
        settings:
          session.role === 'root'
            ? liveSettings
            : sanitizePublicSettings(liveSettings),
      });
    }
  );

  // Cloud Image & Video Hosting Endpoints (Cloudinary -> Supabase Storage -> Local fallback)
  app.post(
    '/api/admin/media/upload',
    requireAdmin,
    express.raw({
      type: ['image/*', 'video/*', 'application/octet-stream'],
      limit: '50mb',
    }),
    async (req: Request, res: Response) => {
      try {
        await ensureDataDirs();
        let buffer: Buffer | null = null;
        let originalName = String(
          req.headers['x-file-name'] || 'media-upload'
        );
        try {
          originalName = decodeURIComponent(originalName);
        } catch {
          // keep raw header if not URI-encoded
        }
        let mimeType = String(req.headers['content-type'] || '');

        if (Buffer.isBuffer(req.body) && req.body.length > 0) {
          buffer = req.body;
        } else if (
          req.body &&
          typeof req.body === 'object' &&
          typeof (req.body as { dataUrl?: string }).dataUrl === 'string'
        ) {
          const bodyObj = req.body as { dataUrl: string; filename?: string };
          const match = bodyObj.dataUrl.match(
            /^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/
          );
          if (match) {
            mimeType = match[1];
            buffer = Buffer.from(match[2], 'base64');
            if (bodyObj.filename) originalName = bodyObj.filename;
          }
        }

        if (!buffer || buffer.length === 0) {
          res.status(400).json({ error: 'Fichier média vide ou manquant.' });
          return;
        }

        const resolved = resolveSafeUploadExt(originalName, mimeType);
        if (!resolved) {
          res.status(400).json({
            error:
              'Format non autorisé. Formats acceptés : JPG, PNG, WebP, GIF, SVG, MP4, WebM, OGG, MOV.',
          });
          return;
        }

        const maxBytes =
          resolved.mediaType === 'video' ? 50 * 1024 * 1024 : 15 * 1024 * 1024;
        if (buffer.length > maxBytes) {
          res.status(413).json({
            error:
              resolved.mediaType === 'video'
                ? 'Vidéo trop volumineuse (max 50 Mo).'
                : 'Image trop volumineuse (max 15 Mo).',
          });
          return;
        }

        const baseSlug =
          path
            .basename(originalName, path.extname(originalName))
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 40) || 'media';
        const safeName = `${baseSlug}-${Date.now()}-${crypto
          .randomBytes(3)
          .toString('hex')}${resolved.ext}`;

        const uploaded = await uploadBufferToCloud({
          buffer,
          safeName,
          ext: resolved.ext,
          mediaType: resolved.mediaType,
        });

        res.status(201).json({
          url: uploaded.url,
          filename: safeName,
          mediaType: resolved.mediaType,
          sizeBytes: buffer.length,
          provider: uploaded.provider,
          hosted: uploaded.hosted,
        });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Erreur lors de l’hébergement du fichier.';
        res.status(500).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/media/cloudinary-remote',
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const { url, mediaType: requestedType, scraperApiKey } = (req.body || {}) as {
          url?: string;
          mediaType?: 'image' | 'video';
          scraperApiKey?: string;
        };
        const cleanUrl = typeof url === 'string' ? url.trim() : '';
        if (!cleanUrl) {
          res.status(400).json({ error: 'URL média manquante.' });
          return;
        }

        if (
          isAlreadyCloudHostedMediaUrl(cleanUrl) ||
          isEmbeddableVideoPlatformUrl(cleanUrl) ||
          cleanUrl.startsWith('/src/assets/')
        ) {
          res.json({
            url: cleanUrl,
            provider: isAlreadyCloudHostedMediaUrl(cleanUrl) ? 'cloudinary' : 'embed',
            hosted: isAlreadyCloudHostedMediaUrl(cleanUrl),
            skipped: true,
          });
          return;
        }

        let buffer: Buffer;
        let contentType = '';
        let filenameHint = 'remote-media';

        if (cleanUrl.startsWith('data:')) {
          const match = cleanUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
          if (!match) {
            res.status(400).json({ error: 'Data URL invalide.' });
            return;
          }
          contentType = match[1];
          buffer = Buffer.from(match[2], 'base64');
        } else if (cleanUrl.startsWith('/uploads/')) {
          const fname = path.basename(cleanUrl);
          const resolvedPath = path.resolve(UPLOADS_DIR, fname);
          if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
            res.status(400).json({ error: 'Chemin média invalide.' });
            return;
          }
          buffer = await fs.readFile(resolvedPath);
          filenameHint = fname;
        } else if (/^https?:\/\//i.test(cleanUrl)) {
          let safeRemoteUrl: URL;
          try {
            safeRemoteUrl = assertSafeExternalHttpUrl(cleanUrl);
          } catch (err) {
            res.status(400).json({
              error:
                err instanceof Error
                  ? err.message
                  : 'URL distante non autorisée.',
            });
            return;
          }
          const headers: Record<string, string> = {
            'User-Agent': 'LibertySport-MediaMigrator/1.0',
          };
          if (typeof scraperApiKey === 'string' && scraperApiKey.trim()) {
            headers['X-API-Key'] = scraperApiKey.trim();
          }
          const remoteRes = await fetch(safeRemoteUrl.toString(), {
            method: 'GET',
            headers,
            signal: AbortSignal.timeout(20000),
          });
          if (!remoteRes.ok) {
            res.status(502).json({
              error: `Téléchargement impossible (${remoteRes.status}) pour ${cleanUrl}`,
            });
            return;
          }
          contentType = remoteRes.headers.get('content-type') || '';
          const arrayBuf = await remoteRes.arrayBuffer();
          buffer = Buffer.from(arrayBuf);
          try {
            filenameHint = path.basename(new URL(cleanUrl).pathname) || 'remote-media';
          } catch {
            filenameHint = 'remote-media';
          }
        } else {
          res.status(400).json({ error: 'Schéma URL non supporté.' });
          return;
        }

        if (buffer.length === 0) {
          res.status(400).json({ error: 'Contenu média vide.' });
          return;
        }

        const resolved =
          resolveSafeUploadExt(filenameHint, contentType) ||
          (requestedType === 'video'
            ? { ext: '.mp4', mediaType: 'video' as const }
            : { ext: '.jpg', mediaType: 'image' as const });

        const maxBytes =
          resolved.mediaType === 'video' ? 50 * 1024 * 1024 : 15 * 1024 * 1024;
        if (buffer.length > maxBytes) {
          res.status(413).json({ error: 'Média distant trop volumineux.' });
          return;
        }

        const baseSlug =
          path
            .basename(filenameHint, path.extname(filenameHint))
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 36) || 'cloud-asset';
        const safeName = `${baseSlug}-${Date.now()}-${crypto
          .randomBytes(3)
          .toString('hex')}${resolved.ext}`;

        const uploaded = await uploadBufferToCloud({
          buffer,
          safeName,
          ext: resolved.ext,
          mediaType: resolved.mediaType,
        });

        res.status(201).json({
          url: uploaded.url,
          provider: uploaded.provider,
          hosted: uploaded.hosted,
          mediaType: resolved.mediaType,
        });
      } catch (err) {
        res.status(502).json({
          error:
            err instanceof Error
              ? err.message
              : 'Échec du transfert média vers le cloud.',
        });
      }
    }
  );

  app.get(
    '/api/admin/media',
    requireAdmin,
    async (_req: Request, res: Response) => {
      try {
        await ensureDataDirs();
        const entries = await fs.readdir(UPLOADS_DIR, { withFileTypes: true });
        const files = await Promise.all(
          entries
            .filter((entry) => entry.isFile())
            .map(async (entry) => {
              const full = path.join(UPLOADS_DIR, entry.name);
              const stat = await fs.stat(full);
              const ext = path.extname(entry.name).toLowerCase();
              const mediaType: 'image' | 'video' = ALLOWED_VIDEO_EXTS.has(ext)
                ? 'video'
                : 'image';
              return {
                filename: entry.name,
                url: `/uploads/${entry.name}`,
                mediaType,
                sizeBytes: stat.size,
                uploadedAt: stat.mtime.toISOString(),
              };
            })
        );
        files.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
        res.json({ files });
      } catch {
        res.json({ files: [] });
      }
    }
  );

  app.delete(
    '/api/admin/media/:filename',
    requireAdmin,
    async (req: Request, res: Response) => {
      const rawName = String(req.params.filename || '');
      if (!/^[a-zA-Z0-9._-]+$/.test(rawName)) {
        res.status(400).json({ error: 'Nom de fichier invalide.' });
        return;
      }
      const targetPath = path.resolve(UPLOADS_DIR, rawName);
      if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Accès refusé.' });
        return;
      }
      try {
        await fs.unlink(targetPath);
        res.json({ ok: true });
      } catch {
        res.status(404).json({ error: 'Fichier introuvable.' });
      }
    }
  );

  // Admin Orders Management (RBAC-aware: viewOrders, editOrders, hideRevenue)
  app.get(
    '/api/admin/orders',
    requireAdmin,
    requirePermission('viewOrders'),
    (req: Request, res: Response) => {
      const session = (req as AdminRequest).adminSession!;
      if (session.role !== 'root' && session.permissions.hideRevenue) {
        const redacted = liveOrders.map((o) => ({
          ...o,
          itemsExclVatEur: 0,
          vatAmountEur: 0,
          deliveryFeeEur: 0,
          registrationFeeEur: 0,
          grandTotalEur: 0,
          paidNowEur: 0,
          balanceOnDeliveryEur: 0,
          items: o.items.map((it) => ({ ...it, unitPriceTtcEur: 0 })),
          _revenueHidden: true,
        }));
        res.json({ orders: redacted, revenueHidden: true });
        return;
      }
      res.json({ orders: liveOrders, revenueHidden: false });
    }
  );

  app.patch(
    '/api/admin/orders/:orderNumber',
    requireAdmin,
    requirePermission('editOrders'),
    async (req: Request, res: Response) => {
      const { orderNumber } = req.params;
      const target = liveOrders.find((o) => o.orderNumber === orderNumber);
      if (!target) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      const { paymentStatus, fulfillmentStatus, trackingUrl } = (req.body || {}) as {
        paymentStatus?: OrderPaymentStatus;
        fulfillmentStatus?: OrderFulfillmentStatus;
        trackingUrl?: string;
      };

      const prevFulfillment = target.fulfillmentStatus;

      if (paymentStatus) {
        target.paymentStatus = paymentStatus;
        if (paymentStatus === 'Payé intégralement') {
          target.paidNowEur = target.grandTotalEur;
          target.balanceOnDeliveryEur = 0;
        }
      }
      if (fulfillmentStatus) {
        target.fulfillmentStatus = fulfillmentStatus;
      }

      if (fulfillmentStatus === 'Expédiée' && prevFulfillment !== 'Expédiée') {
        await triggerOrderDispatchT2(target, liveSettings, trackingUrl);
      }

      await persistStoreState();
      const syncRes = await pushOrderStatusToSupabase(target.orderNumber, {
        paymentStatus: target.paymentStatus,
        fulfillmentStatus: target.fulfillmentStatus,
        paidNowEur: target.paidNowEur,
        balanceOnDeliveryEur: target.balanceOnDeliveryEur,
      });
      if (syncRes.error) {
        res.status(502).json({
          error: `Échec de la mise à jour Supabase de la commande : ${syncRes.error}`,
        });
        return;
      }
      res.json({ order: target, supabaseSynced: syncRes.ok });
    }
  );

  // Communications Workflow Admin Routes (T1 - T4)
  app.get(
    '/api/admin/communications/logs',
    requireAdmin,
    requirePermission('manageCommunications'),
    (_req: Request, res: Response) => {
      res.json({ jobs: listCommunicationJobs() });
    }
  );

  app.post(
    '/api/admin/communications/trigger',
    requireAdmin,
    requirePermission('manageCommunications'),
    async (req: Request, res: Response) => {
      const { jobId, orderNumber, type } = (req.body || {}) as {
        jobId?: string;
        orderNumber?: string;
        type?: 'T2';
      };
      if (type === 'T2' && orderNumber) {
        const ord = liveOrders.find((o) => o.orderNumber === orderNumber);
        if (!ord) {
          res.status(404).json({ error: 'Commande introuvable.' });
          return;
        }
        const t2 = await triggerOrderDispatchT2(ord, liveSettings);
        await persistStoreState();
        res.json({ job: t2, jobs: listCommunicationJobs() });
        return;
      }
      if (jobId) {
        const updated = await triggerSpecificCommunicationJob(jobId);
        if (!updated) {
          res.status(404).json({ error: 'Job introuvable.' });
          return;
        }
        res.json({ job: updated, jobs: listCommunicationJobs() });
        return;
      }
      const processed = await processDueCommunicationJobs();
      res.json({ processed, jobs: listCommunicationJobs() });
    }
  );

  // Admin Products Create / Duplicate / Update / Delete / Reset
  app.post(
    '/api/admin/products',
    requireAdmin,
    async (req: Request, res: Response) => {
      const body = (req.body || {}) as Partial<Product>;
      if (!body.name?.fr || !body.category) {
        res.status(400).json({ error: 'Product name and category required' });
        return;
      }
      const id =
        body.id ||
        `prod-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;
      const sku =
        body.sku ||
        `CEC-${body.category.slice(0, 2).toUpperCase()}-${Math.floor(
          1000 + Math.random() * 9000
        )}`;
      const stockCount = Math.max(0, Math.round(Number(body.stockCount ?? 0)));
      const reserveStockCount = Math.max(
        0,
        Math.round(Number(body.reserveStockCount ?? 10))
      );
      const inStock = stockCount > 0;
      const primaryImg =
        body.image || '/src/assets/images/bike_urban_pro_1795076866358.jpg';

      const newProduct: Product = {
        id,
        sku,
        brand: typeof body.brand === 'string' && body.brand.trim() ? body.brand.trim() : undefined,
        category: body.category as ProductCategory,
        extraCategories: Array.isArray(body.extraCategories)
          ? (body.extraCategories.filter((c) => c !== body.category) as ProductCategory[])
          : undefined,
        subCategory:
          typeof body.subCategory === 'string' && body.subCategory.trim()
            ? body.subCategory.trim()
            : undefined,
        name: {
          fr: body.name.fr,
          de: body.name.de || body.name.fr,
          en: body.name.en || body.name.fr,
        },
        subtitle: body.subtitle || {
          fr: 'Modèle préparé en France · Homologation CE',
          de: 'Geprüftes Modell · CE-Zertifizierung',
          en: 'Prepared in France · CE Homologated',
        },
        description: body.description || {
          fr: `Véhicule ou équipement électrique assemblé et contrôlé dans notre atelier en France (${liveSettings.legal.companyName}) avec garantie constructeur 2 ans.`,
          de: `In unserer Fachwerkstatt geprüftes Elektrofahrzeug (${liveSettings.legal.companyName}) mit 2 Jahren Herstellergarantie.`,
          en: `Electric vehicle or equipment assembled and bench-tested at our French workshop (${liveSettings.legal.companyName}) with 2-year warranty.`,
        },
        priceEur: Math.max(0, Math.round(Number(body.priceEur ?? 1990))),
        originalPriceEur:
          typeof body.originalPriceEur === 'number' && body.originalPriceEur > 0
            ? Math.round(body.originalPriceEur)
            : undefined,
        isBulky:
          typeof body.isBulky === 'boolean'
            ? body.isBulky
            : body.category === 'electric_scooters' || body.category === 'quadricycles'
            ? true
            : undefined,
        weightKg: Math.max(0.1, Number(body.weightKg ?? (body.category === 'electric_scooters' ? 85 : 22))),
        image: primaryImg,
        gallery:
          Array.isArray(body.gallery) && body.gallery.length > 0
            ? body.gallery
            : [primaryImg],
        videoUrl:
          typeof body.videoUrl === 'string' && body.videoUrl.trim()
            ? body.videoUrl.trim()
            : undefined,
        inStock,
        stockCount,
        reserveStockCount,
        rating: Number(body.rating ?? 4.9),
        reviewCount: Number(body.reviewCount ?? 1),
        homologation: body.homologation || {
          fr:
            body.category === 'quadricycles'
              ? 'CE L6e-BP · Sans permis'
              : body.category === 'electric_scooters'
              ? 'CE L1e / L3e · Équiv. 50cc / 125cc'
              : 'CE EN 15194 · VAE 25 km/h',
          de:
            body.category === 'quadricycles'
              ? 'CE L6e-BP · Klasse AM'
              : body.category === 'electric_scooters'
              ? 'CE L1e / L3e · E-Roller'
              : 'CE EN 15194 · Pedelec 25 km/h',
          en:
            body.category === 'quadricycles'
              ? 'CE L6e-BP · AM Category'
              : body.category === 'electric_scooters'
              ? 'CE L1e / L3e · Electric Moped'
              : 'CE EN 15194 · EPAC 25 km/h',
        },
        deliveryWindow: body.deliveryWindow || {
          fr: inStock
            ? 'Livraison assurée en 48–72h ouvrées'
            : 'Disponible sur réservation / précommande (15 jours)',
          de: inStock
            ? 'Versicherter Versand in 48–72 Std.'
            : 'Auf Vorbestellung / Reservierung verfügbar (15 Tage)',
          en: inStock
            ? 'Insured delivery in 48–72 business hours'
            : 'Available on reservation / pre-order (15 days)',
        },
        warranty: body.warranty || {
          fr: 'Garantie 2 ans pièces, moteur & batterie',
          de: '2 Jahre Garantie auf Teile, Motor & Akku',
          en: '2-year warranty on parts, motor & battery',
        },
        highlights: body.highlights || {
          range: { fr: '110 km', de: '110 km', en: '110 km' },
          maxSpeed: {
            fr:
              body.category === 'quadricycles' || body.category === 'electric_scooters'
                ? '45 km/h'
                : '25 km/h',
            de:
              body.category === 'quadricycles' || body.category === 'electric_scooters'
                ? '45 km/h'
                : '25 km/h',
            en:
              body.category === 'quadricycles' || body.category === 'electric_scooters'
                ? '45 km/h'
                : '25 km/h',
          },
          power: {
            fr:
              body.category === 'quadricycles'
                ? '6 kW'
                : body.category === 'electric_scooters'
                ? '3 000 W'
                : '250 W',
            de:
              body.category === 'quadricycles'
                ? '6 kW'
                : body.category === 'electric_scooters'
                ? '3 000 W'
                : '250 W',
            en:
              body.category === 'quadricycles'
                ? '6 kW'
                : body.category === 'electric_scooters'
                ? '3,000 W'
                : '250 W',
          },
          weight: {
            fr: `${Number(body.weightKg ?? (body.category === 'electric_scooters' ? 85 : 22))} kg`,
            de: `${Number(body.weightKg ?? (body.category === 'electric_scooters' ? 85 : 22))} kg`,
            en: `${Number(body.weightKg ?? (body.category === 'electric_scooters' ? 85 : 22))} kg`,
          },
          chargingTime: { fr: '4h00', de: '4,0 Std.', en: '4.0h' },
        },
        colorOptions:
          Array.isArray(body.colorOptions) && body.colorOptions.length > 0
            ? body.colorOptions
            : [
                {
                  id: 'anthracite',
                  label: {
                    fr: 'Gris Anthracite',
                    de: 'Anthrazit',
                    en: 'Charcoal',
                  },
                  colorHex: '#1E293B',
                  priceDeltaEur: 0,
                  inStock,
                },
              ],
        batteryOptions:
          Array.isArray(body.batteryOptions) && body.batteryOptions.length > 0
            ? body.batteryOptions
            : [
                {
                  id: 'standard',
                  label: {
                    fr: 'Batterie Standard',
                    de: 'Standard-Akku',
                    en: 'Standard Battery',
                  },
                  priceDeltaEur: 0,
                  inStock,
                },
              ],
        specs: Array.isArray(body.specs) ? body.specs : [],
        reviews: Array.isArray(body.reviews) ? body.reviews : [],
        supplierId:
          body.supplierId ||
          (body.category === 'quadricycles'
            ? 'sup-rhone-l6e'
            : body.category === 'accessories'
            ? 'sup-powercell-eu'
            : 'sup-lyon-vae'),
        supplierContactUrl:
          typeof body.supplierContactUrl === 'string' && body.supplierContactUrl.trim()
            ? body.supplierContactUrl.trim()
            : undefined,
        modeExpedition:
          body.modeExpedition === 'dropshipping' || body.isDropship
            ? 'dropshipping'
            : 'stock_propre',
        isDropship:
          body.modeExpedition === 'dropshipping' || Boolean(body.isDropship),
        emailFabricant:
          (body.modeExpedition === 'dropshipping' || body.isDropship) &&
          typeof body.emailFabricant === 'string' &&
          body.emailFabricant.trim()
            ? body.emailFabricant.trim()
            : undefined,
        compatibiliteTags: Array.isArray(body.compatibiliteTags)
          ? body.compatibiliteTags
          : undefined,
      };

      liveProducts.unshift(newProduct);
      await persistStoreState();
      const syncRes = await pushProductToSupabase(newProduct);
      if (syncRes.error) {
        res.status(502).json({
          error: `Produit créé localement mais échec Supabase : ${syncRes.error}`,
        });
        return;
      }
      res.status(201).json({
        product: newProduct,
        products: liveProducts,
        supabaseSynced: syncRes.ok,
      });
    }
  );

  // Batch CSV / JSON Catalog Export & Import synced with XP AKONTCHE
  app.get(
    '/api/admin/products/export',
    requireAdmin,
    (req: Request, res: Response) => {
      const format = String(req.query.format || 'json').toLowerCase();
      if (format === 'csv') {
        const escapeCsv = (val: unknown) =>
          `"${String(val ?? '').replace(/"/g, '""')}"`;
        const header = [
          'id',
          'sku',
          'category',
          'name_fr',
          'subtitle_fr',
          'priceEur',
          'weightKg',
          'stockCount',
          'image',
          'compatibiliteTags',
        ].join(',');
        const rows = liveProducts.map((p) =>
          [
            escapeCsv(p.id),
            escapeCsv(p.sku),
            escapeCsv(p.category),
            escapeCsv(p.name.fr),
            escapeCsv(p.subtitle.fr),
            p.priceEur,
            p.weightKg,
            p.stockCount,
            escapeCsv(p.image),
            escapeCsv((p.compatibiliteTags || []).join(';')),
          ].join(',')
        );
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader(
          'Content-Disposition',
          'attachment; filename="catalogue-libertysport.csv"'
        );
        res.send([header, ...rows].join('\n'));
        return;
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="catalogue-libertysport.json"'
      );
      res.send(JSON.stringify({ products: liveProducts }, null, 2));
    }
  );

  app.post(
    '/api/admin/products/import',
    requireAdmin,
    requirePermission('editCatalog'),
    async (req: Request, res: Response) => {
      const { format, rawContent, items, columnMapping, defaultCategory } =
        (req.body || {}) as {
          format?: 'csv' | 'json';
          rawContent?: string;
          columnMapping?: Partial<CsvColumnMapping>;
          items?: Array<Record<string, unknown>>;
          defaultCategory?: string;
        };

      const parsedRows: Array<Record<string, unknown>> = [];
      let effectiveMapping = columnMapping;
      try {
        if (Array.isArray(items)) {
          parsedRows.push(...items);
        } else if (format === 'json' && typeof rawContent === 'string') {
          const decoded = JSON.parse(rawContent) as unknown;
          const arr = Array.isArray(decoded)
            ? decoded
            : (decoded as { products?: unknown[] }).products || [];
          if (!Array.isArray(arr)) throw new Error('JSON invalide');
          parsedRows.push(...(arr as Array<Record<string, unknown>>));
        } else if (format === 'csv' && typeof rawContent === 'string') {
          let table = parseCsvTable(rawContent);
          if (
            table.headers.length > 0 &&
            isWebScraperRawCsvHeaders(table.headers)
          ) {
            const { cleanedCsv } = cleanWebScraperRawCsv(
              rawContent,
              defaultCategory || 'Vélo électrique'
            );
            table = parseCsvTable(cleanedCsv);
            effectiveMapping = autoDetectCsvMapping(table.headers);
          }
          if (table.headers.length === 0 || table.rows.length === 0) {
            throw new Error('CSV vide ou sans en-tête');
          }
          parsedRows.push(...table.rows);
        }
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Format CSV/JSON invalide.',
        });
        return;
      }

      if (parsedRows.length === 0) {
        res.status(400).json({ error: 'Aucun article trouvé dans l’import.' });
        return;
      }

      let importedCount = 0;
      const supabaseSyncPromises: Array<ReturnType<typeof pushProductToSupabase>> = [];
      for (let i = 0; i < parsedRows.length; i++) {
        const normalized = normalizeImportRow(parsedRows[i], effectiveMapping, i);
        if (!normalized) continue;
        const built = buildProductFromNormalizedRow(normalized);

        const existing = liveProducts.find(
          (p) => p.id === normalized.id || p.sku === normalized.sku
        );
        if (existing) {
          existing.name = {
            fr: normalized.nameFr,
            de: existing.name.de || normalized.nameFr,
            en: existing.name.en || normalized.nameFr,
          };
          existing.subtitle = built.subtitle;
          existing.description = {
            fr: normalized.descriptionFr,
            de: normalized.descriptionFr,
            en: normalized.descriptionFr,
          };
          existing.category = normalized.category;
          if (normalized.subCategory) existing.subCategory = normalized.subCategory;
          if (normalized.ean) existing.ean = normalized.ean;
          if (normalized.brand) existing.brand = normalized.brand;
          existing.priceHtEur = normalized.priceHtEur;
          existing.vatRatePercent = normalized.vatRatePercent;
          existing.priceEur = normalized.priceEur;
          existing.weightKg = normalized.weightKg;
          if (normalized.dimensions) existing.dimensions = normalized.dimensions;
          existing.stockCount = normalized.stockCount;
          existing.inStock = normalized.stockCount > 0;
          if (typeof normalized.isDropship === 'boolean') {
            existing.isDropship = normalized.isDropship;
          }
          existing.homologation = built.homologation;
          existing.highlights = built.highlights;
          if (normalized.specs.length > 0) existing.specs = normalized.specs;
          if (normalized.gallery.length > 0) {
            existing.gallery = normalized.gallery;
            existing.image = normalized.image;
          }
          if (normalized.videoUrl) existing.videoUrl = normalized.videoUrl;
          if (normalized.compatibiliteTags) {
            existing.compatibiliteTags = normalized.compatibiliteTags;
          }
          supabaseSyncPromises.push(pushProductToSupabase(existing));
        } else {
          liveProducts.unshift(built);
          supabaseSyncPromises.push(pushProductToSupabase(built));
        }
        importedCount += 1;
      }

      if (importedCount === 0) {
        res.status(400).json({
          error:
            'Aucune ligne valide importée. Vérifiez le mapping des colonnes obligatoires (SKU, Nom, Catégorie).',
        });
        return;
      }

      await persistStoreState();
      const syncResults = await Promise.all(supabaseSyncPromises);
      const firstSyncErr = syncResults.find((r) => r.error);
      if (firstSyncErr?.error) {
        res.status(502).json({
          error: `Échec de l’enregistrement Supabase de l’import groupé : ${firstSyncErr.error}`,
        });
        return;
      }
      const supabaseSynced =
        syncResults.length > 0 && syncResults.every((r) => r.ok);
      res.status(201).json({
        importedCount,
        products: liveProducts,
        supabaseSynced,
      });
    }
  );

  app.post(
    '/api/admin/products/reset',
    requireAdmin,
    requirePermission('editCatalog'),
    async (_req: Request, res: Response) => {
      liveProducts = structuredClone(PRODUCTS);
      await persistStoreState();
      const syncResults = await Promise.all(
        liveProducts.map((p) => pushProductToSupabase(p))
      );
      const firstError = syncResults.find((r) => r.error)?.error;
      if (firstError) {
        res.status(502).json({
          error: `Catalogue réinitialisé localement mais échec Supabase : ${firstError}`,
        });
        return;
      }
      const supabaseSynced =
        syncResults.length > 0 && syncResults.every((r) => r.ok);
      res.json({ products: liveProducts, supabaseSynced });
    }
  );

  app.patch(
    '/api/admin/products/:id',
    requireAdmin,
    requirePermission('editCatalog'),
    async (req: Request, res: Response) => {
      const { id } = req.params;
      const product = liveProducts.find((p) => p.id === id);
      if (!product) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }

      const {
        priceEur,
        originalPriceEur,
        stockCount,
        reserveStockCount,
        inStock,
        weightKg,
        nameFr,
        brand,
        subCategory,
        category,
        extraCategories,
        isBulky,
        image,
        gallery,
        videoUrl,
        sku,
        supplierId,
        supplierContactUrl,
        modeExpedition,
        emailFabricant,
        compatibiliteTags,
        isReserveCatalog,
        isFlagship,
      } = (req.body || {}) as {
        priceEur?: number;
        originalPriceEur?: number | null;
        stockCount?: number;
        reserveStockCount?: number;
        inStock?: boolean;
        weightKg?: number;
        nameFr?: string;
        brand?: string;
        subCategory?: string;
        category?: ProductCategory;
        extraCategories?: ProductCategory[];
        isBulky?: boolean;
        image?: string;
        gallery?: string[];
        videoUrl?: string | null;
        sku?: string;
        supplierId?: string;
        supplierContactUrl?: string;
        modeExpedition?: 'stock_propre' | 'dropshipping';
        emailFabricant?: string | null;
        compatibiliteTags?: string[];
        isReserveCatalog?: boolean;
        isFlagship?: boolean;
      };

      if (typeof priceEur === 'number' && priceEur >= 0) {
        product.priceEur = Math.round(priceEur);
      }
      if (originalPriceEur === null) {
        product.originalPriceEur = undefined;
      } else if (typeof originalPriceEur === 'number' && originalPriceEur > 0) {
        product.originalPriceEur = Math.round(originalPriceEur);
      }
      if (typeof stockCount === 'number' && stockCount >= 0) {
        product.stockCount = Math.round(stockCount);
        product.inStock = product.stockCount > 0;
      }
      if (typeof reserveStockCount === 'number' && reserveStockCount >= 0) {
        product.reserveStockCount = Math.round(reserveStockCount);
      }
      if (typeof isReserveCatalog === 'boolean') {
        product.isReserveCatalog = isReserveCatalog;
      }
      if (typeof isFlagship === 'boolean') {
        product.isFlagship = isFlagship;
      }
      if (typeof inStock === 'boolean') {
        product.inStock = inStock;
        if (inStock && product.stockCount === 0) {
          product.stockCount = 5;
        }
        if (!inStock) {
          product.stockCount = 0;
        }
      }
      if (typeof weightKg === 'number' && weightKg > 0) {
        product.weightKg = weightKg;
        product.highlights.weight = {
          fr: `${weightKg} kg`,
          de: `${weightKg} kg`,
          en: `${weightKg} kg`,
        };
      }
      if (typeof nameFr === 'string' && nameFr.trim()) {
        product.name.fr = nameFr.trim();
      }
      if (typeof brand === 'string') {
        product.brand = brand.trim() || undefined;
      }
      if (typeof subCategory === 'string') {
        product.subCategory = subCategory.trim() || undefined;
      }
      if (category) {
        product.category = category;
      }
      if (Array.isArray(extraCategories)) {
        product.extraCategories = extraCategories.filter((c) => c !== product.category);
      }
      if (typeof isBulky === 'boolean') {
        product.isBulky = isBulky;
      }
      if (typeof image === 'string' && image.trim()) {
        product.image = image.trim();
      }
      if (Array.isArray(gallery)) {
        const cleanedGallery = gallery
          .map((u) => String(u || '').trim())
          .filter(Boolean);
        if (cleanedGallery.length > 0) {
          product.gallery = cleanedGallery;
          if (!image) product.image = cleanedGallery[0];
        }
      }
      if (videoUrl !== undefined) {
        const trimmedVideo = typeof videoUrl === 'string' ? videoUrl.trim() : '';
        product.videoUrl = trimmedVideo || undefined;
      }
      if (typeof sku === 'string' && sku.trim()) {
        product.sku = sku.trim();
      }
      if (typeof supplierId === 'string' && supplierId.trim()) {
        product.supplierId = supplierId.trim();
      }
      if (typeof supplierContactUrl === 'string') {
        product.supplierContactUrl = supplierContactUrl.trim() || undefined;
      }
      if (modeExpedition === 'stock_propre' || modeExpedition === 'dropshipping') {
        product.modeExpedition = modeExpedition;
        product.isDropship = modeExpedition === 'dropshipping';
        if (modeExpedition === 'stock_propre') {
          product.emailFabricant = undefined;
        }
      }
      if (emailFabricant !== undefined) {
        const trimmedMfg =
          typeof emailFabricant === 'string' ? emailFabricant.trim() : '';
        product.emailFabricant =
          product.modeExpedition === 'dropshipping' && trimmedMfg
            ? trimmedMfg
            : undefined;
      }
      if (Array.isArray(compatibiliteTags)) {
        product.compatibiliteTags = compatibiliteTags;
      }

      await persistStoreState();
      const syncRes = await pushProductToSupabase(product);
      if (syncRes.error) {
        res.status(502).json({
          error: `Échec de la mise à jour Supabase du produit : ${syncRes.error}`,
        });
        return;
      }
      res.json({
        product,
        products: liveProducts,
        supabaseSynced: syncRes.ok,
      });
    }
  );

  app.post(
    '/api/admin/products/refresh-supabase',
    requireAdmin,
    requirePermission('editCatalog'),
    async (_req: Request, res: Response) => {
      const refreshed = await pullSupabaseProductsIntoMemory(liveProducts);
      if (refreshed) {
        await persistStoreState();
      }
      res.json({ refreshed, products: liveProducts });
    }
  );

  // Admin-only bulk fixed-price revision (NOT a promotion — updates official fixed TTC price)
  app.get(
    '/api/admin/pricing/bulk-adjust/history',
    requireAdmin,
    requirePermission('editCatalog'),
    async (_req: Request, res: Response) => {
      const history = await readPricingHistory(PRICING_HISTORY_FILE);
      const latest = history[0] || null;
      res.json({
        hasRollback: history.length > 0,
        historyCount: history.length,
        latest: latest
          ? {
              id: latest.id,
              appliedAt: latest.appliedAt,
              appliedBy: latest.appliedBy,
              variationPercent: latest.variationPercent,
              productCount: latest.previousPrices.length,
            }
          : null,
      });
    }
  );

  app.post(
    '/api/admin/pricing/bulk-adjust',
    requireAdmin,
    requirePermission('editCatalog'),
    async (req: Request, res: Response) => {
      const body = (req.body || {}) as {
        variation?: unknown;
        mode?: unknown;
      };
      const parsed = parseVariationPercent(body.variation);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
      }

      const mode = body.mode === 'apply' ? 'apply' : 'preview';
      const variationPercent = parsed.value;
      const preview = buildBulkPricingPreview(liveProducts, variationPercent);

      if (mode === 'preview') {
        res.json({
          mode: 'preview',
          applied: false,
          ...preview,
        });
        return;
      }

      const session = (req as AdminRequest).adminSession;
      const appliedBy =
        session?.identifier || session?.displayName || 'admin';

      // Snapshot previous official fixed prices strictly in admin-only history file
      const snapshot: PricingRevisionSnapshot = {
        id: `rev_${Date.now()}`,
        appliedAt: new Date().toISOString(),
        appliedBy,
        variationPercent,
        previousPrices: liveProducts.map((p) => ({
          productId: p.id,
          sku: p.sku,
          nameFr: p.name?.fr || p.sku,
          priceEur: Math.max(1, Math.round(Number(p.priceEur || 0))),
          priceHtEur:
            typeof p.priceHtEur === 'number' ? p.priceHtEur : undefined,
        })),
      };

      const changedProducts: Product[] = [];
      for (const product of liveProducts) {
        const currentPriceEur = Math.max(1, Math.round(Number(product.priceEur || 0)));
        const nextPriceEur = computeAdjustedFixedPriceEur(
          currentPriceEur,
          variationPercent
        );
        product.priceEur = nextPriceEur;
        product.priceHtEur = computePriceHtFromTtc(
          nextPriceEur,
          product.vatRatePercent
        );
        // Never turn a fixed-price market revision into a promo/strikethrough
        delete product.originalPriceEur;
        changedProducts.push(product);
      }

      await persistStoreState();

      const history = await readPricingHistory(PRICING_HISTORY_FILE);
      history.unshift(snapshot);
      await writePricingHistory(PRICING_HISTORY_FILE, history);

      let supabaseSyncedCount = 0;
      for (const product of changedProducts) {
        const syncRes = await pushProductToSupabase(product);
        if (syncRes.ok) supabaseSyncedCount += 1;
      }

      res.json({
        mode: 'apply',
        applied: true,
        variationPercent,
        updatedCount: changedProducts.length,
        supabaseSyncedCount,
        summary: preview.summary,
        items: preview.items,
        products: liveProducts,
        hasRollback: true,
        latest: {
          id: snapshot.id,
          appliedAt: snapshot.appliedAt,
          appliedBy: snapshot.appliedBy,
          variationPercent: snapshot.variationPercent,
          productCount: snapshot.previousPrices.length,
        },
      });
    }
  );

  app.post(
    '/api/admin/pricing/bulk-adjust/rollback',
    requireAdmin,
    requirePermission('editCatalog'),
    async (_req: Request, res: Response) => {
      const history = await readPricingHistory(PRICING_HISTORY_FILE);
      if (history.length === 0) {
        res.status(404).json({
          error: 'Aucune révision tarifaire précédente à annuler.',
        });
        return;
      }

      const latest = history.shift()!;
      const prevById = new Map(
        latest.previousPrices.map((entry) => [entry.productId, entry])
      );

      let restoredCount = 0;
      const restoredProducts: Product[] = [];
      for (const product of liveProducts) {
        const prev = prevById.get(product.id);
        if (!prev) continue;
        product.priceEur = Math.max(1, Math.round(prev.priceEur));
        product.priceHtEur =
          typeof prev.priceHtEur === 'number'
            ? prev.priceHtEur
            : computePriceHtFromTtc(product.priceEur, product.vatRatePercent);
        delete product.originalPriceEur;
        restoredCount += 1;
        restoredProducts.push(product);
      }

      await persistStoreState();
      await writePricingHistory(PRICING_HISTORY_FILE, history);

      let supabaseSyncedCount = 0;
      for (const product of restoredProducts) {
        const syncRes = await pushProductToSupabase(product);
        if (syncRes.ok) supabaseSyncedCount += 1;
      }

      const nextLatest = history[0] || null;
      res.json({
        rolledBack: true,
        restoredRevisionId: latest.id,
        restoredVariationPercent: latest.variationPercent,
        restoredCount,
        supabaseSyncedCount,
        products: liveProducts,
        hasRollback: history.length > 0,
        latest: nextLatest
          ? {
              id: nextLatest.id,
              appliedAt: nextLatest.appliedAt,
              appliedBy: nextLatest.appliedBy,
              variationPercent: nextLatest.variationPercent,
              productCount: nextLatest.previousPrices.length,
            }
          : null,
      });
    }
  );

  app.post(
    '/api/admin/products/bulk-delete',
    requireAdmin,
    requirePermission('editCatalog'),
    async (req: Request, res: Response) => {
      const body = (req.body || {}) as { productIds?: unknown };
      const rawIds = Array.isArray(body.productIds) ? body.productIds : [];
      const idsToDelete = Array.from(
        new Set(rawIds.map((v) => String(v || '').trim()).filter(Boolean))
      );
      if (idsToDelete.length === 0) {
        res.status(400).json({ error: 'Aucun produit sélectionné à supprimer.' });
        return;
      }

      const idSet = new Set(idsToDelete);
      const beforeCount = liveProducts.length;
      liveProducts = liveProducts.filter((p) => !idSet.has(p.id));
      const deletedCount = beforeCount - liveProducts.length;

      deletedProductIds = Array.from(new Set([...deletedProductIds, ...idsToDelete]));

      await persistStoreState();
      const supabaseDeleted = await deleteProductsInSupabase(idsToDelete);
      res.json({
        deletedCount,
        supabaseSynced: supabaseDeleted,
        products: liveProducts,
      });
    }
  );

  app.post(
    '/api/admin/products/bulk-update',
    requireAdmin,
    requirePermission('editCatalog'),
    async (req: Request, res: Response) => {
      const body = (req.body || {}) as {
        productIds?: unknown;
        patch?: {
          isReserveCatalog?: unknown;
          isFlagship?: unknown;
        };
        enforceLimit?: {
          maxVisibleTotal?: unknown;
          maxFlagship?: unknown;
        };
      };

      const changedProducts: Product[] = [];

      if (body.enforceLimit && typeof body.enforceLimit === 'object') {
        const nextMaxVisible = Math.max(
          5,
          Math.min(500, Math.round(Number(body.enforceLimit.maxVisibleTotal) || 60))
        );
        const nextMaxFlagship = Math.max(
          5,
          Math.min(
            20,
            Math.round(
              Number(body.enforceLimit.maxFlagship) ||
                liveSettings.catalogDisplay?.maxFlagship ||
                12
            )
          )
        );
        liveSettings = mergeServerSettings(liveSettings, {
          catalogDisplay: {
            maxVisibleTotal: nextMaxVisible,
            maxFlagship: nextMaxFlagship,
          },
        });

        const scoreItem = (p: Product): number => {
          let score = 0;
          if (p.inStock && (p.stockCount ?? 0) > 0) score += 35;
          const mediaSet = new Set<string>(
            [p.image, ...(Array.isArray(p.gallery) ? p.gallery : [])].filter(Boolean)
          );
          score += Math.min(6, mediaSet.size) * 8;
          if (p.videoUrl) score += 8;
          if ((p.description?.fr || '').trim().length >= 120) score += 10;
          if (p.originalPriceEur && p.originalPriceEur > p.priceEur) score += 12;
          if (p.category !== 'accessories') score += 8;
          if (p.isFlagship) score += 18;
          if (!p.isReserveCatalog) score += 10;
          return score;
        };

        const ranked = liveProducts
          .map((p) => ({ p, score: scoreItem(p) }))
          .sort((a, b) => b.score - a.score);
        const parentCats: Product['category'][] = [
          'ebikes',
          'quadricycles',
          'electric_scooters',
          'scooters',
          'evolutive',
          'accessories',
        ];
        const visibleIds = new Set<string>();
        const floor = nextMaxVisible >= parentCats.length * 4 ? 4 : 1;
        for (let r = 0; r < floor; r += 1) {
          for (const cat of parentCats) {
            if (visibleIds.size >= nextMaxVisible) break;
            const pick = ranked.find(
              (entry) => entry.p.category === cat && !visibleIds.has(entry.p.id)
            );
            if (pick) visibleIds.add(pick.p.id);
          }
        }
        for (const entry of ranked) {
          if (visibleIds.size >= nextMaxVisible) break;
          visibleIds.add(entry.p.id);
        }

        for (const product of liveProducts) {
          const nextReserve = !visibleIds.has(product.id);
          if (Boolean(product.isReserveCatalog) !== nextReserve) {
            product.isReserveCatalog = nextReserve;
            if (!nextReserve && (product.stockCount ?? 0) === 0 && product.inStock) {
              product.stockCount = Math.max(1, Math.min(5, product.reserveStockCount || 3));
            }
            changedProducts.push(product);
          }
        }

        await persistStoreState();
        await pushSettingsToSupabase(liveSettings);
        const syncResults = await Promise.all(
          changedProducts.map((p) => pushProductToSupabase(p))
        );
        res.json({
          updatedCount: changedProducts.length,
          visibleCount: visibleIds.size,
          reserveCount: Math.max(0, liveProducts.length - visibleIds.size),
          catalogDisplay: liveSettings.catalogDisplay,
          supabaseSynced: syncResults.every((r) => !r.error),
          products: liveProducts,
          settings: liveSettings,
        });
        return;
      }

      const rawIds = Array.isArray(body.productIds) ? body.productIds : [];
      const idsToUpdate = Array.from(
        new Set(rawIds.map((v) => String(v || '').trim()).filter(Boolean))
      );
      if (idsToUpdate.length === 0) {
        res.status(400).json({ error: 'Aucun produit sélectionné.' });
        return;
      }
      const patch = body.patch || {};
      const hasReserve = typeof patch.isReserveCatalog === 'boolean';
      const hasFlagship = typeof patch.isFlagship === 'boolean';
      if (!hasReserve && !hasFlagship) {
        res.status(400).json({ error: 'Aucune modification demandée.' });
        return;
      }

      const idSet = new Set(idsToUpdate);
      for (const product of liveProducts) {
        if (!idSet.has(product.id)) continue;
        let touched = false;
        if (hasReserve && Boolean(product.isReserveCatalog) !== patch.isReserveCatalog) {
          product.isReserveCatalog = Boolean(patch.isReserveCatalog);
          if (!product.isReserveCatalog && (product.stockCount ?? 0) === 0 && product.inStock) {
            product.stockCount = Math.max(1, Math.min(5, product.reserveStockCount || 3));
          }
          touched = true;
        }
        if (hasFlagship && Boolean(product.isFlagship) !== patch.isFlagship) {
          product.isFlagship = Boolean(patch.isFlagship);
          touched = true;
        }
        if (touched) changedProducts.push(product);
      }

      await persistStoreState();
      const syncResults = await Promise.all(
        changedProducts.map((p) => pushProductToSupabase(p))
      );
      res.json({
        updatedCount: changedProducts.length,
        supabaseSynced: syncResults.every((r) => !r.error),
        products: liveProducts,
      });
    }
  );

  app.post(
    '/api/admin/products/cleanup-images',
    requireAdmin,
    requirePermission('editCatalog'),
    async (req: Request, res: Response) => {
      const body = (req.body || {}) as {
        items?: Array<{ productId?: unknown; removeUrls?: unknown }>;
      };
      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        res.status(400).json({ error: 'Aucune image sélectionnée.' });
        return;
      }

      let updatedProductsCount = 0;
      let removedImagesCount = 0;

      for (const entry of items) {
        const productId = String(entry?.productId || '').trim();
        const removeList = Array.isArray(entry?.removeUrls)
          ? entry.removeUrls.map((u) => String(u || '').trim()).filter(Boolean)
          : [];
        if (!productId || removeList.length === 0) continue;

        const product = liveProducts.find((p) => p.id === productId);
        if (!product) continue;

        const removeSet = new Set(removeList);
        const existingGallery = Array.isArray(product.gallery)
          ? product.gallery
          : product.image
          ? [product.image]
          : [];

        const nextGallery = existingGallery.filter((url) => !removeSet.has(url));
        const mainWasRemoved = removeSet.has(product.image);
        const nextMainImage = mainWasRemoved
          ? nextGallery[0] || ''
          : product.image;

        const normalizedGallery =
          nextGallery.length > 0
            ? nextGallery
            : nextMainImage
            ? [nextMainImage]
            : [];

        const prevAllCount = new Set(
          [product.image, ...existingGallery].filter(Boolean)
        ).size;
        const nextAllCount = new Set(
          [nextMainImage, ...normalizedGallery].filter(Boolean)
        ).size;

        product.image = nextMainImage;
        product.gallery = normalizedGallery;
        removedImagesCount += Math.max(0, prevAllCount - nextAllCount);
        updatedProductsCount += 1;

        await updateProductImagesInSupabase(
          product.id,
          product.image,
          product.gallery
        );
      }

      if (updatedProductsCount > 0) {
        await persistStoreState();
      }

      res.json({
        updatedProductsCount,
        removedImagesCount,
        products: liveProducts,
      });
    }
  );

  app.delete(
    '/api/admin/products/:id',
    requireAdmin,
    requirePermission('editCatalog'),
    async (req: Request, res: Response) => {
      const { id } = req.params;
      const idx = liveProducts.findIndex((p) => p.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Product not found' });
        return;
      }
      liveProducts.splice(idx, 1);
      deletedProductIds = Array.from(new Set([...deletedProductIds, id]));
      await persistStoreState();
      const syncRes = await deleteProductInSupabase(id);
      if (syncRes.error) {
        res.status(502).json({
          error: `Échec de la suppression Supabase du produit : ${syncRes.error}`,
        });
        return;
      }
      res.json({ products: liveProducts, supabaseSynced: syncRes.ok });
    }
  );

  // XP AKONTCHE Native Product Analyzer (Gemini Multimodal + Deterministic Local Fallback)
  app.post(
    '/api/admin/xp-akontche/analyze',
    requireAdmin,
    requirePermission('manageXpAkontche'),
    async (req: Request, res: Response) => {
      const {
        imageDataUrl,
        imageUrl,
        description,
        nameHint,
        priceHintEur,
        categoryHint,
      } = (req.body || {}) as {
        imageDataUrl?: string;
        imageUrl?: string;
        description?: string;
        nameHint?: string;
        priceHintEur?: number;
        categoryHint?: ProductCategory;
      };

      const validCategories = new Set([
        'ebikes',
        'quadricycles',
        'scooters',
        'electric_scooters',
        'evolutive',
        'accessories',
      ]);

      const buildSmartFallbackAnalysis = () => {
        const corpus = `${nameHint || ''} ${description || ''} ${imageUrl || ''}`.toLowerCase();
        let cat: ProductCategory =
          categoryHint && validCategories.has(categoryHint)
            ? categoryHint
            : 'ebikes';
        if (!categoryHint) {
          if (corpus.includes('quad') || corpus.includes('l6e') || corpus.includes('voiture')) {
            cat = 'quadricycles';
          } else if (
            corpus.includes('scooter électrique') ||
            corpus.includes('scooter electrique') ||
            corpus.includes('moto électrique') ||
            corpus.includes('moto electrique') ||
            corpus.includes('50cc') ||
            corpus.includes('125cc') ||
            corpus.includes('l1e') ||
            corpus.includes('l3e')
          ) {
            cat = 'electric_scooters';
          } else if (corpus.includes('trottinette') || corpus.includes('scooter') || corpus.includes('aero') || corpus.includes('trail')) {
            cat = 'scooters';
          } else if (corpus.includes('evolutif') || corpus.includes('évolutif') || corpus.includes('6-en-1') || corpus.includes('4-en-1') || corpus.includes('trike') || corpus.includes('kiddy')) {
            cat = 'evolutive';
          } else if (corpus.includes('casque') || corpus.includes('lock') || corpus.includes('wallbox') || corpus.includes('batterie') || corpus.includes('acc_')) {
            cat = 'accessories';
          }
        }

        const baseName =
          (nameHint || '').trim() ||
          (cat === 'quadricycles'
            ? 'Quadricycle Électrique L6e Urbain'
            : cat === 'electric_scooters'
            ? 'Scooter Électrique Urbain L1e / L3e'
            : cat === 'scooters'
            ? 'Trottinette Électrique Urbaine Pro'
            : cat === 'evolutive'
            ? 'Engin Évolutif Modulable Sans Outil'
            : cat === 'accessories'
            ? 'Équipement Sécurité & Recharge Mobilité'
            : 'Vélo Électrique Urbain Performance');

        const basePrice =
          priceHintEur && priceHintEur > 0
            ? Math.round(priceHintEur * 0.74)
            : cat === 'quadricycles'
            ? 6890
            : cat === 'electric_scooters'
            ? 2490
            : cat === 'ebikes'
            ? 1790
            : cat === 'scooters'
            ? 640
            : cat === 'evolutive'
            ? 149
            : 89;

        const baseWeight =
          cat === 'quadricycles'
            ? 425
            : cat === 'electric_scooters'
            ? 85
            : cat === 'ebikes'
            ? 21.5
            : cat === 'scooters'
            ? 17.5
            : cat === 'evolutive'
            ? 5.2
            : 1.8;

        return {
          name: { fr: baseName, de: baseName, en: baseName },
          subtitle: {
            fr: `Modèle ${cat.toUpperCase()} préparé et certifié CE · Expédition rapide`,
            de: `CE-zertifiziertes ${cat.toUpperCase()}-Modell · Schneller Versand`,
            en: `CE certified ${cat.toUpperCase()} model · Fast insured dispatch`,
          },
          description: {
            fr:
              (description || '').trim() ||
              `${baseName} sélectionné et contrôlé dans notre atelier de Sélestat pour une fiabilité optimale au quotidien avec garantie constructeur.`,
            de:
              (description || '').trim() ||
              `${baseName} – geprüft in unserer Fachwerkstatt mit 2 Jahren Garantie.`,
            en:
              (description || '').trim() ||
              `${baseName} workshop-inspected and certified for daily reliability with 2-year warranty.`,
          },
          category: cat,
          priceEur: basePrice,
          weightKg: baseWeight,
          compatibiliteTags:
            cat === 'accessories'
              ? ['Urban Glide S7', 'Aero S3 Pro', 'Trail GT 1000']
              : [],
          homologation: {
            fr:
              cat === 'quadricycles'
                ? 'CE L6e-BP · Sans permis'
                : cat === 'electric_scooters'
                ? 'CE L1e / L3e · Équiv. 50cc / 125cc'
                : cat === 'scooters'
                ? 'CE EN 17128 · EDPM 25 km/h'
                : cat === 'evolutive'
                ? 'CE EN 71 · Sécurité Enfant'
                : 'CE EN 15194 · VAE 25 km/h',
            de: 'CE Zertifiziert EU',
            en: 'EU CE Certified',
          },
          highlights: {
            range: {
              fr: cat === 'quadricycles' ? '150 km' : cat === 'electric_scooters' ? '95 km' : cat === 'evolutive' ? '1 à 8 ans' : '85 km',
              de: cat === 'quadricycles' ? '150 km' : cat === 'electric_scooters' ? '95 km' : '85 km',
              en: cat === 'quadricycles' ? '150 km' : cat === 'electric_scooters' ? '95 km' : '85 km',
            },
            maxSpeed: {
              fr: cat === 'quadricycles' || cat === 'electric_scooters' ? '45 km/h' : cat === 'evolutive' ? 'Sans outil' : '25 km/h',
              de: cat === 'quadricycles' || cat === 'electric_scooters' ? '45 km/h' : '25 km/h',
              en: cat === 'quadricycles' || cat === 'electric_scooters' ? '45 km/h' : '25 km/h',
            },
            power: {
              fr: cat === 'quadricycles' ? '6 kW' : cat === 'electric_scooters' ? '3 000 W' : cat === 'scooters' ? '500 W' : cat === 'evolutive' ? '50 kg max' : '250 W',
              de: cat === 'electric_scooters' ? '3 000 W' : '250 W',
              en: cat === 'electric_scooters' ? '3,000 W' : '250 W',
            },
            weight: { fr: `${baseWeight} kg`, de: `${baseWeight} kg`, en: `${baseWeight} kg` },
            chargingTime: { fr: '4h00', de: '4,0 Std.', en: '4.0h' },
          },
          specs: [
            {
              label: { fr: 'Homologation & Contrôle', de: 'Zulassung', en: 'Certification' },
              value: { fr: 'Contrôle atelier France · Normes CE', de: 'Werkstattgeprüft · CE', en: 'France workshop QC · CE' },
            },
          ],
          colorLabelFr: 'Noir Graphite',
          colorHex: '#1E293B',
          batteryLabelFr: cat === 'evolutive' ? 'Pack Modulaire Sans Outil' : 'Batterie Lithium Haute Densité',
          analysisMode: 'smart-local',
        };
      };

      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];

      // 1. Attach uploaded base64 image or local asset safely
      if (typeof imageDataUrl === 'string' && imageDataUrl.startsWith('data:image/')) {
        const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match) {
          parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
        }
      } else if (typeof imageUrl === 'string' && imageUrl.startsWith('/uploads/')) {
        const requestedFile = path.basename(imageUrl);
        const resolvedPath = path.resolve(UPLOADS_DIR, requestedFile);
        if (resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
          try {
            const bytes = await fs.readFile(resolvedPath);
            const ext = path.extname(requestedFile).toLowerCase();
            const mime =
              ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : ext === '.gif' ? 'image/gif' : 'image/jpeg';
            parts.push({ inlineData: { mimeType: mime, data: bytes.toString('base64') } });
          } catch {
            // Continue with text context
          }
        }
      } else if (typeof imageUrl === 'string' && imageUrl.startsWith('/src/assets/images/')) {
        const assetsBase = path.resolve(__dirname, 'src', 'assets', 'images');
        const requestedFile = path.basename(imageUrl);
        const resolvedPath = path.resolve(assetsBase, requestedFile);
        if (resolvedPath.startsWith(assetsBase + path.sep)) {
          try {
            const bytes = await fs.readFile(resolvedPath);
            parts.push({
              inlineData: {
                mimeType: requestedFile.endsWith('.png') ? 'image/png' : 'image/jpeg',
                data: bytes.toString('base64'),
              },
            });
          } catch {
            // Continue with text context
          }
        }
      }

      if (parts.length === 0 && !description && !nameHint && !imageUrl) {
        res.status(400).json({
          error:
            'Fournissez au moins une photo ou une description pour analyser le produit avec XP AKONTCHE.',
        });
        return;
      }

      const promptText = [
        `Tu es le module expert XP AKONTCHE pour le site e-commerce français ${liveSettings.legal.companyName} (basé à ${liveSettings.legal.hqAddress}, spécialisé en vélos électriques EN 15194, quadricycles légers L6e, trottinettes électriques EN 17128, scooters électriques homologués 50cc/125cc L1e/L3e, engins évolutifs sans outil 4-en-1/6-en-1 et accessoires compatibles).`,
        'Analyse attentivement les informations textuelles (et la photo le cas échéant) afin d’identifier le produit exact ou le modèle équivalent le plus proche et générer une fiche technique complète et réaliste.',
        'Note tarifaire : applique directement la remise catalogue de -26 % sur le prix public conseillé pour fournir un priceEur réaliste en euros TTC. Ne jamais inventer de certificat COC.',
        nameHint ? `Indice nom : ${nameHint}` : '',
        description ? `Description fournie : ${description}` : '',
        priceHintEur ? `Indice prix fourni : ${priceHintEur} EUR` : '',
        categoryHint ? `Catégorie pressentie : ${categoryHint}` : '',
        imageUrl && !imageUrl.startsWith('/src/') && !imageUrl.startsWith('/uploads/')
          ? `URL photo : ${imageUrl}`
          : '',
        'Fournis des textes naturels en français (fr), allemand (de) et anglais (en) avec les clés name, subtitle, description, category (ebikes|quadricycles|scooters|electric_scooters|evolutive|accessories), priceEur, weightKg, homologation, highlights ({range, maxSpeed, power, weight, chargingTime}), specs ([{label, value}]), colorLabelFr, colorHex, batteryLabelFr.',
      ]
        .filter(Boolean)
        .join('\n');

      const geminiParts = [...parts, { text: promptText }];
      const fallbackResult = buildSmartFallbackAnalysis();

      const result = await generateJsonWithFallback<Record<string, unknown>>({
        taskLabel: 'XpAkontcheAnalyze',
        systemInstruction:
          'Réponds uniquement en JSON valide respectant strictement la structure demandée pour une fiche produit e-commerce de mobilité électrique.',
        prompt: promptText,
        geminiParts,
        fallbackData: () => fallbackResult as unknown as Record<string, unknown>,
        timeoutMs: 18000,
        validate: (raw) => {
          if (!raw || typeof raw !== 'object') return null;
          const obj = raw as Record<string, unknown>;
          if (!obj.name || !obj.description) return null;
          return obj;
        },
      });

      if (result.providerUsed === 'fallback') {
        res.json({ result: { ...fallbackResult, providerUsed: 'fallback', modelUsed: result.modelUsed } });
        return;
      }

      const parsed = result.data;
      const rawCat = String(parsed.category || categoryHint || 'ebikes');
      const safeCategory: ProductCategory = validCategories.has(rawCat)
        ? (rawCat as ProductCategory)
        : 'ebikes';

      res.json({
        result: {
          ...parsed,
          category: safeCategory,
          analysisMode: `${result.providerUsed}-ai`,
          providerUsed: result.providerUsed,
          modelUsed: result.modelUsed,
        },
      });
    }
  );

  // Admin Stock Alerts Push Notifications (Stock en Réserve == 0)
  app.get('/api/admin/stock-alerts', requireAdmin, (_req: Request, res: Response) => {
    res.json({ alerts: listStockAlerts() });
  });

  app.patch(
    '/api/admin/stock-alerts/:id/ack',
    requireAdmin,
    async (req: Request, res: Response) => {
      const alerts = await ackStockAlert(req.params.id);
      res.json({ alerts });
    }
  );

  app.post(
    '/api/admin/stock-alerts/ack-all',
    requireAdmin,
    async (_req: Request, res: Response) => {
      const alerts = await ackAllStockAlerts();
      res.json({ alerts });
    }
  );

  // AI Sourcing & International Market Watch (Modular Connector + Algorithmic Preview)
  app.get(
    '/api/admin/sourcing/cache',
    requireAdmin,
    requirePermission('manageXpAkontche'),
    (_req: Request, res: Response) => {
      res.json(getSourcingCache());
    }
  );

  app.patch(
    '/api/admin/sourcing/connector',
    requireAdmin,
    requirePermission('manageXpAkontche'),
    async (req: Request, res: Response) => {
      const patch = (req.body || {}) as Partial<SourcingConnectorConfig>;
      const connectorConfig = await updateSourcingConnectorConfig(patch);
      res.json({ connectorConfig, cache: getSourcingCache() });
    }
  );

  app.post(
    '/api/admin/sourcing/analyze-category',
    requireAdmin,
    requirePermission('manageXpAkontche'),
    async (req: Request, res: Response) => {
      const { category, connectorOverride } = (req.body || {}) as {
        category?: SourcingVehicleCategory | 'all';
        connectorOverride?: Partial<SourcingConnectorConfig>;
      };
      const validCats: SourcingVehicleCategory[] = [
        'quadricycles',
        'ebikes',
        'scooters',
        'electric_scooters',
        'evolutive',
      ];
      const targets: SourcingVehicleCategory[] =
        category === 'all'
          ? validCats
          : category && validCats.includes(category as SourcingVehicleCategory)
          ? [category as SourcingVehicleCategory]
          : [];

      if (targets.length === 0) {
        res.status(400).json({ error: 'Catégorie de sourcing invalide.' });
        return;
      }

      try {
        for (const cat of targets) {
          await analyzeCategorySourcing(
            cat,
            liveProducts,
            liveSettings.legal.companyName,
            connectorOverride
          );
        }
        res.json({ cache: getSourcingCache() });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Erreur lors de l’analyse IA Sourcing.';
        res.status(502).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/sourcing/market-opportunities',
    requireAdmin,
    requirePermission('manageXpAkontche'),
    async (req: Request, res: Response) => {
      const { focusPrompt, connectorOverride } = (req.body || {}) as {
        focusPrompt?: string;
        connectorOverride?: Partial<SourcingConnectorConfig>;
      };
      try {
        const result = await scanMarketOpportunities(
          liveProducts,
          liveSettings.legal.companyName,
          focusPrompt,
          connectorOverride
        );
        res.json({ result, cache: getSourcingCache() });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Erreur lors de la veille marché IA.';
        res.status(502).json({ error: message });
      }
    }
  );

  // Studio Vidéo & Scripts Publicitaires Routes
  app.get(
    '/api/admin/video-flow/projects',
    requireAdmin,
    (_req: Request, res: Response) => {
      res.json({ projects: listVideoFlowProjects() });
    }
  );

  app.post(
    '/api/admin/video-flow/enhance-prompt',
    requireAdmin,
    async (req: Request, res: Response) => {
      const { productId, aspectRatio, durationLabel, tone, customGoal } =
        (req.body || {}) as {
          productId?: string;
          aspectRatio?: '16:9' | '9:16';
          durationLabel?: string;
          tone?: string;
          customGoal?: string;
        };
      try {
        const targetProduct = productId
          ? liveProducts.find((p) => p.id === productId) || null
          : null;
        const result = await generateAdScriptWithGemini({
          companyName: liveSettings.legal.companyName,
          product: targetProduct,
          aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9',
          durationLabel: durationLabel || '15s',
          tone: tone || 'Dynamique, urbain & premium européen',
          customGoal,
        });
        res.json(result);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Impossible de générer le script publicitaire.';
        res.status(400).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/video-flow/projects',
    requireAdmin,
    async (req: Request, res: Response) => {
      try {
        const body = (req.body || {}) as Parameters<
          typeof upsertVideoFlowProject
        >[0];
        const project = await upsertVideoFlowProject(body);
        res.status(201).json({ project, projects: listVideoFlowProjects() });
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Erreur lors de la sauvegarde du projet vidéo.';
        res.status(400).json({ error: message });
      }
    }
  );

  app.post(
    '/api/admin/video-flow/attach',
    requireAdmin,
    async (req: Request, res: Response) => {
      const { projectId, videoUrl, targetType, productId } = (req.body || {}) as {
        projectId?: string;
        videoUrl?: string;
        targetType?: 'hero' | 'product';
        productId?: string;
      };
      const cleanUrl = String(videoUrl || '').trim();
      if (!cleanUrl) {
        res.status(400).json({ error: 'URL vidéo manquante.' });
        return;
      }

      if (targetType === 'hero') {
        liveSettings = {
          ...liveSettings,
          branding: {
            ...liveSettings.branding,
            heroMedia: {
              ...liveSettings.branding.heroMedia,
              mode: 'video',
              videoUrl: cleanUrl,
            },
          },
        };
        await persistStoreState();
        void pushSettingsToSupabase(liveSettings);
        if (projectId) {
          await recordVideoProjectAttachment(projectId, 'Bannière Hero Accueil');
        }
        res.json({
          settings: sanitizePublicSettings(liveSettings),
          projects: listVideoFlowProjects(),
        });
        return;
      }

      if (targetType === 'product' && productId) {
        const idx = liveProducts.findIndex((p) => p.id === productId);
        if (idx === -1) {
          res.status(404).json({ error: 'Produit introuvable.' });
          return;
        }
        const updatedProduct: Product = {
          ...liveProducts[idx],
          videoUrl: cleanUrl,
        };
        liveProducts[idx] = updatedProduct;
        await persistStoreState();
        void pushProductToSupabase(updatedProduct);
        if (projectId) {
          await recordVideoProjectAttachment(
            projectId,
            `Produit · ${updatedProduct.name.fr}`
          );
        }
        res.json({
          products: liveProducts,
          projects: listVideoFlowProjects(),
        });
        return;
      }

      res.status(400).json({ error: 'Cible de rattachement invalide.' });
    }
  );

  app.delete(
    '/api/admin/video-flow/projects/:id',
    requireAdmin,
    async (req: Request, res: Response) => {
      const deleted = await deleteVideoFlowProject(req.params.id);
      if (!deleted) {
        res.status(404).json({ error: 'Projet vidéo introuvable.' });
        return;
      }
      res.json({ deleted: true, projects: listVideoFlowProjects() });
    }
  );

  // Payment Gateway Status
  app.get('/api/payments/status', (_req: Request, res: Response) => {
    const stripeKey =
      liveSettings.payments.stripe.secretKey || process.env.STRIPE_SECRET_KEY;
    const mollieKey =
      liveSettings.payments.mollie.apiKey || process.env.MOLLIE_API_KEY;
    const ppId =
      liveSettings.payments.paypal.clientId || process.env.PAYPAL_CLIENT_ID;
    const ppSecret =
      liveSettings.payments.paypal.clientSecret ||
      process.env.PAYPAL_CLIENT_SECRET;

    res.json({
      stripeConfigured: isConfiguredSecret(stripeKey, ['sk_test_your_', 'MY_']),
      mollieConfigured: isConfiguredSecret(mollieKey, ['test_your_', 'MY_']),
      paypalConfigured:
        isConfiguredSecret(ppId, ['your_paypal_', 'MY_']) &&
        isConfiguredSecret(ppSecret, ['your_paypal_', 'MY_']),
      demoEnabled: liveSettings.payments.demoEnabled,
    });
  });

  // 1. Stripe Checkout Session Endpoint (Cards, Apple Pay, Google Pay)
  app.post('/api/payments/stripe', async (req: Request, res: Response) => {
    const payload = req.body as PaymentRequestPayload;
    const secretKey =
      liveSettings.payments.stripe.secretKey || process.env.STRIPE_SECRET_KEY;
    const stripeReady = isConfiguredSecret(secretKey, ['sk_test_your_', 'MY_']);
    const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;

    if (!payload || !payload.orderNumber || !(payload.amountDueNow > 0)) {
      res.status(400).json({ error: 'Invalid Stripe payment payload' });
      return;
    }

    if (stripeReady && secretKey) {
      try {
        const params = new URLSearchParams();
        params.append('mode', 'payment');
        params.append(
          'success_url',
          `${appUrl}/?order=${encodeURIComponent(payload.orderNumber)}&status=paid`
        );
        params.append(
          'cancel_url',
          `${appUrl}/?order=${encodeURIComponent(
            payload.orderNumber
          )}&status=cancelled`
        );
        params.append('customer_email', payload.customer.email);
        params.append('line_items[0][quantity]', '1');
        params.append(
          'line_items[0][price_data][currency]',
          payload.currency.toLowerCase()
        );
        params.append(
          'line_items[0][price_data][unit_amount]',
          String(Math.round(payload.amountDueNow * 100))
        );
        params.append(
          'line_items[0][price_data][product_data][name]',
          `${liveSettings.legal.companyName} · ${payload.orderNumber}`
        );
        params.append('metadata[orderNumber]', payload.orderNumber);

        const stripeRes = await fetch(
          'https://api.stripe.com/v1/checkout/sessions',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${secretKey}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: params.toString(),
          }
        );

        const stripeData = (await stripeRes.json()) as {
          id?: string;
          url?: string;
          error?: { message?: string };
        };

        if (!stripeRes.ok) {
          res.status(502).json({
            error:
              stripeData.error?.message ||
              'Stripe API rejected the checkout session',
          });
          return;
        }

        res.json({
          mode: 'live',
          provider: 'stripe',
          transactionId: stripeData.id,
          checkoutUrl: stripeData.url ?? null,
          orderNumber: payload.orderNumber,
        });
        return;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Stripe request error';
        res.status(502).json({ error: message });
        return;
      }
    }

    res.json({
      mode: 'sandbox-ready',
      provider: 'stripe',
      transactionId: `cs_test_stripe_${Date.now()}`,
      checkoutUrl: null,
      orderNumber: payload.orderNumber,
      amountDueNow: payload.amountDueNow,
      currency: payload.currency,
    });
  });

  // 2. Mollie Endpoint (Cards, Klarna, SOFORT, Giropay, Apple Pay)
  app.post('/api/payments/mollie', async (req: Request, res: Response) => {
    const payload = req.body as PaymentRequestPayload;
    const apiKey =
      liveSettings.payments.mollie.apiKey || process.env.MOLLIE_API_KEY;
    const mollieReady = isConfiguredSecret(apiKey, ['test_your_', 'MY_']);
    const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;

    if (!payload || !payload.orderNumber || !(payload.amountDueNow > 0)) {
      res.status(400).json({ error: 'Invalid payment payload' });
      return;
    }

    if (mollieReady && apiKey) {
      try {
        const mollieResponse = await fetch('https://api.mollie.com/v2/payments', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: {
              currency: payload.currency,
              value: formatAmountString(payload.amountDueNow),
            },
            description: `${liveSettings.legal.companyName} · ${payload.orderNumber} (${
              payload.paymentPlan === 'deposit30'
                ? 'Acompte'
                : 'Paiement intégral'
            })`,
            method: payload.mollieMethod || 'creditcard',
            redirectUrl: `${appUrl}/?order=${encodeURIComponent(
              payload.orderNumber
            )}&status=paid`,
            metadata: {
              orderNumber: payload.orderNumber,
              paymentPlan: payload.paymentPlan,
              vatRate: payload.vatRate,
              deliveryMode: payload.deliveryMode,
              balanceOnDelivery: payload.balanceOnDelivery,
            },
          }),
        });

        const data = (await mollieResponse.json()) as {
          id?: string;
          _links?: { checkout?: { href?: string } };
          detail?: string;
        };

        if (!mollieResponse.ok) {
          res.status(502).json({
            error: data.detail || 'Mollie API rejected the payment request',
          });
          return;
        }

        res.json({
          mode: 'live',
          provider: 'mollie',
          method: payload.mollieMethod || 'creditcard',
          transactionId: data.id,
          checkoutUrl: data._links?.checkout?.href ?? null,
          orderNumber: payload.orderNumber,
        });
        return;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Mollie request error';
        res.status(502).json({ error: message });
        return;
      }
    }

    res.json({
      mode: 'sandbox-ready',
      provider: 'mollie',
      method: payload.mollieMethod || 'creditcard',
      transactionId: `tr_mollie_${Date.now()}`,
      checkoutUrl: null,
      orderNumber: payload.orderNumber,
      amountDueNow: payload.amountDueNow,
      currency: payload.currency,
    });
  });

  // 3. PayPal Business Endpoint
  app.post('/api/payments/paypal', async (req: Request, res: Response) => {
    const payload = req.body as PaymentRequestPayload;
    const clientId =
      liveSettings.payments.paypal.clientId || process.env.PAYPAL_CLIENT_ID;
    const clientSecret =
      liveSettings.payments.paypal.clientSecret ||
      process.env.PAYPAL_CLIENT_SECRET;
    const paypalMode =
      liveSettings.payments.paypal.mode === 'live' ||
      process.env.PAYPAL_MODE === 'live'
        ? 'live'
        : 'sandbox';
    const paypalBaseUrl =
      paypalMode === 'live'
        ? 'https://api-m.paypal.com'
        : 'https://api-m.sandbox.paypal.com';

    const paypalReady =
      isConfiguredSecret(clientId, ['your_paypal_', 'MY_']) &&
      isConfiguredSecret(clientSecret, ['your_paypal_', 'MY_']);

    if (!payload || !payload.orderNumber || !(payload.amountDueNow > 0)) {
      res.status(400).json({ error: 'Invalid PayPal payload' });
      return;
    }

    if (paypalReady && clientId && clientSecret) {
      try {
        const auth = Buffer.from(`${clientId}:${clientSecret}`).toString(
          'base64'
        );
        const tokenRes = await fetch(`${paypalBaseUrl}/v1/oauth2/token`, {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: 'grant_type=client_credentials',
        });

        const tokenData = (await tokenRes.json()) as { access_token?: string };
        if (!tokenRes.ok || !tokenData.access_token) {
          res.status(502).json({ error: 'PayPal authentication failed' });
          return;
        }

        const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;
        const orderRes = await fetch(`${paypalBaseUrl}/v2/checkout/orders`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            intent: 'CAPTURE',
            purchase_units: [
              {
                reference_id: payload.orderNumber,
                description: `${liveSettings.legal.companyName} · ${payload.orderNumber}`,
                amount: {
                  currency_code: payload.currency,
                  value: formatAmountString(payload.amountDueNow),
                },
              },
            ],
            application_context: {
              return_url: `${appUrl}/?order=${encodeURIComponent(
                payload.orderNumber
              )}&status=paid`,
              cancel_url: `${appUrl}/?order=${encodeURIComponent(
                payload.orderNumber
              )}&status=cancelled`,
            },
          }),
        });

        const orderData = (await orderRes.json()) as {
          id?: string;
          links?: { rel: string; href: string }[];
          message?: string;
        };

        if (!orderRes.ok) {
          res
            .status(502)
            .json({ error: orderData.message || 'PayPal order error' });
          return;
        }

        const approveLink =
          orderData.links?.find((l) => l.rel === 'approve')?.href ?? null;
        res.json({
          mode: 'live',
          provider: 'paypal',
          transactionId: orderData.id,
          checkoutUrl: approveLink,
          orderNumber: payload.orderNumber,
        });
        return;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'PayPal request error';
        res.status(502).json({ error: message });
        return;
      }
    }

    res.json({
      mode: 'sandbox-ready',
      provider: 'paypal',
      transactionId: `PP_BIZ_${Date.now()}`,
      checkoutUrl: null,
      orderNumber: payload.orderNumber,
      amountDueNow: payload.amountDueNow,
      currency: payload.currency,
    });
  });

  // 4. Built-in Free Demo / Test Payment Mode
  app.post('/api/payments/demo', (req: Request, res: Response) => {
    const payload = req.body as PaymentRequestPayload;
    if (!payload || !payload.orderNumber || !(payload.amountDueNow > 0)) {
      res.status(400).json({ error: 'Invalid demo payment payload' });
      return;
    }
    res.json({
      mode: 'demo',
      provider: 'demo',
      transactionId: `DEMO_TEST_${Date.now()}`,
      checkoutUrl: null,
      orderNumber: payload.orderNumber,
      amountDueNow: payload.amountDueNow,
      currency: payload.currency,
    });
  });

  // Modular Multi-Gateway Payment Hub Routes (PayGate.to, Direct Crypto, Bank Transfer, Reconciliation, Refunds)
  app.use('/api/admin/payments', requireAdmin, requirePermission('managePayments'));
  mountPaymentHubRoutes({
    app,
    requireAdmin,
    getLiveOrders: () => liveOrders,
    getLiveProducts: () => liveProducts,
    getLiveSettings: () => liveSettings,
    persistStoreState,
    onPaymentCreatedItems: async (orderNumber, items) => {
      await applyOrderInventoryReplenishment({
        orderNumber,
        items,
        liveProducts,
        liveSettings,
        onExternalNotification: addExternalPaymentNotification,
      });
      await processIdempotentErpEvent({
        idempotencyKey: `order-paid:${orderNumber}`,
        eventType: 'payment_confirmed',
        provider: 'payment-hub',
        orderNumber,
        items,
        liveProducts,
        liveSettings,
        onThresholdAlert: async (alert) => {
          await addExternalPaymentNotification({
            level: alert.severity === 'critical' ? 'error' : 'warning',
            title: `Seuil Stock ERP · ${alert.sku}`,
            message: alert.message,
            orderNumber,
          });
        },
      }).catch(() => undefined);
      await persistStoreState();
    },
    port: PORT,
  });

  // ERP, EU VAT/OSS, Battery Passport (EU 2023/1542), Garage & Google Merchant Center XML Feed
  mountErpAndComplianceRoutes({
    app,
    requireAdmin,
    getLiveProducts: () => liveProducts,
    getLiveSettings: () => liveSettings,
    port: PORT,
  });

  // Return clean JSON 404 for unknown /api/* routes instead of falling through to SPA HTML
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Route API introuvable.' });
  });

  if (!IS_VERCEL_RUNTIME) {
    if (process.env.NODE_ENV !== 'production') {
      const { createServer: createViteServer } = await import('vite');
      const enableHmr =
        process.env.DISABLE_HMR !== 'true' && process.env.ENABLE_HMR === 'true';
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: enableHmr,
          ws: enableHmr ? undefined : false,
        },
        appType: 'spa',
      });
      if (!enableHmr) {
        app.get('/@vite/client', async (_req: Request, res: Response, next) => {
          try {
            const result = await vite.transformRequest('/@vite/client');
            if (!result?.code) {
              next();
              return;
            }
            const patched = result.code
              .replace(
                /transport\.connect\(createHMRHandler\(handleMessage\)\);?/,
                '/* HMR disabled: WebSocket auto-connect skipped */'
              )
              .replace(
                /else throw new SendBeforeConnectError\(["']send was called before connect["']\);?/g,
                'else return;'
              )
              .replace(
                /else throw new SendBeforeConnectError\(["']invoke was called before connect["']\);?/g,
                'else return undefined;'
              );
            res
              .status(200)
              .setHeader('Content-Type', 'application/javascript; charset=utf-8')
              .setHeader('Cache-Control', 'no-cache')
              .send(patched);
          } catch {
            next();
          }
        });
      }
      app.use(vite.middlewares);
    } else {
      const distDir = path.resolve(__dirname, 'dist');
      const productAssetsDir = path.resolve(__dirname, 'src', 'assets', 'images');
      app.use(
        '/src/assets/images',
        express.static(productAssetsDir, {
          maxAge: '30d',
          setHeaders: (res) => {
            res.setHeader('X-Content-Type-Options', 'nosniff');
          },
        })
      );
      app.use(
        '/assets',
        express.static(path.join(distDir, 'assets'), {
          maxAge: '365d',
          immutable: true,
        })
      );
      app.use(express.static(distDir, { maxAge: '1h' }));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  return app;
}

if (!IS_VERCEL_RUNTIME) {
  void createApp().then((app) => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(
        `${liveSettings.legal.companyName} server listening on http://localhost:${PORT}`
      );
    });
  });
}
