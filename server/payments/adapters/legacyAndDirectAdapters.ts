import {
  GATEWAY_DESCRIPTORS,
  type AdapterCreatePaymentInput,
  type AdapterCreatePaymentResult,
  type AdapterRefundInput,
  type AdapterRefundResult,
  type GatewayConnectionTestResult,
  type PaymentGatewayAdapter,
} from './base.ts';
import type { GatewayProviderId } from '../types.ts';
import {
  isValidBitcoinAddress,
  isValidEvmAddress,
  isValidTronAddress,
} from './paygateAdapter.ts';

function isValidIban(ibanRaw: string): boolean {
  const clean = (ibanRaw || '').replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(clean)) return false;
  const rearranged = clean.slice(4) + clean.slice(0, 4);
  const numeric = rearranged.replace(/[A-Z]/g, (ch) =>
    String(ch.charCodeAt(0) - 55)
  );
  let remainder = 0;
  for (let i = 0; i < numeric.length; i += 1) {
    remainder = (remainder * 10 + Number(numeric[i])) % 97;
  }
  return remainder === 1;
}

function formatIbanDisplay(ibanRaw: string): string {
  return (ibanRaw || '')
    .replace(/\s+/g, '')
    .toUpperCase()
    .replace(/(.{4})/g, '$1 ')
    .trim();
}

