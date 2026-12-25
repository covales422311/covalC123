import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { OrderRecord, Product, StoreSettings } from '../../src/types/store.ts';
import {
  checkLiveSupabaseConnectivity,
  getSupabaseConnectionInfo,
  getSupabaseServiceClient,
  initSupabaseClients,
  pushOrderStatusToSupabase,
  pushOrderToSupabase,
} from '../supabaseSync.ts';
import {
  decryptSecretValue,
  encryptSecretValue,
  maskSecretValue,
  redactParamsForAudit,
} from './secretsVault.ts';
import { getGatewayAdapter, listGatewayDescriptors } from './adapters/registry.ts';
import { GATEWAY_DESCRIPTORS } from './adapters/base.ts';
import { DEFAULT_BANK_TRANSFER_INSTRUCTION } from './adapters/legacyAndDirectAdapters.ts';
import { resolveServerDataDir } from '../dataDir.ts';
import type {
  GatewayConfigStatus,
  GatewayEnvironment,
  GatewayMaskedView,
  GatewayProviderId,
  GatewayStoredRecord,
  PaymentDashboardStats,
  PaymentEventRecord,
  PaymentHubPersistenceDiagnostics,
  PaymentHubSettings,
  PaymentMethodCategory,
  PaymentMethodRecord,
  PaymentNotificationRecord,
  PaymentReconciliationRecord,
  PaymentRefundRecord,
  PaymentRiskFlagRecord,
  PaymentsHubStateFile,
  PaymentTransactionRecord,
  PaymentTransactionStatus,
  PaymentWebhookLogRecord,
  PublicPaymentMethodItem,
  VolumeMilestoneStatus,
} from './types.ts';

const DATA_DIR = resolveServerDataDir();
const PAYMENTS_STATE_FILE = path.join(DATA_DIR, 'payments-state.json');

const VOLUME_MILESTONES_EUR = [1000, 3000, 5000, 10000, 15000, 20000];

const DEFAULT_HUB_SETTINGS: PaymentHubSettings = {
  defaultCurrency: 'EUR',
  publicWebhookBaseUrl: (process.env.APP_URL || '').trim(),
  cryptoExpirationMinutes: 45,
  bankTransferExpirationDays: 5,
  highValueAlertThresholdEur: 8000,
  autoReconcileConfirmed: true,
  activeMilestonesEur: [...VOLUME_MILESTONES_EUR],
};

let hubState: PaymentsHubStateFile = {
  gateways: [],
  methods: [],
  transactions: [],
  events: [],
  refunds: [],
  reconciliations: [],
  webhookLogs: [],
  riskFlags: [],
  notifications: [],
  settings: structuredClone(DEFAULT_HUB_SETTINGS),
};

export async function getPersistenceDiagnostics(): Promise<PaymentHubPersistenceDiagnostics> {
  const conn = getSupabaseConnectionInfo();
  const live = await checkLiveSupabaseConnectivity();
  return {
    localVaultEncrypted: true,
    supabaseServiceRoleConfigured: conn.serviceRoleConfigured,
    masterKeyEnvSet: Boolean(
      process.env.PAYMENT_SECRETS_MASTER_KEY &&
        process.env.PAYMENT_SECRETS_MASTER_KEY.trim().length >= 16
    ),
    supabaseUrl: conn.url,
    supabaseStoreConnected: live.storeReachable,
    supabasePaymentTablesPresent: live.paymentTablesPresent,
    supabaseOrdersCount: live.ordersInSupabaseCount,
    supabaseProductsCount: live.productsInSupabaseCount,
  };
}

async function persistHubState(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${PAYMENTS_STATE_FILE}.${Date.now()}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(hubState, null, 2), 'utf8');
  await fs.rename(tmpFile, PAYMENTS_STATE_FILE);
}

async function tryWriteThroughSupabase(
  table: string,
  row: Record<string, unknown>,
  mode: 'upsert' | 'insert' = 'upsert'
): Promise<void> {
  const sb = getSupabaseServiceClient();
  if (!sb) return;
  try {
    if (mode === 'insert') {
      await sb.from(table).insert(row);
    } else {
      await sb.from(table).upsert(row);
    }
  } catch {
    // Non-blocking: local encrypted vault remains authoritative if service_role is absent
  }
}

function mapGatewayCategoryForDb(
  providerId: GatewayProviderId
): 'card_wallet' | 'bank_transfer' | 'crypto' | 'multi' {
  if (providerId === 'bank_transfer') return 'bank_transfer';
  if (
    providerId === 'crypto_direct' ||
    providerId === 'oxapay' ||
    providerId === 'plisio' ||
    providerId === 'nowpayments' ||
    providerId === 'btcpay'
  ) {
    return 'crypto';
  }
  if (providerId === 'paygate' || providerId === 'paymegate') return 'multi';
  return 'card_wallet';
}

function mapGatewayIntegrationForDb(
  status: GatewayStoredRecord['integrationStatus']
): 'integrated' | 'ready_for_config' | 'adapter_scaffold' {
  return status === 'live_implemented' ? 'integrated' : 'adapter_scaffold';
}

function mapGatewayConfigStatusForDb(
  status: GatewayConfigStatus
): 'active' | 'inactive' | 'incomplete' | 'error' | 'test_passed' {
  if (status === 'active') return 'active';
  if (status === 'test_passed') return 'test_passed';
  if (status === 'test_failed') return 'error';
  if (status === 'disabled') return 'inactive';
  return 'incomplete';
}

async function syncGatewayToSupabase(gw: GatewayStoredRecord): Promise<void> {
  const sb = getSupabaseServiceClient();
  if (!sb) return;
  const desc = GATEWAY_DESCRIPTORS[gw.providerId];
  await tryWriteThroughSupabase('payment_gateways', {
    id: gw.id,
    provider_id: gw.providerId,
    display_name: gw.displayName,
    category: mapGatewayCategoryForDb(gw.providerId),
    integration_status: mapGatewayIntegrationForDb(gw.integrationStatus),
    enabled: gw.enabled,
    mode: gw.environment === 'live' ? 'live' : 'sandbox',
    config_status: mapGatewayConfigStatusForDb(gw.configStatus),
    public_config: gw.publicConfig,
    supported_methods: desc ? desc.defaultMethods.map((m) => m.code) : [],
    last_checked_at: gw.lastCheckedAt,
    last_check_ok: gw.lastCheckOk,
    last_check_message: gw.lastCheckMessage,
    created_at: gw.createdAt,
    updated_at: gw.updatedAt,
  });

  if (Object.keys(gw.encryptedSecrets || {}).length > 0) {
    const masked: Record<string, string> = {};
    for (const [k, v] of Object.entries(gw.encryptedSecrets)) {
      if (!v) continue;
      const plain = await decryptSecretValue(v);
      if (plain) masked[k] = maskSecretValue(plain);
    }
    await tryWriteThroughSupabase('payment_gateway_secrets', {
      gateway_id: gw.id,
      encrypted_payload: JSON.stringify(gw.encryptedSecrets),
      masked_summary: masked,
      key_version: 1,
      updated_at: gw.updatedAt,
    });
  }

  if (gw.providerId === 'paygate') {
    await tryWriteThroughSupabase('payment_settings', {
      id: 'default',
      paygate_enabled: gw.enabled,
      paygate_wallet_polygon: (gw.publicConfig?.payoutWalletPolygon || '').trim() || null,
      paygate_api_base_url:
        (gw.publicConfig?.apiBaseUrl || '').trim() || 'https://api.paygate.to',
      paygate_checkout_domain:
        (gw.publicConfig?.checkoutDomain || '').trim() || 'https://checkout.paygate.to',
      paygate_callback_secret_configured: Boolean(
        gw.encryptedSecrets?.customCallbackSecret
      ),
      updated_at: gw.updatedAt,
    });
  }
}

function syncPaymentMethodToSupabase(method: PaymentMethodRecord): void {
  const desc = GATEWAY_DESCRIPTORS[method.providerId];
  void tryWriteThroughSupabase('payment_methods', {
    id: method.id,
    gateway_id: method.gatewayId,
    method_code: method.code,
    label: method.label,
    family: method.category,
    network: method.network ?? null,
    enabled: method.enabled,
    currencies: ['EUR', 'USD', 'GBP', 'CHF'],
    fee_percent: desc?.estimatedFeePercent ?? 0,
    fee_fixed_eur: desc?.estimatedFixedFeeEur ?? 0,
    updated_at: new Date().toISOString(),
  });
}

function syncTransactionToSupabase(tx: PaymentTransactionRecord): void {
  const isReceived =
    tx.status === 'confirmed' ||
    tx.status === 'partially_refunded' ||
    tx.status === 'refunded';
  void tryWriteThroughSupabase('payment_transactions', {
    id: tx.id,
    order_number: tx.orderNumber,
    idempotency_key: tx.idempotencyKey,
    gateway_id: tx.gatewayId,
    provider_id: tx.providerId,
    method_code: tx.methodCode,
    payment_family: tx.methodCategory,
    status: tx.status,
    amount_expected: tx.amountEur,
    amount_received: isReceived ? tx.amountEur : 0,
    fee_estimated: tx.estimatedFeeEur,
    fee_actual: tx.actualFeeEur,
    net_amount: tx.netAmountEur,
    currency: tx.currency,
    external_reference: tx.providerTransactionId,
    checkout_url: tx.checkoutUrl,
    customer_email: tx.customerEmail,
    customer_name: tx.customerName,
    verified_server_side: tx.verifiedServerSide,
    crypto_details: tx.crypto ?? null,
    bank_transfer_details: tx.bankTransfer ?? null,
    metadata: {
      countryCode: tx.countryCode,
      paymentPlan: tx.paymentPlan,
      environment: tx.environment,
      providerName: tx.providerName,
      methodLabel: tx.methodLabel,
      refundedAmountEur: tx.refundedAmountEur,
      lastError: tx.lastError,
    },
    expires_at: tx.crypto?.expiresAt ?? null,
    confirmed_at: tx.confirmedAt,
    created_at: tx.createdAt,
    updated_at: tx.updatedAt,
  });
}

function syncReconciliationToSupabase(
  rec: PaymentReconciliationRecord,
  tx?: PaymentTransactionRecord
): void {
  const recStatus =
    rec.status === 'matched'
      ? rec.method === 'manual'
        ? 'matched_manual'
        : 'matched_auto'
      : rec.status === 'discrepancy'
      ? 'discrepancy'
      : 'pending';
  void tryWriteThroughSupabase('payment_reconciliation', {
    id: rec.id,
    order_number: rec.orderNumber,
    transaction_id: rec.transactionId,
    expected_amount_eur: rec.expectedAmountEur,
    received_amount_eur: rec.providerConfirmedAmountEur ?? 0,
    fees_eur: tx ? tx.actualFeeEur ?? tx.estimatedFeeEur : 0,
    refunded_eur: tx?.refundedAmountEur ?? 0,
    net_settled_eur: tx?.netAmountEur ?? 0,
    variance_eur: rec.varianceEur,
    reconciliation_status: recStatus,
    notes: rec.note ?? null,
    reconciled_at: rec.reconciledAt,
    updated_at: rec.updatedAt,
  });
}

