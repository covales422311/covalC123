import { supabase } from '../lib/supabase';
import {
  DEFAULT_STORE_SETTINGS,
  sanitizePublicSettings,
} from '../data/defaultSettings';
import { PRODUCTS } from '../data/products';
import type {
  CustomerReview,
  OrderRecord,
  Product,
  StoreSettings,
} from '../types/store';
import { safeParseJson } from './localAdminFallback';

const SETTINGS_LS_KEY = 'coval_store_settings_v3';
const SETTINGS_LOCAL_DIRTY_KEY = 'coval_store_settings_local_v3';
const PRODUCTS_LS_KEY = 'coval_products_v3';
const PRODUCTS_LOCAL_DIRTY_KEY = 'coval_products_local_v3';
const ORDERS_LS_KEY = 'coval_orders_v2';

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
  const clampedLogoHeight = Number.isFinite(rawHeight) && rawHeight > 0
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
      ...DEFAULT_STORE_SETTINGS.emailjs,
      ...(partial.emailjs || {}),
    },
  };
}

function mapProductToSupabaseRow(product: Product) {
  return {
    id: product.id,
    sku: product.sku,
    category: product.category,
    name: product.name,
    subtitle: product.subtitle,
    description: product.description,
    price_eur: product.priceEur,
    weight_kg: product.weightKg,
    image: product.image,
    gallery: product.gallery,
    in_stock: product.inStock,
    stock_count: product.stockCount,
    rating: product.rating,
    review_count: product.reviewCount,
    homologation: product.homologation,
    delivery_window: product.deliveryWindow,
    warranty: product.warranty,
    highlights: product.highlights,
    color_options: product.colorOptions,
    battery_options: product.batteryOptions,
    specs: product.specs,
    reviews: product.reviews,
    supplier_id: product.supplierId ?? null,
    updated_at: new Date().toISOString(),
  };
}

export async function syncProductToSupabase(product: Product): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from('products').upsert(mapProductToSupabaseRow(product));
    const extendedPatch: Record<string, unknown> = {};
    if (product.ean) extendedPatch.ean = product.ean;
    if (product.brand) extendedPatch.brand = product.brand;
    if (product.subCategory) extendedPatch.sub_category = product.subCategory;
    if (typeof product.priceHtEur === 'number') {
      extendedPatch.price_ht_eur = product.priceHtEur;
    }
    if (typeof product.vatRatePercent === 'number') {
      extendedPatch.vat_rate_percent = product.vatRatePercent;
    }
    if (product.dimensions) extendedPatch.dimensions = product.dimensions;
    if (product.videoUrl !== undefined) {
      extendedPatch.video_url = product.videoUrl || null;
    }
    if (typeof product.isDropship === 'boolean') {
      extendedPatch.is_dropship = product.isDropship;
    }
    if (Object.keys(extendedPatch).length > 0) {
      await supabase
        .from('products')
        .update(extendedPatch)
        .eq('id', product.id);
    }
  } catch {
    // Keep resilient when offline
  }
}

export async function syncAllProductsToSupabase(
  products: Product[]
): Promise<void> {
  if (!supabase || products.length === 0) return;
  try {
    await supabase
      .from('products')
      .upsert(products.map(mapProductToSupabaseRow));
  } catch {
    // Keep resilient when offline
  }
}

export async function deleteProductFromSupabase(
  productId: string
): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from('products').delete().eq('id', productId);
  } catch {
    // Keep resilient when offline
  }
}

export async function syncOrderStatusToSupabase(
  orderNumber: string,
  patch: {
    paymentStatus?: OrderRecord['paymentStatus'];
    fulfillmentStatus?: OrderRecord['fulfillmentStatus'];
  }
): Promise<void> {
  if (!supabase) return;
  try {
    const dbPatch: Record<string, string> = {};
    if (patch.paymentStatus) dbPatch.payment_status = patch.paymentStatus;
    if (patch.fulfillmentStatus) {
      dbPatch.fulfillment_status = patch.fulfillmentStatus;
    }
    if (Object.keys(dbPatch).length > 0) {
      await supabase
        .from('orders')
        .update(dbPatch)
        .eq('order_number', orderNumber);
    }
  } catch {
    // Ignore sync error
  }
}