export const stripeAdapter: PaymentGatewayAdapter = {
  descriptor: GATEWAY_DESCRIPTORS.stripe,

  validateConfig(publicConfig, secrets) {
    const missing: string[] = [];
    if (!publicConfig.publishableKey?.trim()) missing.push('publishableKey');
    if (!secrets.secretKey?.trim()) missing.push('secretKey');
    if (missing.length > 0) {
      return {
        valid: false,
        missingFields: missing,
        validationError: `Champs requis manquants : ${missing.join(', ')}`,
      };
    }
    return { valid: true, missingFields: [] };
  },

  async testConnection(environment, publicConfig, secrets) {
    const checkedAt = new Date().toISOString();
    const val = this.validateConfig(publicConfig, secrets);
    if (!val.valid) {
      return { ok: false, message: val.validationError || 'Clés manquantes.', checkedAt };
    }
    const secret = secrets.secretKey.trim();
    if (environment === 'live' && !secret.startsWith('sk_live_')) {
      return {
        ok: false,
        message: 'En environnement Live, la clé secrète Stripe doit commencer par sk_live_.',
        checkedAt,
      };
    }
    try {
      const res = await fetch('https://api.stripe.com/v1/balance', {
        headers: { Authorization: `Bearer ${secret}` },
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: { message?: string } };
        return {
          ok: false,
          message: data.error?.message || `Stripe HTTP ${res.status}`,
          checkedAt,
        };
      }
      return {
        ok: true,
        message: `Connexion Stripe (${environment}) validée avec succès.`,
        checkedAt,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Erreur réseau Stripe',
        checkedAt,
      };
    }
  },

  async createPayment(input: AdapterCreatePaymentInput): Promise<AdapterCreatePaymentResult> {
    const secret = (input.secrets.secretKey || '').trim();
    if (!secret) {
      return {
        ok: false,
        providerTransactionId: `stripe_unconfigured_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: 'Clé secrète Stripe non configurée.',
      };
    }

    const params = new URLSearchParams();
    params.append('mode', 'payment');
    params.append(
      'success_url',
      `${input.appBaseUrl}/?order=${encodeURIComponent(input.orderNumber)}&status=paid`
    );
    params.append(
      'cancel_url',
      `${input.appBaseUrl}/?order=${encodeURIComponent(input.orderNumber)}&status=cancelled`
    );
    params.append('customer_email', input.customerEmail);
    params.append('line_items[0][quantity]', '1');
    params.append('line_items[0][price_data][currency]', input.currency.toLowerCase());
    params.append(
      'line_items[0][price_data][unit_amount]',
      String(Math.round(input.amountCurrency * 100))
    );
    params.append(
      'line_items[0][price_data][product_data][name]',
      `Commande ${input.orderNumber}`
    );
    params.append('metadata[orderNumber]', input.orderNumber);

    try {
      const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secret}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      const data = (await res.json()) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };
      if (!res.ok || !data.id) {
        return {
          ok: false,
          providerTransactionId: `stripe_err_${Date.now()}`,
          checkoutUrl: null,
          status: 'failed',
          errorMessage: data.error?.message || `Stripe HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        providerTransactionId: data.id,
        checkoutUrl: data.url ?? null,
        status: 'initiated',
      };
    } catch (err) {
      return {
        ok: false,
        providerTransactionId: `stripe_net_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: err instanceof Error ? err.message : 'Erreur réseau Stripe',
      };
    }
  },

  async refundPayment(input: AdapterRefundInput): Promise<AdapterRefundResult> {
    const secret = (input.secrets.secretKey || '').trim();
    if (!secret) {
      return {
        ok: false,
        status: 'failed',
        message: 'Clé secrète Stripe requise pour exécuter le remboursement API.',
      };
    }
    try {
      let paymentIntentId = input.providerTransactionId;
      if (paymentIntentId.startsWith('cs_')) {
        const sRes = await fetch(
          `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(
            paymentIntentId
          )}`,
          { headers: { Authorization: `Bearer ${secret}` } }
        );
        const sData = (await sRes.json()) as { payment_intent?: string };
        if (sData.payment_intent) {
          paymentIntentId = sData.payment_intent;
        }
      }
      if (!paymentIntentId.startsWith('pi_') && !paymentIntentId.startsWith('ch_')) {
        return {
          ok: false,
          status: 'failed',
          message:
            'Identifiant PaymentIntent Stripe absent (transaction de démonstration ou non capturée).',
        };
      }

      const params = new URLSearchParams();
      params.append('payment_intent', paymentIntentId);
      params.append('amount', String(Math.round(input.amountEur * 100)));
      const rRes = await fetch('https://api.stripe.com/v1/refunds', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secret}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });
      const rData = (await rRes.json()) as {
        id?: string;
        status?: string;
        error?: { message?: string };
      };
      if (!rRes.ok) {
        return {
          ok: false,
          status: 'failed',
          message: rData.error?.message || `Erreur remboursement Stripe HTTP ${rRes.status}`,
        };
      }
      return {
        ok: true,
        status: rData.status === 'succeeded' ? 'refunded' : 'refund_processing',
        providerRefundId: rData.id,
        message: 'Remboursement Stripe émis.',
      };
    } catch (err) {
      return {
        ok: false,
        status: 'failed',
        message: err instanceof Error ? err.message : 'Erreur API Stripe refund',
      };
    }
  },
};

export const mollieAdapter: PaymentGatewayAdapter = {
  descriptor: GATEWAY_DESCRIPTORS.mollie,

  validateConfig(_publicConfig, secrets) {
    if (!secrets.apiKey?.trim()) {
      return {
        valid: false,
        missingFields: ['apiKey'],
        validationError: 'Clé API Mollie manquante.',
      };
    }
    return { valid: true, missingFields: [] };
  },

  async testConnection(_environment, _publicConfig, secrets) {
    const checkedAt = new Date().toISOString();
    if (!secrets.apiKey?.trim()) {
      return { ok: false, message: 'Clé API Mollie requise.', checkedAt };
    }
    try {
      const res = await fetch('https://api.mollie.com/v2/methods', {
        headers: { Authorization: `Bearer ${secrets.apiKey.trim()}` },
      });
      const data = (await res.json()) as { count?: number; detail?: string };
      if (!res.ok) {
        return {
          ok: false,
          message: data.detail || `Mollie HTTP ${res.status}`,
          checkedAt,
        };
      }
      return {
        ok: true,
        message: `Connexion Mollie validée (${data.count ?? 0} méthodes actives sur le profil).`,
        checkedAt,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Erreur réseau Mollie',
        checkedAt,
      };
    }
  },

  async createPayment(input: AdapterCreatePaymentInput): Promise<AdapterCreatePaymentResult> {
    const apiKey = (input.secrets.apiKey || '').trim();
    if (!apiKey) {
      return {
        ok: false,
        providerTransactionId: `mollie_unconf_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: 'Clé API Mollie manquante.',
      };
    }
    const mollieMethod =
      input.methodCode === 'mollie_applepay'
        ? 'applepay'
        : input.methodCode === 'mollie_banktransfer'
        ? 'banktransfer'
        : 'creditcard';
    try {
      const res = await fetch('https://api.mollie.com/v2/payments', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: {
            currency: input.currency,
            value: input.amountCurrency.toFixed(2),
          },
          description: `Commande ${input.orderNumber}`,
          method: mollieMethod,
          redirectUrl: `${input.appBaseUrl}/?order=${encodeURIComponent(
            input.orderNumber
          )}&status=paid`,
          webhookUrl: input.webhookCallbackUrl,
          metadata: { orderNumber: input.orderNumber },
        }),
      });
      const data = (await res.json()) as {
        id?: string;
        _links?: { checkout?: { href?: string } };
        detail?: string;
      };
      if (!res.ok || !data.id) {
        return {
          ok: false,
          providerTransactionId: `mollie_err_${Date.now()}`,
          checkoutUrl: null,
          status: 'failed',
          errorMessage: data.detail || `Mollie HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        providerTransactionId: data.id,
        checkoutUrl: data._links?.checkout?.href ?? null,
        status: 'initiated',
      };
    } catch (err) {
      return {
        ok: false,
        providerTransactionId: `mollie_net_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: err instanceof Error ? err.message : 'Erreur réseau Mollie',
      };
    }
  },

  async refundPayment(input: AdapterRefundInput): Promise<AdapterRefundResult> {
    const apiKey = (input.secrets.apiKey || '').trim();
    if (!apiKey || !input.providerTransactionId.startsWith('tr_')) {
      return {
        ok: false,
        status: 'failed',
        message: 'Identifiant paiement Mollie (tr_...) ou clé API manquant.',
      };
    }
    try {
      const res = await fetch(
        `https://api.mollie.com/v2/payments/${encodeURIComponent(
          input.providerTransactionId
        )}/refunds`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: {
              currency: input.currency,
              value: input.amountEur.toFixed(2),
            },
            description: input.reason || 'Remboursement commande',
          }),
        }
      );
      const data = (await res.json()) as { id?: string; detail?: string };
      if (!res.ok) {
        return {
          ok: false,
          status: 'failed',
          message: data.detail || `Mollie refund HTTP ${res.status}`,
        };
      }
      return {
        ok: true,
        status: 'refund_processing',
        providerRefundId: data.id,
        message: 'Remboursement Mollie soumis au traitement.',
      };
    } catch (err) {
      return {
        ok: false,
        status: 'failed',
        message: err instanceof Error ? err.message : 'Erreur remboursement Mollie',
      };
    }
  },
};