function buildDefaultGatewaysAndMethods(
  legacySettings: StoreSettings
): { gateways: GatewayStoredRecord[]; methods: PaymentMethodRecord[] } {
  const now = new Date().toISOString();
  const gateways: GatewayStoredRecord[] = [];
  const methods: PaymentMethodRecord[] = [];

  const createGatewayEntry = (
    providerId: GatewayProviderId,
    environment: GatewayEnvironment,
    enabled: boolean,
    publicConfig: Record<string, string>
  ): GatewayStoredRecord => {
    const desc = GATEWAY_DESCRIPTORS[providerId];
    const gwId = `gw_${providerId}_default`;
    const gw: GatewayStoredRecord = {
      id: gwId,
      providerId,
      displayName: desc.displayName,
      environment,
      enabled,
      integrationStatus: desc.integrationStatus,
      configStatus: 'unconfigured',
      publicConfig,
      encryptedSecrets: {},
      secretUpdatedAt: {},
      lastCheckedAt: null,
      lastCheckOk: null,
      lastCheckMessage: null,
      webhookUrlPath: `/api/payments/webhooks/${providerId}`,
      createdAt: now,
      updatedAt: now,
    };
    desc.defaultMethods.forEach((m, index) => {
      methods.push({
        id: `pm_${gwId}_${m.code}`,
        gatewayId: gwId,
        providerId,
        code: m.code,
        label: m.label,
        category: m.category,
        network: m.network,
        assetSymbol: m.assetSymbol,
        description: m.description,
        enabled: true,
        displayOrder: index + 1,
      });
    });
    return gw;
  };

  gateways.push(
    createGatewayEntry('paygate', 'live', false, {
      payoutWalletPolygon: (process.env.PAYGATE_POLYGON_WALLET || '').trim(),
      apiBaseUrl: 'https://api.paygate.to',
      checkoutDomain: 'https://checkout.paygate.to',
      merchantProvider: 'multi',
    })
  );
  gateways.push(
    createGatewayEntry(
      'stripe',
      legacySettings.payments.stripe.mode === 'live' ? 'live' : 'sandbox',
      false,
      {
        publishableKey: legacySettings.payments.stripe.publishableKey || '',
      }
    )
  );
  gateways.push(
    createGatewayEntry(
      'mollie',
      legacySettings.payments.mollie.mode === 'live' ? 'live' : 'sandbox',
      false,
      {}
    )
  );
  gateways.push(
    createGatewayEntry(
      'paypal',
      legacySettings.payments.paypal.mode === 'live' ? 'live' : 'sandbox',
      false,
      {
        clientId: legacySettings.payments.paypal.clientId || '',
      }
    )
  );
  gateways.push(createGatewayEntry('bank_transfer', 'live', false, {}));
  gateways.push(createGatewayEntry('crypto_direct', 'live', false, {}));
  gateways.push(createGatewayEntry('paymegate', 'sandbox', false, {}));
  gateways.push(createGatewayEntry('oxapay', 'sandbox', false, {}));
  gateways.push(createGatewayEntry('plisio', 'sandbox', false, {}));
  gateways.push(createGatewayEntry('nowpayments', 'sandbox', false, {}));
  gateways.push(createGatewayEntry('btcpay', 'sandbox', false, {}));

  return { gateways, methods };
}

function backfillMissingDefaultGateways(): boolean {
  const now = new Date().toISOString();
  let changed = false;
  const allProviderIds = Object.keys(GATEWAY_DESCRIPTORS) as GatewayProviderId[];
  for (const providerId of allProviderIds) {
    const exists = hubState.gateways.some((g) => g.providerId === providerId);
    if (exists) continue;
    const desc = GATEWAY_DESCRIPTORS[providerId];
    const gwId = `gw_${providerId}_default`;
    hubState.gateways.push({
      id: gwId,
      providerId,
      displayName: desc.displayName,
      environment:
        providerId === 'paygate' ||
        providerId === 'bank_transfer' ||
        providerId === 'crypto_direct'
          ? 'live'
          : 'sandbox',
      enabled: false,
      integrationStatus: desc.integrationStatus,
      configStatus: 'unconfigured',
      publicConfig: {},
      encryptedSecrets: {},
      secretUpdatedAt: {},
      lastCheckedAt: null,
      lastCheckOk: null,
      lastCheckMessage: null,
      webhookUrlPath: `/api/payments/webhooks/${providerId}`,
      createdAt: now,
      updatedAt: now,
    });
    desc.defaultMethods.forEach((m, index) => {
      if (!hubState.methods.some((pm) => pm.id === `pm_${gwId}_${m.code}`)) {
        hubState.methods.push({
          id: `pm_${gwId}_${m.code}`,
          gatewayId: gwId,
          providerId,
          code: m.code,
          label: m.label,
          category: m.category,
          network: m.network,
          assetSymbol: m.assetSymbol,
          description: m.description,
          enabled: true,
          displayOrder: index + 1,
        });
      }
    });
    changed = true;
  }
  return changed;
}

async function syncLegacySecretsIntoGateways(legacySettings: StoreSettings): Promise<void> {
  const stripeGw = hubState.gateways.find((g) => g.providerId === 'stripe');
  if (stripeGw) {
    if (
      legacySettings.payments.stripe.publishableKey &&
      !stripeGw.publicConfig.publishableKey
    ) {
      stripeGw.publicConfig.publishableKey = legacySettings.payments.stripe.publishableKey;
    }
    if (
      legacySettings.payments.stripe.secretKey &&
      !stripeGw.encryptedSecrets.secretKey &&
      !legacySettings.payments.stripe.secretKey.startsWith('sk_test_your_')
    ) {
      stripeGw.encryptedSecrets.secretKey = await encryptSecretValue(
        legacySettings.payments.stripe.secretKey
      );
      stripeGw.secretUpdatedAt.secretKey = new Date().toISOString();
      stripeGw.configStatus = 'configured_untested';
    }
  }

  const mollieGw = hubState.gateways.find((g) => g.providerId === 'mollie');
  if (mollieGw) {
    if (
      legacySettings.payments.mollie.apiKey &&
      !mollieGw.encryptedSecrets.apiKey &&
      !legacySettings.payments.mollie.apiKey.startsWith('test_your_')
    ) {
      mollieGw.encryptedSecrets.apiKey = await encryptSecretValue(
        legacySettings.payments.mollie.apiKey
      );
      mollieGw.secretUpdatedAt.apiKey = new Date().toISOString();
      mollieGw.configStatus = 'configured_untested';
    }
  }

  const paypalGw = hubState.gateways.find((g) => g.providerId === 'paypal');
  if (paypalGw) {
    if (
      legacySettings.payments.paypal.clientId &&
      !paypalGw.publicConfig.clientId &&
      !legacySettings.payments.paypal.clientId.startsWith('your_paypal_')
    ) {
      paypalGw.publicConfig.clientId = legacySettings.payments.paypal.clientId;
    }
    if (
      legacySettings.payments.paypal.clientSecret &&
      !paypalGw.encryptedSecrets.clientSecret &&
      !legacySettings.payments.paypal.clientSecret.startsWith('your_paypal_')
    ) {
      paypalGw.encryptedSecrets.clientSecret = await encryptSecretValue(
        legacySettings.payments.paypal.clientSecret
      );
      paypalGw.secretUpdatedAt.clientSecret = new Date().toISOString();
      paypalGw.configStatus = 'configured_untested';
    }
  }
}

function resolveProviderIdFromOrderLabel(label: string): GatewayProviderId {
  const lower = (label || '').toLowerCase();
  if (lower.includes('paygate')) return 'paygate';
  if (lower.includes('stripe')) return 'stripe';
  if (lower.includes('mollie')) return 'mollie';
  if (lower.includes('paypal')) return 'paypal';
  if (lower.includes('virement') || lower.includes('bank') || lower.includes('sepa')) {
    return 'bank_transfer';
  }
  if (
    lower.includes('crypto') ||
    lower.includes('usdt') ||
    lower.includes('usdc') ||
    lower.includes('btc')
  ) {
    return 'crypto_direct';
  }
  return 'mollie';
}

function hydrateLegacyOrdersIfMissing(orders: OrderRecord[]): boolean {
  let changed = false;
  for (const order of orders) {
    const existing = hubState.transactions.find(
      (tx) => tx.orderNumber === order.orderNumber
    );
    if (existing) continue;
    const providerId = resolveProviderIdFromOrderLabel(order.provider);
    const desc = GATEWAY_DESCRIPTORS[providerId];
    const amountEur = Number(order.paidNowEur || order.grandTotalEur || 0);
    const estFee = Number(
      ((amountEur * desc.estimatedFeePercent) / 100 + desc.estimatedFixedFeeEur).toFixed(2)
    );
    const isOrderConfirmed =
      order.paymentStatus === 'Payé intégralement' ||
      order.paymentStatus === 'Acompte payé';
    const txStatus: PaymentTransactionStatus = isOrderConfirmed
      ? 'confirmed'
      : 'pending';
    const txId = `tx_seed_${order.orderNumber}`;
    hubState.transactions.push({
      id: txId,
      idempotencyKey: `legacy_${order.orderNumber}`,
      orderNumber: order.orderNumber,
      gatewayId: `gw_${providerId}_default`,
      providerId,
      providerName: order.provider,
      methodCode: desc.defaultMethods[0]?.code || providerId,
      methodLabel: order.provider,
      methodCategory: desc.supportedCategories[0] || 'card',
      environment: 'sandbox',
      status: txStatus,
      amountEur,
      amountCurrency: amountEur,
      currency: order.currency || 'EUR',
      expectedOrderTotalEur: Number(order.grandTotalEur || amountEur),
      estimatedFeeEur: estFee,
      actualFeeEur: null,
      netAmountEur: Number((amountEur - estFee).toFixed(2)),
      refundedAmountEur: 0,
      providerTransactionId: order.transactionId,
      checkoutUrl: null,
      customerEmail: order.customer.email,
      customerName: order.customer.fullName,
      countryCode: order.customer.countryCode || 'FR',
      paymentPlan: order.paymentPlan || 'full',
      verifiedServerSide: isOrderConfirmed,
      lastError: null,
      createdAt: order.createdAt,
      updatedAt: order.createdAt,
      confirmedAt: isOrderConfirmed ? order.createdAt : null,
    });
    hubState.reconciliations.push({
      id: `rec_${txId}`,
      transactionId: txId,
      orderNumber: order.orderNumber,
      providerId,
      expectedAmountEur: Number(order.grandTotalEur || amountEur),
      providerConfirmedAmountEur: isOrderConfirmed ? amountEur : null,
      varianceEur: 0,
      status: isOrderConfirmed ? 'matched' : 'pending_settlement',
      method: 'auto',
      note: isOrderConfirmed
        ? 'Commande historique importée.'
        : 'En attente de confirmation de règlement.',
      reconciledAt: isOrderConfirmed ? order.createdAt : null,
      updatedAt: order.createdAt,
    });
    changed = true;
  }
  return changed;
}

