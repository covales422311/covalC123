import crypto from 'node:crypto';
import {
  GATEWAY_DESCRIPTORS,
  type AdapterCreatePaymentInput,
  type AdapterCreatePaymentResult,
  type PaymentGatewayAdapter,
} from './base.ts';

export const DEFAULT_PAYGATE_API_BASE_URL = 'https://api.paygate.to';
export const DEFAULT_PAYGATE_CHECKOUT_ORIGIN = 'https://checkout.paygate.to';

let cachedPayGatePublicKeyPem: string | null = null;
let cachedPayGatePublicKeyFetchedAt = 0;

export function isValidEvmAddress(addr: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test((addr || '').trim());
}

export function isValidBitcoinAddress(addr: string): boolean {
  const clean = (addr || '').trim();
  return /^(bc1[a-zA-HJ-NP-Z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/.test(
    clean
  );
}

export function isValidTronAddress(addr: string): boolean {
  return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test((addr || '').trim());
}

function isBlockedPrivateHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  if (host === '::1' || host === '0.0.0.0') return true;
  // Block IPv4 literals (private, loopback, link-local metadata, or raw public IP)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return true;
  // Block IPv6 literals
  if (host.includes(':')) return true;
  return false;
}

/**
 * Validates and normalizes a PayGate.to HTTPS origin (API endpoint or Cloudflare Worker checkout domain).
 * Blocks non-HTTPS schemes, embedded credentials, loopback, private, and IP-literal hosts.
 */
export function normalizePayGateHttpsUrl(
  rawValue: string | undefined,
  fallbackUrl: string
): { valid: boolean; origin: string; host: string; error?: string } {
  const trimmed = (rawValue || '').trim();
  if (!trimmed) {
    const fb = new URL(fallbackUrl);
    return { valid: true, origin: fb.origin, host: fb.host };
  }
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        origin: fallbackUrl,
        host: new URL(fallbackUrl).host,
        error: 'Seul le protocole HTTPS est autorisé pour les endpoints PayGate.to.',
      };
    }
    if (parsed.username || parsed.password) {
      return {
        valid: false,
        origin: fallbackUrl,
        host: new URL(fallbackUrl).host,
        error: 'Les identifiants intégrés dans l’URL ne sont pas autorisés.',
      };
    }
    if (isBlockedPrivateHost(parsed.hostname)) {
      return {
        valid: false,
        origin: fallbackUrl,
        host: new URL(fallbackUrl).host,
        error: 'Hôte PayGate.to invalide ou privé (utilisez un nom de domaine public HTTPS).',
      };
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return {
      valid: true,
      origin: `${parsed.origin}${cleanPath}`,
      host: parsed.host,
    };
  } catch {
    return {
      valid: false,
      origin: fallbackUrl,
      host: new URL(fallbackUrl).host,
      error: 'Format d’URL PayGate.to invalide (exemple : https://api.paygate.to).',
    };
  }
}

export async function getPayGatePublicKeyPem(
  forceRefresh = false,
  apiBaseUrl?: string
): Promise<string | null> {
  const ageMs = Date.now() - cachedPayGatePublicKeyFetchedAt;
  if (!forceRefresh && cachedPayGatePublicKeyPem && ageMs < 6 * 3600 * 1000) {
    return cachedPayGatePublicKeyPem;
  }
  const baseCheck = normalizePayGateHttpsUrl(apiBaseUrl, DEFAULT_PAYGATE_API_BASE_URL);
  const keyUrl = `${baseCheck.origin}/control/paygate_callback_public.pem`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(keyUrl, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      if (baseCheck.origin !== DEFAULT_PAYGATE_API_BASE_URL) {
        const fbRes = await fetch(
          `${DEFAULT_PAYGATE_API_BASE_URL}/control/paygate_callback_public.pem`
        );
        if (fbRes.ok) {
          const fbPem = (await fbRes.text()).trim();
          if (fbPem.includes('BEGIN PUBLIC KEY')) {
            cachedPayGatePublicKeyPem = fbPem;
            cachedPayGatePublicKeyFetchedAt = Date.now();
            return fbPem;
          }
        }
      }
      return cachedPayGatePublicKeyPem;
    }
    const pem = (await res.text()).trim();
    if (pem.includes('BEGIN PUBLIC KEY')) {
      cachedPayGatePublicKeyPem = pem;
      cachedPayGatePublicKeyFetchedAt = Date.now();
      return pem;
    }
    return cachedPayGatePublicKeyPem;
  } catch {
    return cachedPayGatePublicKeyPem;
  }
}

