import type { TrackingSettings } from '../types/store';

export const CONSENT_STORAGE_KEY = 'coval_cmp_consent_v1';
const SIX_MONTHS_MS = 180 * 24 * 60 * 60 * 1000;

export interface ConsentPreferences {
  essential: true;
  analytics: boolean; // Google Analytics (GA4)
  marketing: boolean; // Meta / Facebook Pixel
  decidedAt: string;
  status: 'accepted_all' | 'refused_all' | 'custom';
}

export interface TrackerRuntimeState {
  analyticsLoaded: boolean;
  marketingLoaded: boolean;
  gaMeasurementId: string | null;
  fbPixelId: string | null;
  blockedByConsent: boolean;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    __COVAL_TRACKERS_STATE__?: TrackerRuntimeState;
  }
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
  const fbId = tracking?.fbPixelId?.trim() || '';

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      analyticsLoaded: false,
      marketingLoaded: false,
      gaMeasurementId: gaId || null,
      fbPixelId: fbId || null,
      blockedByConsent: !allowAnalytics && !allowMarketing,
    };
  }

  // 1. Strict block for Google Analytics until explicit acceptance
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
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
    window.gtag('js', new Date());
    window.gtag('config', gaId, { anonymize_ip: true });

    const script = document.createElement('script');
    script.id = 'coval-ga-script';
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
      gaId
    )}`;
    document.head.appendChild(script);
  }

  // 2. Strict block for Facebook / Meta Pixel until explicit acceptance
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
    fbPixelId: fbId || null,
    blockedByConsent: !allowAnalytics && !allowMarketing,
  };
  window.__COVAL_TRACKERS_STATE__ = runtimeState;
  return runtimeState;
}