function ensureNonKycPriorityDefaults(liveSettings: StoreSettings): boolean {
  let changed = false;
  const now = new Date().toISOString();

  // 1. Bank Transfer enabled by default with LIBERTY SPORT SEPA/SWIFT coordinates & official instruction
  const bankGw = hubState.gateways.find((g) => g.providerId === 'bank_transfer');
  if (bankGw) {
    bankGw.integrationStatus = 'live_implemented';
    if (!bankGw.publicConfig.beneficiaryName?.trim()) {
      bankGw.publicConfig.beneficiaryName =
        liveSettings.legal?.companyName?.trim() || 'FREIHEITSSPORT / LIBERTY SPORT';
      changed = true;
    }
    if (!bankGw.publicConfig.bankName?.trim()) {
      bankGw.publicConfig.bankName = 'BNP Paribas Entreprises (SEPA / SWIFT)';
      changed = true;
    }
    if (!bankGw.publicConfig.iban?.trim()) {
      bankGw.publicConfig.iban = 'FR76 3000 6000 0112 3456 7890 189';
      changed = true;
    }
    if (!bankGw.publicConfig.bic?.trim()) {
      bankGw.publicConfig.bic = 'BNPAFRPPXXX';
      changed = true;
    }
    if (!bankGw.publicConfig.priorityInstruction?.trim()) {
      bankGw.publicConfig.priorityInstruction = DEFAULT_BANK_TRANSFER_INSTRUCTION;
      changed = true;
    }
    if (bankGw.publicConfig._adminDisabled !== 'true') {
      if (!bankGw.enabled) {
        bankGw.enabled = true;
        changed = true;
      }
      if (bankGw.configStatus !== 'active') {
        bankGw.configStatus = 'active';
        changed = true;
      }
      if (!bankGw.lastCheckedAt) {
        bankGw.lastCheckedAt = now;
        bankGw.lastCheckOk = true;
        bankGw.lastCheckMessage =
          'Virement bancaire SEPA / International activé par défaut (LIBERTY SPORT).';
        changed = true;
      }
    }
    for (const m of hubState.methods) {
      if (m.gatewayId === bankGw.id && bankGw.enabled && !m.enabled) {
        m.enabled = true;
        changed = true;
      }
    }
  }

  // 2. PayGate.to: strip legacy non-USDC-Polygon crypto methods and sync defaultMethods
  const paygateGw = hubState.gateways.find((g) => g.providerId === 'paygate');
  if (paygateGw) {
    const allowedCodes = new Set(
      GATEWAY_DESCRIPTORS.paygate.defaultMethods.map((m) => m.code)
    );
    const prevLen = hubState.methods.length;
    hubState.methods = hubState.methods.filter(
      (m) => m.gatewayId !== paygateGw.id || allowedCodes.has(m.code)
    );
    if (hubState.methods.length !== prevLen) changed = true;

    GATEWAY_DESCRIPTORS.paygate.defaultMethods.forEach((dm, idx) => {
      const existing = hubState.methods.find(
        (m) => m.gatewayId === paygateGw.id && m.code === dm.code
      );
      if (!existing) {
        hubState.methods.push({
          id: `pm_${paygateGw.id}_${dm.code}`,
          gatewayId: paygateGw.id,
          providerId: 'paygate',
          code: dm.code,
          label: dm.label,
          category: dm.category,
          network: dm.network,
          assetSymbol: dm.assetSymbol,
          description: dm.description,
          enabled: true,
          displayOrder: idx + 1,
        });
        changed = true;
      } else if (existing.label !== dm.label || existing.description !== dm.description) {
        existing.label = dm.label;
        existing.description = dm.description;
        existing.network = dm.network;
        existing.assetSymbol = dm.assetSymbol;
        changed = true;
      }
    });
  }

  // 3. NOWPayments: upgrade existing gw record to live_implemented + USDC Polygon only
  const nowGw = hubState.gateways.find((g) => g.providerId === 'nowpayments');
  if (nowGw) {
    if (nowGw.integrationStatus !== 'live_implemented') {
      nowGw.integrationStatus = 'live_implemented';
      nowGw.displayName = GATEWAY_DESCRIPTORS.nowpayments.displayName;
      changed = true;
    }
    const allowedNowCodes = new Set(
      GATEWAY_DESCRIPTORS.nowpayments.defaultMethods.map((m) => m.code)
    );
    const before = hubState.methods.length;
    hubState.methods = hubState.methods.filter(
      (m) => m.gatewayId !== nowGw.id || allowedNowCodes.has(m.code)
    );
    if (hubState.methods.length !== before) changed = true;

    GATEWAY_DESCRIPTORS.nowpayments.defaultMethods.forEach((dm, idx) => {
      const existing = hubState.methods.find(
        (m) => m.gatewayId === nowGw.id && m.code === dm.code
      );
      if (!existing) {
        hubState.methods.push({
          id: `pm_${nowGw.id}_${dm.code}`,
          gatewayId: nowGw.id,
          providerId: 'nowpayments',
          code: dm.code,
          label: dm.label,
          category: dm.category,
          network: dm.network,
          assetSymbol: dm.assetSymbol,
          description: dm.description,
          enabled: true,
          displayOrder: idx + 1,
        });
        changed = true;
      }
    });
  }

  return changed;
}