export const paypalAdapter: PaymentGatewayAdapter = {
  descriptor: GATEWAY_DESCRIPTORS.paypal,

  validateConfig(publicConfig, secrets) {
    const missing: string[] = [];
    if (!publicConfig.clientId?.trim()) missing.push('clientId');
    if (!secrets.clientSecret?.trim()) missing.push('clientSecret');
    if (missing.length > 0) {
      return {
        valid: false,
        missingFields: missing,
        validationError: `Champs PayPal manquants : ${missing.join(', ')}`,
      };
    }
    return { valid: true, missingFields: [] };
  },

  async testConnection(environment, publicConfig, secrets) {
    const checkedAt = new Date().toISOString();
    const val = this.validateConfig(publicConfig, secrets);
    if (!val.valid) {
      return { ok: false, message: val.validationError || 'Identifiants requis.', checkedAt };
    }
    const baseUrl =
      environment === 'live'
        ? 'https://api-m.paypal.com'
        : 'https://api-m.sandbox.paypal.com';
    try {
      const auth = Buffer.from(
        `${publicConfig.clientId.trim()}:${secrets.clientSecret.trim()}`
      ).toString('base64');
      const res = await fetch(`${baseUrl}/v1/oauth2/token`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });
      const data = (await res.json()) as { access_token?: string; error_description?: string };
      if (!res.ok || !data.access_token) {
        return {
          ok: false,
          message: data.error_description || `PayPal OAuth HTTP ${res.status}`,
          checkedAt,
        };
      }
      return {
        ok: true,
        message: `Authentification OAuth2 PayPal (${environment}) réussie.`,
        checkedAt,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Erreur réseau PayPal',
        checkedAt,
      };
    }
  },

  async createPayment(input: AdapterCreatePaymentInput): Promise<AdapterCreatePaymentResult> {
    const clientId = (input.publicConfig.clientId || '').trim();
    const clientSecret = (input.secrets.clientSecret || '').trim();
    if (!clientId || !clientSecret) {
      return {
        ok: false,
        providerTransactionId: `pp_unconf_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: 'Identifiants PayPal manquants.',
      };
    }
    const baseUrl =
      input.environment === 'live'
        ? 'https://api-m.paypal.com'
        : 'https://api-m.sandbox.paypal.com';
    try {
      const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const tokenRes = await fetch(`${baseUrl}/v1/oauth2/token`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });
      const tokenData = (await tokenRes.json()) as { access_token?: string };
      if (!tokenRes.ok || !tokenData.access_token) {
        return {
          ok: false,
          providerTransactionId: `pp_auth_err_${Date.now()}`,
          checkoutUrl: null,
          status: 'failed',
          errorMessage: 'Échec authentification PayPal.',
        };
      }
      const orderRes = await fetch(`${baseUrl}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: input.orderNumber,
              description: `Commande ${input.orderNumber}`,
              amount: {
                currency_code: input.currency,
                value: input.amountCurrency.toFixed(2),
              },
            },
          ],
          application_context: {
            return_url: `${input.appBaseUrl}/?order=${encodeURIComponent(
              input.orderNumber
            )}&status=paid`,
            cancel_url: `${input.appBaseUrl}/?order=${encodeURIComponent(
              input.orderNumber
            )}&status=cancelled`,
          },
        }),
      });
      const orderData = (await orderRes.json()) as {
        id?: string;
        links?: { rel: string; href: string }[];
        message?: string;
      };
      if (!orderRes.ok || !orderData.id) {
        return {
          ok: false,
          providerTransactionId: `pp_ord_err_${Date.now()}`,
          checkoutUrl: null,
          status: 'failed',
          errorMessage: orderData.message || 'Erreur création commande PayPal.',
        };
      }
      return {
        ok: true,
        providerTransactionId: orderData.id,
        checkoutUrl:
          orderData.links?.find((l) => l.rel === 'approve')?.href ?? null,
        status: 'initiated',
      };
    } catch (err) {
      return {
        ok: false,
        providerTransactionId: `pp_net_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: err instanceof Error ? err.message : 'Erreur réseau PayPal',
      };
    }
  },
};

export const DEFAULT_BANK_TRANSFER_INSTRUCTION =
  "Afin de sécuriser votre transaction et d'éviter les blocages de plafonds de carte bancaire, notre service financier traite votre commande de manière prioritaire par virement bancaire. Un conseiller de l'équipe LIBERTY SPORT vous contactera par téléphone sous 2h pour valider les modalités de livraison.";

export const bankTransferAdapter: PaymentGatewayAdapter = {
  descriptor: GATEWAY_DESCRIPTORS.bank_transfer,

  validateConfig(publicConfig) {
    const missing: string[] = [];
    if (!publicConfig.beneficiaryName?.trim()) missing.push('beneficiaryName');
    if (!publicConfig.bankName?.trim()) missing.push('bankName');
    if (!publicConfig.iban?.trim()) missing.push('iban');
    if (!publicConfig.bic?.trim()) missing.push('bic');
    if (missing.length > 0) {
      return {
        valid: false,
        missingFields: missing,
        validationError: `Coordonnées bancaires incomplètes (${missing.join(', ')}).`,
      };
    }
    if (!isValidIban(publicConfig.iban)) {
      return {
        valid: false,
        missingFields: [],
        validationError: 'Format ou clé de contrôle IBAN (MOD 97) invalide.',
      };
    }
    if (!/^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(publicConfig.bic.trim().toUpperCase())) {
      return {
        valid: false,
        missingFields: [],
        validationError: 'Code BIC / SWIFT invalide (8 ou 11 caractères).',
      };
    }
    return { valid: true, missingFields: [] };
  },

  async testConnection(_environment, publicConfig) {
    const checkedAt = new Date().toISOString();
    const val = this.validateConfig(publicConfig, {});
    if (!val.valid) {
      return {
        ok: false,
        message: val.validationError || 'Coordonnées bancaires invalides.',
        checkedAt,
      };
    }
    return {
      ok: true,
      message: `IBAN vérifié (${formatIbanDisplay(publicConfig.iban).slice(0, 9)}••••) · BIC ${publicConfig.bic.toUpperCase()} prêt pour virements.`,
      checkedAt,
    };
  },

  async createPayment(input: AdapterCreatePaymentInput): Promise<AdapterCreatePaymentResult> {
    const val = this.validateConfig(input.publicConfig, {});
    if (!val.valid) {
      return {
        ok: false,
        providerTransactionId: `bank_invalid_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: val.validationError,
      };
    }
    const uniqueRef = `VIR-${input.orderNumber}-${Math.floor(1000 + Math.random() * 9000)}`;
    const instructionText =
      (input.publicConfig.priorityInstruction || '').trim() ||
      DEFAULT_BANK_TRANSFER_INSTRUCTION;
    return {
      ok: true,
      providerTransactionId: uniqueRef,
      checkoutUrl: null,
      status: 'pending',
      bankTransfer: {
        ibanMaskedOrDisplay: formatIbanDisplay(input.publicConfig.iban),
        bic: input.publicConfig.bic.trim().toUpperCase(),
        beneficiaryName: input.publicConfig.beneficiaryName.trim(),
        bankName: input.publicConfig.bankName.trim(),
        paymentReference: uniqueRef,
        instructionText,
      },
    };
  },
};

