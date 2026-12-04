export type GatewayProviderId =
  | 'paygate'
  | 'stripe'
  | 'mollie'
  | 'paypal'
  | 'bank_transfer'
  | 'crypto_direct'
  | 'paymegate'
  | 'oxapay'
  | 'plisio'
  | 'nowpayments'
  | 'btcpay';

export type GatewayIntegrationStatus = 'live_implemented' | 'adapter_scaffold';

export type GatewayEnvironment = 'sandbox' | 'live';

export type GatewayConfigStatus =
  | 'unconfigured'
  | 'configured_untested'
  | 'test_passed'
  | 'test_failed'
  | 'active'
  | 'disabled';

export type PaymentMethodCategory = 'card' | 'wallet' | 'bank_transfer' | 'crypto';

export type PaymentTransactionStatus =
  | 'pending'
  | 'initiated'
  | 'confirmed'
  | 'failed'
  | 'cancelled'
  | 'expired'
  | 'refund_requested'
  | 'refund_processing'
  | 'refunded'
  | 'partially_refunded'
  | 'disputed';

export interface CredentialFieldDefinition {
  key: string;
  label: string;
  placeholder: string;
  required: boolean;
  secret: boolean;
  helperText?: string;
  inputType?: 'text' | 'password' | 'url' | 'select';
  options?: { value: string; label: string }[];
}

export interface GatewayDescriptor {
  providerId: GatewayProviderId;
  displayName: string;
  shortDesc: string;
  integrationStatus: GatewayIntegrationStatus;
  supportedCategories: PaymentMethodCategory[];
  feeDescription: string;
  estimatedFeePercent: number;
  estimatedFixedFeeEur: number;
  docsUrl: string;
  credentialFields: CredentialFieldDefinition[];
  defaultMethods: {
    code: string;
    label: string;
    category: PaymentMethodCategory;
    network?: string;
    assetSymbol?: string;
    description?: string;
  }[];
}

export interface GatewayStoredRecord {
  id: string;
  providerId: GatewayProviderId;
  displayName: string;
  environment: GatewayEnvironment;
  enabled: boolean;
  integrationStatus: GatewayIntegrationStatus;
  configStatus: GatewayConfigStatus;
  publicConfig: Record<string, string>;
  encryptedSecrets: Record<string, string>;
  secretUpdatedAt: Record<string, string>;
  lastCheckedAt: string | null;
  lastCheckOk: boolean | null;
  lastCheckMessage: string | null;
  webhookUrlPath: string;
  createdAt: string;
  updatedAt: string;
}