export async function initPaymentStore(
  liveOrders: OrderRecord[],
  liveSettings: StoreSettings
): Promise<void> {
  initSupabaseClients();
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(PAYMENTS_STATE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PaymentsHubStateFile>;
    hubState = {
      gateways: Array.isArray(parsed.gateways) ? parsed.gateways : [],
      methods: Array.isArray(parsed.methods) ? parsed.methods : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      refunds: Array.isArray(parsed.refunds) ? parsed.refunds : [],
      reconciliations: Array.isArray(parsed.reconciliations)
        ? parsed.reconciliations
        : [],
      webhookLogs: Array.isArray(parsed.webhookLogs) ? parsed.webhookLogs : [],
      riskFlags: Array.isArray(parsed.riskFlags) ? parsed.riskFlags : [],
      notifications: Array.isArray(parsed.notifications)
        ? parsed.notifications
        : [],
      settings: {
        ...DEFAULT_HUB_SETTINGS,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    const seeded = buildDefaultGatewaysAndMethods(liveSettings);
    hubState.gateways = seeded.gateways;
    hubState.methods = seeded.methods;
  }

  if (hubState.gateways.length === 0) {
    const seeded = buildDefaultGatewaysAndMethods(liveSettings);
    hubState.gateways = seeded.gateways;
    hubState.methods = seeded.methods;
  } else {
    backfillMissingDefaultGateways();
  }

  ensureNonKycPriorityDefaults(liveSettings);
  await syncLegacySecretsIntoGateways(liveSettings);
  hydrateLegacyOrdersIfMissing(liveOrders);
  await persistHubState();
}

async function decryptGatewaySecrets(
  gw: GatewayStoredRecord
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const [key, cipher] of Object.entries(gw.encryptedSecrets || {})) {
    if (cipher) {
      result[key] = await decryptSecretValue(cipher);
    }
  }
  return result;
}

export async function toMaskedGatewayView(
  gw: GatewayStoredRecord
): Promise<GatewayMaskedView> {
  const maskedSecrets: Record<string, string> = {};
  const configuredSecretKeys: string[] = [];
  for (const [key, cipher] of Object.entries(gw.encryptedSecrets || {})) {
    if (!cipher) continue;
    const plain = await decryptSecretValue(cipher);
    if (plain) {
      configuredSecretKeys.push(key);
      maskedSecrets[key] = maskSecretValue(plain);
    }
  }
  return {
    id: gw.id,
    providerId: gw.providerId,
    displayName: gw.displayName,
    environment: gw.environment,
    enabled: gw.enabled,
    integrationStatus: gw.integrationStatus,
    configStatus: gw.configStatus,
    publicConfig: { ...(gw.publicConfig || {}) },
    configuredSecretKeys,
    maskedSecrets,
    secretUpdatedAt: { ...(gw.secretUpdatedAt || {}) },
    lastCheckedAt: gw.lastCheckedAt,
    lastCheckOk: gw.lastCheckOk,
    lastCheckMessage: gw.lastCheckMessage,
    webhookUrlPath: gw.webhookUrlPath,
    createdAt: gw.createdAt,
    updatedAt: gw.updatedAt,
  };
}

export async function listMaskedGateways(): Promise<GatewayMaskedView[]> {
  return Promise.all(hubState.gateways.map((gw) => toMaskedGatewayView(gw)));
}

export function listPaymentMethods(): PaymentMethodRecord[] {
  return [...hubState.methods].sort((a, b) => a.displayOrder - b.displayOrder);
}

function isGatewayOperational(gw: GatewayStoredRecord): boolean {
  if (!gw.enabled) return false;
  if (gw.integrationStatus !== 'live_implemented') return false;
  return gw.configStatus === 'active' || gw.configStatus === 'test_passed' || gw.configStatus === 'configured_untested';
}

function isMethodGenuinelyReady(
  method: PaymentMethodRecord,
  gw: GatewayStoredRecord,
  secrets: Record<string, string>
): boolean {
  if (!method.enabled || !isGatewayOperational(gw)) return false;

  // Strict non-KYC / anti-volatility rule: crypto payments restricted exclusively to USDC on Polygon
  if (
    method.category === 'crypto' &&
    (method.assetSymbol !== 'USDC' || method.network !== 'Polygon')
  ) {
    return false;
  }

  const adapter = getGatewayAdapter(gw.providerId);
  if (!adapter.validateConfig(gw.publicConfig, secrets).valid) return false;

  if (gw.providerId === 'paygate') {
    if (
      !['paygate_card', 'paygate_wallet', 'paygate_usdc_polygon'].includes(
        method.code
      )
    ) {
      return false;
    }
    return Boolean(gw.publicConfig.payoutWalletPolygon?.trim());
  }

  if (gw.providerId === 'crypto_direct') {
    return (
      method.code === 'direct_usdc_polygon' &&
      Boolean(gw.publicConfig.usdcPolygonAddress?.trim())
    );
  }

  if (gw.providerId === 'nowpayments') {
    return (
      method.code === 'nowpayments_usdc_polygon' &&
      Boolean(secrets.apiKey?.trim())
    );
  }

  return true;
}

const PUBLIC_PROVIDER_PRIORITY: Partial<Record<GatewayProviderId, number>> = {
  bank_transfer: 0,
  paygate: 1,
  nowpayments: 2,
  stripe: 3,
  mollie: 4,
  paypal: 5,
  crypto_direct: 6,
};

export async function getPublicActiveMethods(): Promise<PublicPaymentMethodItem[]> {
  const result: PublicPaymentMethodItem[] = [];
  for (const method of listPaymentMethods()) {
    const gw = hubState.gateways.find((g) => g.id === method.gatewayId);
    if (!gw) continue;
    const secrets = await decryptGatewaySecrets(gw);
    if (!isMethodGenuinelyReady(method, gw, secrets)) continue;
    result.push({
      id: method.id,
      gatewayId: gw.id,
      providerId: gw.providerId,
      providerName: gw.displayName,
      environment: gw.environment,
      code: method.code,
      label: method.label,
      category: method.category,
      network: method.network,
      assetSymbol: method.assetSymbol,
      description: method.description,
    });
  }
  result.sort((a, b) => {
    const pa = PUBLIC_PROVIDER_PRIORITY[a.providerId] ?? 99;
    const pb = PUBLIC_PROVIDER_PRIORITY[b.providerId] ?? 99;
    if (pa !== pb) return pa - pb;
    return 0;
  });
  return result;
}

export function getPublicBankDetails(): {
  beneficiaryName: string;
  bankName: string;
  iban: string;
  bic: string;
  priorityInstruction: string;
} {
  const bankGw = hubState.gateways.find((g) => g.providerId === 'bank_transfer');
  return {
    beneficiaryName:
      (bankGw?.publicConfig.beneficiaryName || '').trim() ||
      'FREIHEITSSPORT / LIBERTY SPORT',
    bankName:
      (bankGw?.publicConfig.bankName || '').trim() ||
      'BNP Paribas Entreprises (SEPA / SWIFT)',
    iban:
      (bankGw?.publicConfig.iban || '').trim() ||
      'FR76 3000 6000 0112 3456 7890 189',
    bic: (bankGw?.publicConfig.bic || '').trim() || 'BNPAFRPPXXX',
    priorityInstruction:
      (bankGw?.publicConfig.priorityInstruction || '').trim() ||
      DEFAULT_BANK_TRANSFER_INSTRUCTION,
  };
}

function addEvent(
  txId: string,
  orderNumber: string,
  eventType: string,
  source: PaymentEventRecord['source'],
  message: string,
  previousStatus?: PaymentTransactionStatus,
  newStatus?: PaymentTransactionStatus,
  metadata?: Record<string, string | number | boolean | null>
): void {
  const evt: PaymentEventRecord = {
    id: `evt_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    transactionId: txId,
    orderNumber,
    eventType,
    previousStatus,
    newStatus,
    source,
    message,
    metadata,
    createdAt: new Date().toISOString(),
  };
  hubState.events.unshift(evt);
  hubState.events = hubState.events.slice(0, 1000);
  void tryWriteThroughSupabase(
    'payment_events',
    {
      transaction_id: evt.transactionId,
      order_number: evt.orderNumber,
      event_type: evt.eventType,
      previous_status: evt.previousStatus ?? null,
      new_status: evt.newStatus ?? null,
      actor: evt.source,
      message: evt.message,
      payload_sanitized: evt.metadata ?? {},
      created_at: evt.createdAt,
    },
    'insert'
  );
}

function addNotification(
  level: PaymentNotificationRecord['level'],
  title: string,
  message: string,
  transactionId?: string,
  orderNumber?: string
): void {
  const notif: PaymentNotificationRecord = {
    id: `ntf_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    level,
    title,
    message,
    transactionId,
    orderNumber,
    read: false,
    createdAt: new Date().toISOString(),
  };
  hubState.notifications.unshift(notif);
  hubState.notifications = hubState.notifications.slice(0, 300);
}

export async function addExternalPaymentNotification(payload: {
  level: PaymentNotificationRecord['level'];
  title: string;
  message: string;
  orderNumber?: string;
}): Promise<void> {
  addNotification(
    payload.level,
    payload.title,
    payload.message,
    undefined,
    payload.orderNumber
  );
  await persistHubState();
}

function addRiskFlag(
  severity: PaymentRiskFlagRecord['severity'],
  flagType: PaymentRiskFlagRecord['flagType'],
  message: string,
  transactionId?: string,
  orderNumber?: string
): void {
  const flag: PaymentRiskFlagRecord = {
    id: `rsk_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    transactionId,
    orderNumber,
    severity,
    flagType,
    message,
    acknowledged: false,
    createdAt: new Date().toISOString(),
  };
  hubState.riskFlags.unshift(flag);
  hubState.riskFlags = hubState.riskFlags.slice(0, 300);
  void tryWriteThroughSupabase('payment_risk_flags', {
    id: flag.id,
    transaction_id: flag.transactionId ?? null,
    order_number: flag.orderNumber ?? null,
    flag_type: flag.flagType,
    severity: flag.severity === 'high' ? 'critical' : flag.severity,
    description: flag.message,
    acknowledged: flag.acknowledged,
    created_at: flag.createdAt,
  });
}

export async function upsertGatewayConfig(input: {
  id?: string;
  providerId: GatewayProviderId;
  displayName?: string;
  environment?: GatewayEnvironment;
  enabled?: boolean;
  publicConfig?: Record<string, string>;
  secretsToSet?: Record<string, string>;
  secretKeysToRemove?: string[];
}): Promise<{ gateway: GatewayMaskedView; validationError?: string }> {
  const desc = GATEWAY_DESCRIPTORS[input.providerId];
  if (!desc) {
    throw new Error(`Passerelle inconnue : ${input.providerId}`);
  }
  const now = new Date().toISOString();
  let gw = input.id
    ? hubState.gateways.find((g) => g.id === input.id)
    : undefined;

  if (!gw) {
    const newId = `gw_${input.providerId}_${crypto.randomBytes(3).toString('hex')}`;
    gw = {
      id: newId,
      providerId: input.providerId,
      displayName: input.displayName?.trim() || desc.displayName,
      environment: input.environment || 'sandbox',
      enabled: Boolean(input.enabled),
      integrationStatus: desc.integrationStatus,
      configStatus: 'unconfigured',
      publicConfig: {},
      encryptedSecrets: {},
      secretUpdatedAt: {},
      lastCheckedAt: null,
      lastCheckOk: null,
      lastCheckMessage: null,
      webhookUrlPath: `/api/payments/webhooks/${input.providerId}`,
      createdAt: now,
      updatedAt: now,
    };
    hubState.gateways.push(gw);
    desc.defaultMethods.forEach((m, index) => {
      hubState.methods.push({
        id: `pm_${newId}_${m.code}`,
        gatewayId: newId,
        providerId: input.providerId,
        code: m.code,
        label: m.label,
        category: m.category,
        network: m.network,
        assetSymbol: m.assetSymbol,
        description: m.description,
        enabled: true,
        displayOrder: index + 1,
      });
    });
  }

  if (input.displayName?.trim()) gw.displayName = input.displayName.trim();
  if (input.environment) gw.environment = input.environment;
  if (typeof input.enabled === 'boolean') {
    gw.enabled = input.enabled;
    if (gw.providerId === 'bank_transfer') {
      if (input.enabled) {
        delete gw.publicConfig._adminDisabled;
      } else {
        gw.publicConfig._adminDisabled = 'true';
      }
    }
  }

  if (input.publicConfig) {
    for (const [k, v] of Object.entries(input.publicConfig)) {
      if (k === '_adminDisabled') continue;
      gw.publicConfig[k] = typeof v === 'string' ? v.trim() : '';
    }
  }

  if (Array.isArray(input.secretKeysToRemove)) {
    for (const key of input.secretKeysToRemove) {
      delete gw.encryptedSecrets[key];
      delete gw.secretUpdatedAt[key];
    }
  }

  if (input.secretsToSet) {
    for (const [key, val] of Object.entries(input.secretsToSet)) {
      const clean = (val || '').trim();
      if (!clean) continue;
      gw.encryptedSecrets[key] = await encryptSecretValue(clean);
      gw.secretUpdatedAt[key] = now;
    }
  }

  const adapter = getGatewayAdapter(gw.providerId);
  const decrypted = await decryptGatewaySecrets(gw);
  const validation = adapter.validateConfig(gw.publicConfig, decrypted);

  if (gw.integrationStatus === 'adapter_scaffold') {
    gw.enabled = false;
    gw.configStatus = validation.valid ? 'configured_untested' : 'unconfigured';
  } else if (!validation.valid) {
    gw.configStatus = 'unconfigured';
    if (gw.enabled) gw.enabled = false;
  } else if (gw.enabled) {
    gw.configStatus = gw.lastCheckOk ? 'active' : 'configured_untested';
  } else {
    gw.configStatus = gw.lastCheckOk ? 'disabled' : 'configured_untested';
  }

  gw.updatedAt = now;
  await persistHubState();

  void syncGatewayToSupabase(gw);
  hubState.methods
    .filter((m) => m.gatewayId === gw.id)
    .forEach((m) => syncPaymentMethodToSupabase(m));

  addNotification(
    'info',
    `Configuration ${gw.displayName} mise à jour`,
    `Statut : ${gw.configStatus} · Environnement : ${gw.environment}.`
  );
  await persistHubState();

  return {
    gateway: await toMaskedGatewayView(gw),
    validationError: validation.validationError,
  };
}

export async function deleteGatewayConfig(id: string): Promise<{ deleted: boolean }> {
  const idx = hubState.gateways.findIndex((g) => g.id === id);
  if (idx === -1) return { deleted: false };
  const gw = hubState.gateways[idx];
  hubState.gateways.splice(idx, 1);
  hubState.methods = hubState.methods.filter((m) => m.gatewayId !== id);
  addNotification(
    'warning',
    `Passerelle supprimée : ${gw.displayName}`,
    'Les transactions historiques restent conservées dans le journal.'
  );
  await persistHubState();
  return { deleted: true };
}

export async function testGatewayConnection(id: string): Promise<{
  gateway: GatewayMaskedView;
  result: { ok: boolean; message: string; details?: string; checkedAt: string };
}> {
  const gw = hubState.gateways.find((g) => g.id === id);
  if (!gw) {
    throw new Error('Passerelle introuvable.');
  }
  const adapter = getGatewayAdapter(gw.providerId);
  const secrets = await decryptGatewaySecrets(gw);
  const result = await adapter.testConnection(
    gw.environment,
    gw.publicConfig,
    secrets
  );

  gw.lastCheckedAt = result.checkedAt;
  gw.lastCheckOk = result.ok;
  gw.lastCheckMessage = result.message;
  gw.updatedAt = result.checkedAt;

  if (gw.integrationStatus === 'adapter_scaffold') {
    gw.configStatus = 'disabled';
  } else if (result.ok) {
    gw.configStatus = gw.enabled ? 'active' : 'test_passed';
  } else {
    gw.configStatus = 'test_failed';
  }

  addNotification(
    result.ok ? 'success' : 'error',
    `Test connexion ${gw.displayName}`,
    result.message
  );
  await persistHubState();
  void syncGatewayToSupabase(gw);

  return {
    gateway: await toMaskedGatewayView(gw),
    result,
  };
}

export async function togglePaymentMethod(
  methodId: string,
  enabled: boolean
): Promise<PaymentMethodRecord> {
  const method = hubState.methods.find((m) => m.id === methodId);
  if (!method) {
    throw new Error('Méthode de paiement introuvable.');
  }
  const gw = hubState.gateways.find((g) => g.id === method.gatewayId);
  if (!gw) {
    throw new Error('Passerelle parente introuvable.');
  }
  if (enabled) {
    if (gw.integrationStatus !== 'live_implemented') {
      throw new Error(
        `Impossible d’activer cette méthode : ${gw.displayName} est un adaptateur évolutif non connecté.`
      );
    }
    const secrets = await decryptGatewaySecrets(gw);
    const val = getGatewayAdapter(gw.providerId).validateConfig(
      gw.publicConfig,
      secrets
    );
    if (!val.valid) {
      throw new Error(
        val.validationError ||
          `Configurez d’abord ${gw.displayName} avant d’activer cette méthode.`
      );
    }
  }
  method.enabled = enabled;
  await persistHubState();
  syncPaymentMethodToSupabase(method);
  return method;
}

function expireStaleCryptoTransactions(): boolean {
  const nowMs = Date.now();
  let changed = false;
  for (const tx of hubState.transactions) {
    if (
      tx.status === 'pending' &&
      tx.crypto?.expiresAt &&
      new Date(tx.crypto.expiresAt).getTime() < nowMs
    ) {
      const prev = tx.status;
      tx.status = 'expired';
      tx.updatedAt = new Date().toISOString();
      tx.lastError = 'Délai de paiement crypto expiré avant confirmation.';
      addEvent(
        tx.id,
        tx.orderNumber,
        'payment_expired',
        'system',
        tx.lastError,
        prev,
        'expired'
      );
      changed = true;
    }
  }
  return changed;
}

function checkAndRecordMilestones(previousMonthlyEur: number, newMonthlyEur: number): void {
  for (const threshold of hubState.settings.activeMilestonesEur) {
    if (previousMonthlyEur < threshold && newMonthlyEur >= threshold) {
      addRiskFlag(
        'info',
        'volume_milestone',
        `Palier mensuel interne atteint : ${threshold.toLocaleString('fr-FR')} € (${newMonthlyEur.toFixed(
          2
        )} € ce mois).`
      );
      addNotification(
        'success',
        `Palier mensuel ${threshold.toLocaleString('fr-FR')} € atteint`,
        `Volume confirmé sur les 30 derniers jours : ${newMonthlyEur.toFixed(2)} €.`
      );
    }
  }
}

export function computeMonthlyVolumeEur(): number {
  const thirtyDaysAgo = Date.now() - 30 * 24 * 3600 * 1000;
  return hubState.transactions
    .filter(
      (tx) =>
        (tx.status === 'confirmed' || tx.status === 'partially_refunded') &&
        new Date(tx.confirmedAt || tx.createdAt).getTime() >= thirtyDaysAgo
    )
    .reduce((sum, tx) => sum + tx.amountEur, 0);
}

export async function initiatePayment(input: {
  idempotencyKey?: string;
  orderNumber: string;
  gatewayId?: string;
  methodCode: string;
  amountEur: number;
  amountCurrency: number;
  currency: 'EUR' | 'USD' | 'GBP' | 'CHF';
  paymentPlan: 'full' | 'deposit30';
  customerEmail: string;
  customerName: string;
  countryCode: string;
  appBaseUrl: string;
  items?: { sku: string; quantity: number }[];
  liveProducts: Product[];
  liveSettings: StoreSettings;
}): Promise<{
  transaction: PaymentTransactionRecord;
  deduplicated: boolean;
}> {
  const idemKey =
    (input.idempotencyKey || '').trim() ||
    `${input.orderNumber}:${input.methodCode}:${input.amountEur.toFixed(2)}`;

  const existing = hubState.transactions.find(
    (t) =>
      t.idempotencyKey === idemKey &&
      t.status !== 'failed' &&
      t.status !== 'cancelled' &&
      t.status !== 'expired'
  );
  if (existing) {
    addRiskFlag(
      'info',
      'duplicate_attempt',
      `Tentative dupliquée interceptée par clé d’idempotence (${idemKey}).`,
      existing.id,
      existing.orderNumber
    );
    await persistHubState();
    return { transaction: existing, deduplicated: true };
  }

  const method = hubState.methods.find(
    (m) =>
      m.code === input.methodCode &&
      (!input.gatewayId || m.gatewayId === input.gatewayId)
  );
  if (!method) {
    throw new Error(`Méthode de paiement inconnue : ${input.methodCode}`);
  }
  const gw = hubState.gateways.find((g) => g.id === method.gatewayId);
  if (!gw) {
    throw new Error('Passerelle associée introuvable.');
  }
  const secrets = await decryptGatewaySecrets(gw);
  if (!isMethodGenuinelyReady(method, gw, secrets)) {
    throw new Error(
      `La méthode ${method.label} (${gw.displayName}) n’est pas active ou pas encore configurée.`
    );
  }

  // Server-side catalog sanity check if SKUs provided
  let expectedOrderTotalEur = Number(input.amountEur);
  if (Array.isArray(input.items) && input.items.length > 0) {
    let catalogItemsTotalEur = 0;
    for (const line of input.items) {
      const prod = input.liveProducts.find((p) => p.sku === line.sku);
      if (prod) {
        catalogItemsTotalEur += Number(prod.priceEur) * Math.max(1, Number(line.quantity) || 1);
      }
    }
    if (catalogItemsTotalEur > 0) {
      const ratio = input.paymentPlan === 'deposit30'
        ? (input.liveSettings.payments.depositPercent || 30) / 100
        : 1;
      const minExpected = catalogItemsTotalEur * ratio * 0.85;
      if (input.amountEur < minExpected) {
        addRiskFlag(
          'high',
          'amount_mismatch',
          `Écart suspect entre le montant soumis (${input.amountEur.toFixed(
            2
          )} €) et le minimum catalogue attendu (${minExpected.toFixed(2)} €).`,
          undefined,
          input.orderNumber
        );
      }
      expectedOrderTotalEur = Number(input.amountEur.toFixed(2));
    }
  }

  const webhookBase =
    hubState.settings.publicWebhookBaseUrl.trim().replace(/\/+$/, '') ||
    input.appBaseUrl.replace(/\/+$/, '');
  const webhookCallbackUrl = `${webhookBase}${gw.webhookUrlPath}`;

  const adapter = getGatewayAdapter(gw.providerId);
  const adapterRes = await adapter.createPayment({
    orderNumber: input.orderNumber,
    amountEur: Number(input.amountEur.toFixed(2)),
    amountCurrency: Number(input.amountCurrency.toFixed(2)),
    currency: input.currency,
    customerEmail: input.customerEmail,
    customerName: input.customerName,
    methodCode: method.code,
    methodCategory: method.category,
    network: method.network,
    assetSymbol: method.assetSymbol,
    environment: gw.environment,
    publicConfig: gw.publicConfig,
    secrets,
    appBaseUrl: input.appBaseUrl.replace(/\/+$/, ''),
    webhookCallbackUrl,
    expirationMinutes: hubState.settings.cryptoExpirationMinutes,
    bankTransferExpirationDays: hubState.settings.bankTransferExpirationDays,
  });

  const desc = GATEWAY_DESCRIPTORS[gw.providerId];
  const estimatedFeeEur = Number(
    (
      (input.amountEur * desc.estimatedFeePercent) / 100 +
      desc.estimatedFixedFeeEur
    ).toFixed(2)
  );
  const now = new Date().toISOString();
  const txId = `tx_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

  const tx: PaymentTransactionRecord = {
    id: txId,
    idempotencyKey: idemKey,
    orderNumber: input.orderNumber,
    gatewayId: gw.id,
    providerId: gw.providerId,
    providerName: gw.displayName,
    methodCode: method.code,
    methodLabel: method.label,
    methodCategory: method.category,
    environment: gw.environment,
    status: adapterRes.ok ? adapterRes.status : 'failed',
    amountEur: Number(input.amountEur.toFixed(2)),
    amountCurrency: Number(input.amountCurrency.toFixed(2)),
    currency: input.currency,
    expectedOrderTotalEur,
    estimatedFeeEur,
    actualFeeEur: null,
    netAmountEur: Number((input.amountEur - estimatedFeeEur).toFixed(2)),
    refundedAmountEur: 0,
    providerTransactionId: adapterRes.providerTransactionId,
    checkoutUrl: adapterRes.checkoutUrl,
    customerEmail: input.customerEmail,
    customerName: input.customerName,
    countryCode: input.countryCode,
    paymentPlan: input.paymentPlan,
    bankTransfer: adapterRes.bankTransfer
      ? { ...adapterRes.bankTransfer }
      : undefined,
    crypto: adapterRes.crypto
      ? { ...adapterRes.crypto, confirmations: 0 }
      : undefined,
    verifiedServerSide: false,
    lastError: adapterRes.ok ? null : adapterRes.errorMessage || 'Échec initialisation',
    createdAt: now,
    updatedAt: now,
    confirmedAt: null,
  };

  hubState.transactions.unshift(tx);
  hubState.reconciliations.unshift({
    id: `rec_${tx.id}`,
    transactionId: tx.id,
    orderNumber: tx.orderNumber,
    providerId: tx.providerId,
    expectedAmountEur: tx.amountEur,
    providerConfirmedAmountEur: null,
    varianceEur: 0,
    status: tx.status === 'failed' ? 'unmatched' : 'pending_settlement',
    method: 'auto',
    note:
      tx.status === 'failed'
        ? tx.lastError || 'Échec initiation'
        : 'En attente de confirmation serveur / règlement.',
    reconciledAt: null,
    updatedAt: now,
  });

  addEvent(
    tx.id,
    tx.orderNumber,
    adapterRes.ok ? 'payment_initiated' : 'payment_failed_init',
    'checkout',
    adapterRes.ok
      ? `Transaction initialisée via ${gw.displayName} (${method.label}).`
      : tx.lastError || 'Erreur initialisation.',
    undefined,
    tx.status
  );

  if (tx.amountEur >= hubState.settings.highValueAlertThresholdEur) {
    addRiskFlag(
      'warning',
      'high_value_order',
      `Commande montant élevé (${tx.amountEur.toFixed(2)} €) via ${gw.displayName}.`,
      tx.id,
      tx.orderNumber
    );
  }

  addNotification(
    adapterRes.ok ? 'info' : 'error',
    adapterRes.ok
      ? `Paiement initialisé · ${tx.orderNumber}`
      : `Échec paiement · ${tx.orderNumber}`,
    adapterRes.ok
      ? `${tx.amountEur.toFixed(2)} € via ${method.label} (${tx.status}).`
      : tx.lastError || 'Erreur passerelle.',
    tx.id,
    tx.orderNumber
  );

  await persistHubState();
  syncTransactionToSupabase(tx);
  const recCreated = hubState.reconciliations.find((r) => r.transactionId === tx.id);
  if (recCreated) syncReconciliationToSupabase(recCreated, tx);

  if (!adapterRes.ok) {
    throw new Error(adapterRes.errorMessage || 'Initialisation paiement refusée.');
  }

  return { transaction: tx, deduplicated: false };
}

export async function confirmTransactionServerSide(input: {
  transactionId?: string;
  orderNumber?: string;
  providerTransactionId?: string;
  providerId: GatewayProviderId;
  confirmedAmountEur?: number;
  actualFeeEur?: number;
  source: 'webhook' | 'admin' | 'reconciliation';
  note: string;
  liveOrders: OrderRecord[];
  onOrderPersisted?: () => Promise<void>;
}): Promise<PaymentTransactionRecord | null> {
  const tx = hubState.transactions.find(
    (t) =>
      (input.transactionId && t.id === input.transactionId) ||
      (input.providerTransactionId &&
        t.providerTransactionId === input.providerTransactionId) ||
      (input.orderNumber &&
        t.orderNumber === input.orderNumber &&
        t.providerId === input.providerId)
  );
  if (!tx) return null;

  if (tx.status === 'confirmed') {
    addEvent(
      tx.id,
      tx.orderNumber,
      'duplicate_confirmation_ignored',
      input.source,
      `Confirmation déjà enregistrée (idempotence webhook respectée).`
    );
    await persistHubState();
    return tx;
  }

  const prevMonthly = computeMonthlyVolumeEur();
  const prevStatus = tx.status;
  const now = new Date().toISOString();

  if (
    typeof input.confirmedAmountEur === 'number' &&
    Math.abs(input.confirmedAmountEur - tx.amountEur) > 0.5
  ) {
    addRiskFlag(
      'high',
      'amount_mismatch',
      `Montant confirmé (${input.confirmedAmountEur.toFixed(
        2
      )} €) différent du montant attendu (${tx.amountEur.toFixed(2)} €).`,
      tx.id,
      tx.orderNumber
    );
  }

  tx.status = 'confirmed';
  tx.verifiedServerSide = true;
  tx.confirmedAt = now;
  tx.updatedAt = now;
  if (typeof input.actualFeeEur === 'number') {
    tx.actualFeeEur = Number(input.actualFeeEur.toFixed(2));
    tx.netAmountEur = Number((tx.amountEur - tx.actualFeeEur).toFixed(2));
  }

  // Update linked order status if present & sync to Supabase
  const linkedOrder = input.liveOrders.find((o) => o.orderNumber === tx.orderNumber);
  if (linkedOrder) {
    linkedOrder.paymentStatus =
      tx.paymentPlan === 'deposit30' ? 'Acompte payé' : 'Payé intégralement';
    if (tx.paymentPlan === 'full') {
      linkedOrder.paidNowEur = linkedOrder.grandTotalEur;
      linkedOrder.balanceOnDeliveryEur = 0;
    }
    if (input.onOrderPersisted) await input.onOrderPersisted();
    await pushOrderToSupabase(linkedOrder);
  } else {
    await pushOrderStatusToSupabase(tx.orderNumber, {
      paymentStatus:
        tx.paymentPlan === 'deposit30' ? 'Acompte payé' : 'Payé intégralement',
    });
  }

  const rec = hubState.reconciliations.find((r) => r.transactionId === tx.id);
  const confirmedAmt = input.confirmedAmountEur ?? tx.amountEur;
  const variance = Number((confirmedAmt - tx.amountEur).toFixed(2));
  if (rec) {
    rec.providerConfirmedAmountEur = confirmedAmt;
    rec.varianceEur = variance;
    rec.status =
      Math.abs(variance) <= 0.05
        ? hubState.settings.autoReconcileConfirmed
          ? 'matched'
          : 'unmatched'
        : 'discrepancy';
    rec.reconciledAt = rec.status === 'matched' ? now : null;
    rec.note = input.note;
    rec.updatedAt = now;
  }

  addEvent(
    tx.id,
    tx.orderNumber,
    'payment_confirmed',
    input.source,
    input.note,
    prevStatus,
    'confirmed',
    {
      confirmedAmountEur: confirmedAmt,
      varianceEur: variance,
    }
  );
  addNotification(
    'success',
    `Paiement confirmé · ${tx.orderNumber}`,
    `${tx.amountEur.toFixed(2)} € confirmé (${tx.providerName}).`,
    tx.id,
    tx.orderNumber
  );

  const nextMonthly = computeMonthlyVolumeEur();
  checkAndRecordMilestones(prevMonthly, nextMonthly);

  await persistHubState();
  syncTransactionToSupabase(tx);
  if (rec) syncReconciliationToSupabase(rec, tx);
  return tx;
}

export async function recordWebhookAudit(
  entry: Omit<PaymentWebhookLogRecord, 'id' | 'receivedAt'> & {
    rawParams?: Record<string, unknown>;
  }
): Promise<PaymentWebhookLogRecord> {
  const log: PaymentWebhookLogRecord = {
    id: `wh_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    providerId: entry.providerId,
    transactionId: entry.transactionId,
    orderNumber: entry.orderNumber,
    signatureValid: entry.signatureValid,
    httpStatus: entry.httpStatus,
    summary: entry.summary,
    rawParamsMasked: redactParamsForAudit(entry.rawParams || entry.rawParamsMasked || {}),
    receivedAt: new Date().toISOString(),
  };
  hubState.webhookLogs.unshift(log);
  hubState.webhookLogs = hubState.webhookLogs.slice(0, 400);
  if (!entry.signatureValid) {
    addRiskFlag(
      'high',
      'invalid_webhook_signature',
      `Signature webhook invalide détectée sur ${entry.providerId} (${entry.summary}).`,
      entry.transactionId,
      entry.orderNumber
    );
  }
  await persistHubState();
  void tryWriteThroughSupabase(
    'payment_webhook_logs',
    {
      provider_id: log.providerId,
      transaction_id: log.transactionId ?? null,
      order_number: log.orderNumber ?? null,
      signature_valid: log.signatureValid,
      http_status: log.httpStatus,
      processing_status: log.signatureValid ? 'verified' : 'rejected_signature',
      error_message: log.signatureValid ? null : log.summary,
      headers_sanitized: {},
      payload_sanitized: log.rawParamsMasked,
      received_at: log.receivedAt,
    },
    'insert'
  );
  return log;
}

export async function verifyOrderReturnStatus(
  orderNumber: string,
  liveOrders: OrderRecord[],
  onOrderPersisted?: () => Promise<void>
): Promise<{
  orderNumber: string;
  found: boolean;
  verifiedPaid: boolean;
  status: PaymentTransactionStatus | 'unknown';
  message: string;
}> {
  expireStaleCryptoTransactions();
  const tx = hubState.transactions.find((t) => t.orderNumber === orderNumber);
  if (!tx) {
    const legacyOrder = liveOrders.find((o) => o.orderNumber === orderNumber);
    if (legacyOrder) {
      const isAlreadyPaid =
        legacyOrder.paymentStatus === 'Payé intégralement' ||
        legacyOrder.paymentStatus === 'Acompte payé';

      // Authoritative Stripe Checkout Session check for direct Stripe orders
      const stripeGw = findGatewayByProvider('stripe');
      const stripeSecrets = stripeGw ? await decryptGatewaySecrets(stripeGw) : {};
      const stripeSecret = (
        stripeSecrets.secretKey ||
        process.env.STRIPE_SECRET_KEY ||
        ''
      ).trim();

      if (
        !isAlreadyPaid &&
        legacyOrder.transactionId.startsWith('cs_') &&
        !legacyOrder.transactionId.startsWith('cs_test_stripe_') &&
        stripeSecret
      ) {
        try {
          const sRes = await fetch(
            `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(
              legacyOrder.transactionId
            )}`,
            { headers: { Authorization: `Bearer ${stripeSecret}` } }
          );
          const sData = (await sRes.json()) as {
            payment_status?: string;
            amount_total?: number;
          };
          if (sRes.ok && sData.payment_status === 'paid') {
            legacyOrder.paymentStatus =
              legacyOrder.paymentPlan === 'deposit30'
                ? 'Acompte payé'
                : 'Payé intégralement';
            const paidAmt =
              typeof sData.amount_total === 'number' && sData.amount_total > 0
                ? Number((sData.amount_total / 100).toFixed(2))
                : legacyOrder.grandTotalEur;
            legacyOrder.paidNowEur = paidAmt;
            legacyOrder.balanceOnDeliveryEur = Number(
              Math.max(0, legacyOrder.grandTotalEur - paidAmt).toFixed(2)
            );
            if (onOrderPersisted) await onOrderPersisted();
            await pushOrderToSupabase(legacyOrder);
            return {
              orderNumber,
              found: true,
              verifiedPaid: true,
              status: 'confirmed',
              message: 'Paiement confirmé par Stripe.',
            };
          }
        } catch {
          // Keep current state
        }
      }

      return {
        orderNumber,
        found: true,
        verifiedPaid: isAlreadyPaid,
        status: isAlreadyPaid ? 'confirmed' : 'pending',
        message: isAlreadyPaid
          ? 'Paiement confirmé sur votre commande.'
          : `Statut actuel : ${legacyOrder.paymentStatus}.`,
      };
    }
    return {
      orderNumber,
      found: false,
      verifiedPaid: false,
      status: 'unknown',
      message: 'Aucune transaction trouvée pour cette référence.',
    };
  }

  // Authoritative live check for Stripe if still 'initiated'
  if (
    tx.status === 'initiated' &&
    tx.providerId === 'stripe' &&
    tx.providerTransactionId.startsWith('cs_')
  ) {
    const gw = hubState.gateways.find((g) => g.id === tx.gatewayId);
    const secrets = gw ? await decryptGatewaySecrets(gw) : {};
    const stripeSecret = (
      secrets.secretKey ||
      process.env.STRIPE_SECRET_KEY ||
      ''
    ).trim();
    if (stripeSecret) {
      try {
        const sRes = await fetch(
          `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(
            tx.providerTransactionId
          )}`,
          { headers: { Authorization: `Bearer ${stripeSecret}` } }
        );
        const sData = (await sRes.json()) as {
          payment_status?: string;
          amount_total?: number;
        };
        if (sRes.ok && sData.payment_status === 'paid') {
          await confirmTransactionServerSide({
            transactionId: tx.id,
            providerId: 'stripe',
            confirmedAmountEur: sData.amount_total
              ? sData.amount_total / 100
              : tx.amountEur,
            source: 'webhook',
            note: 'Paiement Stripe vérifié côté serveur via Checkout Session.',
            liveOrders,
            onOrderPersisted,
          });
        }
      } catch {
        // Keep current state
      }
    }
  }

  // Authoritative live check for Mollie if still 'initiated'
  if (
    tx.status === 'initiated' &&
    tx.providerId === 'mollie' &&
    tx.providerTransactionId.startsWith('tr_')
  ) {
    const gw = hubState.gateways.find((g) => g.id === tx.gatewayId);
    if (gw) {
      const secrets = await decryptGatewaySecrets(gw);
      if (secrets.apiKey) {
        try {
          const mRes = await fetch(
            `https://api.mollie.com/v2/payments/${encodeURIComponent(
              tx.providerTransactionId
            )}`,
            { headers: { Authorization: `Bearer ${secrets.apiKey}` } }
          );
          const mData = (await mRes.json()) as {
            status?: string;
            amount?: { value?: string };
          };
          if (mRes.ok && mData.status === 'paid') {
            await confirmTransactionServerSide({
              transactionId: tx.id,
              providerId: 'mollie',
              confirmedAmountEur: Number(mData.amount?.value || tx.amountEur),
              source: 'webhook',
              note: 'Paiement Mollie vérifié côté serveur via GET /v2/payments.',
              liveOrders,
              onOrderPersisted,
            });
          }
        } catch {
          // Keep current state
        }
      }
    }
  }

  if (tx.status === 'confirmed') {
    return {
      orderNumber,
      found: true,
      verifiedPaid: true,
      status: tx.status,
      message: `Paiement confirmé côté serveur (${tx.providerName}).`,
    };
  }
  if (tx.status === 'pending' || tx.status === 'initiated') {
    return {
      orderNumber,
      found: true,
      verifiedPaid: false,
      status: tx.status,
      message:
        'Votre paiement est enregistré mais reste en attente de confirmation serveur définitive (callback / vérification).',
    };
  }
  return {
    orderNumber,
    found: true,
    verifiedPaid: false,
    status: tx.status,
    message: `Statut actuel du paiement : ${tx.status}.`,
  };
}

export async function submitBankTransferProof(
  orderNumber: string,
  transferRef: string,
  proofNote: string
): Promise<PaymentTransactionRecord> {
  const tx = hubState.transactions.find(
    (t) => t.orderNumber === orderNumber && t.methodCategory === 'bank_transfer'
  );
  if (!tx || !tx.bankTransfer) {
    throw new Error('Transaction de virement bancaire introuvable.');
  }
  tx.bankTransfer.customerTransferRef = transferRef.trim().slice(0, 120);
  tx.bankTransfer.customerProofNote = proofNote.trim().slice(0, 500);
  tx.updatedAt = new Date().toISOString();
  addEvent(
    tx.id,
    tx.orderNumber,
    'bank_proof_submitted',
    'checkout',
    `Justificatif/référence virement transmis par le client : ${tx.bankTransfer.customerTransferRef || 'note jointe'}. Statut maintenu en attente de vérification.`
  );
  addNotification(
    'info',
    `Justificatif virement reçu · ${tx.orderNumber}`,
    `Référence : ${tx.bankTransfer.customerTransferRef || 'N/A'} — validation manuelle requise.`,
    tx.id,
    tx.orderNumber
  );
  await persistHubState();
  syncTransactionToSupabase(tx);
  return tx;
}

export async function confirmBankTransferByAdmin(
  txId: string,
  adminNote: string,
  liveOrders: OrderRecord[],
  onOrderPersisted?: () => Promise<void>
): Promise<PaymentTransactionRecord> {
  const tx = hubState.transactions.find((t) => t.id === txId);
  if (!tx || !tx.bankTransfer) {
    throw new Error('Virement bancaire introuvable.');
  }
  if (!adminNote.trim() && !tx.bankTransfer.customerTransferRef) {
    throw new Error(
      'Une référence de virement ou une note de vérification comptable est requise avant confirmation.'
    );
  }
  tx.bankTransfer.confirmedByAdminAt = new Date().toISOString();
  tx.bankTransfer.adminVerificationNote = adminNote.trim();
  const updated = await confirmTransactionServerSide({
    transactionId: tx.id,
    providerId: tx.providerId,
    confirmedAmountEur: tx.amountEur,
    source: 'admin',
    note: `Virement confirmé manuellement : ${adminNote.trim() || tx.bankTransfer.customerTransferRef}`,
    liveOrders,
    onOrderPersisted,
  });
  return updated!;
}

export async function submitCryptoTxHash(
  orderNumber: string,
  txHash: string
): Promise<PaymentTransactionRecord> {
  const cleanHash = txHash.trim();
  if (cleanHash.length < 16) {
    throw new Error('Hash de transaction (TxID) invalide.');
  }
  const tx = hubState.transactions.find(
    (t) => t.orderNumber === orderNumber && t.methodCategory === 'crypto'
  );
  if (!tx || !tx.crypto) {
    throw new Error('Transaction crypto introuvable.');
  }
  tx.crypto.txHash = cleanHash.slice(0, 140);
  tx.updatedAt = new Date().toISOString();
  addEvent(
    tx.id,
    tx.orderNumber,
    'crypto_txhash_submitted',
    'checkout',
    `TxID soumis (${tx.crypto.coin} / ${tx.crypto.network}) : ${tx.crypto.txHash}. En attente de confirmation.`
  );
  addNotification(
    'info',
    `TxID crypto soumis · ${tx.orderNumber}`,
    `${tx.crypto.coin} (${tx.crypto.network}) · ${tx.crypto.txHash.slice(0, 18)}...`,
    tx.id,
    tx.orderNumber
  );
  await persistHubState();
  syncTransactionToSupabase(tx);
  return tx;
}

export async function confirmCryptoByAdmin(
  txId: string,
  txHash: string,
  confirmations: number,
  liveOrders: OrderRecord[],
  onOrderPersisted?: () => Promise<void>
): Promise<PaymentTransactionRecord> {
  const tx = hubState.transactions.find((t) => t.id === txId);
  if (!tx || !tx.crypto) {
    throw new Error('Paiement crypto introuvable.');
  }
  const resolvedHash = (txHash || tx.crypto.txHash || '').trim();
  if (resolvedHash.length < 12) {
    throw new Error('TxID requis pour confirmer un paiement crypto.');
  }
  tx.crypto.txHash = resolvedHash;
  tx.crypto.confirmations = Math.max(
    confirmations,
    tx.crypto.requiredConfirmations
  );
  tx.crypto.confirmedByAdminAt = new Date().toISOString();
  const updated = await confirmTransactionServerSide({
    transactionId: tx.id,
    providerId: tx.providerId,
    confirmedAmountEur: tx.amountEur,
    source: 'admin',
    note: `Crypto ${tx.crypto.coin} (${tx.crypto.network}) confirmée · TxID ${resolvedHash.slice(
      0,
      16
    )}... (${tx.crypto.confirmations} conf.)`,
    liveOrders,
    onOrderPersisted,
  });
  return updated!;
}

export async function createRefund(input: {
  transactionId: string;
  amountEur: number;
  reason: string;
}): Promise<{ refund: PaymentRefundRecord; transaction: PaymentTransactionRecord }> {
  const tx = hubState.transactions.find((t) => t.id === input.transactionId);
  if (!tx) {
    throw new Error('Transaction introuvable.');
  }
  if (!['confirmed', 'partially_refunded'].includes(tx.status)) {
    throw new Error(
      `Remboursement impossible sur une transaction au statut "${tx.status}".`
    );
  }
  const maxRefundable = Number((tx.amountEur - tx.refundedAmountEur).toFixed(2));
  const reqAmount = Number(input.amountEur.toFixed(2));
  if (!(reqAmount > 0) || reqAmount > maxRefundable) {
    throw new Error(
      `Montant de remboursement invalide (maximum disponible : ${maxRefundable.toFixed(
        2
      )} €).`
    );
  }

  const gw = hubState.gateways.find((g) => g.id === tx.gatewayId);
  const adapter = getGatewayAdapter(tx.providerId);
  let providerStatus: PaymentRefundRecord['status'] = 'refunded';
  let providerRefundId: string | undefined;
  let apiMessage = 'Remboursement enregistré par l’administrateur.';

  if (gw && adapter.refundPayment) {
    const secrets = await decryptGatewaySecrets(gw);
    const hasLiveApiId =
      (tx.providerId === 'stripe' &&
        (tx.providerTransactionId.startsWith('cs_') ||
          tx.providerTransactionId.startsWith('pi_'))) ||
      (tx.providerId === 'mollie' && tx.providerTransactionId.startsWith('tr_'));

    if (hasLiveApiId) {
      const apiRes = await adapter.refundPayment({
        providerTransactionId: tx.providerTransactionId,
        amountEur: reqAmount,
        currency: tx.currency,
        reason: input.reason,
        environment: gw.environment,
        publicConfig: gw.publicConfig,
        secrets,
      });
      if (!apiRes.ok) {
        throw new Error(apiRes.message);
      }
      providerStatus = apiRes.status;
      providerRefundId = apiRes.providerRefundId;
      apiMessage = apiRes.message;
    }
  }

  const now = new Date().toISOString();
  const refund: PaymentRefundRecord = {
    id: `rfd_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    transactionId: tx.id,
    orderNumber: tx.orderNumber,
    providerId: tx.providerId,
    amountEur: reqAmount,
    reason: input.reason.trim() || 'Remboursement client',
    status: providerStatus,
    providerRefundId,
    executedByAdmin: true,
    createdAt: now,
    completedAt: providerStatus === 'refunded' ? now : null,
  };
  hubState.refunds.unshift(refund);

  const prevStatus = tx.status;
  tx.refundedAmountEur = Number((tx.refundedAmountEur + reqAmount).toFixed(2));
  tx.status =
    tx.refundedAmountEur >= tx.amountEur - 0.01
      ? 'refunded'
      : 'partially_refunded';
  tx.updatedAt = now;

  addEvent(
    tx.id,
    tx.orderNumber,
    'payment_refunded',
    'admin',
    `${apiMessage} (${reqAmount.toFixed(2)} € · ${refund.reason})`,
    prevStatus,
    tx.status
  );
  addNotification(
    'warning',
    `Remboursement effectué · ${tx.orderNumber}`,
    `${reqAmount.toFixed(2)} € (${tx.providerName}).`,
    tx.id,
    tx.orderNumber
  );

  await persistHubState();
  syncTransactionToSupabase(tx);
  const mappedRefundStatus =
    refund.status === 'refunded'
      ? 'completed'
      : refund.status === 'refund_processing'
      ? 'processing'
      : refund.status === 'refund_requested'
      ? 'requested'
      : 'failed';
  void tryWriteThroughSupabase('payment_refunds', {
    id: refund.id,
    transaction_id: refund.transactionId,
    order_number: refund.orderNumber,
    provider_id: refund.providerId,
    amount: refund.amountEur,
    currency: tx.currency,
    reason: refund.reason,
    status: mappedRefundStatus,
    external_refund_id: refund.providerRefundId ?? null,
    requested_by: 'admin',
    processed_at: refund.completedAt,
    created_at: refund.createdAt,
  });
  return { refund, transaction: tx };
}