export async function verifyPayGateRsaSignature(
  rawQueryString: string,
  signatureB64: string | undefined,
  pemOverride?: string,
  apiBaseUrl?: string
): Promise<boolean> {
  if (!rawQueryString || !signatureB64) return false;
  const pem = pemOverride || (await getPayGatePublicKeyPem(false, apiBaseUrl));
  if (!pem) return false;
  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(rawQueryString, 'utf8');
    verifier.end();
    return verifier.verify(pem, signatureB64.trim(), 'base64');
  } catch {
    return false;
  }
}

export function verifyPayGateCallbackToken(
  providedToken: string | undefined,
  expectedSecret: string | undefined
): boolean {
  const expected = (expectedSecret || '').trim();
  if (!expected) return true; // Optional extra token when not configured
  const provided = (providedToken || '').trim();
  if (!provided) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function resolvePayGateCryptoTicker(methodCode: string): {
  ticker: string;
  walletField: 'payoutWalletPolygon';
  coin: string;
  network: string;
  requiredConfirmations: number;
} | null {
  if (methodCode === 'paygate_usdc_polygon') {
    return {
      ticker: 'polygon/usdc',
      walletField: 'payoutWalletPolygon',
      coin: 'USDC',
      network: 'Polygon',
      requiredConfirmations: 12,
    };
  }
  return null;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 9000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
    });
    const text = await response.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(
        `Réponse non-JSON de PayGate.to (HTTP ${response.status})`
      );
    }
    if (!response.ok) {
      const msg =
        typeof (parsed as { error?: string })?.error === 'string'
          ? (parsed as { error: string }).error
          : `HTTP ${response.status}`;
      throw new Error(msg);
    }
    return parsed as T;
  } finally {
    clearTimeout(timer);
  }
}

function buildCallbackUrlWithParams(
  baseCallbackUrl: string,
  orderNumber: string,
  callbackSecret?: string
): string {
  const url = new URL(baseCallbackUrl);
  url.searchParams.set('order', orderNumber);
  const cleanSecret = (callbackSecret || '').trim();
  if (cleanSecret) {
    url.searchParams.set('token', cleanSecret);
  }
  return url.toString();
}

