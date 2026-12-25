import type {
  GatewayDescriptor,
  GatewayEnvironment,
  GatewayProviderId,
  PaymentMethodCategory,
  PaymentTransactionStatus,
} from '../types.ts';

export interface GatewayConnectionTestResult {
  ok: boolean;
  message: string;
  details?: string;
  checkedAt: string;
}

export interface AdapterCreatePaymentInput {
  orderNumber: string;
  amountEur: number;
  amountCurrency: number;
  currency: 'EUR' | 'USD' | 'GBP' | 'CHF';
  customerEmail: string;
  customerName: string;
  methodCode: string;
  methodCategory: PaymentMethodCategory;
  network?: string;
  assetSymbol?: string;
  environment: GatewayEnvironment;
  publicConfig: Record<string, string>;
  secrets: Record<string, string>;
  appBaseUrl: string;
  webhookCallbackUrl: string;
  expirationMinutes: number;
  bankTransferExpirationDays: number;
}

export interface AdapterCreatePaymentResult {
  ok: boolean;
  providerTransactionId: string;
  checkoutUrl: string | null;
  status: PaymentTransactionStatus;
  errorMessage?: string;
  bankTransfer?: {
    ibanMaskedOrDisplay: string;
    bic: string;
    beneficiaryName: string;
    bankName: string;
    paymentReference: string;
    instructionText?: string;
  };
  crypto?: {
    coin: string;
    network: string;
    receivingAddress: string;
    amountCrypto: number;
    referenceCurrency: string;
    referenceAmount: number;
    exchangeRateInfo: string;
    fixedParityNote?: string;
    requiredConfirmations: number;
    expiresAt: string;
    paygateAddressIn?: string;
    paygateIpnToken?: string;
  };
}

export interface AdapterRefundInput {
  providerTransactionId: string;
  amountEur: number;
  currency: 'EUR' | 'USD' | 'GBP' | 'CHF';
  reason: string;
  environment: GatewayEnvironment;
  publicConfig: Record<string, string>;
  secrets: Record<string, string>;
}

export interface AdapterRefundResult {
  ok: boolean;
  status: 'refunded' | 'refund_processing' | 'failed';
  providerRefundId?: string;
  message: string;
}

export interface PaymentGatewayAdapter {
  descriptor: GatewayDescriptor;
  validateConfig(
    publicConfig: Record<string, string>,
    secrets: Record<string, string>
  ): { valid: boolean; missingFields: string[]; validationError?: string };
  testConnection(
    environment: GatewayEnvironment,
    publicConfig: Record<string, string>,
    secrets: Record<string, string>
  ): Promise<GatewayConnectionTestResult>;
  createPayment(input: AdapterCreatePaymentInput): Promise<AdapterCreatePaymentResult>;
  refundPayment?(input: AdapterRefundInput): Promise<AdapterRefundResult>;
}

export const PAYGATE_CARD_METHODS = [
  {
    code: 'paygate_card',
    label: 'Carte Bancaire (Visa / Mastercard / Amex)',
    category: 'card' as const,
    description: 'Checkout sécurisé PayGate.to — Visa, Mastercard, Amex, règlement instantané USDC Polygon sans KYC.',
  },
  {
    code: 'paygate_wallet',
    label: 'Apple Pay / Google Pay',
    category: 'wallet' as const,
    description: 'Paiement mobile express Apple Pay & Google Pay via PayGate.to Multi-Provider.',
  },
  {
    code: 'paygate_usdc_polygon',
    label: 'USDC Stablecoin (Réseau Polygon · 1 USDC = 1 USD)',
    category: 'crypto' as const,
    network: 'Polygon',
    assetSymbol: 'USDC',
    description: 'Strictement limité au stablecoin USDC sur Polygon (parité fixe 1 USDC = 1 USD, sans volatilité ni KYC).',
  },
];

