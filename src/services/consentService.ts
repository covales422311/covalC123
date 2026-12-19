import type { TrackingSettings } from '../types/store';

export const CONSENT_STORAGE_KEY = 'coval_cmp_consent_v1';
const TRACKED_PURCHASES_KEY = 'liberty_ads_tracked_purchases_v1';
const SIX_MONTHS_MS = 180 * 24 * 60 * 60 * 1000;

export interface ConsentPreferences {
  essential: true;
  analytics: boolean; // Google Analytics (GA4)
  marketing: boolean; // Google Ads & Meta / Facebook Pixel
  decidedAt: string;
  status: 'accepted_all' | 'refused_all' | 'custom';
}

export interface TrackerRuntimeState {
  analyticsLoaded: boolean;
  marketingLoaded: boolean;
  gaMeasurementId: string | null;
  googleAdsId: string | null;
  fbPixelId: string | null;
  blockedByConsent: boolean;
}

export interface EcommerceItemPayload {
  item_id: string;
  item_name: string;
  item_category?: string;
  item_variant?: string;
  price: number;
  quantity: number;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    __COVAL_TRACKERS_STATE__?: TrackerRuntimeState;
  }
}

function getEnvGoogleAdsId(): string {
  return String(import.meta.env.VITE_GOOGLE_ADS_ID || '').trim();
}

function getEnvGoogleAdsPurchaseLabel(): string {
  return String(import.meta.env.VITE_GOOGLE_ADS_PURCHASE_LABEL || '').trim();
}

function ensureGtagFn(): (...args: unknown[]) => void {
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }
  return window.gtag;
}

export function getStoredConsent(): ConsentPreferences | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConsentPreferences;
    if (!parsed || !parsed.decidedAt) return null;
    const age = Date.now() - new Date(parsed.decidedAt).getTime();
    if (Number.isNaN(age) || age > SIX_MONTHS_MS) {
      return null;
    }
    return {
      essential: true,
      analytics: Boolean(parsed.analytics),
      marketing: Boolean(parsed.marketing),
      decidedAt: parsed.decidedAt,
      status: parsed.status || 'custom',
    };
  } catch {
    return null;
  }
}

export function saveConsentPreferences(
  prefs: Omit<ConsentPreferences, 'essential' | 'decidedAt'>,
  tracking?: TrackingSettings
): ConsentPreferences {
  const full: ConsentPreferences = {
    essential: true,
    analytics: Boolean(prefs.analytics),
    marketing: Boolean(prefs.marketing),
    status: prefs.status,
    decidedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(full));
  } catch {
    // ignore storage failures
  }
  applyTrackerBlockingAndActivation(full, tracking);
  return full;
}

function removeInjectedScript(id: string): void {
  const existing = document.getElementById(id);
  if (existing && existing.parentNode) {
    existing.parentNode.removeChild(existing);
  }
}

function expireCookieByPrefix(prefixes: string[]): void {
  if (typeof document === 'undefined') return;
  const cookies = document.cookie ? document.cookie.split(';') : [];
  for (const cookie of cookies) {
    const name = cookie.split('=')[0]?.trim();
    if (!name) continue;
    if (prefixes.some((p) => name.startsWith(p))) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
    }
  }
}