export interface GatewayMaskedView {
  id: string;
  providerId: GatewayProviderId;
  displayName: string;
  environment: GatewayEnvironment;
  enabled: boolean;
  integrationStatus: GatewayIntegrationStatus;
  configStatus: GatewayConfigStatus;
  publicConfig: Record<string, string>;
  configuredSecretKeys: string[];
  maskedSecrets: Record<string, string>;
  secretUpdatedAt: Record<string, string>;
  lastCheckedAt: string | null;
  lastCheckOk: boolean | null;
  lastCheckMessage: string | null;
  webhookUrlPath: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentMethodRecord {
  id: string;
  gatewayId: string;
  providerId: GatewayProviderId;
  code: string;
  label: string;
  category: PaymentMethodCategory;
  network?: string;
  assetSymbol?: string;
  description?: string;
  enabled: boolean;
  displayOrder: number;
}

export interface PublicPaymentMethodItem {
  id: string;
  gatewayId: string;
  providerId: GatewayProviderId;
  providerName: string;
  environment: GatewayEnvironment;
  code: string;
  label: string;
  category: PaymentMethodCategory;
  network?: string;
  assetSymbol?: string;
  description?: string;
}

export interface BankTransferMetadata {
  ibanMaskedOrDisplay: string;
  bic: string;
  beneficiaryName: string;
  bankName: string;
  paymentReference: string;
  instructionText?: string;
  customerProofNote?: string;
  customerTransferRef?: string;
  confirmedByAdminAt?: string;
  adminVerificationNote?: string;
}

export interface CryptoPaymentMetadata {
  coin: string;
  network: string;
  receivingAddress: string;
  amountCrypto: number;
  referenceCurrency: string;
  referenceAmount: number;
  exchangeRateInfo: string;
  fixedParityNote?: string;
  txHash?: string;
  confirmations: number;
  requiredConfirmations: number;
  expiresAt: string;
  paygateAddressIn?: string;
  paygateIpnToken?: string;
  confirmedByAdminAt?: string;
}

export interface PaymentTransactionRecord {
  id: string;
  idempotencyKey: string;
  orderNumber: string;
  gatewayId: string;
  providerId: GatewayProviderId;
  providerName: string;
  methodCode: string;
  methodLabel: string;
  methodCategory: PaymentMethodCategory;
  environment: GatewayEnvironment;
  status: PaymentTransactionStatus;
  amountEur: number;
  amountCurrency: number;
  currency: 'EUR' | 'USD' | 'GBP' | 'CHF';
  expectedOrderTotalEur: number;
  estimatedFeeEur: number;
  actualFeeEur: number | null;
  netAmountEur: number;
  refundedAmountEur: number;
  providerTransactionId: string;
  checkoutUrl: string | null;
  customerEmail: string;
  customerName: string;
  countryCode: string;
  paymentPlan: 'full' | 'deposit30';
  bankTransfer?: BankTransferMetadata;
  crypto?: CryptoPaymentMetadata;
  verifiedServerSide: boolean;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
  confirmedAt: string | null;
}

export interface PaymentEventRecord {
  id: string;
  transactionId: string;
  orderNumber: string;
  eventType: string;
  previousStatus?: PaymentTransactionStatus;
  newStatus?: PaymentTransactionStatus;
  source: 'checkout' | 'webhook' | 'admin' | 'reconciliation' | 'system';
  message: string;
  metadata?: Record<string, string | number | boolean | null>;
  createdAt: string;
}

export interface PaymentRefundRecord {
  id: string;
  transactionId: string;
  orderNumber: string;
  providerId: GatewayProviderId;
  amountEur: number;
  reason: string;
  status: 'refund_requested' | 'refund_processing' | 'refunded' | 'failed';
  providerRefundId?: string;
  executedByAdmin: boolean;
  errorMessage?: string;
  createdAt: string;
  completedAt: string | null;
}

export interface PaymentReconciliationRecord {
  id: string;
  transactionId: string;
  orderNumber: string;
  providerId: GatewayProviderId;
  expectedAmountEur: number;
  providerConfirmedAmountEur: number | null;
  varianceEur: number;
  status: 'matched' | 'unmatched' | 'discrepancy' | 'pending_settlement';
  method: 'auto' | 'manual';
  note?: string;
  reconciledAt: string | null;
  updatedAt: string;
}

export interface PaymentWebhookLogRecord {
  id: string;
  providerId: GatewayProviderId;
  transactionId?: string;
  orderNumber?: string;
  signatureValid: boolean;
  httpStatus: number;
  summary: string;
  rawParamsMasked: Record<string, string>;
  receivedAt: string;
}

export interface PaymentRiskFlagRecord {
  id: string;
  transactionId?: string;
  orderNumber?: string;
  severity: 'info' | 'warning' | 'high';
  flagType:
    | 'amount_mismatch'
    | 'duplicate_attempt'
    | 'invalid_webhook_signature'
    | 'high_value_order'
    | 'rapid_retries'
    | 'volume_milestone';
  message: string;
  acknowledged: boolean;
  createdAt: string;
}

export interface PaymentNotificationRecord {
  id: string;
  level: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  transactionId?: string;
  orderNumber?: string;
  read: boolean;
  createdAt: string;
}

export interface PaymentHubSettings {
  defaultCurrency: 'EUR' | 'USD' | 'GBP' | 'CHF';
  publicWebhookBaseUrl: string;
  cryptoExpirationMinutes: number;
  bankTransferExpirationDays: number;
  highValueAlertThresholdEur: number;
  autoReconcileConfirmed: boolean;
  activeMilestonesEur: number[];
}

export interface VolumeMilestoneStatus {
  thresholdEur: number;
  reached: boolean;
  progressPercent: number;
}

export interface PaymentDashboardStats {
  dailyVolumeEur: number;
  weeklyVolumeEur: number;
  monthlyVolumeEur: number;
  totalConfirmedEur: number;
  totalEstimatedFeesEur: number;
  totalNetEur: number;
  totalRefundedEur: number;
  totalTransactionsCount: number;
  confirmedCount: number;
  pendingCount: number;
  failedCount: number;
  disputedCount: number;
  successRatePercent: number;
  averageBasketEur: number;
  milestones: VolumeMilestoneStatus[];
  nextMilestoneEur: number | null;
  unacknowledgedAlertsCount: number;
  unreadNotificationsCount: number;
  activeGatewaysCount: number;
  activeMethodsCount: number;
}

export interface PaymentHubPersistenceDiagnostics {
  localVaultEncrypted: boolean;
  supabaseServiceRoleConfigured: boolean;
  masterKeyEnvSet: boolean;
  supabaseUrl: string | null;
  supabaseStoreConnected: boolean;
  supabasePaymentTablesPresent: boolean;
  supabaseOrdersCount: number;
  supabaseProductsCount: number;
}

export interface PaymentsHubStateFile {
  gateways: GatewayStoredRecord[];
  methods: PaymentMethodRecord[];
  transactions: PaymentTransactionRecord[];
  events: PaymentEventRecord[];
  refunds: PaymentRefundRecord[];
  reconciliations: PaymentReconciliationRecord[];
  webhookLogs: PaymentWebhookLogRecord[];
  riskFlags: PaymentRiskFlagRecord[];
  notifications: PaymentNotificationRecord[];
  settings: PaymentHubSettings;
}