export const GATEWAY_DESCRIPTORS: Record<GatewayProviderId, GatewayDescriptor> = {
  paygate: {
    providerId: 'paygate',
    displayName: 'PayGate.to',
    shortDesc:
      'Cartes (Visa, Mastercard, Amex), Apple Pay, Google Pay & Stablecoin USDC Polygon (1 USDC = 1 USD) avec versements instantanés sans KYC.',
    integrationStatus: 'live_implemented',
    supportedCategories: ['card', 'wallet', 'crypto'],
    feeDescription: '~1 % à 3,5 % selon fournisseur PayGate',
    estimatedFeePercent: 1.5,
    estimatedFixedFeeEur: 0,
    docsUrl: 'https://documenter.getpostman.com/view/14826208/2sA3XSC85y',
    credentialFields: [
      {
        key: 'payoutWalletPolygon',
        label: '1. Adresse Wallet USDC (Polygon)',
        placeholder: '0x...',
        required: true,
        secret: false,
        helperText:
          'Adresse EVM Polygon (0x + 40 caractères hex) qui reçoit directement les fonds convertis en USDC.',
      },
      {
        key: 'apiBaseUrl',
        label: '2. URL Endpoint API Dédié PayGate.to',
        placeholder: 'https://api.paygate.to',
        required: false,
        secret: false,
        inputType: 'url',
        helperText:
          'Par défaut : https://api.paygate.to (gratuit). Renseignez votre endpoint dédié PayGate.to si vous en avez un.',
      },
      {
        key: 'checkoutDomain',
        label: '3. URL Domaine Checkout Cloudflare Worker',
        placeholder: 'https://checkout.paygate.to',
        required: false,
        secret: false,
        inputType: 'url',
        helperText:
          'Par défaut : https://checkout.paygate.to (gratuit). En marque blanche, saisissez votre sous-domaine Cloudflare Worker (ex: https://pay.votre-domaine.com).',
      },
      {
        key: 'customCallbackSecret',
        label: '4. Jeton Secret de Callback (recommandé)',
        placeholder: 'pg_cb_... (32+ caractères hex)',
        required: false,
        secret: true,
        inputType: 'password',
        helperText:
          'Vérifié en double sécurité avec la signature RSA-2048 (X-PayGate-Signature) sur /api/checkout/callback et /api/payments/webhooks/paygate.',
      },
      {
        key: 'merchantProvider',
        label: 'Fournisseur carte par défaut (optionnel)',
        placeholder: 'multi',
        required: false,
        secret: false,
        inputType: 'select',
        options: [
          { value: 'multi', label: 'Multi-fournisseurs (Visa/MC/Amex/Apple Pay/Google Pay)' },
          { value: 'card', label: 'Carte directe (process-payment.php)' },
          { value: 'moonpay', label: 'MoonPay' },
          { value: 'stripe', label: 'Stripe Onramp via PayGate' },
          { value: 'wert', label: 'Wert' },
        ],
      },
      {
        key: 'affiliateWallet',
        label: 'Adresse affilié / commission (optionnel)',
        placeholder: '0x...',
        required: false,
        secret: false,
      },
      {
        key: 'paygateApiKey',
        label: 'Clé API PayGate.to / Merchant Token (optionnel)',
        placeholder: 'pg_live_...',
        required: false,
        secret: true,
        inputType: 'password',
        helperText:
          'Optionnel : uniquement si votre compte partenaire PayGate.to fournit un jeton dédié.',
      },
    ],
    defaultMethods: PAYGATE_CARD_METHODS,
  },
  stripe: {
    providerId: 'stripe',
    displayName: 'Stripe',
    shortDesc: 'Cartes Visa/Mastercard/Amex, Apple Pay & Google Pay.',
    integrationStatus: 'live_implemented',
    supportedCategories: ['card', 'wallet'],
    feeDescription: '1,5 % + 0,25 € (Cartes EEE)',
    estimatedFeePercent: 1.5,
    estimatedFixedFeeEur: 0.25,
    docsUrl: 'https://stripe.com/docs/api',
    credentialFields: [
      {
        key: 'publishableKey',
        label: 'Clé publique Stripe (Publishable Key)',
        placeholder: 'pk_live_... ou pk_test_...',
        required: true,
        secret: false,
      },
      {
        key: 'secretKey',
        label: 'Clé secrète Stripe (Secret Key)',
        placeholder: 'sk_live_... ou sk_test_...',
        required: true,
        secret: true,
        inputType: 'password',
      },
      {
        key: 'webhookSecret',
        label: 'Secret Webhook Stripe (whsec_...)',
        placeholder: 'whsec_...',
        required: false,
        secret: true,
        inputType: 'password',
      },
    ],
    defaultMethods: [
      {
        code: 'stripe_card',
        label: 'Carte Bancaire Stripe (Visa / Mastercard / Amex)',
        category: 'card',
      },
      {
        code: 'stripe_apple_pay',
        label: 'Apple Pay (via Stripe Checkout)',
        category: 'wallet',
      },
      {
        code: 'stripe_google_pay',
        label: 'Google Pay (via Stripe Checkout)',
        category: 'wallet',
      },
    ],
  },
  mollie: {
    providerId: 'mollie',
    displayName: 'Mollie',
    shortDesc: 'Cartes, Klarna, SOFORT, Giropay & Apple Pay Europe.',
    integrationStatus: 'live_implemented',
    supportedCategories: ['card', 'wallet', 'bank_transfer'],
    feeDescription: '1,8 % + 0,25 € (Cartes UE)',
    estimatedFeePercent: 1.8,
    estimatedFixedFeeEur: 0.25,
    docsUrl: 'https://docs.mollie.com/',
    credentialFields: [
      {
        key: 'apiKey',
        label: 'Clé API Mollie (live_... ou test_...)',
        placeholder: 'live_... ou test_...',
        required: true,
        secret: true,
        inputType: 'password',
      },
      {
        key: 'profileId',
        label: 'Profile ID Mollie (optionnel)',
        placeholder: 'pfl_...',
        required: false,
        secret: false,
      },
    ],
    defaultMethods: [
      {
        code: 'mollie_creditcard',
        label: 'Carte Bancaire Mollie (Visa / Mastercard / Amex)',
        category: 'card',
      },
      {
        code: 'mollie_applepay',
        label: 'Apple Pay (via Mollie)',
        category: 'wallet',
      },
      {
        code: 'mollie_banktransfer',
        label: 'Virement SEPA (via Mollie)',
        category: 'bank_transfer',
      },
    ],
  },
  paypal: {
    providerId: 'paypal',
    displayName: 'PayPal Business',
    shortDesc: 'Compte PayPal Business, Paiement 4x & Cartes sans compte.',
    integrationStatus: 'live_implemented',
    supportedCategories: ['wallet', 'card'],
    feeDescription: '2,9 % + 0,35 €',
    estimatedFeePercent: 2.9,
    estimatedFixedFeeEur: 0.35,
    docsUrl: 'https://developer.paypal.com/docs/api/overview/',
    credentialFields: [
      {
        key: 'clientId',
        label: 'Client ID PayPal',
        placeholder: 'AYSq3RDGsmBLJE...',
        required: true,
        secret: false,
      },
      {
        key: 'clientSecret',
        label: 'Client Secret PayPal',
        placeholder: 'EGnHDxD_qRPdaL...',
        required: true,
        secret: true,
        inputType: 'password',
      },
      {
        key: 'webhookId',
        label: 'Webhook ID PayPal (optionnel)',
        placeholder: 'WH-...',
        required: false,
        secret: false,
      },
    ],
    defaultMethods: [
      {
        code: 'paypal_wallet',
        label: 'PayPal Business / Paiement 4x',
        category: 'wallet',
      },
    ],
  },
  bank_transfer: {
    providerId: 'bank_transfer',
    displayName: 'Virement Bancaire (SEPA / International)',
    shortDesc:
      'Instructions IBAN/BIC avec référence unique et confirmation uniquement après preuve ou vérification manuelle.',
    integrationStatus: 'live_implemented',
    supportedCategories: ['bank_transfer'],
    feeDescription: '0 € (SEPA standard)',
    estimatedFeePercent: 0,
    estimatedFixedFeeEur: 0,
    docsUrl: 'https://www.europeanpaymentscouncil.eu/',
    credentialFields: [
      {
        key: 'beneficiaryName',
        label: 'Bénéficiaire du compte',
        placeholder: 'FREIHEITSSPORT / LIBERTY SPORT SAS',
        required: true,
        secret: false,
      },
      {
        key: 'bankName',
        label: 'Nom de la banque',
        placeholder: 'BNP Paribas / Qonto / Crédit Agricole',
        required: true,
        secret: false,
      },
      {
        key: 'iban',
        label: 'IBAN du compte récepteur',
        placeholder: 'FR76 3000 6000 0112 3456 7890 189',
        required: true,
        secret: false,
      },
      {
        key: 'bic',
        label: 'Code BIC / SWIFT',
        placeholder: 'BNPAFRPPXXX',
        required: true,
        secret: false,
      },
      {
        key: 'priorityInstruction',
        label: 'Message prioritaire client au Checkout (optionnel)',
        placeholder: 'Texte LIBERTY SPORT par défaut actif si vide',
        required: false,
        secret: false,
        helperText:
          'Laisser vide pour afficher le message officiel LIBERTY SPORT de traitement prioritaire par virement bancaire.',
      },
    ],
    defaultMethods: [
      {
        code: 'sepa_transfer',
        label: 'Virement Bancaire SEPA',
        category: 'bank_transfer',
        description: 'Référence unique générée par commande — validation après réception.',
      },
      {
        code: 'intl_wire',
        label: 'Virement Bancaire International (SWIFT)',
        category: 'bank_transfer',
        description: 'Virement hors zone SEPA via BIC/SWIFT.',
      },
    ],
  },
  crypto_direct: {
    providerId: 'crypto_direct',
    displayName: 'Crypto Direct (Portefeuilles multi-réseaux)',
    shortDesc:
      'Encaissement crypto direct sur vos adresses par réseau distinct (USDT, USDC, BTC, ETH) avec TxID & expiration.',
    integrationStatus: 'live_implemented',
    supportedCategories: ['crypto'],
    feeDescription: '0 % plateforme (frais réseau blockchain client)',
    estimatedFeePercent: 0,
    estimatedFixedFeeEur: 0,
    docsUrl: 'https://ethereum.org/en/developers/docs/',
    credentialFields: [
      {
        key: 'usdtTrc20Address',
        label: 'Adresse USDT · TRC20 (Tron)',
        placeholder: 'T...',
        required: false,
        secret: false,
      },
      {
        key: 'usdtErc20Address',
        label: 'Adresse USDT · ERC20 (Ethereum)',
        placeholder: '0x...',
        required: false,
        secret: false,
      },
      {
        key: 'usdtPolygonAddress',
        label: 'Adresse USDT · Polygon',
        placeholder: '0x...',
        required: false,
        secret: false,
      },
      {
        key: 'usdtBep20Address',
        label: 'Adresse USDT · BEP20 (BNB Smart Chain)',
        placeholder: '0x...',
        required: false,
        secret: false,
      },
      {
        key: 'usdcPolygonAddress',
        label: 'Adresse USDC · Polygon',
        placeholder: '0x...',
        required: false,
        secret: false,
      },
      {
        key: 'usdcErc20Address',
        label: 'Adresse USDC · ERC20 (Ethereum)',
        placeholder: '0x...',
        required: false,
        secret: false,
      },
      {
        key: 'usdcBaseAddress',
        label: 'Adresse USDC · Base',
        placeholder: '0x...',
        required: false,
        secret: false,
      },
      {
        key: 'btcAddress',
        label: 'Adresse Bitcoin (BTC · Mainnet)',
        placeholder: 'bc1q...',
        required: false,
        secret: false,
      },
      {
        key: 'ethAddress',
        label: 'Adresse Ethereum (ETH · Mainnet)',
        placeholder: '0x...',
        required: false,
        secret: false,
      },
    ],
    defaultMethods: [
      {
        code: 'direct_usdt_trc20',
        label: 'USDT (TRC20)',
        category: 'crypto',
        assetSymbol: 'USDT',
        network: 'TRC20',
      },
      {
        code: 'direct_usdt_erc20',
        label: 'USDT (ERC20)',
        category: 'crypto',
        assetSymbol: 'USDT',
        network: 'ERC20',
      },
      {
        code: 'direct_usdt_polygon',
        label: 'USDT (Polygon)',
        category: 'crypto',
        assetSymbol: 'USDT',
        network: 'Polygon',
      },
      {
        code: 'direct_usdt_bep20',
        label: 'USDT (BEP20)',
        category: 'crypto',
        assetSymbol: 'USDT',
        network: 'BEP20',
      },
      {
        code: 'direct_usdc_polygon',
        label: 'USDC (Polygon)',
        category: 'crypto',
        assetSymbol: 'USDC',
        network: 'Polygon',
      },
      {
        code: 'direct_usdc_erc20',
        label: 'USDC (ERC20)',
        category: 'crypto',
        assetSymbol: 'USDC',
        network: 'ERC20',
      },
      {
        code: 'direct_usdc_base',
        label: 'USDC (Base)',
        category: 'crypto',
        assetSymbol: 'USDC',
        network: 'Base',
      },
      {
        code: 'direct_btc_mainnet',
        label: 'Bitcoin (BTC · Bitcoin)',
        category: 'crypto',
        assetSymbol: 'BTC',
        network: 'Bitcoin',
      },
      {
        code: 'direct_eth_mainnet',
        label: 'Ethereum (ETH · Ethereum)',
        category: 'crypto',
        assetSymbol: 'ETH',
        network: 'Ethereum',
      },
    ],
  },
  paymegate: {
    providerId: 'paymegate',
    displayName: 'PayMeGate',
    shortDesc: 'Adaptateur préparé pour intégration future PayMeGate.',
    integrationStatus: 'adapter_scaffold',
    supportedCategories: ['card', 'crypto'],
    feeDescription: 'À définir selon contrat PayMeGate',
    estimatedFeePercent: 2.0,
    estimatedFixedFeeEur: 0,
    docsUrl: 'https://paymegate.com/',
    credentialFields: [
      {
        key: 'publicKey',
        label: 'Clé publique PayMeGate',
        placeholder: 'pmg_pub_...',
        required: true,
        secret: false,
      },
      {
        key: 'secretKey',
        label: 'Clé secrète PayMeGate',
        placeholder: 'pmg_sec_...',
        required: true,
        secret: true,
        inputType: 'password',
      },
    ],
    defaultMethods: [
      {
        code: 'paymegate_card',
        label: 'Carte PayMeGate (Adaptateur en attente)',
        category: 'card',
      },
    ],
  },
  oxapay: {
    providerId: 'oxapay',
    displayName: 'OxaPay',
    shortDesc: 'Adaptateur crypto préparé pour intégration future OxaPay.',
    integrationStatus: 'adapter_scaffold',
    supportedCategories: ['crypto'],
    feeDescription: '~0,4 %',
    estimatedFeePercent: 0.4,
    estimatedFixedFeeEur: 0,
    docsUrl: 'https://docs.oxapay.com/',
    credentialFields: [
      {
        key: 'merchantApiKey',
        label: 'Merchant API Key OxaPay',
        placeholder: 'OXA-...',
        required: true,
        secret: true,
        inputType: 'password',
      },
    ],
    defaultMethods: [
      {
        code: 'oxapay_crypto',
        label: 'Crypto OxaPay (Adaptateur en attente)',
        category: 'crypto',
      },
    ],
  },
  plisio: {
    providerId: 'plisio',
    displayName: 'Plisio',
    shortDesc: 'Adaptateur crypto préparé pour intégration future Plisio.',
    integrationStatus: 'adapter_scaffold',
    supportedCategories: ['crypto'],
    feeDescription: '~0,5 %',
    estimatedFeePercent: 0.5,
    estimatedFixedFeeEur: 0,
    docsUrl: 'https://plisio.net/documentation',
    credentialFields: [
      {
        key: 'secretKey',
        label: 'Secret Key Plisio',
        placeholder: 'plisio_...',
        required: true,
        secret: true,
        inputType: 'password',
      },
    ],
    defaultMethods: [
      {
        code: 'plisio_crypto',
        label: 'Crypto Plisio (Adaptateur en attente)',
        category: 'crypto',
      },
    ],
  },
  nowpayments: {
    providerId: 'nowpayments',
    displayName: 'NOWPayments (USDC Polygon)',
    shortDesc:
      'Encaissement crypto non-KYC strictement verrouillé sur USDC (Polygon · 1 USDC = 1 USD) avec versement automatique via API Key admin.',
    integrationStatus: 'live_implemented',
    supportedCategories: ['crypto'],
    feeDescription: '~0,5 % (versement automatique sans KYC)',
    estimatedFeePercent: 0.5,
    estimatedFixedFeeEur: 0,
    docsUrl: 'https://documenter.getpostman.com/view/7907941/S1a32n38',
    credentialFields: [
      {
        key: 'apiKey',
        label: 'Clé API NOWPayments (x-api-key)',
        placeholder: 'NP-LIVE-...',
        required: true,
        secret: true,
        inputType: 'password',
        helperText:
          'Relie votre compte NOWPayments pour le règlement automatique sans KYC en USDC Polygon.',
      },
      {
        key: 'payoutWalletPolygon',
        label: 'Portefeuille destinataire USDC Polygon (0x...)',
        placeholder: '0x...',
        required: false,
        secret: false,
        helperText:
          'Adresse Polygon recevant automatiquement vos USDC (1 USDC = 1 USD).',
      },
      {
        key: 'ipnSecret',
        label: 'IPN Secret NOWPayments (Webhook HMAC-SHA512)',
        placeholder: 'ipn_...',
        required: false,
        secret: true,
        inputType: 'password',
      },
    ],
    defaultMethods: [
      {
        code: 'nowpayments_usdc_polygon',
        label: 'USDC (Polygon · 1 USDC = 1 USD) via NOWPayments',
        category: 'crypto',
        network: 'Polygon',
        assetSymbol: 'USDC',
        description:
          'Paiement crypto sans KYC restreint au stablecoin USDC sur réseau Polygon (taux fixe 1 USDC = 1 USD).',
      },
    ],
  },
  btcpay: {
    providerId: 'btcpay',
    displayName: 'BTCPay Server',
    shortDesc: 'Adaptateur self-hosted préparé pour BTCPay Server.',
    integrationStatus: 'adapter_scaffold',
    supportedCategories: ['crypto'],
    feeDescription: '0 % (auto-hébergé)',
    estimatedFeePercent: 0,
    estimatedFixedFeeEur: 0,
    docsUrl: 'https://docs.btcpayserver.org/API/Greenfield/v1/',
    credentialFields: [
      {
        key: 'serverUrl',
        label: 'URL du serveur BTCPay',
        placeholder: 'https://btcpay.votre-domaine.fr',
        required: true,
        secret: false,
        inputType: 'url',
      },
      {
        key: 'storeId',
        label: 'Store ID BTCPay',
        placeholder: 'store_...',
        required: true,
        secret: false,
      },
      {
        key: 'apiKey',
        label: 'API Key BTCPay Greenfield',
        placeholder: 'token_...',
        required: true,
        secret: true,
        inputType: 'password',
      },
    ],
    defaultMethods: [
      {
        code: 'btcpay_btc',
        label: 'Bitcoin / Lightning BTCPay (Adaptateur en attente)',
        category: 'crypto',
      },
    ],
  },
};
