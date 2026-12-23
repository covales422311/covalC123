import { supabase } from '../lib/supabase';
import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import { PRODUCTS } from '../data/products';
import type {
  CustomerReview,
  OrderRecord,
  Product,
  StoreSettings,
} from '../types/store';
import { safeParseJson } from './localAdminFallback';
import { normalizeHomeLayoutSettings } from '../utils/homeLayout';
import { parseSpecsJsonSafe } from '../utils/csvCatalogImport';

const LEGACY_SETTINGS_LS_KEY = 'coval_store_settings_v3';
const LEGACY_SETTINGS_LOCAL_DIRTY_KEY = 'coval_store_settings_local_v3';
const LEGACY_PRODUCTS_LS_KEY = 'coval_products_v3';
const LEGACY_PRODUCTS_LOCAL_DIRTY_KEY = 'coval_products_local_v3';
const ORDERS_LS_KEY = 'coval_orders_v2';

export const STORE_REFRESH_EVENT = 'coval:store-refresh';

export type StoreRefreshReason =
  | 'catalog_import'
  | 'product_update'
  | 'product_delete'
  | 'reclassify'
  | 'cleanup'
  | 'bulk_pricing'
  | 'settings_update'
  | 'campaigns_update'
  | 'manual';

export interface StoreRefreshDetail {
  reason: StoreRefreshReason;
  timestamp: number;
  products?: Product[];
}

export function emitStoreRefresh(
  reason: StoreRefreshReason,
  products?: Product[]
): void {
  if (typeof window === 'undefined') return;
  try {
    const detail: StoreRefreshDetail = {
      reason,
      timestamp: Date.now(),
      products,
    };
    window.dispatchEvent(new CustomEvent<StoreRefreshDetail>(STORE_REFRESH_EVENT, { detail }));
  } catch {
    // Ignore environments without CustomEvent support
  }
}

export function subscribeStoreRefresh(
  listener: (detail: StoreRefreshDetail) => void
): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const handler = (event: Event) => {
    const custom = event as CustomEvent<StoreRefreshDetail>;
    if (custom?.detail) {
      listener(custom.detail);
    } else {
      listener({ reason: 'manual', timestamp: Date.now() });
    }
  };
  window.addEventListener(STORE_REFRESH_EVENT, handler);
  return () => window.removeEventListener(STORE_REFRESH_EVENT, handler);
}

export function clearLegacyStoreLocalCache(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LEGACY_SETTINGS_LS_KEY);
    window.localStorage.removeItem(LEGACY_SETTINGS_LOCAL_DIRTY_KEY);
    window.localStorage.removeItem(LEGACY_PRODUCTS_LS_KEY);
    window.localStorage.removeItem(LEGACY_PRODUCTS_LOCAL_DIRTY_KEY);
  } catch {
    // Ignore private mode / storage errors
  }
}

function readLocalJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/private mode errors
  }
}

function withDefaultSuppliers(products: Product[]): Product[] {
  return products.map((p) => {
    if (p.supplierId) return p;
    const supplierId =
      p.category === 'quadricycles'
        ? 'sup-rhone-l6e'
        : p.category === 'accessories'
        ? 'sup-powercell-eu'
        : 'sup-lyon-vae';
    return { ...p, supplierId };
  });
}