const DIRECT_CRYPTO_METHOD_MAP: Record<
  string,
  { field: string; coin: string; network: string; confirmations: number }
> = {
  direct_usdt_trc20: {
    field: 'usdtTrc20Address',
    coin: 'USDT',
    network: 'TRC20',
    confirmations: 19,
  },
  direct_usdt_erc20: {
    field: 'usdtErc20Address',
    coin: 'USDT',
    network: 'ERC20',
    confirmations: 12,
  },
  direct_usdt_polygon: {
    field: 'usdtPolygonAddress',
    coin: 'USDT',
    network: 'Polygon',
    confirmations: 12,
  },
  direct_usdt_bep20: {
    field: 'usdtBep20Address',
    coin: 'USDT',
    network: 'BEP20',
    confirmations: 15,
  },
  direct_usdc_polygon: {
    field: 'usdcPolygonAddress',
    coin: 'USDC',
    network: 'Polygon',
    confirmations: 12,
  },
  direct_usdc_erc20: {
    field: 'usdcErc20Address',
    coin: 'USDC',
    network: 'ERC20',
    confirmations: 12,
  },
  direct_usdc_base: {
    field: 'usdcBaseAddress',
    coin: 'USDC',
    network: 'Base',
    confirmations: 10,
  },
  direct_btc_mainnet: {
    field: 'btcAddress',
    coin: 'BTC',
    network: 'Bitcoin',
    confirmations: 2,
  },
  direct_eth_mainnet: {
    field: 'ethAddress',
    coin: 'ETH',
    network: 'Ethereum',
    confirmations: 12,
  },
};