export const paygateAdapter: PaymentGatewayAdapter = {
  descriptor: GATEWAY_DESCRIPTORS.paygate,

  validateConfig(publicConfig) {
    const polygonWallet = (publicConfig.payoutWalletPolygon || '').trim();
    if (!polygonWallet) {
      return {
        valid: false,
        missingFields: ['payoutWalletPolygon'],
        validationError:
          'Adresse de réception USDC Polygon obligatoire pour PayGate.to.',
      };
    }
    if (!isValidEvmAddress(polygonWallet)) {
      return {
        valid: false,
        missingFields: [],
        validationError:
          'Adresse USDC Polygon invalide (format EVM 0x + 40 caractères hexadécimaux requis).',
      };
    }
    const apiCheck = normalizePayGateHttpsUrl(
      publicConfig.apiBaseUrl,
      DEFAULT_PAYGATE_API_BASE_URL
    );
    if (!apiCheck.valid) {
      return {
        valid: false,
        missingFields: [],
        validationError: `Endpoint API dédié invalide : ${apiCheck.error}`,
      };
    }
    const checkoutCheck = normalizePayGateHttpsUrl(
      publicConfig.checkoutDomain,
      DEFAULT_PAYGATE_CHECKOUT_ORIGIN
    );
    if (!checkoutCheck.valid) {
      return {
        valid: false,
        missingFields: [],
        validationError: `Domaine Checkout Cloudflare invalide : ${checkoutCheck.error}`,
      };
    }
    if (publicConfig.btcWallet?.trim() && !isValidBitcoinAddress(publicConfig.btcWallet)) {
      return {
        valid: false,
        missingFields: [],
        validationError: 'Adresse BTC invalide.',
      };
    }
    if (publicConfig.ethWallet?.trim() && !isValidEvmAddress(publicConfig.ethWallet)) {
      return {
        valid: false,
        missingFields: [],
        validationError: 'Adresse ETH/ERC20 invalide (format 0x...).',
      };
    }
    if (publicConfig.trc20Wallet?.trim() && !isValidTronAddress(publicConfig.trc20Wallet)) {
      return {
        valid: false,
        missingFields: [],
        validationError: 'Adresse USDT TRC20 invalide (doit commencer par T).',
      };
    }
    return { valid: true, missingFields: [] };
  },

  async testConnection(_environment, publicConfig, secrets) {
    const checkedAt = new Date().toISOString();
    const validation = this.validateConfig(publicConfig, secrets);
    if (!validation.valid) {
      return {
        ok: false,
        message: validation.validationError || 'Configuration PayGate.to incomplète.',
        checkedAt,
      };
    }

    const apiCheck = normalizePayGateHttpsUrl(
      publicConfig.apiBaseUrl,
      DEFAULT_PAYGATE_API_BASE_URL
    );
    const checkoutCheck = normalizePayGateHttpsUrl(
      publicConfig.checkoutDomain,
      DEFAULT_PAYGATE_CHECKOUT_ORIGIN
    );

    try {
      const convertUrl = `${apiCheck.origin}/control/convert.php?from=EUR&value=100`;
      const data = await fetchJsonWithTimeout<{
        value_coin?: string | number;
        exchange_rate?: string | number;
        status?: string;
      }>(convertUrl);
      const pem = await getPayGatePublicKeyPem(true, apiCheck.origin);
      const usdEstimate = Number(data.value_coin || 0);
      const hasSecretToken = Boolean((secrets.customCallbackSecret || '').trim());
      return {
        ok: true,
        message: `Connexion API PayGate.to vérifiée (100 EUR ≈ ${
          usdEstimate > 0 ? usdEstimate.toFixed(2) : 'OK'
        } USDC Polygon${pem ? ', clé RSA-2048 chargée' : ''}${
          hasSecretToken ? ', jeton callback actif' : ''
        }).`,
        details: `API: ${apiCheck.origin} · Checkout: ${checkoutCheck.origin} · Wallet: ${publicConfig.payoutWalletPolygon}`,
        checkedAt,
      };
    } catch (err) {
      const errMsg =
        err instanceof Error ? err.message : 'Erreur réseau PayGate.to';
      return {
        ok: false,
        message: `Format valide, mais appel API impossible sur ${apiCheck.origin} : ${errMsg}`,
        details:
          'Vérifiez que votre endpoint API dédié PayGate.to est accessible en HTTPS.',
        checkedAt,
      };
    }
  },

  async createPayment(input: AdapterCreatePaymentInput): Promise<AdapterCreatePaymentResult> {
    const validation = this.validateConfig(input.publicConfig, input.secrets);
    if (!validation.valid) {
      return {
        ok: false,
        providerTransactionId: `pg_invalid_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: validation.validationError || 'Configuration PayGate.to invalide.',
      };
    }

    const apiCheck = normalizePayGateHttpsUrl(
      input.publicConfig.apiBaseUrl,
      DEFAULT_PAYGATE_API_BASE_URL
    );
    const checkoutCheck = normalizePayGateHttpsUrl(
      input.publicConfig.checkoutDomain,
      DEFAULT_PAYGATE_CHECKOUT_ORIGIN
    );

    let callbackWithOrder: string;
    try {
      callbackWithOrder = buildCallbackUrlWithParams(
        input.webhookCallbackUrl,
        input.orderNumber,
        input.secrets.customCallbackSecret
      );
    } catch {
      callbackWithOrder = `${input.webhookCallbackUrl}${
        input.webhookCallbackUrl.includes('?') ? '&' : '?'
      }order=${encodeURIComponent(input.orderNumber)}`;
    }

    if (input.methodCategory === 'crypto' && input.methodCode !== 'paygate_usdc_polygon') {
      return {
        ok: false,
        providerTransactionId: `pg_blocked_coin_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage:
          'Restriction sécurité activée : seul le stablecoin USDC sur le réseau Polygon (1 USDC = 1 USD) est accepté.',
      };
    }

    const cryptoSpec = resolvePayGateCryptoTicker(input.methodCode);
    if (cryptoSpec) {
      const targetWallet = (input.publicConfig.payoutWalletPolygon || '').trim();
      try {
        const walletApiUrl = `${apiCheck.origin}/crypto/${
          cryptoSpec.ticker
        }/wallet.php?address=${encodeURIComponent(
          targetWallet
        )}&callback=${encodeURIComponent(callbackWithOrder)}`;
        const walletData = await fetchJsonWithTimeout<{
          address_in?: string;
          callback_url?: string;
          ipn_token?: string;
        }>(walletApiUrl);

        let amountCrypto = input.amountCurrency;
        let rateLabel =
          input.currency === 'USD'
            ? 'Taux fixe : 1 USDC = 1 USD (Polygon)'
            : `Conversion ${input.currency} -> USD (1 USDC = 1 USD)`;
        if (input.currency !== 'USD') {
          try {
            const convUrl = `${apiCheck.origin}/crypto/${
              cryptoSpec.ticker
            }/convert.php?from=${encodeURIComponent(
              input.currency
            )}&value=${encodeURIComponent(String(input.amountCurrency))}`;
            const convData = await fetchJsonWithTimeout<{
              value_coin?: string | number;
              exchange_rate?: string | number;
            }>(convUrl);
            const parsedCoin = Number(convData.value_coin);
            if (Number.isFinite(parsedCoin) && parsedCoin > 0) {
              amountCrypto = Number(parsedCoin.toFixed(2));
              rateLabel = `Parité fixe 1 USDC = 1 USD · Taux ${convData.exchange_rate ?? parsedCoin} (${input.currency}/USDC)`;
            }
          } catch {
            // Keep fallback conversion if convert API temporarily unreachable
          }
        }

        if (!walletData.address_in) {
          throw new Error('PayGate.to n’a pas retourné address_in.');
        }

        const expiresAt = new Date(
          Date.now() + input.expirationMinutes * 60 * 1000
        ).toISOString();

        return {
          ok: true,
          providerTransactionId: walletData.ipn_token || `pg_crypto_${Date.now()}`,
          checkoutUrl: null,
          status: 'pending',
          crypto: {
            coin: 'USDC',
            network: 'Polygon',
            receivingAddress: walletData.address_in,
            amountCrypto,
            referenceCurrency: input.currency,
            referenceAmount: input.amountCurrency,
            exchangeRateInfo: rateLabel,
            fixedParityNote: '1 USDC = 1 USD · Réseau Polygon uniquement (sans KYC)',
            requiredConfirmations: cryptoSpec.requiredConfirmations,
            expiresAt,
            paygateAddressIn: walletData.address_in,
            paygateIpnToken: walletData.ipn_token,
          },
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erreur PayGate Crypto API';
        return {
          ok: false,
          providerTransactionId: `pg_err_${Date.now()}`,
          checkoutUrl: null,
          status: 'failed',
          errorMessage: `PayGate.to Crypto (USDC Polygon) : ${msg}`,
        };
      }
    }

    // Card / Wallet checkout via dedicated PayGate.to API + Cloudflare Worker checkout domain
    const polygonWallet = input.publicConfig.payoutWalletPolygon.trim();
    const affiliateWallet = (input.publicConfig.affiliateWallet || '').trim();
    const merchantProvider = (input.publicConfig.merchantProvider || 'multi').trim();

    try {
      const apiEndpoint = isValidEvmAddress(affiliateWallet)
        ? `${apiCheck.origin}/control/custom-affiliate.php?address=${encodeURIComponent(
            polygonWallet
          )}&callback=${encodeURIComponent(
            callbackWithOrder
          )}&affiliate=${encodeURIComponent(affiliateWallet)}`
        : `${apiCheck.origin}/control/wallet.php?address=${encodeURIComponent(
            polygonWallet
          )}&callback=${encodeURIComponent(callbackWithOrder)}`;

      const walletData = await fetchJsonWithTimeout<{
        address_in?: string;
        callback_url?: string;
        ipn_token?: string;
      }>(apiEndpoint);

      if (!walletData.address_in) {
        throw new Error('Réponse PayGate.to wallet.php incomplète (address_in absent).');
      }

      const checkoutEndpoint =
        merchantProvider && merchantProvider !== 'multi'
          ? `${checkoutCheck.origin}/process-payment.php`
          : `${checkoutCheck.origin}/pay.php`;

      const checkoutParams = new URLSearchParams({
        address: walletData.address_in,
        amount: input.amountCurrency.toFixed(2),
        currency: input.currency,
        email: input.customerEmail,
        domain: checkoutCheck.host,
      });
      if (merchantProvider && merchantProvider !== 'multi') {
        checkoutParams.set('provider', merchantProvider);
      }

      return {
        ok: true,
        providerTransactionId: walletData.ipn_token || walletData.address_in,
        checkoutUrl: `${checkoutEndpoint}?${checkoutParams.toString()}`,
        status: 'initiated',
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur PayGate.to';
      return {
        ok: false,
        providerTransactionId: `pg_card_err_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: `PayGate.to Checkout : ${msg}`,
      };
    }
  },
};