async function seedSupabaseSettingsIfEmpty(
  settings: StoreSettings
): Promise<void> {
  if (!supabase) return;
  try {
    const { data, error } = await supabase
      .from('store_settings')
      .select('id')
      .eq('id', 'default')
      .maybeSingle();
    if (!error && !data) {
      const publicOnly = sanitizePublicSettings(settings);
      await supabase.from('store_settings').upsert({
        id: 'default',
        legal: publicOnly.legal,
        branding: publicOnly.branding,
        tracking: publicOnly.tracking,
        payments: publicOnly.payments,
        logistics: publicOnly.logistics,
        suppliers: publicOnly.suppliers,
        emailjs: publicOnly.emailjs,
        updated_at: new Date().toISOString(),
      });
    }
  } catch {
    // Non-blocking background sync
  }
}

async function seedSupabaseProductsIfEmpty(products: Product[]): Promise<void> {
  if (!supabase || products.length === 0) return;
  try {
    const { data, error } = await supabase
      .from('products')
      .select('id')
      .limit(1);
    if (!error && Array.isArray(data) && data.length === 0) {
      await supabase
        .from('products')
        .upsert(products.map(mapProductToSupabaseRow));
    }
  } catch {
    // Non-blocking background sync
  }
}

export async function fetchStoreSettings(): Promise<StoreSettings> {
  // Always try live Express API first so persistent disk/admin edits propagate across browsers
  try {
    const res = await fetch('/api/settings');
    const parsed = await safeParseJson<{ settings?: StoreSettings }>(res);
    if (parsed.ok && parsed.data?.settings) {
      const merged = mergeSettings(parsed.data.settings);
      writeLocalJson(SETTINGS_LS_KEY, merged);
      writeLocalJson(SETTINGS_LOCAL_DIRTY_KEY, false);
      void seedSupabaseSettingsIfEmpty(merged);
      return merged;
    }
  } catch {
    // Fall back to Supabase / LocalStorage if offline
  }

  // Try Supabase if configured
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('store_settings')
        .select('legal, branding, tracking, payments, logistics, suppliers, emailjs')
        .eq('id', 'default')
        .maybeSingle();
      if (!error && data) {
        const merged = mergeSettings(data as Partial<StoreSettings>);
        writeLocalJson(SETTINGS_LS_KEY, merged);
        return merged;
      }
    } catch {
      // Fall back to LocalStorage
    }
  }

  const local = readLocalJson<Partial<StoreSettings>>(SETTINGS_LS_KEY);
  return mergeSettings(local);
}

export function saveLocalSettingsSnapshot(settings: StoreSettings): void {
  writeLocalJson(SETTINGS_LS_KEY, settings);
  writeLocalJson(SETTINGS_LOCAL_DIRTY_KEY, true);
}

export async function saveAdminSettings(
  settings: StoreSettings,
  token: string
): Promise<StoreSettings> {
  saveLocalSettingsSnapshot(settings);

  if (supabase) {
    try {
      const publicOnly = sanitizePublicSettings(settings);
      await supabase.from('store_settings').upsert({
        id: 'default',
        legal: publicOnly.legal,
        branding: publicOnly.branding,
        tracking: publicOnly.tracking,
        payments: publicOnly.payments,
        logistics: publicOnly.logistics,
        suppliers: publicOnly.suppliers,
        emailjs: publicOnly.emailjs,
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Continue to Express fallback
    }
  }

  if (token && token !== 'local-admin-session') {
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(settings),
      });
      const parsed = await safeParseJson<{ settings: StoreSettings }>(res);
      if (parsed.ok && parsed.data?.settings) {
        const merged = mergeSettings(parsed.data.settings);
        saveLocalSettingsSnapshot(merged);
        return merged;
      }
    } catch {
      // Keep LocalStorage copy
    }
  }
  return settings;
}