export const cryptoDirectAdapter: PaymentGatewayAdapter = {
  descriptor: GATEWAY_DESCRIPTORS.crypto_direct,

  validateConfig(publicConfig) {
    const entries = Object.values(DIRECT_CRYPTO_METHOD_MAP);
    const configured = entries.filter((item) =>
      Boolean((publicConfig[item.field] || '').trim())
    );
    if (configured.length === 0) {
      return {
        valid: false,
        missingFields: ['usdtTrc20Address'],
        validationError:
          'Renseignez au moins une adresse de réception crypto (ex: USDT TRC20, USDC Polygon, BTC ou ETH).',
      };
    }

    for (const item of configured) {
      const addr = (publicConfig[item.field] || '').trim();
      if (item.network === 'TRC20' && !isValidTronAddress(addr)) {
        return {
          valid: false,
          missingFields: [],
          validationError: `Adresse ${item.coin} ${item.network} invalide (doit commencer par T).`,
        };
      }
      if (item.network === 'Bitcoin' && !isValidBitcoinAddress(addr)) {
        return {
          valid: false,
          missingFields: [],
          validationError: `Adresse BTC Mainnet invalide.`,
        };
      }
      if (
        ['ERC20', 'Polygon', 'BEP20', 'Base', 'Ethereum'].includes(item.network) &&
        !isValidEvmAddress(addr)
      ) {
        return {
          valid: false,
          missingFields: [],
          validationError: `Adresse ${item.coin} ${item.network} invalide (format 0x...).`,
        };
      }
    }

    return { valid: true, missingFields: [] };
  },

  async testConnection(_environment, publicConfig) {
    const checkedAt = new Date().toISOString();
    const val = this.validateConfig(publicConfig, {});
    if (!val.valid) {
      return {
        ok: false,
        message: val.validationError || 'Adresses crypto invalides.',
        checkedAt,
      };
    }
    const activeNetworks = Object.values(DIRECT_CRYPTO_METHOD_MAP)
      .filter((item) => Boolean((publicConfig[item.field] || '').trim()))
      .map((item) => `${item.coin}/${item.network}`);
    return {
      ok: true,
      message: `${activeNetworks.length} réseau(x) crypto validé(s) : ${activeNetworks.join(', ')}.`,
      checkedAt,
    };
  },

  async createPayment(input: AdapterCreatePaymentInput): Promise<AdapterCreatePaymentResult> {
    const spec = DIRECT_CRYPTO_METHOD_MAP[input.methodCode];
    if (!spec) {
      return {
        ok: false,
        providerTransactionId: `crypto_unknown_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: `Réseau crypto non reconnu (${input.methodCode}).`,
      };
    }
    const receivingAddress = (input.publicConfig[spec.field] || '').trim();
    if (!receivingAddress) {
      return {
        ok: false,
        providerTransactionId: `crypto_unconf_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: `Aucune adresse configurée pour ${spec.coin} (${spec.network}).`,
      };
    }

    // Approximate conversion rate via public CoinGecko or PayGate convert if stablecoin/BTC/ETH
    let amountCrypto = input.amountEur;
    let exchangeRateInfo = `Référence ${input.amountCurrency.toFixed(2)} ${input.currency}`;
    try {
      if (spec.coin === 'USDT' || spec.coin === 'USDC') {
        const res = await fetch(
          `https://api.paygate.to/control/convert.php?from=${encodeURIComponent(
            input.currency
          )}&value=${encodeURIComponent(String(input.amountCurrency))}`
        );
        if (res.ok) {
          const data = (await res.json()) as { value_coin?: string | number };
          const converted = Number(data.value_coin);
          if (Number.isFinite(converted) && converted > 0) {
            amountCrypto = Number(converted.toFixed(2));
            exchangeRateInfo = `Conversion ${input.currency} -> ${spec.coin} via PayGate.to`;
          }
        }
      } else {
        const coinId = spec.coin === 'BTC' ? 'bitcoin' : 'ethereum';
        const res = await fetch(
          `https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=${input.currency.toLowerCase()}`
        );
        if (res.ok) {
          const data = (await res.json()) as Record<string, Record<string, number>>;
          const unitPrice = data?.[coinId]?.[input.currency.toLowerCase()];
          if (Number.isFinite(unitPrice) && unitPrice > 0) {
            amountCrypto = Number((input.amountCurrency / unitPrice).toFixed(6));
            exchangeRateInfo = `1 ${spec.coin} = ${unitPrice} ${input.currency}`;
          }
        }
      }
    } catch {
      if (spec.coin === 'USDT' || spec.coin === 'USDC') {
        amountCrypto = Number((input.amountEur * 1.08).toFixed(2));
        exchangeRateInfo = `Taux indicatif EUR/${spec.coin} (1,08)`;
      } else if (spec.coin === 'BTC') {
        amountCrypto = Number((input.amountEur / 85000).toFixed(6));
        exchangeRateInfo = 'Taux indicatif BTC (à vérifier avant validation TxID)';
      } else {
        amountCrypto = Number((input.amountEur / 3100).toFixed(5));
        exchangeRateInfo = 'Taux indicatif ETH (à vérifier avant validation TxID)';
      }
    }

    const expiresAt = new Date(
      Date.now() + input.expirationMinutes * 60 * 1000
    ).toISOString();

    return {
      ok: true,
      providerTransactionId: `CRYPTO-${spec.coin}-${spec.network}-${Date.now()}`,
      checkoutUrl: null,
      status: 'pending',
      crypto: {
        coin: spec.coin,
        network: spec.network,
        receivingAddress,
        amountCrypto,
        referenceCurrency: input.currency,
        referenceAmount: input.amountCurrency,
        exchangeRateInfo,
        requiredConfirmations: spec.confirmations,
        expiresAt,
      },
    };
  },
};