export function mergeSettings(
  partial: Partial<StoreSettings> | null | undefined
): StoreSettings {
  if (!partial) return structuredClone(DEFAULT_STORE_SETTINGS);

  const rawHeight = Number(partial.branding?.logoHeightPx);
  const clampedLogoHeight =
    Number.isFinite(rawHeight) && rawHeight > 0
      ? Math.min(96, Math.max(24, Math.round(rawHeight)))
      : DEFAULT_STORE_SETTINGS.branding.logoHeightPx;

  const incomingHero = partial.branding?.heroMedia;
  const defaultHero = DEFAULT_STORE_SETTINGS.branding.heroMedia;
  const rawAutoplay = Number(incomingHero?.autoplaySeconds);

  return {
    legal: {
      ...DEFAULT_STORE_SETTINGS.legal,
      ...(partial.legal || {}),
      socialLinks: {
        ...DEFAULT_STORE_SETTINGS.legal.socialLinks,
        ...(partial.legal?.socialLinks || {}),
      },
      adminEmails: Array.isArray(partial.legal?.adminEmails)
        ? partial.legal.adminEmails
            .map((e) => String(e).trim().toLowerCase())
            .filter(Boolean)
        : DEFAULT_STORE_SETTINGS.legal.adminEmails || [],
      legalTexts: {
        ...DEFAULT_STORE_SETTINGS.legal.legalTexts,
        ...(partial.legal?.legalTexts || {}),
      },
    },
    branding: {
      ...DEFAULT_STORE_SETTINGS.branding,
      ...(partial.branding || {}),
      logoHeightPx: clampedLogoHeight,
      heroMedia: {
        mode:
          incomingHero?.mode === 'video' ? 'video' : defaultHero.mode,
        autoplaySeconds:
          Number.isFinite(rawAutoplay) && rawAutoplay >= 2
            ? Math.min(30, Math.round(rawAutoplay))
            : defaultHero.autoplaySeconds,
        videoUrl:
          typeof incomingHero?.videoUrl === 'string'
            ? incomingHero.videoUrl
            : defaultHero.videoUrl,
        videoPosterUrl:
          typeof incomingHero?.videoPosterUrl === 'string' &&
          incomingHero.videoPosterUrl.trim()
            ? incomingHero.videoPosterUrl
            : defaultHero.videoPosterUrl,
        slides:
          Array.isArray(incomingHero?.slides) && incomingHero.slides.length > 0
            ? incomingHero.slides
            : structuredClone(defaultHero.slides),
      },
    },
    invoiceTemplate: {
      ...(DEFAULT_STORE_SETTINGS.invoiceTemplate || {
        showLogo: true,
        borderColor: '#003314',
        accentColor: '#C2410C',
        backgroundImageUrl: '',
        watermarkText: 'FACTURE',
        watermarkOpacity: 0.08,
      }),
      ...(partial.invoiceTemplate || {}),
    },
    tracking: {
      ...DEFAULT_STORE_SETTINGS.tracking,
      ...(partial.tracking || {}),
    },
    payments: {
      ...DEFAULT_STORE_SETTINGS.payments,
      ...(partial.payments || {}),
      stripe: {
        ...DEFAULT_STORE_SETTINGS.payments.stripe,
        ...(partial.payments?.stripe || {}),
      },
      mollie: {
        ...DEFAULT_STORE_SETTINGS.payments.mollie,
        ...(partial.payments?.mollie || {}),
      },
      paypal: {
        ...DEFAULT_STORE_SETTINGS.payments.paypal,
        ...(partial.payments?.paypal || {}),
      },
    },
    logistics: {
      ...DEFAULT_STORE_SETTINGS.logistics,
      ...(partial.logistics || {}),
      courierRates: {
        ...DEFAULT_STORE_SETTINGS.logistics.courierRates,
        ...(partial.logistics?.courierRates || {}),
      },
      weightTiers: {
        FR: {
          ...DEFAULT_STORE_SETTINGS.logistics.weightTiers.FR,
          ...(partial.logistics?.weightTiers?.FR || {}),
        },
        DE: {
          ...DEFAULT_STORE_SETTINGS.logistics.weightTiers.DE,
          ...(partial.logistics?.weightTiers?.DE || {}),
        },
        EU: {
          ...DEFAULT_STORE_SETTINGS.logistics.weightTiers.EU,
          ...(partial.logistics?.weightTiers?.EU || {}),
        },
        WORLD: {
          ...DEFAULT_STORE_SETTINGS.logistics.weightTiers.WORLD,
          ...(partial.logistics?.weightTiers?.WORLD || {}),
        },
      },
    },
    suppliers:
      Array.isArray(partial.suppliers) && partial.suppliers.length > 0
        ? partial.suppliers
        : structuredClone(DEFAULT_STORE_SETTINGS.suppliers),
    emailjs: {
      enabled:
        typeof partial.emailjs?.enabled === 'boolean'
          ? partial.emailjs.enabled
          : DEFAULT_STORE_SETTINGS.emailjs.enabled,
      zohoReplyToEmail:
        typeof partial.emailjs?.zohoReplyToEmail === 'string'
          ? partial.emailjs.zohoReplyToEmail
          : DEFAULT_STORE_SETTINGS.emailjs.zohoReplyToEmail,
    },
    homeLayout: normalizeHomeLayoutSettings(partial.homeLayout),
    catalogDisplay: {
      maxFlagship: Math.max(
        5,
        Math.min(20, Math.round(Number(partial.catalogDisplay?.maxFlagship) || 12))
      ),
      maxVisibleTotal: Math.max(
        5,
        Math.min(500, Math.round(Number(partial.catalogDisplay?.maxVisibleTotal) || 60))
      ),
    },
  };
}

// Toutes les écritures sensibles vers Supabase sont exécutées exclusivement côté serveur (/api/...)
// avec SUPABASE_SERVICE_ROLE_KEY. Ces fonctions restent présentes uniquement par rétro-compatibilité API.
export async function syncProductToSupabase(_product: Product): Promise<void> {
  return;
}

export async function syncAllProductsToSupabase(_products: Product[]): Promise<void> {
  return;
}

export async function deleteProductFromSupabase(_productId: string): Promise<void> {
  return;
}

