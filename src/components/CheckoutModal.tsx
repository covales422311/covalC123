import { useState, useEffect, useRef } from 'react';
import {
  X,
  Store,
  Bike,
  Globe,
  CreditCard,
  CheckCircle2,
  Clock,
  Lock,
  AlertCircle,
  FileDown,
  Leaf,
  Landmark,
  Coins,
  Copy,
  Check,
  ShieldCheck,
  ArrowLeft,
  ArrowRight,
  Pencil,
  Tag,
  HelpCircle,
  Truck,
  Mail,
  Wrench,
  Award,
} from 'lucide-react';
import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import type {
  CartItem,
  Currency,
  EmailDispatchLog,
  Language,
  OrderAddressSnapshot,
  OrderRecord,
  Product,
  SeasonalCampaign,
  StoreSettings,
} from '../types/store';
import { CHECKOUT_COPY } from '../i18n/checkoutTranslations';
import {
  extractCityFromAddress,
  extractPostalCodeFromAddress,
  resolveCheckoutCopy,
} from '../utils/storeText';
import {
  COUNTRIES,
  DeliveryMode,
  PaymentPlan,
  calculateCheckoutTotals,
} from '../utils/checkout';
import {
  convertExactFromEur,
  formatExactPrice,
  formatPrice,
} from '../utils/currency';
import { calculateCartEcoBonus } from '../utils/ecoBonus';
import { downloadFrenchInvoicePdf } from '../utils/invoicePdf';
import { validatePromoCode } from '../utils/seasonalCampaigns';
import {
  dispatchOrderEmails,
  resolveProductSupplierId,
} from '../services/emailService';
import { persistOrderRecord } from '../services/storeRepository';
import {
  fetchPublicPaymentConfig,
  initiateMultiGatewayPayment,
  submitCryptoTxHashApi,
  type PublicBankTransferDetails,
} from '../services/paymentHubService';
import { safeParseJson } from '../services/localAdminFallback';
import {
  applyEnhancedConversionUserData,
  trackEcommerceEvent,
} from '../services/consentService';
import type {
  PaymentTransactionRecord,
  PublicPaymentMethodItem,
} from '../types/payments';
import { ProductImage } from './ProductImage';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  allProducts: Product[];
  language: Language;
  currency: Currency;
  settings?: StoreSettings;
  campaigns?: SeasonalCampaign[];
  appliedPromoCode?: string;
  promoDiscountPercent?: number;
  onApplyPromoCode?: (code: string, discountPercent: number) => void;
  onEditCart?: () => void;
  authUserEmail?: string;
  authUserName?: string;
  onOrderSuccess: () => void;
}

const LIBERTY_BANK_TRANSFER_INSTRUCTION =
  "Afin de sécuriser votre transaction et d'éviter les blocages de plafonds de carte bancaire, notre service financier traite votre commande de manière prioritaire par virement bancaire. Un conseiller de l'équipe LIBERTY SPORT vous contactera par téléphone sous 2h pour valider les modalités de livraison.";

type CheckoutStep = 1 | 2 | 3;

type SelectedPaymentChoice =
  | { kind: 'hub'; method: PublicPaymentMethodItem }
  | { kind: 'stripe' }
  | {
      kind: 'mollie';
      mollieMethod: 'creditcard' | 'klarna' | 'sofort' | 'giropay';
    }
  | { kind: 'paypal' }
  | { kind: 'bank_fallback' };

interface ConfirmedReceipt {
  order: OrderRecord;
  mode: string;
  emailLogs: EmailDispatchLog[];
  pendingTx?: PaymentTransactionRecord | null;
}

function OfficialPaymentBrandLogos() {
  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      aria-label="Moyens acceptés : Visa, Mastercard, American Express, Apple Pay, Google Pay"
    >
      <span className="inline-flex items-center justify-center h-6 px-2 rounded border border-slate-200 bg-white">
        <svg viewBox="0 0 48 16" className="h-3.5 w-auto" aria-label="Visa">
          <text
            x="2"
            y="13"
            fill="#1A1F71"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="900"
            fontStyle="italic"
            fontSize="14"
            letterSpacing="0.5"
          >
            VISA
          </text>
        </svg>
      </span>
      <span className="inline-flex items-center justify-center h-6 px-2 rounded border border-slate-200 bg-white gap-1">
        <svg viewBox="0 0 28 18" className="h-3.5 w-auto" aria-label="Mastercard">
          <circle cx="10" cy="9" r="7" fill="#EB001B" />
          <circle cx="18" cy="9" r="7" fill="#F79E1B" fillOpacity="0.88" />
        </svg>
        <span className="text-[10px] font-bold text-slate-800">Mastercard</span>
      </span>
      <span className="inline-flex items-center justify-center h-6 px-2 rounded bg-[#006FCF] text-white">
        <svg viewBox="0 0 42 16" className="h-3.5 w-auto" aria-label="American Express">
          <text
            x="2"
            y="12"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="800"
            fontSize="11"
            letterSpacing="0.4"
          >
            AMEX
          </text>
        </svg>
      </span>
      <span className="inline-flex items-center justify-center h-6 px-2 rounded bg-black text-white">
        <svg viewBox="0 0 58 16" className="h-3.5 w-auto" aria-label="Apple Pay">
          <path
            d="M8.7 4.2c.5-.6.8-1.4.7-2.2-.7 0-1.6.5-2.1 1.1-.5.5-.9 1.4-.7 2.2.8.1 1.6-.4 2.1-1.1zm.7 1.3c-1.2-.1-2.2.7-2.7.7-.6 0-1.4-.6-2.4-.6-1.2 0-2.3.7-2.9 1.8-1.3 2.2-.3 5.4.9 7.2.6.9 1.3 1.9 2.2 1.8.9 0 1.2-.6 2.3-.6s1.4.6 2.3.6c1 0 1.6-.9 2.2-1.8.7-1 1-2 1-2-.1 0-1.9-.7-1.9-2.9 0-1.8 1.5-2.7 1.5-2.7-.8-1.2-2.1-1.4-2.5-1.5z"
            fill="#FFFFFF"
          />
          <text
            x="17"
            y="12.5"
            fill="#FFFFFF"
            fontFamily="system-ui, -apple-system, sans-serif"
            fontWeight="700"
            fontSize="11"
          >
            Pay
          </text>
        </svg>
      </span>
      <span className="inline-flex items-center justify-center h-6 px-2 rounded border border-slate-200 bg-white gap-1">
        <svg viewBox="0 0 18 18" className="h-3.5 w-auto" aria-label="Google Pay">
          <path
            d="M16.5 9.2c0-.6-.1-1.2-.2-1.7H9v3.2h4.2c-.2 1-.7 1.8-1.6 2.4v2h2.6c1.5-1.4 2.3-3.4 2.3-5.9z"
            fill="#4285F4"
          />
          <path
            d="M9 16.8c2.1 0 3.9-.7 5.2-1.9l-2.6-2c-.7.5-1.6.8-2.6.8-2 0-3.7-1.4-4.3-3.2H2v2.1c1.3 2.5 3.9 4.2 7 4.2z"
            fill="#34A853"
          />
          <path
            d="M4.7 10.5c-.2-.5-.3-1-.3-1.5s.1-1 .3-1.5V5.4H2C1.4 6.5 1.1 7.7 1.1 9s.3 2.5.9 3.6l2.7-2.1z"
            fill="#FBBC05"
          />
          <path
            d="M9 4.3c1.1 0 2.2.4 3 1.2l2.2-2.2C12.9 2.1 11.1 1.3 9 1.3 5.9 1.3 3.3 3 2 5.4l2.7 2.1C5.3 5.7 7 4.3 9 4.3z"
            fill="#EA4335"
          />
        </svg>
        <span className="text-[10px] font-bold text-slate-700">Pay</span>
      </span>
    </div>
  );
}

