import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  OrderLineItem,
  OrderRecord,
  Product,
  StoreSettings,
} from '../src/types/store.ts';
import { sanitizePublicSettings } from '../src/data/defaultSettings.ts';
import { parseSpecsJsonSafe } from '../src/utils/csvCatalogImport.ts';

function normalizeLocalizedServerField(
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

export interface SupabaseSyncResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

let publicClient: SupabaseClient | null = null;
let serviceClient: SupabaseClient | null = null;
let resolvedUrl = '';

export function initSupabaseClients(): void {
  const url = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const publishableKey = (
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  resolvedUrl = url;

  const validUrl =
    url &&
    !url.includes('your-project-id') &&
    (url.startsWith('https://') || url.startsWith('http://'));

  const activeClientKey =
    serviceKey && !serviceKey.startsWith('your_') ? serviceKey : publishableKey;

  if (
    validUrl &&
    activeClientKey &&
    !activeClientKey.startsWith('your_') &&
    !activeClientKey.includes('your_key')
  ) {
    publicClient = createClient(url, activeClientKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } else {
    publicClient = null;
  }

  if (validUrl && serviceKey && !serviceKey.startsWith('your_')) {
    serviceClient = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  } else {
    serviceClient = null;
  }
}

export function getSupabasePublicClient(): SupabaseClient | null {
  return publicClient;
}

export function getSupabaseServiceClient(): SupabaseClient | null {
  return serviceClient;
}

function getSupabaseWriteClient(): SupabaseClient | null {
  return serviceClient || publicClient;
}

export function getSupabaseConnectionInfo() {
  return {
    url: resolvedUrl || null,
    storeClientConnected: Boolean(publicClient),
    serviceRoleConfigured: Boolean(serviceClient),
  };
}

export async function checkLiveSupabaseConnectivity(): Promise<{
  storeReachable: boolean;
  paymentTablesPresent: boolean;
  ordersInSupabaseCount: number;
  productsInSupabaseCount: number;
}> {
  if (!publicClient) {
    return {
      storeReachable: false,
      paymentTablesPresent: false,
      ordersInSupabaseCount: 0,
      productsInSupabaseCount: 0,
    };
  }

  let storeReachable = false;
  let paymentTablesPresent = false;
  let ordersInSupabaseCount = 0;
  let productsInSupabaseCount = 0;

  try {
    const [prodRes, ordRes, gwRes] = await Promise.all([
      publicClient.from('products').select('id', { count: 'exact', head: true }),
      publicClient.from('orders').select('order_number', { count: 'exact', head: true }),
      publicClient.from('payment_gateways').select('id', { count: 'exact', head: true }),
    ]);

    if (!prodRes.error) {
      storeReachable = true;
      productsInSupabaseCount = prodRes.count ?? 0;
    }
    if (!ordRes.error) {
      storeReachable = true;
      ordersInSupabaseCount = ordRes.count ?? 0;
    }
    if (!gwRes.error) {
      paymentTablesPresent = true;
    }
  } catch {
    // Non-blocking diagnostic check
  }

  return {
    storeReachable,
    paymentTablesPresent,
    ordersInSupabaseCount,
    productsInSupabaseCount,
  };
}

export async function pullSupabaseOrdersIntoMemory(
  liveOrders: OrderRecord[]
): Promise<boolean> {
  if (!publicClient) return false;
  try {
    const { data: orderRows, error } = await publicClient
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);

    if (error || !Array.isArray(orderRows) || orderRows.length === 0) {
      return false;
    }

    const orderNumbers = orderRows.map((r) => String(r.order_number));
    const { data: itemRows } = await publicClient
      .from('order_items')
      .select('*')
      .in('order_number', orderNumbers);

    const itemsByOrder = new Map<string, OrderLineItem[]>();
    for (const item of itemRows || []) {
      const ordNo = String(item.order_number);
      const list = itemsByOrder.get(ordNo) || [];
      list.push({
        sku: String(item.sku || ''),
        name: String(item.name || ''),
        variantLabel: String(item.variant_label || ''),
        quantity: Number(item.quantity || 1),
        unitPriceTtcEur: Number(item.unit_price_ttc_eur || 0),
        isReservation: Boolean(item.is_reservation),
        supplierId: item.supplier_id ? String(item.supplier_id) : undefined,
      });
      itemsByOrder.set(ordNo, list);
    }

    let changed = false;
    for (const row of orderRows) {
      const ordNo = String(row.order_number);
      const exists = liveOrders.find((o) => o.orderNumber === ordNo);
      if (exists) continue;
      const cust = (row.customer || {}) as OrderRecord['customer'];
      liveOrders.push({
        orderNumber: ordNo,
        transactionId: String(row.transaction_id || ''),
        createdAt: String(row.created_at || new Date().toISOString()),
        provider: String(row.provider || 'En ligne'),
        paymentPlan: row.payment_plan === 'deposit30' ? 'deposit30' : 'full',
        paymentStatus:
          row.payment_status === 'Payé intégralement'
            ? 'Payé intégralement'
            : row.payment_status === 'Acompte payé'
            ? 'Acompte payé'
            : row.payment_status === 'En attente de virement bancaire'
            ? 'En attente de virement bancaire'
            : row.payment_status === 'En attente de virement'
            ? 'En attente de virement'
            : 'En attente de règlement',
        fulfillmentStatus:
          (row.fulfillment_status as OrderRecord['fulfillmentStatus']) ||
          'En préparation',
        currency: (row.currency as OrderRecord['currency']) || 'EUR',
        deliveryMode:
          (row.delivery_mode as OrderRecord['deliveryMode']) || 'shipping',
        totalWeightKg: Number(row.total_weight_kg || 0),
        itemsExclVatEur: Number(row.items_excl_vat_eur || 0),
        vatRate: Number(row.vat_rate || 0.2),
        vatAmountEur: Number(row.vat_amount_eur || 0),
        deliveryFeeEur: Number(row.delivery_fee_eur || 0),
        grandTotalEur: Number(row.grand_total_eur || 0),
        paidNowEur: Number(row.paid_now_eur || 0),
        balanceOnDeliveryEur: Number(row.balance_on_delivery_eur || 0),
        customer: {
          fullName: String(cust.fullName || ''),
          email: String(cust.email || ''),
          phone: String(cust.phone || ''),
          address: String(cust.address || ''),
          postalCode: String(cust.postalCode || ''),
          city: String(cust.city || ''),
          countryCode: String(cust.countryCode || 'FR'),
          countryLabel: String(cust.countryLabel || 'France'),
        },
        items: itemsByOrder.get(ordNo) || [],
        bulkySurchargeEur:
          typeof row.bulky_surcharge_eur === 'number'
            ? Number(row.bulky_surcharge_eur)
            : undefined,
        discountEur:
          typeof row.discount_eur === 'number'
            ? Number(row.discount_eur)
            : undefined,
        promoCodeApplied: row.promo_code_applied
          ? String(row.promo_code_applied)
          : undefined,
        shippingAddress:
          row.shipping_address && typeof row.shipping_address === 'object'
            ? (row.shipping_address as OrderRecord['shippingAddress'])
            : undefined,
      });
      changed = true;
    }

    if (changed) {
      liveOrders.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return changed;
  } catch {
    return false;
  }
}

export async function pushOrderToSupabase(order: OrderRecord): Promise<boolean> {
  const db = getSupabaseWriteClient();
  if (!db) return false;
  try {
    const basePayload = {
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
    };
    let { error } = await db.from('orders').upsert(basePayload);
    if (
      error &&
      error.code === '23514' &&
      (order.paymentStatus === 'En attente de virement bancaire' ||
        order.paymentStatus === 'En attente de règlement')
    ) {
      const retry = await db.from('orders').upsert({
        ...basePayload,
        payment_status: 'En attente de virement',
      });
      error = retry.error;
    }

    if (!error) {
      const extOrderPatch: Record<string, unknown> = {};
      if (typeof order.bulkySurchargeEur === 'number') {
        extOrderPatch.bulky_surcharge_eur = order.bulkySurchargeEur;
      }
      if (typeof order.discountEur === 'number') {
        extOrderPatch.discount_eur = order.discountEur;
      }
      if (order.promoCodeApplied) {
        extOrderPatch.promo_code_applied = order.promoCodeApplied;
      }
      if (order.shippingAddress) {
        extOrderPatch.shipping_address = order.shippingAddress;
      }
      if (Object.keys(extOrderPatch).length > 0) {
        await db
          .from('orders')
          .update(extOrderPatch)
          .eq('order_number', order.orderNumber);
      }
    }

    if (!error && Array.isArray(order.items) && order.items.length > 0) {
      const { data: existingItems } = await db
        .from('order_items')
        .select('id')
        .eq('order_number', order.orderNumber)
        .limit(1);
      if (!existingItems || existingItems.length === 0) {
        await db.from('order_items').insert(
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
    }

    return !error;
  } catch {
    return false;
  }
}

export async function pushOrderStatusToSupabase(
  orderNumber: string,
  patch: Partial<{
    paymentStatus: OrderRecord['paymentStatus'];
    fulfillmentStatus: OrderRecord['fulfillmentStatus'];
    paidNowEur: number;
    balanceOnDeliveryEur: number;
  }>
): Promise<SupabaseSyncResult> {
  const db = getSupabaseWriteClient();
  if (!db) return { ok: false, skipped: true };
  try {
    const dbPatch: Record<string, unknown> = {};
    if (patch.paymentStatus) dbPatch.payment_status = patch.paymentStatus;
    if (patch.fulfillmentStatus) {
      dbPatch.fulfillment_status = patch.fulfillmentStatus;
    }
    if (typeof patch.paidNowEur === 'number') {
      dbPatch.paid_now_eur = patch.paidNowEur;
    }
    if (typeof patch.balanceOnDeliveryEur === 'number') {
      dbPatch.balance_on_delivery_eur = patch.balanceOnDeliveryEur;
    }
    if (Object.keys(dbPatch).length > 0) {
      let { error } = await db
        .from('orders')
        .update(dbPatch)
        .eq('order_number', orderNumber);
      if (
        error &&
        error.code === '23514' &&
        (patch.paymentStatus === 'En attente de virement bancaire' ||
          patch.paymentStatus === 'En attente de règlement')
      ) {
        const retry = await db
          .from('orders')
          .update({ ...dbPatch, payment_status: 'En attente de virement' })
          .eq('order_number', orderNumber);
        error = retry.error;
      }
      if (error) {
        return { ok: false, error: error.message };
      }
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur Supabase commande.',
    };
  }
}

export async function pullSupabaseSettingsIntoMemory(): Promise<Partial<StoreSettings> | null> {
  if (!publicClient) return null;
  try {
    const { data, error } = await publicClient
      .from('store_settings')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();
    if (error || !data) return null;
    const row = data as Record<string, unknown>;
    const result: Partial<StoreSettings> = {};
    if (row.legal && typeof row.legal === 'object') {
      const legalObj = { ...(row.legal as Record<string, unknown>) };
      if (!legalObj.email && typeof row.contact_email === 'string') {
        legalObj.email = row.contact_email;
      }
      if (!legalObj.email && typeof row.email === 'string') {
        legalObj.email = row.email;
      }
      result.legal = legalObj as unknown as StoreSettings['legal'];
    }
    if (row.branding && typeof row.branding === 'object') {
      const brandingObj = { ...(row.branding as Record<string, unknown>) };
      if (!brandingObj.logoUrl && typeof brandingObj.logo_url === 'string') {
        brandingObj.logoUrl = brandingObj.logo_url;
      }
      if (!brandingObj.logoUrl && typeof row.logo_url === 'string') {
        brandingObj.logoUrl = row.logo_url;
      }
      result.branding = brandingObj as unknown as StoreSettings['branding'];
    } else if (typeof row.logo_url === 'string' && row.logo_url.trim()) {
      result.branding = {
        logoUrl: row.logo_url.trim(),
      } as StoreSettings['branding'];
    }
    const rawInvoiceTpl = row.invoice_template || row.invoiceTemplate;
    if (rawInvoiceTpl && typeof rawInvoiceTpl === 'object') {
      result.invoiceTemplate = rawInvoiceTpl as StoreSettings['invoiceTemplate'];
    }
    if (row.tracking && typeof row.tracking === 'object') {
      result.tracking = row.tracking as StoreSettings['tracking'];
    }
    if (row.payments && typeof row.payments === 'object') {
      result.payments = row.payments as StoreSettings['payments'];
    }
    if (row.logistics && typeof row.logistics === 'object') {
      result.logistics = row.logistics as StoreSettings['logistics'];
    }
    if (Array.isArray(row.suppliers)) {
      result.suppliers = row.suppliers as StoreSettings['suppliers'];
    }
    if (row.emailjs && typeof row.emailjs === 'object') {
      result.emailjs = row.emailjs as StoreSettings['emailjs'];
    }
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
    if (rawHomeLayout && typeof rawHomeLayout === 'object') {
      result.homeLayout = rawHomeLayout as StoreSettings['homeLayout'];
    }
    return result;
  } catch {
    return null;
  }
}

export async function pushSettingsToSupabase(
  settings: StoreSettings
): Promise<SupabaseSyncResult> {
  const db = getSupabaseWriteClient();
  if (!db) return { ok: false, skipped: true };
  try {
    const publicOnly = sanitizePublicSettings(settings);
    const nowIso = new Date().toISOString();
    const brandingWithLayout = publicOnly.homeLayout
      ? {
          ...publicOnly.branding,
          homeLayout: publicOnly.homeLayout,
        }
      : publicOnly.branding;
    const { error: upsertErr } = await db.from('store_settings').upsert({
      id: 'default',
      legal: publicOnly.legal,
      branding: brandingWithLayout,
      tracking: publicOnly.tracking,
      payments: publicOnly.payments,
      logistics: publicOnly.logistics,
      suppliers: publicOnly.suppliers,
      emailjs: publicOnly.emailjs,
      updated_at: nowIso,
    });
    if (upsertErr) {
      return { ok: false, error: upsertErr.message };
    }
    if (publicOnly.invoiceTemplate) {
      const { error: invErr } = await db
        .from('store_settings')
        .update({ invoice_template: publicOnly.invoiceTemplate })
        .eq('id', 'default');
      if (invErr && invErr.code !== 'PGRST204' && invErr.code !== '42703') {
        return { ok: false, error: invErr.message };
      }
    }
    if (publicOnly.homeLayout) {
      const { error: layoutErr } = await db
        .from('store_settings')
        .update({ home_layout: publicOnly.homeLayout })
        .eq('id', 'default');
      if (layoutErr && layoutErr.code !== 'PGRST204' && layoutErr.code !== '42703') {
        return { ok: false, error: layoutErr.message };
      }
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur Supabase paramètres.',
    };
  }
}

export async function pushProductToSupabase(
  product: Product
): Promise<SupabaseSyncResult> {
  const db = getSupabaseWriteClient();
  if (!db) return { ok: false, skipped: true };
  try {
    const { error: upsertErr } = await db.from('products').upsert({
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
    });
    if (upsertErr) {
      return { ok: false, error: upsertErr.message };
    }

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
    const resolvedMode =
      product.modeExpedition === 'dropshipping' || product.isDropship
        ? 'dropshipping'
        : 'stock_propre';
    extendedPatch.is_dropship = resolvedMode === 'dropshipping';
    extendedPatch.mode_expedition = resolvedMode;
    extendedPatch.email_fabricant =
      resolvedMode === 'dropshipping' && product.emailFabricant?.trim()
        ? product.emailFabricant.trim()
        : null;
    if (
      typeof product.originalPriceEur === 'number' &&
      product.originalPriceEur > 0
    ) {
      extendedPatch.original_price_eur = product.originalPriceEur;
    } else if (product.originalPriceEur === undefined) {
      extendedPatch.original_price_eur = null;
    }
    if (Array.isArray(product.extraCategories)) {
      extendedPatch.extra_categories = product.extraCategories;
    }
    if (typeof product.isBulky === 'boolean') {
      extendedPatch.is_bulky = product.isBulky;
    }

    if (Object.keys(extendedPatch).length > 0) {
      const { error: extErr } = await db
        .from('products')
        .update(extendedPatch)
        .eq('id', product.id);
      if (extErr && extErr.code !== 'PGRST204' && extErr.code !== '42703') {
        return { ok: false, error: extErr.message };
      }
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur Supabase produit.',
    };
  }
}

export async function pullSupabaseProductsIntoMemory(
  liveProducts: Product[]
): Promise<boolean> {
  if (!publicClient) return false;
  try {
    const { data, error } = await publicClient
      .from('products')
      .select('*')
      .order('created_at', { ascending: true });

    if (error || !Array.isArray(data) || data.length === 0) {
      return false;
    }

    const mapped: Product[] = data.map((row: Record<string, unknown>) => ({
      id: String(row.id),
      sku: String(row.sku),
      ean: row.ean ? String(row.ean) : undefined,
      brand: row.brand ? String(row.brand) : undefined,
      category: row.category as Product['category'],
      extraCategories: Array.isArray(row.extra_categories)
        ? (row.extra_categories as Product['category'][])
        : undefined,
      subCategory: row.sub_category ? String(row.sub_category) : undefined,
      name: normalizeLocalizedServerField(row.name, String(row.sku || '')),
      subtitle: normalizeLocalizedServerField(row.subtitle, ''),
      description: normalizeLocalizedServerField(row.description, ''),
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
      homologation: normalizeLocalizedServerField(row.homologation, 'CE Certifié'),
      deliveryWindow: normalizeLocalizedServerField(row.delivery_window, '48–72h'),
      warranty: normalizeLocalizedServerField(row.warranty, 'Garantie 2 ans'),
      highlights: row.highlights as Product['highlights'],
      colorOptions: (row.color_options as Product['colorOptions']) || [],
      batteryOptions:
        (row.battery_options as Product['batteryOptions']) || [],
      specs: parseSpecsJsonSafe(row.specs),
      reviews: (row.reviews as Product['reviews']) || [],
      supplierId: row.supplier_id ? String(row.supplier_id) : undefined,
    }));

    liveProducts.splice(0, liveProducts.length, ...mapped);
    return true;
  } catch {
    return false;
  }
}

export async function deleteProductInSupabase(
  productId: string
): Promise<SupabaseSyncResult> {
  const db = getSupabaseWriteClient();
  if (!db) return { ok: false, skipped: true };
  try {
    const { error } = await db.from('products').delete().eq('id', productId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur suppression Supabase.',
    };
  }
}

export async function deleteProductsInSupabase(
  productIds: string[]
): Promise<boolean> {
  const db = getSupabaseWriteClient();
  if (!db || productIds.length === 0) return false;
  try {
    const { error } = await db.from('products').delete().in('id', productIds);
    return !error;
  } catch {
    return false;
  }
}

export async function updateProductImagesInSupabase(
  productId: string,
  image: string,
  gallery: string[]
): Promise<boolean> {
  const db = getSupabaseWriteClient();
  if (!db) return false;
  try {
    const { error } = await db
      .from('products')
      .update({
        image,
        gallery,
        updated_at: new Date().toISOString(),
      })
      .eq('id', productId);
    return !error;
  } catch {
    return false;
  }
}