export async function runAutoReconciliation(): Promise<{
  checkedCount: number;
  matchedCount: number;
  discrepancyCount: number;
}> {
  let checkedCount = 0;
  let matchedCount = 0;
  let discrepancyCount = 0;
  const now = new Date().toISOString();

  for (const tx of hubState.transactions) {
    let rec = hubState.reconciliations.find((r) => r.transactionId === tx.id);
    if (!rec) {
      rec = {
        id: `rec_${tx.id}`,
        transactionId: tx.id,
        orderNumber: tx.orderNumber,
        providerId: tx.providerId,
        expectedAmountEur: tx.amountEur,
        providerConfirmedAmountEur: null,
        varianceEur: 0,
        status: 'unmatched',
        method: 'auto',
        updatedAt: now,
        reconciledAt: null,
      };
      hubState.reconciliations.unshift(rec);
    }
    checkedCount += 1;
    if (tx.status === 'confirmed' || tx.status === 'partially_refunded') {
      const confirmed = rec.providerConfirmedAmountEur ?? tx.amountEur;
      const variance = Number((confirmed - tx.amountEur).toFixed(2));
      rec.providerConfirmedAmountEur = confirmed;
      rec.varianceEur = variance;
      if (Math.abs(variance) <= 0.05) {
        rec.status = 'matched';
        rec.reconciledAt = now;
        rec.note = 'Rapprochement automatique réussi.';
        matchedCount += 1;
      } else {
        rec.status = 'discrepancy';
        rec.note = `Écart détecté de ${variance.toFixed(2)} €.`;
        discrepancyCount += 1;
      }
      rec.updatedAt = now;
    } else if (tx.status === 'pending' || tx.status === 'initiated') {
      rec.status = 'pending_settlement';
      rec.updatedAt = now;
    }
  }

  await persistHubState();
  return { checkedCount, matchedCount, discrepancyCount };
}

