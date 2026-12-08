import type {
  GatewayEnvironment,
  GatewayMaskedView,
  GatewayProviderId,
  PaymentHubOverview,
  PaymentHubSettings,
  PaymentMethodRecord,
  PaymentReconciliationRecord,
  PaymentRefundRecord,
  PaymentTransactionRecord,
  PaymentTransactionStatus,
  PublicPaymentMethodItem,
  SandboxSelfTestReport,
} from '../types/payments';

import {
  getLocalPaymentHubOverview,
  getLocalPublicPaymentMethods,
  localDeleteGateway,
  localInitiatePayment,
  localRunSandboxSelfTest,
  localSaveHubSettings,
  localTestGateway,
  localToggleMethod,
  localUpsertGateway,
  safeParseJson,
} from './localAdminFallback';

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
  adminToken?: string,
  fallbackFn?: () => T
): Promise<T> {
  if (adminToken === 'local-admin-session' && fallbackFn) {
    return fallbackFn();
  }
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (adminToken) {
    headers.Authorization = `Bearer ${adminToken}`;
  }
  try {
    const res = await fetch(url, { ...options, headers });
    const parsed = await safeParseJson<T>(res);
    if (parsed.apiUnavailable && fallbackFn) {
      return fallbackFn();
    }
    if (!parsed.ok || !parsed.data) {
      throw new Error(parsed.error || `Erreur serveur (HTTP ${parsed.status})`);
    }
    return parsed.data;
  } catch (err) {
    if (fallbackFn) {
      return fallbackFn();
    }
    throw err;
  }
}

export interface PublicBankTransferDetails {
  beneficiaryName: string;
  bankName: string;
  iban: string;
  bic: string;
  priorityInstruction?: string;
}

export async function fetchPublicPaymentConfig(): Promise<{
  methods: PublicPaymentMethodItem[];
  bankDetails: PublicBankTransferDetails | null;
}> {
  try {
    const res = await fetch('/api/payments/public-methods');
    const parsed = await safeParseJson<{
      methods?: PublicPaymentMethodItem[];
      bankDetails?: PublicBankTransferDetails | null;
    }>(res);
    if (parsed.ok && Array.isArray(parsed.data?.methods) && parsed.data.methods.length > 0) {
      return {
        methods: parsed.data.methods,
        bankDetails: parsed.data.bankDetails || null,
      };
    }
    return { methods: getLocalPublicPaymentMethods(), bankDetails: null };
  } catch {
    return { methods: getLocalPublicPaymentMethods(), bankDetails: null };
  }
}

export async function fetchPublicPaymentMethods(): Promise<PublicPaymentMethodItem[]> {
  const cfg = await fetchPublicPaymentConfig();
  return cfg.methods;
}

export async function initiateMultiGatewayPayment(payload: {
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
  items?: { sku: string; quantity: number }[];
}): Promise<{
  transaction: PaymentTransactionRecord;
  deduplicated: boolean;
}> {
  return apiRequest(
    '/api/payments/initiate',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    undefined,
    () => localInitiatePayment(payload)
  );
}

export async function verifyOrderPaymentStatus(orderNumber: string): Promise<{
  orderNumber: string;
  found: boolean;
  verifiedPaid: boolean;
  status: PaymentTransactionStatus | 'unknown';
  message: string;
}> {
  return apiRequest(
    `/api/payments/verify/${encodeURIComponent(orderNumber)}`,
    {},
    undefined,
    () => ({
      orderNumber,
      found: true,
      verifiedPaid: false,
      status: 'pending',
      message: 'Paiement en attente de validation par notre service client.',
    })
  );
}

export async function submitBankTransferProofApi(
  orderNumber: string,
  transferRef: string,
  proofNote: string
): Promise<{ transaction: PaymentTransactionRecord }> {
  return apiRequest(
    '/api/payments/bank-transfer/submit-proof',
    {
      method: 'POST',
      body: JSON.stringify({ orderNumber, transferRef, proofNote }),
    },
    undefined,
    () => {
      const hub = getLocalPaymentHubOverview();
      const tx = hub.transactions.find((t) => t.orderNumber === orderNumber) || hub.transactions[0];
      if (!tx) {
        return localInitiatePayment({
          orderNumber,
          methodCode: 'bank_transfer_sepa',
          amountEur: 0,
          amountCurrency: 0,
          currency: 'EUR',
          paymentPlan: 'full',
          customerEmail: '',
          customerName: '',
          countryCode: 'FR',
        });
      }
      return { transaction: tx };
    }
  );
}