export const nowpaymentsAdapter: PaymentGatewayAdapter = {
  descriptor: GATEWAY_DESCRIPTORS.nowpayments,

  validateConfig(publicConfig, secrets) {
    const apiKey = (secrets.apiKey || '').trim();
    if (!apiKey) {
      return {
        valid: false,
        missingFields: ['apiKey'],
        validationError: 'Clé API NOWPayments requise pour les versements automatiques sans KYC.',
      };
    }
    const wallet = (publicConfig.payoutWalletPolygon || '').trim();
    if (wallet && !isValidEvmAddress(wallet)) {
      return {
        valid: false,
        missingFields: [],
        validationError: 'Adresse Polygon USDC invalide (format 0x... de 42 caractères requis).',
      };
    }
    return { valid: true, missingFields: [] };
  },

  async testConnection(environment, publicConfig, secrets) {
    const checkedAt = new Date().toISOString();
    const val = this.validateConfig(publicConfig, secrets);
    if (!val.valid) {
      return {
        ok: false,
        message: val.validationError || 'Clé API NOWPayments manquante.',
        checkedAt,
      };
    }
    const baseUrl =
      environment === 'sandbox'
        ? 'https://api-sandbox.nowpayments.io'
        : 'https://api.nowpayments.io';
    try {
      const statusRes = await fetch(`${baseUrl}/v1/status`);
      const estRes = await fetch(
        `${baseUrl}/v1/estimate?amount=100&currency_from=usd&currency_to=usdcmatic`,
        {
          headers: { 'x-api-key': secrets.apiKey.trim() },
        }
      );
      if (!estRes.ok) {
        const errData = (await estRes.json().catch(() => ({}))) as { message?: string };
        return {
          ok: false,
          message: errData.message || `Clé API NOWPayments rejetée (HTTP ${estRes.status}).`,
          checkedAt,
        };
      }
      const statusData = (await statusRes.json().catch(() => ({}))) as { message?: string };
      return {
        ok: true,
        message: `Connexion NOWPayments (${environment}) validée · Paire USDC Polygon (usdcmatic, 1 USDC = 1 USD) prête sans KYC.`,
        details: statusData.message ? `Statut API : ${statusData.message}` : undefined,
        checkedAt,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : 'Erreur réseau NOWPayments.',
        checkedAt,
      };
    }
  },

  async createPayment(input: AdapterCreatePaymentInput): Promise<AdapterCreatePaymentResult> {
    if (input.methodCode !== 'nowpayments_usdc_polygon') {
      return {
        ok: false,
        providerTransactionId: `np_restricted_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage:
          'Restriction sécurité activée : seul le stablecoin USDC sur réseau Polygon (1 USDC = 1 USD) est autorisé.',
      };
    }

    const val = this.validateConfig(input.publicConfig, input.secrets);
    if (!val.valid) {
      return {
        ok: false,
        providerTransactionId: `np_unconf_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: val.validationError || 'Configuration NOWPayments invalide.',
      };
    }

    const apiKey = input.secrets.apiKey.trim();
    const baseUrl =
      input.environment === 'sandbox'
        ? 'https://api-sandbox.nowpayments.io'
        : 'https://api.nowpayments.io';

    const bodyPayload: Record<string, unknown> = {
      price_amount: Number(input.amountCurrency.toFixed(2)),
      price_currency: input.currency.toLowerCase(),
      pay_currency: 'usdcmatic',
      ipn_callback_url: input.webhookCallbackUrl,
      order_id: input.orderNumber,
      order_description: `Commande ${input.orderNumber} · USDC Polygon (1 USDC = 1 USD)`,
      is_fixed_rate: true,
    };
    const payoutWallet = (input.publicConfig.payoutWalletPolygon || '').trim();
    if (payoutWallet) {
      bodyPayload.payout_address = payoutWallet;
      bodyPayload.payout_currency = 'usdcmatic';
    }

    try {
      const res = await fetch(`${baseUrl}/v1/payment`, {
        method: 'POST',
        headers: {
          'x-api-key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(bodyPayload),
      });
      const data = (await res.json()) as {
        payment_id?: string | number;
        pay_address?: string;
        pay_amount?: number;
        expiration_estimate_date?: string;
        message?: string;
      };
      if (!res.ok || !data.payment_id || !data.pay_address) {
        return {
          ok: false,
          providerTransactionId: `np_err_${Date.now()}`,
          checkoutUrl: null,
          status: 'failed',
          errorMessage: data.message || `NOWPayments HTTP ${res.status}`,
        };
      }

      const expiresAt =
        data.expiration_estimate_date ||
        new Date(Date.now() + input.expirationMinutes * 60 * 1000).toISOString();

      return {
        ok: true,
        providerTransactionId: String(data.payment_id),
        checkoutUrl: null,
        status: 'pending',
        crypto: {
          coin: 'USDC',
          network: 'Polygon',
          receivingAddress: data.pay_address,
          amountCrypto: Number(data.pay_amount || input.amountCurrency),
          referenceCurrency: input.currency,
          referenceAmount: input.amountCurrency,
          exchangeRateInfo:
            input.currency === 'USD'
              ? 'Taux fixe : 1 USDC = 1 USD (NOWPayments · Polygon)'
              : `Taux fixe ${input.currency} -> USDC Polygon (1 USDC = 1 USD)`,
          fixedParityNote: '1 USDC = 1 USD · Réseau Polygon uniquement (sans KYC)',
          requiredConfirmations: 12,
          expiresAt,
        },
      };
    } catch (err) {
      return {
        ok: false,
        providerTransactionId: `np_net_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: err instanceof Error ? err.message : 'Erreur réseau NOWPayments',
      };
    }
  },
};

export function createScaffoldAdapter(
  providerId: Extract<
    GatewayProviderId,
    'paymegate' | 'oxapay' | 'plisio' | 'btcpay'
  >
): PaymentGatewayAdapter {
  const descriptor = GATEWAY_DESCRIPTORS[providerId];
  return {
    descriptor,
    validateConfig(publicConfig, secrets) {
      const missing = descriptor.credentialFields
        .filter((f) => f.required)
        .filter((f) => {
          const val = f.secret ? secrets[f.key] : publicConfig[f.key];
          return !val || !val.trim();
        })
        .map((f) => f.key);
      if (missing.length > 0) {
        return {
          valid: false,
          missingFields: missing,
          validationError: `Champs requis manquants : ${missing.join(', ')}`,
        };
      }
      return { valid: true, missingFields: [] };
    },
    async testConnection(): Promise<GatewayConnectionTestResult> {
      return {
        ok: false,
        message: `Adaptateur ${descriptor.displayName} enregistré comme connecteur évolutif (non connecté en production).`,
        details:
          'Ce prestataire dispose d’un adaptateur structuré prêt pour implémentation API dédiée.',
        checkedAt: new Date().toISOString(),
      };
    },
    async createPayment(): Promise<AdapterCreatePaymentResult> {
      return {
        ok: false,
        providerTransactionId: `${providerId}_scaffold_${Date.now()}`,
        checkoutUrl: null,
        status: 'failed',
        errorMessage: `Le prestataire ${descriptor.displayName} est un adaptateur évolutif non encore activé pour les transactions réelles.`,
      };
    },
  };
}