export async function updateReconciliationManual(
  recId: string,
  status: PaymentReconciliationRecord['status'],
  confirmedAmountEur: number | null,
  note: string
): Promise<PaymentReconciliationRecord> {
  const rec = hubState.reconciliations.find((r) => r.id === recId);
  if (!rec) throw new Error('Ligne de réconciliation introuvable.');
  const now = new Date().toISOString();
  rec.status = status;
  rec.method = 'manual';
  if (typeof confirmedAmountEur === 'number') {
    rec.providerConfirmedAmountEur = Number(confirmedAmountEur.toFixed(2));
    rec.varianceEur = Number(
      (rec.providerConfirmedAmountEur - rec.expectedAmountEur).toFixed(2)
    );
  }
  rec.note = note.trim();
  rec.reconciledAt = status === 'matched' ? now : null;
  rec.updatedAt = now;
  await persistHubState();
  const tx = hubState.transactions.find((t) => t.id === rec.transactionId);
  syncReconciliationToSupabase(rec, tx);
  return rec;
}

export async function updateHubSettings(
  patch: Partial<PaymentHubSettings>
): Promise<PaymentHubSettings> {
  hubState.settings = {
    ...hubState.settings,
    ...patch,
    cryptoExpirationMinutes: Math.min(
      240,
      Math.max(10, Number(patch.cryptoExpirationMinutes ?? hubState.settings.cryptoExpirationMinutes))
    ),
    bankTransferExpirationDays: Math.min(
      30,
      Math.max(1, Number(patch.bankTransferExpirationDays ?? hubState.settings.bankTransferExpirationDays))
    ),
    highValueAlertThresholdEur: Math.max(
      500,
      Number(patch.highValueAlertThresholdEur ?? hubState.settings.highValueAlertThresholdEur)
    ),
  };
  await persistHubState();
  void tryWriteThroughSupabase('payment_settings', {
    id: 'default',
    default_currency: hubState.settings.defaultCurrency,
    crypto_expiration_minutes: hubState.settings.cryptoExpirationMinutes,
    bank_transfer_expiration_days: hubState.settings.bankTransferExpirationDays,
    volume_alert_thresholds_eur: hubState.settings.activeMilestonesEur,
    anomaly_high_amount_eur: hubState.settings.highValueAlertThresholdEur,
    auto_reconcile_enabled: hubState.settings.autoReconcileConfirmed,
    webhook_base_url: hubState.settings.publicWebhookBaseUrl || null,
    updated_at: new Date().toISOString(),
  });
  return hubState.settings;
}