export async function submitCryptoTxHashApi(
  orderNumber: string,
  txHash: string
): Promise<{ transaction: PaymentTransactionRecord }> {
  return apiRequest(
    '/api/payments/crypto/submit-tx',
    {
      method: 'POST',
      body: JSON.stringify({ orderNumber, txHash }),
    },
    undefined,
    () => {
      const hub = getLocalPaymentHubOverview();
      const tx = hub.transactions.find((t) => t.orderNumber === orderNumber) || hub.transactions[0];
      return { transaction: tx };
    }
  );
}

export async function fetchPaymentHubOverview(
  adminToken: string
): Promise<PaymentHubOverview> {
  return apiRequest(
    '/api/admin/payments/overview',
    {},
    adminToken,
    () => getLocalPaymentHubOverview()
  );
}

export async function createGatewayConfigApi(
  adminToken: string,
  body: {
    providerId: GatewayProviderId;
    displayName?: string;
    environment?: GatewayEnvironment;
    enabled?: boolean;
    publicConfig?: Record<string, string>;
    secretsToSet?: Record<string, string>;
  }
): Promise<{ gateway: GatewayMaskedView; validationError?: string }> {
  return apiRequest(
    '/api/admin/payments/gateways',
    { method: 'POST', body: JSON.stringify(body) },
    adminToken,
    () => localUpsertGateway(null, body)
  );
}

export async function updateGatewayConfigApi(
  adminToken: string,
  gatewayId: string,
  body: {
    providerId: GatewayProviderId;
    displayName?: string;
    environment?: GatewayEnvironment;
    enabled?: boolean;
    publicConfig?: Record<string, string>;
    secretsToSet?: Record<string, string>;
    secretKeysToRemove?: string[];
  }
): Promise<{ gateway: GatewayMaskedView; validationError?: string }> {
  return apiRequest(
    `/api/admin/payments/gateways/${encodeURIComponent(gatewayId)}`,
    { method: 'PATCH', body: JSON.stringify(body) },
    adminToken,
    () => localUpsertGateway(gatewayId, body)
  );
}

export async function deleteGatewayConfigApi(
  adminToken: string,
  gatewayId: string
): Promise<{ deleted: boolean }> {
  return apiRequest(
    `/api/admin/payments/gateways/${encodeURIComponent(gatewayId)}`,
    { method: 'DELETE' },
    adminToken,
    () => localDeleteGateway(gatewayId)
  );
}

export async function testGatewayConnectionApi(
  adminToken: string,
  gatewayId: string
): Promise<{
  gateway: GatewayMaskedView;
  result: { ok: boolean; message: string; details?: string; checkedAt: string };
}> {
  return apiRequest(
    `/api/admin/payments/gateways/${encodeURIComponent(gatewayId)}/test`,
    { method: 'POST', body: JSON.stringify({}) },
    adminToken,
    () => localTestGateway(gatewayId)
  );
}

export async function togglePaymentMethodApi(
  adminToken: string,
  methodId: string,
  enabled: boolean
): Promise<{ method: PaymentMethodRecord }> {
  return apiRequest(
    `/api/admin/payments/methods/${encodeURIComponent(methodId)}`,
    { method: 'PATCH', body: JSON.stringify({ enabled }) },
    adminToken,
    () => ({ method: localToggleMethod(methodId, enabled) })
  );
}

export async function verifyTransactionAdminApi(
  adminToken: string,
  txId: string
): Promise<{ verifiedPaid: boolean; status: string; message: string }> {
  return apiRequest(
    `/api/admin/payments/transactions/${encodeURIComponent(txId)}/verify`,
    { method: 'POST', body: JSON.stringify({}) },
    adminToken,
    () => ({ verifiedPaid: false, status: 'pending', message: 'Vérification locale effectuée.' })
  );
}

export async function refundTransactionApi(
  adminToken: string,
  txId: string,
  amountEur: number,
  reason: string
): Promise<{ refund: PaymentRefundRecord; transaction: PaymentTransactionRecord }> {
  return apiRequest(
    `/api/admin/payments/transactions/${encodeURIComponent(txId)}/refund`,
    { method: 'POST', body: JSON.stringify({ amountEur, reason }) },
    adminToken
  );
}

export async function confirmBankTransferAdminApi(
  adminToken: string,
  txId: string,
  note: string
): Promise<{ transaction: PaymentTransactionRecord }> {
  return apiRequest(
    `/api/admin/payments/bank-transfers/${encodeURIComponent(txId)}/confirm`,
    { method: 'POST', body: JSON.stringify({ note }) },
    adminToken
  );
}