export async function fetchCatalogProducts(): Promise<Product[]> {
  // Prefer live Express API first so persistent disk/admin edits sync everywhere
  try {
    const res = await fetch('/api/products');
    const parsed = await safeParseJson<{ products: Product[] }>(res);
    if (parsed.ok && Array.isArray(parsed.data?.products) && parsed.data.products.length > 0) {
      const enriched = withDefaultSuppliers(parsed.data.products);
      writeLocalJson(PRODUCTS_LS_KEY, enriched);
      writeLocalJson(PRODUCTS_LOCAL_DIRTY_KEY, false);
      void seedSupabaseProductsIfEmpty(enriched);
      return enriched;
    }
  } catch {
    // Fallback to Supabase / LocalStorage if offline
  }

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        const mapped = withDefaultSuppliers(
          data.map((row: Record<string, unknown>) => ({
            id: String(row.id),
            sku: String(row.sku),
            ean: row.ean ? String(row.ean) : undefined,
            brand: row.brand ? String(row.brand) : undefined,
            category: row.category as Product['category'],
            subCategory: row.sub_category ? String(row.sub_category) : undefined,
            name: row.name as Product['name'],
            subtitle: row.subtitle as Product['subtitle'],
            description: row.description as Product['description'],
            priceEur: Number(row.price_eur),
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
              typeof row.is_dropship === 'boolean'
                ? Boolean(row.is_dropship)
                : undefined,
            inStock: Boolean(row.in_stock),
            stockCount: Number(row.stock_count),
            rating: Number(row.rating),
            reviewCount: Number(row.review_count),
            homologation: row.homologation as Product['homologation'],
            deliveryWindow: row.delivery_window as Product['deliveryWindow'],
            warranty: row.warranty as Product['warranty'],
            highlights: row.highlights as Product['highlights'],
            colorOptions: (row.color_options as Product['colorOptions']) || [],
            batteryOptions:
              (row.battery_options as Product['batteryOptions']) || [],
            specs: (row.specs as Product['specs']) || [],
            reviews: (row.reviews as Product['reviews']) || [],
            supplierId: row.supplier_id ? String(row.supplier_id) : undefined,
          }))
        );
        writeLocalJson(PRODUCTS_LS_KEY, mapped);
        return mapped;
      }
    } catch {
      // Fallback
    }
  }

  const isLocalDirty = readLocalJson<boolean>(PRODUCTS_LOCAL_DIRTY_KEY);
  const localProducts = readLocalJson<Product[]>(PRODUCTS_LS_KEY);
  if (isLocalDirty && Array.isArray(localProducts) && localProducts.length > 0) {
    return withDefaultSuppliers(localProducts);
  }
  return withDefaultSuppliers(localProducts || PRODUCTS);
}

export async function persistOrderRecord(order: OrderRecord): Promise<void> {
  const existing = readLocalJson<OrderRecord[]>(ORDERS_LS_KEY) || [];
  writeLocalJson(ORDERS_LS_KEY, [
    order,
    ...existing.filter((o) => o.orderNumber !== order.orderNumber),
  ]);

  if (supabase) {
    try {
      await supabase.from('orders').upsert({
        order_number: order.orderNumber,
        transaction_id: order.transactionId,
        created_at: order.createdAt,
        provider: order.provider,
        payment_plan: order.paymentPlan,
        payment_status: order.paymentStatus,
        fulfillment_status: order.fulfillmentStatus,
        currency: order.currency,
        delivery_mode: order.deliveryMode,
        total_weight_kg: order.totalWeightKg,
        items_excl_vat_eur: order.itemsExclVatEur,
        vat_rate: order.vatRate,
        vat_amount_eur: order.vatAmountEur,
        delivery_fee_eur: order.deliveryFeeEur,
        grand_total_eur: order.grandTotalEur,
        paid_now_eur: order.paidNowEur,
        balance_on_delivery_eur: order.balanceOnDeliveryEur,
        customer: order.customer,
      });

      if (order.items.length > 0) {
        await supabase.from('order_items').insert(
          order.items.map((item) => ({
            order_number: order.orderNumber,
            sku: item.sku,
            name: item.name,
            variant_label: item.variantLabel,
            quantity: item.quantity,
            unit_price_ttc_eur: item.unitPriceTtcEur,
            is_reservation: item.isReservation,
            supplier_id: item.supplierId ?? null,
          }))
        );
      }
    } catch {
      // Fallback to Express
    }
  }

  try {
    await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(order),
    });
  } catch {
    // Keep saved in localStorage
  }
}

export function getLocalFallbackOrders(): OrderRecord[] {
  return readLocalJson<OrderRecord[]>(ORDERS_LS_KEY) || [];
}

export function saveLocalProductsSnapshot(products: Product[]): void {
  writeLocalJson(PRODUCTS_LS_KEY, products);
  writeLocalJson(PRODUCTS_LOCAL_DIRTY_KEY, true);
}

export function resetLocalCatalogToSeed(): Product[] {
  const seeded = withDefaultSuppliers(structuredClone(PRODUCTS));
  writeLocalJson(PRODUCTS_LS_KEY, seeded);
  writeLocalJson(PRODUCTS_LOCAL_DIRTY_KEY, false);
  return seeded;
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
      void syncProductToSupabase(parsed.data.product);
      return parsed.data.product;
    }
  } catch {
    // Non-blocking fallback handled in UI state
  }
  return null;
}