export async function syncOrderStatusToSupabase(
  _orderNumber: string,
  _patch: {
    paymentStatus?: OrderRecord['paymentStatus'];
    fulfillmentStatus?: OrderRecord['fulfillmentStatus'];
  }
): Promise<void> {
  return;
}

function mapSupabaseSettingsRow(row: Record<string, unknown>): StoreSettings {
  const rawInvoiceTpl = row.invoice_template || row.invoiceTemplate;
  const rawHomeLayout =
    (row.home_layout &&
    typeof row.home_layout === 'object' &&
    Array.isArray((row.home_layout as { sections?: unknown[] }).sections)
      ? row.home_layout
      : null) ||
    row.homeLayout ||
    (row.branding && typeof row.branding === 'object'
      ? (row.branding as Record<string, unknown>).homeLayout
      : undefined);

  return mergeSettings({
    legal: (row.legal as StoreSettings['legal']) || undefined,
    branding: (row.branding as StoreSettings['branding']) || undefined,
    invoiceTemplate:
      rawInvoiceTpl && typeof rawInvoiceTpl === 'object'
        ? (rawInvoiceTpl as StoreSettings['invoiceTemplate'])
        : undefined,
    tracking: (row.tracking as StoreSettings['tracking']) || undefined,
    payments: (row.payments as StoreSettings['payments']) || undefined,
    logistics: (row.logistics as StoreSettings['logistics']) || undefined,
    suppliers: Array.isArray(row.suppliers)
      ? (row.suppliers as StoreSettings['suppliers'])
      : undefined,
    emailjs: (row.emailjs as StoreSettings['emailjs']) || undefined,
    homeLayout:
      rawHomeLayout && typeof rawHomeLayout === 'object'
        ? (rawHomeLayout as StoreSettings['homeLayout'])
        : undefined,
  });
}

export async function fetchStoreSettings(): Promise<StoreSettings> {
  clearLegacyStoreLocalCache();

  // Lecture publique (SELECT uniquement) depuis Supabase
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('store_settings')
        .select('*')
        .eq('id', 'default')
        .maybeSingle();
      if (!error && data) {
        return mapSupabaseSettingsRow(data as Record<string, unknown>);
      }
    } catch {
      // Fallback sur /api/settings ci-dessous
    }
  }

  try {
    const res = await fetch('/api/settings', { cache: 'no-store' });
    const parsed = await safeParseJson<{ settings?: StoreSettings }>(res);
    if (parsed.ok && parsed.data?.settings) {
      return mergeSettings(parsed.data.settings);
    }
  } catch {
    // Fallback par défaut
  }

  return mergeSettings(null);
}

export function saveLocalSettingsSnapshot(_settings: StoreSettings): void {
  clearLegacyStoreLocalCache();
}

export async function saveAdminSettings(
  settings: StoreSettings,
  token: string
): Promise<StoreSettings> {
  clearLegacyStoreLocalCache();

  if (!token || token === 'local-admin-session') {
    throw new Error(
      'Session serveur requise pour enregistrer les paramètres dans Supabase.'
    );
  }

  const res = await fetch('/api/admin/settings', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(settings),
  });
  const parsed = await safeParseJson<{
    settings?: StoreSettings;
    error?: string;
  }>(res);
  if (!parsed.ok || !parsed.data?.settings) {
    throw new Error(
      parsed.error ||
        `Impossible d'enregistrer les paramètres (HTTP ${res.status}).`
    );
  }
  return mergeSettings(parsed.data.settings);
}

function normalizeLocalizedField(
  raw: unknown,
  fallback = ''
): { fr: string; de: string; en: string } {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    return { fr: trimmed || fallback, de: trimmed || fallback, en: trimmed || fallback };
  }
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const fr = String(obj.fr || obj.en || obj.de || fallback || '').trim();
    const de = String(obj.de || fr || fallback || '').trim();
    const en = String(obj.en || fr || fallback || '').trim();
    return { fr, de, en };
  }
  return { fr: fallback, de: fallback, en: fallback };
}

function normalizeProductRecord(row: Product): Product {
  return {
    ...row,
    name: normalizeLocalizedField(row.name, row.sku),
    subtitle: normalizeLocalizedField(row.subtitle, ''),
    description: normalizeLocalizedField(row.description, ''),
    specs: parseSpecsJsonSafe(row.specs),
  };
}