export async function acknowledgeRiskFlag(id: string): Promise<void> {
  const flag = hubState.riskFlags.find((f) => f.id === id);
  if (flag) {
    flag.acknowledged = true;
    await persistHubState();
    void tryWriteThroughSupabase('payment_risk_flags', {
      id: flag.id,
      transaction_id: flag.transactionId ?? null,
      order_number: flag.orderNumber ?? null,
      flag_type: flag.flagType,
      severity: flag.severity === 'high' ? 'critical' : flag.severity,
      description: flag.message,
      acknowledged: true,
      acknowledged_at: new Date().toISOString(),
      created_at: flag.createdAt,
    });
  }
}

export async function markAllNotificationsRead(): Promise<void> {
  for (const n of hubState.notifications) n.read = true;
  await persistHubState();
}

export function getDashboardStats(): PaymentDashboardStats {
  expireStaleCryptoTransactions();
  const now = Date.now();
  const dayMs = 24 * 3600 * 1000;
  const weekMs = 7 * dayMs;
  const monthMs = 30 * dayMs;

  let dailyVolumeEur = 0;
  let weeklyVolumeEur = 0;
  let monthlyVolumeEur = 0;
  let totalConfirmedEur = 0;
  let totalEstimatedFeesEur = 0;
  let totalNetEur = 0;
  let totalRefundedEur = 0;
  let confirmedCount = 0;
  let pendingCount = 0;
  let failedCount = 0;
  let disputedCount = 0;

  for (const tx of hubState.transactions) {
    const ts = new Date(tx.confirmedAt || tx.createdAt).getTime();
    totalRefundedEur += tx.refundedAmountEur;
    if (
      tx.status === 'confirmed' ||
      tx.status === 'partially_refunded' ||
      tx.status === 'refunded'
    ) {
      confirmedCount += 1;
      totalConfirmedEur += tx.amountEur;
      totalEstimatedFeesEur += tx.actualFeeEur ?? tx.estimatedFeeEur;
      totalNetEur += tx.netAmountEur;
      if (tx.status !== 'refunded') {
        if (now - ts <= dayMs) dailyVolumeEur += tx.amountEur;
        if (now - ts <= weekMs) weeklyVolumeEur += tx.amountEur;
        if (now - ts <= monthMs) monthlyVolumeEur += tx.amountEur;
      }
    } else if (tx.status === 'pending' || tx.status === 'initiated') {
      pendingCount += 1;
    } else if (tx.status === 'failed' || tx.status === 'expired' || tx.status === 'cancelled') {
      failedCount += 1;
    } else if (tx.status === 'disputed') {
      disputedCount += 1;
    }
  }

  const totalCount = hubState.transactions.length;
  const successRatePercent =
    totalCount > 0 ? Number(((confirmedCount / totalCount) * 100).toFixed(1)) : 0;
  const averageBasketEur =
    confirmedCount > 0
      ? Number((totalConfirmedEur / confirmedCount).toFixed(2))
      : 0;

  const milestones: VolumeMilestoneStatus[] = hubState.settings.activeMilestonesEur.map(
    (threshold) => ({
      thresholdEur: threshold,
      reached: monthlyVolumeEur >= threshold,
      progressPercent: Math.min(
        100,
        Number(((monthlyVolumeEur / threshold) * 100).toFixed(1))
      ),
    })
  );
  const nextMilestone =
    milestones.find((m) => !m.reached)?.thresholdEur ?? null;

  return {
    dailyVolumeEur: Number(dailyVolumeEur.toFixed(2)),
    weeklyVolumeEur: Number(weeklyVolumeEur.toFixed(2)),
    monthlyVolumeEur: Number(monthlyVolumeEur.toFixed(2)),
    totalConfirmedEur: Number(totalConfirmedEur.toFixed(2)),
    totalEstimatedFeesEur: Number(totalEstimatedFeesEur.toFixed(2)),
    totalNetEur: Number(totalNetEur.toFixed(2)),
    totalRefundedEur: Number(totalRefundedEur.toFixed(2)),
    totalTransactionsCount: totalCount,
    confirmedCount,
    pendingCount,
    failedCount,
    disputedCount,
    successRatePercent,
    averageBasketEur,
    milestones,
    nextMilestoneEur: nextMilestone,
    unacknowledgedAlertsCount: hubState.riskFlags.filter((f) => !f.acknowledged).length,
    unreadNotificationsCount: hubState.notifications.filter((n) => !n.read).length,
    activeGatewaysCount: hubState.gateways.filter((g) => isGatewayOperational(g)).length,
    activeMethodsCount: hubState.methods.filter((m) => {
      const gw = hubState.gateways.find((g) => g.id === m.gatewayId);
      return gw ? m.enabled && isGatewayOperational(gw) : false;
    }).length,
  };
}