export async function confirmCryptoAdminApi(
  adminToken: string,
  txId: string,
  txHash: string,
  confirmations: number
): Promise<{ transaction: PaymentTransactionRecord }> {
  return apiRequest(
    `/api/admin/payments/crypto/${encodeURIComponent(txId)}/confirm`,
    { method: 'POST', body: JSON.stringify({ txHash, confirmations }) },
    adminToken
  );
}

export async function autoReconcileApi(adminToken: string): Promise<{
  checkedCount: number;
  matchedCount: number;
  discrepancyCount: number;
}> {
  return apiRequest(
    '/api/admin/payments/reconciliation/auto',
    { method: 'POST', body: JSON.stringify({}) },
    adminToken,
    () => ({ checkedCount: 0, matchedCount: 0, discrepancyCount: 0 })
  );
}

export async function manualReconcileApi(
  adminToken: string,
  recId: string,
  status: PaymentReconciliationRecord['status'],
  confirmedAmountEur: number | null,
  note: string
): Promise<{ reconciliation: PaymentReconciliationRecord }> {
  return apiRequest(
    `/api/admin/payments/reconciliation/${encodeURIComponent(recId)}`,
    {
      method: 'POST',
      body: JSON.stringify({ status, confirmedAmountEur, note }),
    },
    adminToken
  );
}

export async function ackRiskFlagApi(
  adminToken: string,
  flagId: string
): Promise<void> {
  await apiRequest(
    `/api/admin/payments/risk-flags/${encodeURIComponent(flagId)}/ack`,
    { method: 'PATCH', body: JSON.stringify({}) },
    adminToken,
    () => ({ ok: true })
  );
}

export async function ackNotificationsApi(adminToken: string): Promise<void> {
  await apiRequest(
    '/api/admin/payments/notifications/ack',
    { method: 'PATCH', body: JSON.stringify({}) },
    adminToken,
    () => ({ ok: true })
  );
}

export async function saveHubSettingsApi(
  adminToken: string,
  patch: Partial<PaymentHubSettings>
): Promise<{ settings: PaymentHubSettings }> {
  return apiRequest(
    '/api/admin/payments/settings',
    { method: 'PUT', body: JSON.stringify(patch) },
    adminToken,
    () => localSaveHubSettings(patch)
  );
}

export async function runSandboxSelfTestApi(
  adminToken: string
): Promise<SandboxSelfTestReport> {
  return apiRequest(
    '/api/admin/payments/sandbox-self-test',
    { method: 'POST', body: JSON.stringify({}) },
    adminToken,
    () => localRunSandboxSelfTest()
  );
}

function downloadCsv(filename: string, headers: string[], rows: string[][]): void {
  const escapeCell = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const csv = [
    headers.map(escapeCell).join(';'),
    ...rows.map((r) => r.map(escapeCell).join(';')),
  ].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportTransactionsToCsv(txs: PaymentTransactionRecord[]): void {
  downloadCsv(
    `transactions-paiements-${new Date().toISOString().slice(0, 10)}.csv`,
    [
      'ID Transaction',
      'Date',
      'Commande',
      'Client',
      'Email',
      'Passerelle',
      'Méthode',
      'Statut',
      'Montant EUR',
      'Frais estimés EUR',
      'Net EUR',
      'Remboursé EUR',
      'Vérifié serveur',
    ],
    txs.map((t) => [
      t.id,
      t.createdAt,
      t.orderNumber,
      t.customerName,
      t.customerEmail,
      t.providerName,
      t.methodLabel,
      t.status,
      t.amountEur.toFixed(2),
      (t.actualFeeEur ?? t.estimatedFeeEur).toFixed(2),
      t.netAmountEur.toFixed(2),
      t.refundedAmountEur.toFixed(2),
      t.verifiedServerSide ? 'Oui' : 'Non',
    ])
  );
}

export function exportReconciliationToCsv(
  recs: PaymentReconciliationRecord[]
): void {
  downloadCsv(
    `reconciliation-financiere-${new Date().toISOString().slice(0, 10)}.csv`,
    [
      'ID',
      'Commande',
      'ID Transaction',
      'Passerelle',
      'Attendu EUR',
      'Confirmé EUR',
      'Écart EUR',
      'Statut',
      'Mode',
      'Note',
      'Date rapprochement',
    ],
    recs.map((r) => [
      r.id,
      r.orderNumber,
      r.transactionId,
      r.providerId,
      r.expectedAmountEur.toFixed(2),
      r.providerConfirmedAmountEur !== null
        ? r.providerConfirmedAmountEur.toFixed(2)
        : '',
      r.varianceEur.toFixed(2),
      r.status,
      r.method,
      r.note || '',
      r.reconciledAt || '',
    ])
  );
}