function mapSupabaseProductRows(data: Record<string, unknown>[]): Product[] {
  return withDefaultSuppliers(
    data.map((row: Record<string, unknown>) => ({
      id: String(row.id),
      sku: String(row.sku),
      ean: row.ean ? String(row.ean) : undefined,
      brand: row.brand ? String(row.brand) : undefined,
      category: row.category as Product['category'],
      extraCategories: Array.isArray(row.extra_categories)
        ? (row.extra_categories as Product['category'][])
        : undefined,
      subCategory: row.sub_category ? String(row.sub_category) : undefined,
      name: normalizeLocalizedField(row.name, String(row.sku || '')),
      subtitle: normalizeLocalizedField(row.subtitle, ''),
      description: normalizeLocalizedField(row.description, ''),
      priceEur: Number(row.price_eur),
      originalPriceEur:
        typeof row.original_price_eur === 'number'
          ? Number(row.original_price_eur)
          : undefined,
      priceHtEur:
        typeof row.price_ht_eur === 'number'
          ? Number(row.price_ht_eur)
          : undefined,
      vatRatePercent:
        typeof row.vat_rate_percent === 'number'
          ? Number(row.vat_rate_percent)
          : undefined,
      weightKg: Number(row.weight_kg),
      dimensions: row.dimensions ? String(row.dimensions) : undefined,
      image: String(row.image),
      gallery: (row.gallery as string[]) || [String(row.image)],
      videoUrl: row.video_url ? String(row.video_url) : undefined,
      isDropship:
        row.mode_expedition === 'dropshipping' ||
        (typeof row.is_dropship === 'boolean' ? Boolean(row.is_dropship) : false),
      modeExpedition:
        row.mode_expedition === 'dropshipping' || Boolean(row.is_dropship)
          ? 'dropshipping'
          : 'stock_propre',
      emailFabricant: row.email_fabricant
        ? String(row.email_fabricant)
        : undefined,
      isBulky: typeof row.is_bulky === 'boolean' ? Boolean(row.is_bulky) : undefined,
      inStock: Boolean(row.in_stock),
      stockCount: Number(row.stock_count),
      rating: Number(row.rating),
      reviewCount: Number(row.review_count),
      homologation: normalizeLocalizedField(row.homologation, 'CE Certifié'),
      deliveryWindow: normalizeLocalizedField(row.delivery_window, '48–72h'),
      warranty: normalizeLocalizedField(row.warranty, 'Garantie 2 ans'),
      highlights: row.highlights as Product['highlights'],
      colorOptions: (row.color_options as Product['colorOptions']) || [],
      batteryOptions:
        (row.battery_options as Product['batteryOptions']) || [],
      specs: parseSpecsJsonSafe(row.specs),
      reviews: (row.reviews as Product['reviews']) || [],
      supplierId: row.supplier_id ? String(row.supplier_id) : undefined,
    }))
  );
}

export async function fetchCatalogProducts(): Promise<Product[]> {
  clearLegacyStoreLocalCache();

  // Lecture publique (SELECT uniquement) depuis Supabase
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        return mapSupabaseProductRows(data as Record<string, unknown>[]);
      }
    } catch {
      // Fallback sur /api/products ci-dessous
    }
  }

  try {
    const res = await fetch('/api/products', { cache: 'no-store' });
    const parsed = await safeParseJson<{ products: Product[] }>(res);
    if (
      parsed.ok &&
      Array.isArray(parsed.data?.products) &&
      parsed.data.products.length > 0
    ) {
      return withDefaultSuppliers(parsed.data.products.map(normalizeProductRecord));
    }
  } catch {
    // Fallback catalogue de démonstration intégré
  }

  return withDefaultSuppliers(PRODUCTS);
}

export async function persistOrderRecord(order: OrderRecord): Promise<void> {
  const existing = readLocalJson<OrderRecord[]>(ORDERS_LS_KEY) || [];
  writeLocalJson(ORDERS_LS_KEY, [
    order,
    ...existing.filter((o) => o.orderNumber !== order.orderNumber),
  ]);

  // La persistance Supabase (SUPABASE_SERVICE_ROLE_KEY) + webhook Make.com sont exécutés côté serveur via /api/orders
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order),
  });
  if (!res.ok) {
    const parsed = await safeParseJson<{ error?: string }>(res);
    throw new Error(
      parsed.error || `Erreur serveur lors de l'enregistrement de la commande.`
    );
  }
}

export function getLocalFallbackOrders(): OrderRecord[] {
  return readLocalJson<OrderRecord[]>(ORDERS_LS_KEY) || [];
}

export function saveLocalProductsSnapshot(_products: Product[]): void {
  clearLegacyStoreLocalCache();
}

export function resetLocalCatalogToSeed(): Product[] {
  clearLegacyStoreLocalCache();
  return withDefaultSuppliers(structuredClone(PRODUCTS));
}

export async function submitProductReview(
  productId: string,
  review: CustomerReview
): Promise<Product | null> {
  try {
    const res = await fetch(
      `/api/products/${encodeURIComponent(productId)}/reviews`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(review),
      }
    );
    const parsed = await safeParseJson<{ product?: Product }>(res);
    if (parsed.ok && parsed.data?.product) {
      return parsed.data.product;
    }
  } catch {
    // Non-blocking fallback handled in UI state
  }
  return null;
}