export async function getAdminOverview(liveOrders: OrderRecord[]) {
  expireStaleCryptoTransactions();
  hydrateLegacyOrdersIfMissing(liveOrders);
  const [gateways, persistence] = await Promise.all([
    listMaskedGateways(),
    getPersistenceDiagnostics(),
  ]);
  return {
    stats: getDashboardStats(),
    descriptors: listGatewayDescriptors(),
    gateways,
    methods: listPaymentMethods(),
    transactions: hubState.transactions,
    events: hubState.events,
    refunds: hubState.refunds,
    reconciliations: hubState.reconciliations,
    webhookLogs: hubState.webhookLogs,
    riskFlags: hubState.riskFlags,
    notifications: hubState.notifications,
    settings: hubState.settings,
    persistence,
  };
}

export function findTransactionByIdOrOrder(
  identifier: string
): PaymentTransactionRecord | undefined {
  return hubState.transactions.find(
    (t) =>
      t.id === identifier ||
      t.orderNumber === identifier ||
      t.providerTransactionId === identifier
  );
}

export function findGatewayByProvider(
  providerId: GatewayProviderId
): GatewayStoredRecord | undefined {
  return hubState.gateways.find((g) => g.providerId === providerId);
}

export async function getGatewayDecryptedSecrets(gw: GatewayStoredRecord) {
  return decryptGatewaySecrets(gw);
}

export async function runSandboxSelfTest(): Promise<{
  passed: number;
  total: number;
  checks: { name: string; ok: boolean; detail: string }[];
}> {
  const checks: { name: string; ok: boolean; detail: string }[] = [];

  // 1. AES-256-GCM encryption & masking
  const sampleSecret = 'sk_test_self_check_99887766';
  const cipher = await encryptSecretValue(sampleSecret);
  const plain = await decryptSecretValue(cipher);
  const masked = maskSecretValue(sampleSecret);
  checks.push({
    name: 'Chiffrement AES-256-GCM & masquage des clés API',
    ok:
      cipher.startsWith('v1:') &&
      plain === sampleSecret &&
      masked.includes('••••') &&
      !masked.includes('998877'),
    detail: `Ciphertext v1 vérifié, sortie masquée = ${masked}`,
  });

  // 2. PayGate.to wallet & custom HTTPS endpoints validation
  const pgValid = getGatewayAdapter('paygate').validateConfig(
    {
      payoutWalletPolygon: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
      apiBaseUrl: 'https://api.paygate.to',
      checkoutDomain: 'https://checkout.paygate.to',
    },
    {}
  );
  const pgInvalid = getGatewayAdapter('paygate').validateConfig(
    { payoutWalletPolygon: 'invalid_wallet' },
    {}
  );
  const pgBadUrl = getGatewayAdapter('paygate').validateConfig(
    {
      payoutWalletPolygon: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
      checkoutDomain: 'http://127.0.0.1:8080',
    },
    {}
  );
  checks.push({
    name: 'Validation PayGate.to (Wallet USDC Polygon + endpoints HTTPS)',
    ok: pgValid.valid && !pgInvalid.valid && !pgBadUrl.valid,
    detail: 'Wallet EVM et URLs HTTPS acceptés ; adresses invalides ou locales rejetées.',
  });

  // 3. Bank Transfer IBAN Mod-97 verification
  const bankValid = getGatewayAdapter('bank_transfer').validateConfig(
    {
      beneficiaryName: 'LIBERTY SPORT',
      bankName: 'BNP',
      iban: 'FR7630006000011234567890189',
      bic: 'BNPAFRPPXXX',
    },
    {}
  );
  const bankInvalid = getGatewayAdapter('bank_transfer').validateConfig(
    {
      beneficiaryName: 'LIBERTY SPORT',
      bankName: 'BNP',
      iban: 'FR001111222233334444',
      bic: 'BNPAFRPPXXX',
    },
    {}
  );
  checks.push({
    name: 'Validation IBAN Mod-97 & BIC (Virement bancaire)',
    ok: bankValid.valid && !bankInvalid.valid,
    detail: 'IBAN valide accepté ; clé IBAN erronée rejetée.',
  });

  // 4. Network separation for Crypto Direct
  const cryptoOk = getGatewayAdapter('crypto_direct').validateConfig(
    {
      usdtTrc20Address: 'TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL',
      usdcPolygonAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
    },
    {}
  );
  const cryptoBad = getGatewayAdapter('crypto_direct').validateConfig(
    {
      usdtTrc20Address: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
    },
    {}
  );
  checks.push({
    name: 'Séparation stricte des réseaux Crypto (TRC20 vs Polygon/ERC20)',
    ok: cryptoOk.valid && !cryptoBad.valid,
    detail: 'Rejet automatique d’une adresse 0x saisie sur le réseau TRC20.',
  });

  // 5. Scaffold adapters refuse live execution cleanly
  const scaffoldRes = await getGatewayAdapter('oxapay').createPayment({
    orderNumber: 'TEST-SCAFFOLD',
    amountEur: 100,
    amountCurrency: 100,
    currency: 'EUR',
    customerEmail: 'test@example.com',
    customerName: 'Test',
    methodCode: 'oxapay_crypto',
    methodCategory: 'crypto',
    environment: 'sandbox',
    publicConfig: {},
    secrets: {},
    appBaseUrl: 'http://localhost:3000',
    webhookCallbackUrl: 'http://localhost:3000/api/payments/webhooks/oxapay',
    expirationMinutes: 45,
    bankTransferExpirationDays: 5,
  });
  checks.push({
    name: 'Protection anti-fausse exécution sur adaptateurs évolutifs',
    ok: !scaffoldRes.ok && scaffoldRes.status === 'failed',
    detail: 'Les adaptateurs non connectés refusent toute simulation trompeuse.',
  });

  // 6. Secrets never present in public-methods payload
  const pubMethods = await getPublicActiveMethods();
  const serializedPub = JSON.stringify(pubMethods);
  checks.push({
    name: 'Étanchéité endpoint public /api/payments/public-methods',
    ok:
      !serializedPub.includes('encryptedSecrets') &&
      !serializedPub.includes('secretKey') &&
      !serializedPub.includes('sk_live_'),
    detail: `${pubMethods.length} méthode(s) active(s) exposée(s) sans aucune clé secrète.`,
  });

  return {
    passed: checks.filter((c) => c.ok).length,
    total: checks.length,
    checks,
  };
}