export function applyTrackerBlockingAndActivation(
  consent: ConsentPreferences | null,
  tracking?: TrackingSettings
): TrackerRuntimeState {
  const allowAnalytics = Boolean(consent?.analytics);
  const allowMarketing = Boolean(consent?.marketing);
  const gaId = tracking?.gaMeasurementId?.trim() || '';
  const googleAdsId = getEnvGoogleAdsId();
  const fbId = tracking?.fbPixelId?.trim() || '';

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      analyticsLoaded: false,
      marketingLoaded: false,
      gaMeasurementId: gaId || null,
      googleAdsId: googleAdsId || null,
      fbPixelId: fbId || null,
      blockedByConsent: !allowAnalytics && !allowMarketing,
    };
  }

  const gtag = ensureGtagFn();

  // Google Consent Mode v2 update (all 4 mandatory EEA signals)
  gtag('consent', consent ? 'update' : 'default', {
    ad_storage: allowMarketing ? 'granted' : 'denied',
    analytics_storage: allowAnalytics ? 'granted' : 'denied',
    ad_user_data: allowMarketing ? 'granted' : 'denied',
    ad_personalization: allowMarketing ? 'granted' : 'denied',
  });

  // 1. Strict block for Google Analytics (GA4) until explicit acceptance
  if (!allowAnalytics) {
    removeInjectedScript('coval-ga-script');
    if (gaId) {
      (window as unknown as Record<string, unknown>)[`ga-disable-${gaId}`] =
        true;
    }
    expireCookieByPrefix(['_ga', '_gid', '_gat']);
  } else if (gaId && !document.getElementById('coval-ga-script')) {
    (window as unknown as Record<string, unknown>)[`ga-disable-${gaId}`] =
      false;
    gtag('js', new Date());
    gtag('config', gaId, { anonymize_ip: true });

    const script = document.createElement('script');
    script.id = 'coval-ga-script';
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
      gaId
    )}`;
    document.head.appendChild(script);
  }

  // 2. Google Ads tag (loaded strictly from VITE_GOOGLE_ADS_ID after explicit marketing consent)
  if (!allowMarketing) {
    removeInjectedScript('coval-gads-script');
    expireCookieByPrefix(['_gcl_']);
  } else if (googleAdsId && !document.getElementById('coval-gads-script')) {
    gtag('js', new Date());
    gtag('config', googleAdsId, { allow_enhanced_conversions: true });

    const adsScript = document.createElement('script');
    adsScript.id = 'coval-gads-script';
    adsScript.async = true;
    adsScript.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
      googleAdsId
    )}`;
    document.head.appendChild(adsScript);
  }

  // 3. Strict block for Facebook / Meta Pixel until explicit acceptance
  if (!allowMarketing) {
    removeInjectedScript('coval-fb-pixel-script');
    if (typeof window.fbq === 'function') {
      try {
        window.fbq('consent', 'revoke');
      } catch {
        // ignore
      }
    }
    expireCookieByPrefix(['_fbp', '_fbc']);
  } else if (fbId && !document.getElementById('coval-fb-pixel-script')) {
    const fbScript = document.createElement('script');
    fbScript.id = 'coval-fb-pixel-script';
    fbScript.async = true;
    fbScript.src = 'https://connect.facebook.net/en_US/fbevents.js';
    fbScript.onload = () => {
      if (typeof window.fbq === 'function') {
        window.fbq('consent', 'grant');
        window.fbq('init', fbId);
        window.fbq('track', 'PageView');
      }
    };
    document.head.appendChild(fbScript);
  }

  const runtimeState: TrackerRuntimeState = {
    analyticsLoaded: allowAnalytics,
    marketingLoaded: allowMarketing,
    gaMeasurementId: gaId || null,
    googleAdsId: googleAdsId || null,
    fbPixelId: fbId || null,
    blockedByConsent: !allowAnalytics && !allowMarketing,
  };
  window.__COVAL_TRACKERS_STATE__ = runtimeState;
  return runtimeState;
}

async function sha256HexNormalized(raw: string): Promise<string | null> {
  const normalized = raw.trim().toLowerCase().replace(/\s+/g, '');
  if (!normalized || typeof window === 'undefined' || !window.crypto?.subtle) {
    return null;
  }
  const encoded = new TextEncoder().encode(normalized);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hasTrackedPurchase(transactionId: string): boolean {
  try {
    const raw = window.localStorage.getItem(TRACKED_PURCHASES_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw) as string[];
    return Array.isArray(list) && list.includes(transactionId);
  } catch {
    return false;
  }
}

function markPurchaseTracked(transactionId: string): void {
  try {
    const raw = window.localStorage.getItem(TRACKED_PURCHASES_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    const next = Array.from(
      new Set([transactionId, ...(Array.isArray(list) ? list : [])])
    ).slice(0, 100);
    window.localStorage.setItem(TRACKED_PURCHASES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage failures
  }
}

export function trackEcommerceEvent(params: {
  event: 'view_item' | 'add_to_cart' | 'begin_checkout' | 'purchase';
  value: number;
  currency?: string;
  transactionId?: string;
  items: EcommerceItemPayload[];
}): void {
  if (typeof window === 'undefined') return;
  const consent = getStoredConsent();
  if (!consent?.analytics && !consent?.marketing) return;

  if (params.event === 'purchase') {
    if (!params.transactionId || hasTrackedPurchase(params.transactionId)) {
      return;
    }
    markPurchaseTracked(params.transactionId);
  }

  const gtag = ensureGtagFn();
  const currency = params.currency || 'EUR';
  const payload: Record<string, unknown> = {
    currency,
    value: Number(params.value.toFixed(2)),
    items: params.items,
  };
  if (params.transactionId) {
    payload.transaction_id = params.transactionId;
  }

  gtag('event', params.event, payload);

  const adsId = getEnvGoogleAdsId();
  const purchaseLabel = getEnvGoogleAdsPurchaseLabel();
  if (
    params.event === 'purchase' &&
    consent.marketing &&
    adsId &&
    purchaseLabel &&
    params.transactionId
  ) {
    gtag('event', 'conversion', {
      send_to: `${adsId}/${purchaseLabel}`,
      value: Number(params.value.toFixed(2)),
      currency,
      transaction_id: params.transactionId,
    });
  }
}

export async function applyEnhancedConversionUserData(params: {
  email?: string;
  phone?: string;
}): Promise<void> {
  if (typeof window === 'undefined') return;
  const consent = getStoredConsent();
  // Enhanced Conversions strictly require explicit marketing / advertising consent
  if (!consent?.marketing) return;

  const userData: Record<string, string> = {};
  if (params.email) {
    const hash = await sha256HexNormalized(params.email);
    if (hash) userData.sha256_email_address = hash;
  }
  if (params.phone) {
    const digitsOnly = params.phone.replace(/[^\d+]/g, '');
    if (digitsOnly) {
      const hash = await sha256HexNormalized(digitsOnly);
      if (hash) userData.sha256_phone_number = hash;
    }
  }
  if (Object.keys(userData).length === 0) return;

  const gtag = ensureGtagFn();
  gtag('set', 'user_data', userData);
}