export function CheckoutModal({
  isOpen,
  onClose,
  items,
  allProducts,
  language,
  currency,
  settings = DEFAULT_STORE_SETTINGS,
  campaigns = [],
  appliedPromoCode = '',
  promoDiscountPercent = 0,
  onApplyPromoCode,
  onEditCart,
  authUserEmail,
  authUserName,
  onOrderSuccess,
}: CheckoutModalProps) {
  const c = resolveCheckoutCopy(CHECKOUT_COPY[language], settings);

  const [step, setStep] = useState<CheckoutStep>(1);

  // Step 1: Structured billing details
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('FR');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [streetNumber, setStreetNumber] = useState('');
  const [streetName, setStreetName] = useState('');
  const [postalCode, setPostalCode] = useState(() =>
    extractPostalCodeFromAddress(settings.legal.hqAddress)
  );
  const [city, setCity] = useState(() =>
    extractCityFromAddress(settings.legal.hqAddress)
  );
  const [addressComplement, setAddressComplement] = useState('');

  // Optional separate shipping address
  const [differentShipping, setDifferentShipping] = useState(false);
  const [shipFirstName, setShipFirstName] = useState('');
  const [shipLastName, setShipLastName] = useState('');
  const [shipStreetNumber, setShipStreetNumber] = useState('');
  const [shipStreetName, setShipStreetName] = useState('');
  const [shipPostalCode, setShipPostalCode] = useState('');
  const [shipCity, setShipCity] = useState('');
  const [shipCountryCode, setShipCountryCode] = useState('FR');
  const [shipComplement, setShipComplement] = useState('');

  // Delivery & Payment plan
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('shipping');
  const [paymentPlan, setPaymentPlan] = useState<PaymentPlan>('full');

  // Step 2: Payment method selection
  const [publicMethods, setPublicMethods] = useState<PublicPaymentMethodItem[]>([]);
  const [publicBankDetails, setPublicBankDetails] =
    useState<PublicBankTransferDetails | null>(null);
  const [selectedChoiceKey, setSelectedChoiceKey] = useState<string>('');

  // Step 3: Promo & Consents
  const [promoInput, setPromoInput] = useState(appliedPromoCode);
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [newsletterOptIn, setNewsletterOptIn] = useState(false);

  // Submission & Confirmation
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ConfirmedReceipt | null>(null);
  const [idempotencySeed, setIdempotencySeed] = useState<string>(
    () => `idem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [cryptoTxHashInput, setCryptoTxHashInput] = useState('');
  const [proofFeedback, setProofFeedback] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    let cancelled = false;
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') onCloseRef.current();
    }
    if (isOpen) {
      document.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
      void fetchPublicPaymentConfig()
        .then(({ methods, bankDetails }) => {
          if (!cancelled) {
            setPublicMethods(methods);
            setPublicBankDetails(bankDetails);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setPublicMethods([]);
            setPublicBankDetails(null);
          }
        });
    } else {
      setStep(1);
      setReceipt(null);
      setProofFeedback(null);
      setErrorMsg(null);
      setAcceptedTerms(false);
    }
    return () => {
      cancelled = true;
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (authUserEmail) {
      setEmail((prev) => prev || authUserEmail);
    }
    if (authUserName) {
      const parts = authUserName.trim().split(/\s+/);
      if (parts.length > 0) {
        setFirstName((prev) => prev || parts[0]);
      }
      if (parts.length > 1) {
        setLastName((prev) => prev || parts.slice(1).join(' '));
      }
    }
  }, [isOpen, authUserEmail, authUserName]);

  useEffect(() => {
    if (!isOpen || items.length === 0) return;
    const estValue = items.reduce(
      (sum, item) => sum + item.product.priceEur * item.quantity,
      0
    );
    trackEcommerceEvent({
      event: 'begin_checkout',
      currency: 'EUR',
      value: estValue,
      items: items.map((item) => ({
        item_id: item.product.sku,
        item_name: item.product.name[language] || item.product.name.fr,
        item_category: item.product.category,
        price: item.product.priceEur,
        quantity: item.quantity,
      })),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    setPromoInput(appliedPromoCode);
  }, [appliedPromoCode]);

  const extraActiveMethods = publicMethods.filter((m) => {
    if (m.providerId === 'stripe' && settings.payments.stripe.enabled) return false;
    if (m.providerId === 'mollie' && settings.payments.mollie.enabled) return false;
    if (m.providerId === 'paypal' && settings.payments.paypal.enabled) return false;
    if (
      m.category === 'crypto' &&
      (m.assetSymbol !== 'USDC' || m.network !== 'Polygon')
    ) {
      return false;
    }
    return true;
  });

  const bankMethods = extraActiveMethods.filter(
    (m) => m.providerId !== 'paygate' && m.category === 'bank_transfer'
  );
  const paygateMethods = extraActiveMethods.filter((m) => m.providerId === 'paygate');
  const nowpaymentsMethods = extraActiveMethods.filter(
    (m) => m.providerId === 'nowpayments'
  );
  const cryptoDirectMethods = extraActiveMethods.filter(
    (m) =>
      m.providerId !== 'paygate' &&
      m.providerId !== 'nowpayments' &&
      m.category === 'crypto'
  );
  const otherCardWalletMethods = extraActiveMethods.filter(
    (m) =>
      m.providerId !== 'paygate' &&
      (m.category === 'card' || m.category === 'wallet')
  );

  // Build ordered list of selectable payment options
  const paymentOptions: {
    key: string;
    label: string;
    subtitle: string;
    recommended?: boolean;
    choice: SelectedPaymentChoice;
    badge?: string;
    iconType: 'bank' | 'card' | 'paypal' | 'crypto';
  }[] = [];

  for (const m of bankMethods) {
    paymentOptions.push({
      key: `hub:${m.id}`,
      label: m.label || 'Virement bancaire (SEPA / International)',
      subtitle:
        'Traitement prioritaire · 0 € de frais · Coordonnées IBAN/BIC transmises par e-mail',
      recommended: true,
      badge: 'Recommandé',
      choice: { kind: 'hub', method: m },
      iconType: 'bank',
    });
  }
  if (settings.payments.stripe.enabled) {
    paymentOptions.push({
      key: 'stripe',
      label: c.stripeCardAppleGoogle,
      subtitle: `${c.stripeGroupTitle} · Paiement sécurisé`,
      choice: { kind: 'stripe' },
      iconType: 'card',
    });
  }
  if (settings.payments.mollie.enabled) {
    paymentOptions.push({
      key: 'mollie:creditcard',
      label: `${c.mollieGroupTitle} · ${c.mollieCard}`,
      subtitle: 'Visa, Mastercard, Cartes Européennes',
      choice: { kind: 'mollie', mollieMethod: 'creditcard' },
      iconType: 'card',
    });
    paymentOptions.push({
      key: 'mollie:klarna',
      label: `${c.mollieGroupTitle} · ${c.mollieKlarna}`,
      subtitle: 'Paiement en plusieurs fois ou différé',
      choice: { kind: 'mollie', mollieMethod: 'klarna' },
      iconType: 'card',
    });
  }
  if (settings.payments.paypal.enabled) {
    paymentOptions.push({
      key: 'paypal',
      label: c.paypalBusiness,
      subtitle: 'Compte PayPal ou carte bancaire',
      choice: { kind: 'paypal' },
      iconType: 'paypal',
    });
  }
  for (const m of paygateMethods) {
    paymentOptions.push({
      key: `hub:${m.id}`,
      label: m.label,
      subtitle: 'Paiement sécurisé par carte ou portefeuille (Visa / Mastercard / Apple Pay / Google Pay)',
      choice: { kind: 'hub', method: m },
      iconType: m.category === 'crypto' ? 'crypto' : 'card',
    });
  }
  for (const m of [...nowpaymentsMethods, ...cryptoDirectMethods]) {
    paymentOptions.push({
      key: `hub:${m.id}`,
      label: m.label,
      subtitle: 'USDC sur réseau Polygon (1 USDC = 1 USD)',
      choice: { kind: 'hub', method: m },
      iconType: 'crypto',
    });
  }
  for (const m of otherCardWalletMethods) {
    paymentOptions.push({
      key: `hub:${m.id}`,
      label: m.label,
      subtitle: 'Règlement en ligne sécurisé',
      choice: { kind: 'hub', method: m },
      iconType: 'card',
    });
  }

  // Fallback bank transfer option if no bank method loaded from payment hub yet
  if (bankMethods.length === 0) {
    paymentOptions.unshift({
      key: 'bank_fallback',
      label: 'Virement bancaire (SEPA / International)',
      subtitle:
        'Traitement prioritaire · 0 € de frais · Coordonnées IBAN/BIC transmises par e-mail',
      recommended: true,
      badge: 'Recommandé',
      choice: { kind: 'bank_fallback' },
      iconType: 'bank',
    });
  }

  const effectiveChoice =
    paymentOptions.find((opt) => opt.key === selectedChoiceKey) ?? paymentOptions[0];

  useEffect(() => {
    if (!selectedChoiceKey && paymentOptions[0]) {
      setSelectedChoiceKey(paymentOptions[0].key);
    }
  }, [selectedChoiceKey, paymentOptions]);

  if (!isOpen) return null;

  const billingFullName = `${firstName.trim()} ${lastName.trim()}`.trim();
  const billingStreetLine = `${streetNumber.trim()} ${streetName.trim()}`.trim();
  const billingAddressComplete = [billingStreetLine, addressComplement.trim()]
    .filter(Boolean)
    .join(', ');

  const effectiveShipCountry = differentShipping ? shipCountryCode : countryCode;
  const effectiveShipPostal = differentShipping ? shipPostalCode : postalCode;
  const effectiveShipCity = differentShipping ? shipCity : city;

  const totals = calculateCheckoutTotals(
    items,
    effectiveShipCountry,
    effectiveShipPostal,
    deliveryMode,
    paymentPlan,
    settings,
    promoDiscountPercent
  );

  const billingCountry =
    COUNTRIES.find((co) => co.code === countryCode) ?? COUNTRIES[0];
  const shippingCountry =
    COUNTRIES.find((co) => co.code === effectiveShipCountry) ?? COUNTRIES[0];

  const hasReservationItem = items.some((item) => {
    const col = item.product.colorOptions.find((o) => o.id === item.colorId);
    const bat = item.product.batteryOptions.find((o) => o.id === item.batteryId);
    return (
      !item.product.inStock ||
      item.product.stockCount === 0 ||
      !(col?.inStock ?? true) ||
      !(bat?.inStock ?? true)
    );
  });

  const estimatedDeliveryText =
    deliveryMode === 'pickup'
      ? 'Retrait sous 24h – 48h ouvrées'
      : hasReservationItem
      ? 'Expédition sous 15 jours ouvrés (précommande)'
      : 'Livraison estimée sous 3 à 6 jours ouvrés';

  const thresholdEur = settings.logistics.freeShippingThresholdEur;
  const remainingForFreeShippingEur = Math.max(
    0,
    thresholdEur - totals.itemsInclVatEur
  );
  const depositPct = totals.depositPercent;
  const balancePct = 100 - depositPct;
  const ecoEstimate = calculateCartEcoBonus(
    items,
    totals.grandTotalEur,
    'rfr_low',
    false,
    language
  );

  const validateStep1 = (): boolean => {
    setErrorMsg(null);
    if (
      !email.trim() ||
      !phone.trim() ||
      !firstName.trim() ||
      !lastName.trim() ||
      !streetName.trim() ||
      !postalCode.trim() ||
      !city.trim()
    ) {
      setErrorMsg(
        'Veuillez renseigner tous les champs obligatoires (e-mail, téléphone, prénom, nom, rue, code postal et ville).'
      );
      return false;
    }
    if (differentShipping) {
      if (
        !shipFirstName.trim() ||
        !shipLastName.trim() ||
        !shipStreetName.trim() ||
        !shipPostalCode.trim() ||
        !shipCity.trim()
      ) {
        setErrorMsg(
          'Veuillez compléter l’adresse de livraison distincte (prénom, nom, rue, code postal et ville).'
        );
        return false;
      }
    }
    if (deliveryMode === 'local_courier' && !totals.isCourierEligible) {
      setErrorMsg(c.courierInvalidError);
      return false;
    }
    return true;
  };

  const buildShippingSnapshot = (): OrderAddressSnapshot => {
    if (!differentShipping) {
      return {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        fullName: billingFullName,
        streetNumber: streetNumber.trim(),
        streetName: streetName.trim(),
        address: billingAddressComplete,
        addressComplement: addressComplement.trim(),
        postalCode: postalCode.trim(),
        city: city.trim(),
        countryCode,
        countryLabel: billingCountry.label.fr,
      };
    }
    const shipLine = `${shipStreetNumber.trim()} ${shipStreetName.trim()}`.trim();
    return {
      firstName: shipFirstName.trim(),
      lastName: shipLastName.trim(),
      fullName: `${shipFirstName.trim()} ${shipLastName.trim()}`.trim(),
      streetNumber: shipStreetNumber.trim(),
      streetName: shipStreetName.trim(),
      address: [shipLine, shipComplement.trim()].filter(Boolean).join(', '),
      addressComplement: shipComplement.trim(),
      postalCode: shipPostalCode.trim(),
      city: shipCity.trim(),
      countryCode: shipCountryCode,
      countryLabel: shippingCountry.label.fr,
    };
  };

  const buildOrderLineItems = () =>
    items.map((item) => {
      const col = item.product.colorOptions.find((o) => o.id === item.colorId);
      const bat = item.product.batteryOptions.find(
        (o) => o.id === item.batteryId
      );
      const unitEur =
        item.product.priceEur +
        (col?.priceDeltaEur ?? 0) +
        (bat?.priceDeltaEur ?? 0);
      return {
        sku: item.product.sku,
        name: item.product.name.fr,
        variantLabel: `${col?.label.fr ?? ''} · ${bat?.label.fr ?? ''}`,
        quantity: item.quantity,
        unitPriceTtcEur: unitEur,
        image: item.product.image,
        isReservation:
          !item.product.inStock ||
          item.product.stockCount === 0 ||
          !(col?.inStock ?? true) ||
          !(bat?.inStock ?? true),
        supplierId: resolveProductSupplierId(item.product),
        modeExpedition:
          item.product.modeExpedition === 'dropshipping' ||
          item.product.isDropship
            ? ('dropshipping' as const)
            : ('stock_propre' as const),
        emailFabricant:
          item.product.modeExpedition === 'dropshipping' ||
          item.product.isDropship
            ? item.product.emailFabricant
            : undefined,
      };
    });

  const handleApplyPromoInCheckout = () => {
    setPromoFeedback(null);
    const result = validatePromoCode(promoInput, campaigns);
    if (!result.valid) {
      setPromoFeedback('Code promo invalide ou expiré.');
      return;
    }
    onApplyPromoCode?.(result.code, result.discountPercent);
    setPromoFeedback(
      `Code ${result.code} appliqué (-${result.discountPercent}% sur vos produits).`
    );
  };

  const handleConfirmPurchase = async () => {
    setErrorMsg(null);
    if (!acceptedTerms) {
      setErrorMsg(
        'Veuillez accepter les Conditions Générales de Vente (CGV) et la politique de rétractation avant de valider.'
      );
      return;
    }
    if (!effectiveChoice) {
      setErrorMsg('Aucun moyen de paiement disponible.');
      return;
    }

    setIsSubmitting(true);
    const orderNumber = `CEC-2026-${Math.floor(100000 + Math.random() * 900000)}`;
    const shippingSnapshot = buildShippingSnapshot();
    const orderLines = buildOrderLineItems();

    const recordOrderConversion = (
      finalOrder: OrderRecord,
      paymentKind: 'card' | 'paypal' | 'mobile_money' | 'bank_transfer'
    ) => {
      void fetch('/api/erp/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: finalOrder.orderNumber,
          paymentMethod: paymentKind,
          market: finalOrder.shippingAddress?.countryCode || countryCode,
          customerEmail: finalOrder.customer.email,
          items: finalOrder.items.map((l) => ({
            sku: l.sku,
            quantity: l.quantity,
          })),
        }),
      }).catch(() => {});

      void applyEnhancedConversionUserData({
        email: finalOrder.customer.email,
        phone: finalOrder.customer.phone,
      });
      trackEcommerceEvent({
        event: 'purchase',
        currency: 'EUR',
        value: finalOrder.grandTotalEur,
        transactionId: finalOrder.orderNumber,
        items: finalOrder.items.map((l) => ({
          item_id: l.sku,
          item_name: l.name,
          price: l.unitPriceTtcEur,
          quantity: l.quantity,
        })),
      });
    };

    try {
      if (effectiveChoice.choice.kind === 'hub') {
        const method = effectiveChoice.choice.method;
        const amountDueCurrency = convertExactFromEur(totals.dueNowEur, currency);
        const { transaction } = await initiateMultiGatewayPayment({
          idempotencyKey: `${idempotencySeed}:${method.code}:${totals.dueNowEur.toFixed(2)}`,
          orderNumber,
          gatewayId: method.gatewayId,
          methodCode: method.code,
          amountEur: Number(totals.dueNowEur.toFixed(2)),
          amountCurrency: amountDueCurrency,
          currency,
          paymentPlan,
          customerEmail: email.trim(),
          customerName: billingFullName,
          countryCode: effectiveShipCountry,
          items: items.map((item) => ({
            sku: item.product.sku,
            quantity: item.quantity,
          })),
        });

        const isBankMethod = method.category === 'bank_transfer';
        const isConfirmed = transaction.status === 'confirmed';
        const bankDetailsSnapshot = transaction.bankTransfer
          ? {
              beneficiaryName: transaction.bankTransfer.beneficiaryName,
              bankName: transaction.bankTransfer.bankName,
              iban: transaction.bankTransfer.ibanMaskedOrDisplay,
              bic: transaction.bankTransfer.bic,
            }
          : isBankMethod && publicBankDetails
          ? {
              beneficiaryName: publicBankDetails.beneficiaryName,
              bankName: publicBankDetails.bankName,
              iban: publicBankDetails.iban,
              bic: publicBankDetails.bic,
            }
          : undefined;

        const orderRecord: OrderRecord = {
          orderNumber,
          transactionId: transaction.providerTransactionId || transaction.id,
          createdAt: new Date().toISOString(),
          provider: isBankMethod
            ? 'Virement Bancaire (SEPA / International)'
            : method.label,
          paymentPlan,
          paymentStatus: isConfirmed
            ? paymentPlan === 'deposit30'
              ? 'Acompte payé'
              : 'Payé intégralement'
            : isBankMethod
            ? 'En attente de virement bancaire'
            : 'En attente de règlement',
          fulfillmentStatus: hasReservationItem
            ? 'Sur réservation (15 j.)'
            : 'En préparation',
          currency,
          deliveryMode,
          totalWeightKg: totals.totalWeightKg,
          itemsExclVatEur: Number(totals.itemsExclVatEur.toFixed(2)),
          vatRate: totals.vatRate,
          vatAmountEur: Number(totals.vatAmountEur.toFixed(2)),
          deliveryFeeEur: Number(totals.deliveryFeeEur.toFixed(2)),
          registrationFeeEur: Number(totals.registrationFeeEur.toFixed(2)),
          bulkySurchargeEur: Number(totals.bulkySurchargeEur.toFixed(2)),
          discountEur: Number(totals.discountEur.toFixed(2)),
          promoCodeApplied: appliedPromoCode || undefined,
          estimatedDeliveryText,
          newsletterOptIn,
          shippingBreakdown: totals.shippingBreakdown,
          grandTotalEur: Number(totals.grandTotalEur.toFixed(2)),
          paidNowEur: isConfirmed ? Number(totals.dueNowEur.toFixed(2)) : 0,
          balanceOnDeliveryEur: isConfirmed
            ? Number(totals.balanceOnDeliveryEur.toFixed(2))
            : Number(totals.grandTotalEur.toFixed(2)),
          bankTransferDetails: bankDetailsSnapshot,
          customer: {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            fullName: billingFullName,
            email: email.trim(),
            phone: phone.trim(),
            streetNumber: streetNumber.trim(),
            streetName: streetName.trim(),
            address: billingAddressComplete,
            addressComplement: addressComplement.trim(),
            postalCode: postalCode.trim(),
            city: city.trim(),
            countryCode,
            countryLabel: billingCountry.label.fr,
          },
          shippingAddress: shippingSnapshot,
          items: orderLines,
        };

        await persistOrderRecord(orderRecord);
        await dispatchOrderEmails(orderRecord, allProducts, settings);

        if (transaction.checkoutUrl) {
          window.location.assign(transaction.checkoutUrl);
          return;
        }

        setReceipt({
          order: orderRecord,
          mode: isConfirmed ? 'live' : 'pending',
          emailLogs: [],
          pendingTx: transaction,
        });
        setIdempotencySeed(
          `idem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
        );
        recordOrderConversion(
          orderRecord,
          isBankMethod
            ? 'bank_transfer'
            : /momo|mobile|flooz|tmoney|orange|mtn|wave/i.test(
                `${method.code} ${method.label}`
              )
            ? 'mobile_money'
            : method.category === 'wallet'
            ? 'paypal'
            : 'card'
        );
        onOrderSuccess();
        return;
      }

      if (effectiveChoice.choice.kind === 'bank_fallback') {
        const bankDetailsSnapshot = publicBankDetails
          ? {
              beneficiaryName: publicBankDetails.beneficiaryName,
              bankName: publicBankDetails.bankName,
              iban: publicBankDetails.iban,
              bic: publicBankDetails.bic,
            }
          : {
              beneficiaryName: `${settings.legal.companyName} ${settings.legal.legalForm}`,
              bankName: 'BNP Paribas Alsace Entreprises',
              iban: 'FR76 3000 4000 0100 0123 4567 891',
              bic: 'BNPAFRPPXXX',
            };

        const orderRecord: OrderRecord = {
          orderNumber,
          transactionId: orderNumber,
          createdAt: new Date().toISOString(),
          provider: 'Virement Bancaire (SEPA / International)',
          paymentPlan,
          paymentStatus: 'En attente de virement bancaire',
          fulfillmentStatus: hasReservationItem
            ? 'Sur réservation (15 j.)'
            : 'En préparation',
          currency,
          deliveryMode,
          totalWeightKg: totals.totalWeightKg,
          itemsExclVatEur: Number(totals.itemsExclVatEur.toFixed(2)),
          vatRate: totals.vatRate,
          vatAmountEur: Number(totals.vatAmountEur.toFixed(2)),
          deliveryFeeEur: Number(totals.deliveryFeeEur.toFixed(2)),
          registrationFeeEur: Number(totals.registrationFeeEur.toFixed(2)),
          bulkySurchargeEur: Number(totals.bulkySurchargeEur.toFixed(2)),
          discountEur: Number(totals.discountEur.toFixed(2)),
          promoCodeApplied: appliedPromoCode || undefined,
          estimatedDeliveryText,
          newsletterOptIn,
          shippingBreakdown: totals.shippingBreakdown,
          grandTotalEur: Number(totals.grandTotalEur.toFixed(2)),
          paidNowEur: 0,
          balanceOnDeliveryEur: Number(totals.grandTotalEur.toFixed(2)),
          bankTransferDetails: bankDetailsSnapshot,
          customer: {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            fullName: billingFullName,
            email: email.trim(),
            phone: phone.trim(),
            streetNumber: streetNumber.trim(),
            streetName: streetName.trim(),
            address: billingAddressComplete,
            addressComplement: addressComplement.trim(),
            postalCode: postalCode.trim(),
            city: city.trim(),
            countryCode,
            countryLabel: billingCountry.label.fr,
          },
          shippingAddress: shippingSnapshot,
          items: orderLines,
        };

        await persistOrderRecord(orderRecord);
        await dispatchOrderEmails(orderRecord, allProducts, settings);

        setReceipt({
          order: orderRecord,
          mode: 'pending',
          emailLogs: [],
          pendingTx: null,
        });
        recordOrderConversion(orderRecord, 'bank_transfer');
        onOrderSuccess();
        return;
      }

      const provider = effectiveChoice.choice.kind;
      const mollieMethod =
        effectiveChoice.choice.kind === 'mollie'
          ? effectiveChoice.choice.mollieMethod
          : undefined;

      const payload = {
        orderNumber,
        provider,
        mollieMethod,
        currency,
        amountDueNow: convertExactFromEur(totals.dueNowEur, currency),
        grandTotal: convertExactFromEur(totals.grandTotalEur, currency),
        balanceOnDelivery: convertExactFromEur(
          totals.balanceOnDeliveryEur,
          currency
        ),
        paymentPlan,
        vatRate: totals.vatRate,
        vatAmount: convertExactFromEur(totals.vatAmountEur, currency),
        deliveryMode,
        deliveryFee: convertExactFromEur(totals.deliveryFeeEur, currency),
        bulkySurchargeEur: totals.bulkySurchargeEur,
        discountEur: totals.discountEur,
        promoCodeApplied: appliedPromoCode || undefined,
        totalWeightKg: totals.totalWeightKg,
        customer: {
          fullName: billingFullName,
          email: email.trim(),
          phone: phone.trim(),
          address: shippingSnapshot.address,
          postalCode: shippingSnapshot.postalCode,
          city: shippingSnapshot.city,
          countryCode: shippingSnapshot.countryCode,
        },
        items: items.map((item) => {
          const col = item.product.colorOptions.find((o) => o.id === item.colorId);
          const bat = item.product.batteryOptions.find(
            (o) => o.id === item.batteryId
          );
          const unitEur =
            item.product.priceEur +
            (col?.priceDeltaEur ?? 0) +
            (bat?.priceDeltaEur ?? 0);
          return {
            sku: item.product.sku,
            name: item.product.name[language],
            quantity: item.quantity,
            unitPrice: convertExactFromEur(unitEur, currency),
            isReservation:
              !item.product.inStock ||
              item.product.stockCount === 0 ||
              !(col?.inStock ?? true) ||
              !(bat?.inStock ?? true),
          };
        }),
      };

      const endpoint =
        provider === 'stripe'
          ? '/api/payments/stripe'
          : provider === 'mollie'
          ? '/api/payments/mollie'
          : '/api/payments/paypal';

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const parsed = await safeParseJson<{
        mode?: string;
        transactionId?: string;
        checkoutUrl?: string | null;
        orderNumber?: string;
        error?: string;
      }>(response);

      const data = parsed.apiUnavailable
        ? {
            mode: 'pending',
            transactionId: orderNumber,
            checkoutUrl: null,
            orderNumber,
          }
        : parsed.data || {};

      if (!parsed.apiUnavailable && !response.ok) {
        setErrorMsg(
          parsed.error ||
            data.error ||
            'Erreur lors de l’initialisation du paiement.'
        );
        setIsSubmitting(false);
        return;
      }

      const providerLabel =
        provider === 'stripe'
          ? 'Carte bancaire / Apple Pay / Google Pay'
          : provider === 'paypal'
          ? 'Portefeuille Express & Cartes'
          : mollieMethod === 'klarna'
          ? 'Klarna'
          : mollieMethod === 'sofort'
          ? 'SOFORT'
          : mollieMethod === 'giropay'
          ? 'Giropay'
          : 'Carte bancaire européenne';

      const orderRecord: OrderRecord = {
        orderNumber: data.orderNumber || orderNumber,
        transactionId: data.transactionId || orderNumber,
        createdAt: new Date().toISOString(),
        provider: providerLabel,
        paymentPlan,
        paymentStatus: 'En attente de règlement',
        fulfillmentStatus: hasReservationItem
          ? 'Sur réservation (15 j.)'
          : 'En préparation',
        currency,
        deliveryMode,
        totalWeightKg: totals.totalWeightKg,
        itemsExclVatEur: Number(totals.itemsExclVatEur.toFixed(2)),
        vatRate: totals.vatRate,
        vatAmountEur: Number(totals.vatAmountEur.toFixed(2)),
        deliveryFeeEur: Number(totals.deliveryFeeEur.toFixed(2)),
        registrationFeeEur: Number(totals.registrationFeeEur.toFixed(2)),
        bulkySurchargeEur: Number(totals.bulkySurchargeEur.toFixed(2)),
        discountEur: Number(totals.discountEur.toFixed(2)),
        promoCodeApplied: appliedPromoCode || undefined,
        estimatedDeliveryText,
        newsletterOptIn,
        shippingBreakdown: totals.shippingBreakdown,
        grandTotalEur: Number(totals.grandTotalEur.toFixed(2)),
        paidNowEur: 0,
        balanceOnDeliveryEur: Number(totals.grandTotalEur.toFixed(2)),
        customer: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          fullName: billingFullName,
          email: email.trim(),
          phone: phone.trim(),
          streetNumber: streetNumber.trim(),
          streetName: streetName.trim(),
          address: billingAddressComplete,
          addressComplement: addressComplement.trim(),
          postalCode: postalCode.trim(),
          city: city.trim(),
          countryCode,
          countryLabel: billingCountry.label.fr,
        },
        shippingAddress: shippingSnapshot,
        items: orderLines,
      };

      await persistOrderRecord(orderRecord);
      await dispatchOrderEmails(orderRecord, allProducts, settings);

      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }

      setReceipt({
        order: orderRecord,
        mode: 'pending',
        emailLogs: [],
        pendingTx: null,
      });
      recordOrderConversion(
        orderRecord,
        provider === 'paypal' ? 'paypal' : 'card'
      );
      onOrderSuccess();
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Impossible de joindre le service de paiement. Veuillez réessayer dans quelques instants.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 lg:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[94vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar + 3-Step Progress */}
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-7 py-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="checkout-modal-title"
                className="text-base sm:text-lg font-bold text-[#003314]"
              >
                {receipt ? 'Confirmation de commande' : c.title}
              </h2>
              <p className="text-xs text-slate-500">
                {receipt
                  ? `Commande N° ${receipt.order.orderNumber}`
                  : 'Tunnel de commande sécurisé en 3 étapes'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={c.close}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#1E293B] hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
            >
              <span>{c.close}</span>
              <X className="w-4 h-4" />
            </button>
          </div>

          {!receipt && (
            <>
              <nav aria-label="Étapes de commande" className="grid grid-cols-3 gap-2">
                {[
                  { id: 1 as CheckoutStep, label: '1. MES DONNÉES' },
                  { id: 2 as CheckoutStep, label: '2. PAIEMENT' },
                  { id: 3 as CheckoutStep, label: '3. CONFIRMER LES DONNÉES' },
                ].map((tab) => {
                  const isCurrent = step === tab.id;
                  const isDone = step > tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      disabled={tab.id > step}
                      onClick={() => {
                        if (tab.id < step) setStep(tab.id);
                      }}
                      className={`py-2 px-2.5 rounded-lg text-[11px] sm:text-xs font-bold tracking-wide text-center transition-colors border ${
                        isCurrent
                          ? 'bg-[#003314] text-white border-[#003314]'
                          : isDone
                          ? 'bg-emerald-50 text-[#059669] border-emerald-300 cursor-pointer hover:bg-emerald-100'
                          : 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
                      }`}
                    >
                      {isDone ? `✓ ${tab.label}` : tab.label}
                    </button>
                  );
                })}
              </nav>

              <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2 flex items-center justify-between gap-2 text-xs text-[#003314]">
                <span className="flex items-center gap-2 font-semibold">
                  <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>Vos produits vous sont réservés le temps de finaliser votre commande</span>
                </span>
                <span className="hidden sm:inline font-mono text-[11px] font-bold text-[#059669] tabular-nums">
                  {items.reduce((s, i) => s + i.quantity, 0)} article(s)
                </span>
              </div>
            </>
          )}
        </div>

        {/* CONFIRMATION PAGE */}
        {receipt ? (
          <div className="p-5 sm:p-8 lg:p-10 max-w-4xl mx-auto space-y-6">
            <div className="text-center space-y-2.5 pb-4 border-b border-slate-200">
              <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#059669] flex items-center justify-center mx-auto border border-emerald-200">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-2xl font-extrabold text-[#003314]">
                Merci pour votre commande !
              </h3>
              <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
                Votre commande{' '}
                <strong className="font-mono text-[#1E293B]">
                  {receipt.order.orderNumber}
                </strong>{' '}
                a bien été enregistrée. Un accusé de réception complet vient d&apos;être envoyé à{' '}
                <strong>{receipt.order.customer.email}</strong>.
              </p>
            </div>

            {/* Reassuring Branded Block for Pending Bank Transfer (No public IBAN exposure) */}
            {(receipt.pendingTx?.bankTransfer ||
              receipt.order.paymentStatus === 'En attente de virement bancaire' ||
              receipt.order.paymentStatus === 'En attente de virement') && (
              <div className="bg-gradient-to-br from-emerald-50/90 via-white to-slate-50 border border-emerald-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-emerald-200/80">
                  <div className="flex items-center gap-3">
                    {settings.branding.logoUrl ? (
                      <img
                        src={settings.branding.logoUrl}
                        alt={settings.branding.logoAlt || settings.legal.companyName}
                        className="h-10 w-auto object-contain rounded-lg bg-white px-2 py-1 border border-slate-200"
                      />
                    ) : (
                      <div className="px-3 py-1.5 rounded-lg bg-[#003314] text-white font-extrabold text-sm tracking-wide">
                        {settings.legal.companyName}
                      </div>
                    )}
                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-wider text-[#003314]">
                        {settings.legal.companyName}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Commande N°{' '}
                        <span className="font-mono font-bold text-[#1E293B]">
                          {receipt.order.orderNumber}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[#003314]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
                      Paiement sécurisé
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-[#003314]">
                      <Award className="w-3.5 h-3.5 text-[#059669]" />
                      Garantie 2 ans &amp; Retour 30 j.
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="rounded-xl bg-white border border-emerald-200/80 p-3.5 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#003314] text-white flex items-center justify-center shrink-0">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div className="space-y-0.5 text-xs">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#059669] block">
                        Étape 1
                      </span>
                      <p className="font-bold text-[#1E293B] leading-snug">
                        1. Validation &amp; Virement sécurisé via votre e-mail
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#003314] flex items-center justify-center shrink-0">
                      <Wrench className="w-4 h-4" />
                    </div>
                    <div className="space-y-0.5 text-xs">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                        Étape 2
                      </span>
                      <p className="font-bold text-[#1E293B] leading-snug">
                        2. Préparation &amp; Contrôle qualité en atelier
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white border border-slate-200 p-3.5 flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 text-[#003314] flex items-center justify-center shrink-0">
                      <Truck className="w-4 h-4" />
                    </div>
                    <div className="space-y-0.5 text-xs">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 block">
                        Étape 3
                      </span>
                      <p className="font-bold text-[#1E293B] leading-snug">
                        3. Expédition suivie jusqu&apos;à votre domicile
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-white border border-emerald-300 px-4 py-3 flex items-start gap-3 text-xs text-[#003314]">
                  <Mail className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                  <p className="font-medium leading-relaxed">
                    Les coordonnées bancaires complètes ainsi que votre référence de règlement viennent de vous être envoyées par e-mail à{' '}
                    <strong className="font-bold text-[#1E293B]">
                      {receipt.order.customer.email}
                    </strong>
                    .
                  </p>
                </div>
              </div>
            )}

            {receipt.pendingTx?.crypto && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-[#1E293B] flex items-center gap-2">
                    <Coins className="w-4 h-4 text-[#059669]" />
                    <span>
                      Paiement {receipt.pendingTx.crypto.coin} · Réseau{' '}
                      {receipt.pendingTx.crypto.network} uniquement
                    </span>
                  </h4>
                  <span className="font-mono text-[11px] font-bold text-[#059669] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                    1 USDC = 1 USD
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 p-2.5 bg-white border border-slate-300 rounded-lg">
                  <span className="font-mono font-bold text-[#1E293B] break-all">
                    {receipt.pendingTx.crypto.receivingAddress}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(
                        receipt.pendingTx?.crypto?.receivingAddress || ''
                      );
                      setCopiedKey('crypto-addr');
                      window.setTimeout(() => setCopiedKey(null), 2000);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-slate-300 rounded text-[11px] font-semibold shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'crypto-addr' ? (
                      <Check className="w-3.5 h-3.5 text-[#059669]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    Copier
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={cryptoTxHashInput}
                    onChange={(e) => setCryptoTxHashInput(e.target.value)}
                    placeholder="0x... ou TxID blockchain"
                    className="flex-1 px-3 py-2 font-mono border border-slate-300 rounded-lg bg-white text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      if (!receipt.pendingTx) return;
                      try {
                        const res = await submitCryptoTxHashApi(
                          receipt.pendingTx.orderNumber,
                          cryptoTxHashInput
                        );
                        setReceipt((prev) =>
                          prev ? { ...prev, pendingTx: res.transaction } : prev
                        );
                        setProofFeedback(
                          'TxID enregistré. Confirmation en cours sur le réseau.'
                        );
                      } catch (err) {
                        setProofFeedback(
                          err instanceof Error ? err.message : 'TxID invalide.'
                        );
                      }
                    }}
                    className="px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold rounded-lg cursor-pointer"
                  >
                    Soumettre TxID
                  </button>
                </div>
              </div>
            )}

            {proofFeedback && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#065F46]">
                {proofFeedback}
              </div>
            )}

            {/* Next Steps & Modify Info + Recap */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-6 space-y-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
                  <h4 className="font-bold text-[#003314] flex items-center gap-2 text-sm">
                    <Truck className="w-4 h-4 text-[#059669]" />
                    <span>Quelle est la prochaine étape ?</span>
                  </h4>
                  <p className="text-slate-600 leading-relaxed">
                    Dès validation de votre règlement, notre entrepôt logistique prépare vos articles pour l&apos;expédition ({receipt.order.estimatedDeliveryText || '3 à 6 jours ouvrés'}). Vous recevrez votre lien de suivi transporteur dès l&apos;enlèvement.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
                  <h4 className="font-bold text-[#003314] flex items-center gap-2 text-sm">
                    <HelpCircle className="w-4 h-4 text-[#059669]" />
                    <span>Puis-je modifier ma commande ?</span>
                  </h4>
                  <p className="text-slate-600 leading-relaxed">
                    Si votre colis n&apos;a pas encore été remis au transporteur, notre service client peut ajuster l&apos;adresse de livraison ou les options. Contactez-nous à{' '}
                    <strong className="text-[#1E293B]">{settings.legal.email}</strong> ou au{' '}
                    <strong className="font-mono text-[#1E293B]">{settings.legal.phone}</strong> en rappelant le N° {receipt.order.orderNumber}.
                  </p>
                </div>
              </div>

              <div className="md:col-span-6 bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                <h4 className="font-bold text-[#003314] text-sm">
                  Récapitulatif complet de la commande
                </h4>
                <div className="space-y-1.5 text-slate-600">
                  <div className="flex justify-between gap-2">
                    <span>N° de commande</span>
                    <span className="font-mono font-bold text-[#1E293B]">
                      {receipt.order.orderNumber}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Mode de paiement</span>
                    <span className="font-semibold text-[#1E293B] text-right">
                      {receipt.order.provider}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Statut</span>
                    <span
                      className={`font-bold ${
                        receipt.order.paymentStatus === 'Payé intégralement' ||
                        receipt.order.paymentStatus === 'Acompte payé'
                          ? 'text-[#059669]'
                          : 'text-amber-700'
                      }`}
                    >
                      {receipt.order.paymentStatus}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span>Livraison</span>
                    <span className="font-medium text-[#1E293B] text-right">
                      {receipt.order.shippingAddress?.postalCode}{' '}
                      {receipt.order.shippingAddress?.city} (
                      {receipt.order.shippingAddress?.countryLabel})
                    </span>
                  </div>
                  {receipt.order.discountEur && receipt.order.discountEur > 0 ? (
                    <div className="flex justify-between gap-2 text-[#059669] font-semibold">
                      <span>
                        Remise ({receipt.order.promoCodeApplied || 'Promo'})
                      </span>
                      <span className="font-mono tabular-nums">
                        -{formatExactPrice(receipt.order.discountEur, currency, language)}
                      </span>
                    </div>
                  ) : null}
                  <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-sm text-[#003314]">
                    <span>Total TTC</span>
                    <span className="font-mono tabular-nums">
                      {formatExactPrice(
                        receipt.order.grandTotalEur,
                        currency,
                        language
                      )}
                    </span>
                  </div>
                </div>

                <ul className="pt-2 border-t border-slate-200 space-y-1.5 max-h-36 overflow-y-auto">
                  {receipt.order.items.map((line, i) => (
                    <li
                      key={`${line.sku}-${i}`}
                      className="flex justify-between gap-2 text-[11px]"
                    >
                      <span className="text-slate-700 truncate">
                        {line.quantity} × {line.name}
                      </span>
                      <span className="font-mono font-semibold text-[#1E293B] shrink-0 tabular-nums">
                        {formatPrice(
                          line.unitPriceTtcEur * line.quantity,
                          currency,
                          language
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  void downloadFrenchInvoicePdf(receipt.order, settings);
                }}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>Télécharger la facture PDF</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="px-5 py-3 bg-[#003314] hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {c.backToStore}
              </button>
            </div>
          </div>
        ) : (
          <div className="p-4 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
            {/* LEFT COLUMN: ACTIVE STEP */}
            <div className="lg:col-span-7 min-w-0 space-y-6">
              {errorMsg && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* STEP 1: MES DONNÉES */}
              {step === 1 && (
                <div className="space-y-6">
                  <section className="space-y-4">
                    <h3 className="text-sm font-bold text-[#003314] uppercase tracking-wide">
                      Coordonnées de contact
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Adresse e-mail *
                        </label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="client@exemple.fr"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Téléphone *
                        </label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+33 6 12 34 56 78"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        />
                        <p className="mt-1 text-[11px] text-slate-500">
                          Utilisé uniquement par le transporteur pour planifier la livraison.
                        </p>
                      </div>
                    </div>
                  </section>

                  <section className="space-y-4 pt-5 border-t border-slate-200">
                    <h3 className="text-sm font-bold text-[#003314] uppercase tracking-wide">
                      Adresse de facturation
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Pays / Zone fiscale *
                        </label>
                        <select
                          value={countryCode}
                          onChange={(e) => {
                            const code = e.target.value;
                            setCountryCode(code);
                            if (code !== 'FR' && deliveryMode === 'local_courier') {
                              setDeliveryMode('shipping');
                            }
                          }}
                          className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white font-medium focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          {COUNTRIES.map((country) => (
                            <option key={country.code} value={country.code}>
                              {country.label[language]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Prénom *
                        </label>
                        <input
                          type="text"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Nom *
                        </label>
                        <input
                          type="text"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          N° de rue
                        </label>
                        <input
                          type="text"
                          value={streetNumber}
                          onChange={(e) => setStreetNumber(e.target.value)}
                          placeholder="12"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Nom de la rue *
                        </label>
                        <input
                          type="text"
                          value={streetName}
                          onChange={(e) => setStreetName(e.target.value)}
                          placeholder="Rue de la République"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Code postal *
                        </label>
                        <input
                          type="text"
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Ville *
                        </label>
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Complément d&apos;adresse (Bâtiment, Digicode, Étage)
                        </label>
                        <input
                          type="text"
                          value={addressComplement}
                          onChange={(e) => setAddressComplement(e.target.value)}
                          placeholder="Facultatif"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                        />
                      </div>
                    </div>
                  </section>

                  <section className="space-y-3 pt-5 border-t border-slate-200">
                    <h3 className="text-sm font-bold text-[#003314] uppercase tracking-wide">
                      Adresse de livraison
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <label
                        className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                          !differentShipping
                            ? 'border-[#059669] bg-emerald-50/50 text-[#003314]'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="shipDiff"
                          checked={!differentShipping}
                          onChange={() => setDifferentShipping(false)}
                          className="accent-[#059669]"
                        />
                        <span>Identique à l&apos;adresse de facturation</span>
                      </label>
                      <label
                        className={`p-3 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                          differentShipping
                            ? 'border-[#059669] bg-emerald-50/50 text-[#003314]'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        <input
                          type="radio"
                          name="shipDiff"
                          checked={differentShipping}
                          onChange={() => setDifferentShipping(true)}
                          className="accent-[#059669]"
                        />
                        <span>Autre adresse de livraison</span>
                      </label>
                    </div>

                    {differentShipping && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Pays de livraison *
                          </label>
                          <select
                            value={shipCountryCode}
                            onChange={(e) => setShipCountryCode(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                          >
                            {COUNTRIES.map((country) => (
                              <option key={country.code} value={country.code}>
                                {country.label[language]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Prénom destinataire *
                          </label>
                          <input
                            type="text"
                            value={shipFirstName}
                            onChange={(e) => setShipFirstName(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Nom destinataire *
                          </label>
                          <input
                            type="text"
                            value={shipLastName}
                            onChange={(e) => setShipLastName(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            N° de rue
                          </label>
                          <input
                            type="text"
                            value={shipStreetNumber}
                            onChange={(e) => setShipStreetNumber(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Nom de la rue *
                          </label>
                          <input
                            type="text"
                            value={shipStreetName}
                            onChange={(e) => setShipStreetName(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Code postal *
                          </label>
                          <input
                            type="text"
                            value={shipPostalCode}
                            onChange={(e) => setShipPostalCode(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Ville *
                          </label>
                          <input
                            type="text"
                            value={shipCity}
                            onChange={(e) => setShipCity(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Complément d&apos;adresse
                          </label>
                          <input
                            type="text"
                            value={shipComplement}
                            onChange={(e) => setShipComplement(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                      </div>
                    )}
                  </section>

                  <section className="space-y-3 pt-5 border-t border-slate-200">
                    <h3 className="text-sm font-bold text-[#003314] uppercase tracking-wide">
                      {c.stepDelivery}
                    </h3>
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setDeliveryMode('pickup')}
                        className={`w-full p-3.5 rounded-xl border text-left flex items-start justify-between gap-3 cursor-pointer ${
                          deliveryMode === 'pickup'
                            ? 'border-[#059669] bg-emerald-50/50 ring-1 ring-[#059669]'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <Store className="w-4 h-4 text-[#059669] mt-0.5 shrink-0" />
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                              {c.pickupTitle}
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {settings.logistics.pickupAddress}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold text-[#059669] shrink-0">
                          {c.pickupFree}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryMode('local_courier')}
                        className={`w-full p-3.5 rounded-xl border text-left flex items-start justify-between gap-3 cursor-pointer ${
                          deliveryMode === 'local_courier'
                            ? 'border-[#059669] bg-emerald-50/50 ring-1 ring-[#059669]'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <Bike className="w-4 h-4 text-[#059669] mt-0.5 shrink-0" />
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                              {c.courierTitle}
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {c.courierDesc}
                            </p>
                            <p
                              className={`text-xs font-medium mt-1 ${
                                totals.isCourierEligible
                                  ? 'text-[#059669]'
                                  : 'text-amber-800'
                              }`}
                            >
                              {totals.courierZoneLabel[language]}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold text-[#1E293B] shrink-0 tabular-nums">
                          {totals.isFreeShippingThresholdMet
                            ? c.freeLabel
                            : totals.isCourierEligible
                            ? formatPrice(
                                calculateCheckoutTotals(
                                  items,
                                  effectiveShipCountry,
                                  effectiveShipPostal,
                                  'local_courier',
                                  paymentPlan,
                                  settings,
                                  promoDiscountPercent
                                ).deliveryFeeEur,
                                currency,
                                language
                              )
                            : '—'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeliveryMode('shipping')}
                        className={`w-full p-3.5 rounded-xl border text-left flex items-start justify-between gap-3 cursor-pointer ${
                          deliveryMode === 'shipping'
                            ? 'border-[#059669] bg-emerald-50/50 ring-1 ring-[#059669]'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <Globe className="w-4 h-4 text-[#059669] mt-0.5 shrink-0" />
                          <div>
                            <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                              {c.shippingTitle}
                            </p>
                            <p className="text-xs text-slate-600 mt-0.5">
                              {c.shippingDesc.replace(
                                '{threshold}',
                                formatPrice(thresholdEur, currency, language)
                              )}
                            </p>
                            {!totals.isFreeShippingThresholdMet &&
                              remainingForFreeShippingEur > 0 && (
                                <p className="text-[11px] text-[#059669] font-medium mt-0.5">
                                  {c.shippingThresholdProgress.replace(
                                    '{amount}',
                                    formatPrice(
                                      remainingForFreeShippingEur,
                                      currency,
                                      language
                                    )
                                  )}
                                </p>
                              )}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-mono font-bold shrink-0 tabular-nums ${
                            totals.isFreeShippingThresholdMet
                              ? 'text-[#059669]'
                              : 'text-[#1E293B]'
                          }`}
                        >
                          {totals.isFreeShippingThresholdMet
                            ? c.shippingFreeBadge
                            : formatPrice(
                                calculateCheckoutTotals(
                                  items,
                                  effectiveShipCountry,
                                  effectiveShipPostal,
                                  'shipping',
                                  paymentPlan,
                                  settings,
                                  promoDiscountPercent
                                ).deliveryFeeEur,
                                currency,
                                language
                              )}
                        </span>
                      </button>
                    </div>
                  </section>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        if (validateStep1()) setStep(2);
                      }}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                      <span>Suivant · Paiement</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: PAIEMENT */}
              {step === 2 && (
                <div className="space-y-6">
                  <section className="space-y-3">
                    <h3 className="text-sm font-bold text-[#003314] uppercase tracking-wide flex items-center gap-2">
                      <Lock className="w-4 h-4 text-[#059669]" />
                      <span>Choisissez votre moyen de paiement</span>
                    </h3>

                    <div className="space-y-2.5">
                      {paymentOptions.map((opt) => {
                        const isSelected = effectiveChoice?.key === opt.key;
                        return (
                          <div
                            key={opt.key}
                            className={`rounded-xl border transition-colors ${
                              isSelected
                                ? 'border-[#059669] bg-emerald-50/40 ring-1 ring-[#059669]'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <label className="p-4 flex items-start gap-3 cursor-pointer">
                              <input
                                type="radio"
                                name="paymentMethodChoice"
                                checked={isSelected}
                                onChange={() => setSelectedChoiceKey(opt.key)}
                                className="mt-1 accent-[#059669]"
                              />
                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs sm:text-sm font-bold text-[#1E293B] flex items-center gap-2">
                                    {opt.iconType === 'bank' && (
                                      <Landmark className="w-4 h-4 text-[#059669]" />
                                    )}
                                    {opt.iconType === 'card' && (
                                      <CreditCard className="w-4 h-4 text-[#059669]" />
                                    )}
                                    {opt.iconType === 'crypto' && (
                                      <Coins className="w-4 h-4 text-[#059669]" />
                                    )}
                                    <span>{opt.label}</span>
                                  </span>
                                  {opt.recommended && (
                                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-[#003314] text-[10px] font-bold">
                                      {opt.badge || 'Recommandé'}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-600">{opt.subtitle}</p>
                                {opt.iconType === 'card' && (
                                  <div className="pt-1.5">
                                    <OfficialPaymentBrandLogos />
                                  </div>
                                )}
                                {opt.iconType === 'bank' && isSelected && (
                                  <div className="mt-2 p-3 rounded-lg bg-white border border-emerald-200 text-xs text-[#003314] leading-relaxed">
                                    {LIBERTY_BANK_TRANSFER_INSTRUCTION}
                                  </div>
                                )}
                              </div>
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <section className="space-y-3 pt-5 border-t border-slate-200">
                    <h3 className="text-sm font-bold text-[#003314] uppercase tracking-wide">
                      {c.stepPaymentPlan}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setPaymentPlan('full')}
                        className={`p-3.5 rounded-xl border text-left space-y-1 cursor-pointer ${
                          paymentPlan === 'full'
                            ? 'border-[#059669] bg-emerald-50/50 ring-1 ring-[#059669]'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                          {c.planFullTitle}
                        </p>
                        <p className="text-[11px] text-slate-600">
                          {formatExactPrice(
                            totals.grandTotalEur,
                            currency,
                            language
                          )}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPaymentPlan('deposit30')}
                        className={`p-3.5 rounded-xl border text-left space-y-1 cursor-pointer ${
                          paymentPlan === 'deposit30'
                            ? 'border-[#059669] bg-emerald-50/50 ring-1 ring-[#059669]'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                          {c.planDepositTitle
                            .replace('{pct}', String(depositPct))
                            .replace('{balancePct}', String(balancePct))}
                        </p>
                        <p className="text-[11px] text-[#059669] font-semibold">
                          Aujourd&apos;hui :{' '}
                          {formatExactPrice(
                            totals.grandTotalEur * (depositPct / 100),
                            currency,
                            language
                          )}
                        </p>
                      </button>
                    </div>
                  </section>

                  <div className="pt-2 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setStep(1);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-[#1E293B] cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Retour</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setStep(3);
                      }}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-sm font-bold transition-colors cursor-pointer"
                    >
                      <span>Suivant · Vérifier la commande</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: CONFIRMER LES DONNÉES (Vérifiez votre commande) */}
              {step === 3 && (
                <div className="space-y-5">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-[#003314]">
                      Vérifiez votre commande
                    </h3>
                    <p className="text-xs text-slate-600">
                      Relisez vos adresses, votre moyen de paiement et vos articles avant de valider.
                    </p>
                  </div>

                  {/* Address & Payment Cards with Modifier buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#003314] uppercase tracking-wider text-[11px]">
                          Adresse de facturation
                        </span>
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#059669] hover:underline cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Modifier</span>
                        </button>
                      </div>
                      <p className="font-semibold text-[#1E293B]">
                        {billingFullName}
                      </p>
                      <p className="text-slate-600">{billingAddressComplete}</p>
                      <p className="text-slate-600">
                        {postalCode} {city} · {billingCountry.label[language]}
                      </p>
                      <p className="text-slate-500">{email} · {phone}</p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#003314] uppercase tracking-wider text-[11px]">
                          Adresse de livraison
                        </span>
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#059669] hover:underline cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Modifier</span>
                        </button>
                      </div>
                      <p className="font-semibold text-[#1E293B]">
                        {differentShipping
                          ? `${shipFirstName} ${shipLastName}`
                          : billingFullName}
                      </p>
                      <p className="text-slate-600">
                        {differentShipping
                          ? `${shipStreetNumber} ${shipStreetName}`.trim()
                          : billingAddressComplete}
                      </p>
                      <p className="text-slate-600">
                        {effectiveShipPostal} {effectiveShipCity} ·{' '}
                        {shippingCountry.label[language]}
                      </p>
                      <p className="text-[#059669] font-semibold">
                        {estimatedDeliveryText}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-bold text-[#003314] uppercase tracking-wider text-[11px] block">
                        Mode de paiement sélectionné
                      </span>
                      <span className="font-semibold text-[#1E293B] text-sm">
                        {effectiveChoice?.label}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#059669] hover:underline cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Modifier</span>
                    </button>
                  </div>

                  {/* Articles list with Modifier */}
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <span className="font-bold text-[#003314] uppercase tracking-wider text-[11px]">
                        Articles de votre commande ({items.length})
                      </span>
                      {onEditCart && (
                        <button
                          type="button"
                          onClick={onEditCart}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#059669] hover:underline cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Modifier le panier</span>
                        </button>
                      )}
                    </div>
                    <ul className="divide-y divide-slate-100">
                      {items.map((item) => {
                        const col = item.product.colorOptions.find(
                          (o) => o.id === item.colorId
                        );
                        const bat = item.product.batteryOptions.find(
                          (o) => o.id === item.batteryId
                        );
                        const unitEur =
                          item.product.priceEur +
                          (col?.priceDeltaEur ?? 0) +
                          (bat?.priceDeltaEur ?? 0);
                        return (
                          <li
                            key={`${item.product.id}-${item.colorId}-${item.batteryId}`}
                            className="py-2.5 flex items-center gap-3 text-xs"
                          >
                            <ProductImage
                              src={item.product.image}
                              alt={item.product.name[language]}
                              className="w-14 h-11 rounded border border-slate-200 object-cover bg-white shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-[#1E293B] truncate">
                                {item.quantity} × {item.product.name[language]}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {col?.label[language]} · {bat?.label[language]}
                              </p>
                            </div>
                            <span className="font-mono font-bold text-[#1E293B] tabular-nums shrink-0">
                              {formatPrice(
                                unitEur * item.quantity,
                                currency,
                                language
                              )}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* Consents */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => setAcceptedTerms(e.target.checked)}
                        className="mt-0.5 accent-[#059669]"
                      />
                      <span className="text-slate-700 leading-relaxed">
                        <strong>Obligatoire :</strong> J&apos;ai lu et j&apos;accepte les{' '}
                        <span className="underline font-semibold text-[#003314]">
                          Conditions Générales de Vente (CGV)
                        </span>{' '}
                        et le droit de rétractation de 30 jours.
                      </span>
                    </label>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newsletterOptIn}
                        onChange={(e) => setNewsletterOptIn(e.target.checked)}
                        className="mt-0.5 accent-[#059669]"
                      />
                      <span className="text-slate-600 leading-relaxed">
                        Oui, je souhaite recevoir la newsletter et les offres saisonnières par e-mail (désinscription possible à tout moment).
                      </span>
                    </label>
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-[#1E293B] cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Retour</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleConfirmPurchase()}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-sm font-extrabold shadow-sm transition-colors cursor-pointer"
                    >
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>
                        {isSubmitting ? c.processing : 'Acheter maintenant'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT STICKY ORDER SUMMARY COLUMN */}
            <aside className="lg:col-span-5 min-w-0 lg:sticky lg:top-28 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-[#003314]">
                  {c.summaryTitle}
                </h3>
                <span className="text-[11px] font-semibold text-[#059669] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  {estimatedDeliveryText}
                </span>
              </div>

              {hasReservationItem && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
                  <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{c.reservationNotice}</span>
                </div>
              )}

              {/* Promo Code Box */}
              <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2">
                <label className="text-[11px] font-bold text-[#1E293B] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#059669]" />
                  <span>Code promo / carte cadeau</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Ex: PRINTEMPS10"
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs uppercase font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromoInCheckout}
                    className="px-3 py-1.5 rounded-md bg-[#003314] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Appliquer
                  </button>
                </div>
                {promoFeedback && (
                  <p className="text-[11px] font-medium text-[#059669]">
                    {promoFeedback}
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>{c.totalWeight}</span>
                  <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                    {totals.totalWeightKg} kg
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>{c.subtotalHt}</span>
                  <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                    {formatExactPrice(
                      totals.itemsExclVatEur,
                      currency,
                      language
                    )}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>
                    {effectiveShipCountry === 'DE'
                      ? `MwSt. Allemagne (${Math.round(totals.vatRate * 100)} %)`
                      : `${c.vatLabel} (${Math.round(totals.vatRate * 100)} %)`}
                  </span>
                  <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                    {formatExactPrice(totals.vatAmountEur, currency, language)}
                  </span>
                </div>
                {totals.bulkySurchargeEur > 0 && (
                  <div className="flex justify-between text-amber-800 font-semibold">
                    <span>Colis volumineux / encombrant</span>
                    <span className="font-mono tabular-nums">
                      {formatExactPrice(
                        totals.bulkySurchargeEur,
                        currency,
                        language
                      )}
                    </span>
                  </div>
                )}
                {totals.registrationFeeEur > 0 && (
                  <div className="flex justify-between text-amber-800 font-semibold">
                    <span>Frais de mise à la route et immatriculation</span>
                    <span className="font-mono tabular-nums">
                      {formatExactPrice(
                        totals.registrationFeeEur,
                        currency,
                        language
                      )}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>{c.deliveryLabel}</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      totals.deliveryFeeEur === 0
                        ? 'text-[#059669]'
                        : 'text-[#1E293B]'
                    }`}
                  >
                    {totals.deliveryFeeEur === 0
                      ? c.freeLabel
                      : formatExactPrice(
                          totals.deliveryFeeEur,
                          currency,
                          language
                        )}
                  </span>
                </div>
                {totals.discountEur > 0 && (
                  <div className="flex justify-between text-[#059669] font-semibold">
                    <span>
                      Remise ({appliedPromoCode || `${promoDiscountPercent}%`})
                    </span>
                    <span className="font-mono tabular-nums">
                      -
                      {formatExactPrice(totals.discountEur, currency, language)}
                    </span>
                  </div>
                )}

                <div className="pt-2.5 border-t border-slate-200 flex justify-between text-sm font-bold text-[#003314]">
                  <span>{c.grandTotal}</span>
                  <span className="font-mono tabular-nums">
                    {formatExactPrice(
                      totals.grandTotalEur,
                      currency,
                      language
                    )}
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-1.5 mt-2">
                  <div className="flex justify-between text-sm font-bold text-[#059669]">
                    <span>{c.payNowTotal}</span>
                    <span className="font-mono tabular-nums">
                      {formatExactPrice(totals.dueNowEur, currency, language)}
                    </span>
                  </div>
                  {totals.balanceOnDeliveryEur > 0 && (
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>{c.balanceLaterTotal}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatExactPrice(
                          totals.balanceOnDeliveryEur,
                          currency,
                          language
                        )}
                      </span>
                    </div>
                  )}
                  {ecoEstimate.totalBonusEur > 0 && (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#059669] font-semibold">
                      <span className="inline-flex items-center gap-1">
                        <Leaf className="w-3.5 h-3.5 shrink-0" />
                        <span>Bonus écologique potentiel</span>
                      </span>
                      <span className="font-mono tabular-nums">
                        jusqu&apos;à -
                        {formatExactPrice(
                          ecoEstimate.totalBonusEur,
                          currency,
                          language
                        )}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
