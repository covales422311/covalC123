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
  FlaskConical,
  Mail,
  Leaf,
  Landmark,
  Coins,
  Copy,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import type {
  CartItem,
  Currency,
  EmailDispatchLog,
  Language,
  OrderRecord,
  Product,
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
import {
  dispatchOrderEmails,
  resolveProductSupplierId,
} from '../services/emailService';
import { persistOrderRecord } from '../services/storeRepository';
import {
  fetchPublicPaymentMethods,
  initiateMultiGatewayPayment,
  submitBankTransferProofApi,
  submitCryptoTxHashApi,
} from '../services/paymentHubService';
import { safeParseJson } from '../services/localAdminFallback';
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
  authUserEmail?: string;
  authUserName?: string;
  onOrderSuccess: () => void;
}

const LIBERTY_BANK_TRANSFER_INSTRUCTION =
  "Afin de sécuriser votre transaction et d'éviter les blocages de plafonds de carte bancaire, notre service financier traite votre commande de manière prioritaire par virement bancaire. Un conseiller de l'équipe LIBERTY SPORT vous contactera par téléphone sous 2h pour valider les modalités de livraison.";

function OfficialPaymentBrandLogos() {
  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      aria-label="Moyens acceptés : Visa, Mastercard, American Express, Apple Pay, Google Pay"
    >
      {/* Visa */}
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
      {/* Mastercard */}
      <span className="inline-flex items-center justify-center h-6 px-2 rounded border border-slate-200 bg-white gap-1">
        <svg viewBox="0 0 28 18" className="h-3.5 w-auto" aria-label="Mastercard">
          <circle cx="10" cy="9" r="7" fill="#EB001B" />
          <circle cx="18" cy="9" r="7" fill="#F79E1B" fillOpacity="0.88" />
        </svg>
        <span className="text-[10px] font-bold text-slate-800">Mastercard</span>
      </span>
      {/* Amex */}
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
      {/* Apple Pay */}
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
      {/* Google Pay */}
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

interface ConfirmedReceipt {
  order: OrderRecord;
  mode: string;
  emailLogs: EmailDispatchLog[];
}

export function CheckoutModal({
  isOpen,
  onClose,
  items,
  allProducts,
  language,
  currency,
  settings = DEFAULT_STORE_SETTINGS,
  authUserEmail,
  authUserName,
  onOrderSuccess,
}: CheckoutModalProps) {
  const c = resolveCheckoutCopy(CHECKOUT_COPY[language], settings);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [postalCode, setPostalCode] = useState(() =>
    extractPostalCodeFromAddress(settings.legal.hqAddress)
  );
  const [city, setCity] = useState(() =>
    extractCityFromAddress(settings.legal.hqAddress)
  );
  const [countryCode, setCountryCode] = useState('FR');

  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('shipping');
  const [paymentPlan, setPaymentPlan] = useState<PaymentPlan>('full');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ConfirmedReceipt | null>(null);
  const [previewEmailId, setPreviewEmailId] = useState<string | null>(null);

  const [publicMethods, setPublicMethods] = useState<PublicPaymentMethodItem[]>([]);
  const [pendingTx, setPendingTx] = useState<PaymentTransactionRecord | null>(null);
  const [idempotencySeed, setIdempotencySeed] = useState<string>(
    () => `idem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  );
  const [bankTransferRefInput, setBankTransferRefInput] = useState('');
  const [bankProofNoteInput, setBankProofNoteInput] = useState('');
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
      void fetchPublicPaymentMethods()
        .then((methods) => {
          if (!cancelled) setPublicMethods(methods);
        })
        .catch(() => {
          if (!cancelled) setPublicMethods([]);
        });
    } else {
      setReceipt(null);
      setPendingTx(null);
      setProofFeedback(null);
      setErrorMsg(null);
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
      setFullName((prev) => prev || authUserName);
    }
  }, [isOpen, authUserEmail, authUserName]);

  if (!isOpen) return null;

  const totals = calculateCheckoutTotals(
    items,
    countryCode,
    postalCode,
    deliveryMode,
    paymentPlan,
    settings
  );

  const selectedCountry =
    COUNTRIES.find((co) => co.code === countryCode) ?? COUNTRIES[0];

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

  const initiatePayment = async (
    provider: 'stripe' | 'mollie' | 'paypal' | 'demo',
    mollieMethod?: 'creditcard' | 'klarna' | 'sofort' | 'giropay'
  ) => {
    setErrorMsg(null);

    if (
      !fullName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !address.trim() ||
      !postalCode.trim() ||
      !city.trim()
    ) {
      setErrorMsg(c.validationError);
      return;
    }

    if (deliveryMode === 'local_courier' && !totals.isCourierEligible) {
      setErrorMsg(c.courierInvalidError);
      return;
    }

    setIsSubmitting(true);
    const orderNumber = `CEC-2026-${Math.floor(100000 + Math.random() * 900000)}`;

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
      totalWeightKg: totals.totalWeightKg,
      customer: {
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        postalCode: postalCode.trim(),
        city: city.trim(),
        countryCode,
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

    try {
      const endpoint =
        provider === 'stripe'
          ? '/api/payments/stripe'
          : provider === 'mollie'
          ? '/api/payments/mollie'
          : provider === 'paypal'
          ? '/api/payments/paypal'
          : '/api/payments/demo';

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
            mode: 'static-sandbox',
            transactionId: `TX-LOC-${Date.now()}`,
            checkoutUrl: null,
            orderNumber,
          }
        : parsed.data || {};

      if (!parsed.apiUnavailable && !response.ok) {
        setErrorMsg(parsed.error || data.error || 'Erreur lors de l’initialisation du paiement.');
        setIsSubmitting(false);
        return;
      }

      const providerLabel =
        provider === 'stripe'
          ? 'Stripe · Carte / Apple Pay / Google Pay'
          : provider === 'paypal'
          ? 'PayPal Business'
          : provider === 'demo'
          ? 'Mode Démonstration / Test gratuit'
          : mollieMethod === 'klarna'
          ? 'Mollie · Klarna'
          : mollieMethod === 'sofort'
          ? 'Mollie · SOFORT'
          : mollieMethod === 'giropay'
          ? 'Mollie · Giropay'
          : 'Mollie · Carte bancaire';

      const orderRecord: OrderRecord = {
        orderNumber: data.orderNumber || orderNumber,
        transactionId: data.transactionId || `TX-${Date.now()}`,
        createdAt: new Date().toISOString(),
        provider: providerLabel,
        paymentPlan,
        paymentStatus:
          paymentPlan === 'deposit30' ? 'Acompte payé' : 'Payé intégralement',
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
        shippingBreakdown: totals.shippingBreakdown,
        grandTotalEur: Number(totals.grandTotalEur.toFixed(2)),
        paidNowEur: Number(totals.dueNowEur.toFixed(2)),
        balanceOnDeliveryEur: Number(totals.balanceOnDeliveryEur.toFixed(2)),
        customer: {
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          address: address.trim(),
          postalCode: postalCode.trim(),
          city: city.trim(),
          countryCode,
          countryLabel: selectedCountry.label.fr,
        },
        items: items.map((item) => {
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
          return {
            sku: item.product.sku,
            name: item.product.name.fr,
            variantLabel: `${col?.label.fr ?? ''} · ${bat?.label.fr ?? ''}`,
            quantity: item.quantity,
            unitPriceTtcEur: unitEur,
            isReservation:
              !item.product.inStock ||
              item.product.stockCount === 0 ||
              !(col?.inStock ?? true) ||
              !(bat?.inStock ?? true),
            supplierId: resolveProductSupplierId(item.product),
            modeExpedition:
              item.product.modeExpedition === 'dropshipping' ||
              item.product.isDropship
                ? 'dropshipping'
                : 'stock_propre',
            emailFabricant:
              item.product.modeExpedition === 'dropshipping' ||
              item.product.isDropship
                ? item.product.emailFabricant
                : undefined,
          };
        }),
      };

      await persistOrderRecord(orderRecord);
      const emailLogs = await dispatchOrderEmails(
        orderRecord,
        allProducts,
        settings
      );

      if (data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }

      setReceipt({
        order: orderRecord,
        mode: data.mode || 'sandbox-ready',
        emailLogs,
      });
      onOrderSuccess();
    } catch (err) {
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'Erreur réseau lors de la communication avec le serveur de paiement.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const initiateHubMethod = async (method: PublicPaymentMethodItem) => {
    setErrorMsg(null);
    setProofFeedback(null);

    if (
      !fullName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !address.trim() ||
      !postalCode.trim() ||
      !city.trim()
    ) {
      setErrorMsg(c.validationError);
      return;
    }

    if (deliveryMode === 'local_courier' && !totals.isCourierEligible) {
      setErrorMsg(c.courierInvalidError);
      return;
    }

    setIsSubmitting(true);
    const orderNumber = `CEC-2026-${Math.floor(100000 + Math.random() * 900000)}`;
    const amountDueCurrency = convertExactFromEur(totals.dueNowEur, currency);

    try {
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
        customerName: fullName.trim(),
        countryCode,
        items: items.map((item) => ({
          sku: item.product.sku,
          quantity: item.quantity,
        })),
      });

      const orderRecord: OrderRecord = {
        orderNumber,
        transactionId: transaction.providerTransactionId || transaction.id,
        createdAt: new Date().toISOString(),
        provider: `${method.providerName} · ${method.label}`,
        paymentPlan,
        paymentStatus:
          transaction.status === 'confirmed'
            ? paymentPlan === 'deposit30'
              ? 'Acompte payé'
              : 'Payé intégralement'
            : 'En attente de virement',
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
        shippingBreakdown: totals.shippingBreakdown,
        grandTotalEur: Number(totals.grandTotalEur.toFixed(2)),
        paidNowEur:
          transaction.status === 'confirmed'
            ? Number(totals.dueNowEur.toFixed(2))
            : 0,
        balanceOnDeliveryEur:
          transaction.status === 'confirmed'
            ? Number(totals.balanceOnDeliveryEur.toFixed(2))
            : Number(totals.grandTotalEur.toFixed(2)),
        customer: {
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          address: address.trim(),
          postalCode: postalCode.trim(),
          city: city.trim(),
          countryCode,
          countryLabel: selectedCountry.label.fr,
        },
        items: items.map((item) => {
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
          return {
            sku: item.product.sku,
            name: item.product.name.fr,
            variantLabel: `${col?.label.fr ?? ''} · ${bat?.label.fr ?? ''}`,
            quantity: item.quantity,
            unitPriceTtcEur: unitEur,
            isReservation:
              !item.product.inStock ||
              item.product.stockCount === 0 ||
              !(col?.inStock ?? true) ||
              !(bat?.inStock ?? true),
            supplierId: resolveProductSupplierId(item.product),
            modeExpedition:
              item.product.modeExpedition === 'dropshipping' ||
              item.product.isDropship
                ? 'dropshipping'
                : 'stock_propre',
            emailFabricant:
              item.product.modeExpedition === 'dropshipping' ||
              item.product.isDropship
                ? item.product.emailFabricant
                : undefined,
          };
        }),
      };

      await persistOrderRecord(orderRecord);
      void dispatchOrderEmails(orderRecord, allProducts, settings);

      if (transaction.checkoutUrl) {
        window.location.assign(transaction.checkoutUrl);
        return;
      }

      setPendingTx(transaction);
      setIdempotencySeed(
        `idem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      );
      onOrderSuccess();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’initialisation du paiement.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const extraActiveMethods = publicMethods.filter((m) => {
    if (m.providerId === 'stripe' && settings.payments.stripe.enabled) return false;
    if (m.providerId === 'mollie' && settings.payments.mollie.enabled) return false;
    if (m.providerId === 'paypal' && settings.payments.paypal.enabled) return false;
    // Strict security rule: crypto restricted solely to USDC on Polygon (1 USDC = 1 USD)
    if (
      m.category === 'crypto' &&
      (m.assetSymbol !== 'USDC' || m.network !== 'Polygon')
    ) {
      return false;
    }
    return true;
  });

  const paygateMethods = extraActiveMethods.filter((m) => m.providerId === 'paygate');
  const nowpaymentsMethods = extraActiveMethods.filter(
    (m) => m.providerId === 'nowpayments'
  );
  const bankMethods = extraActiveMethods.filter(
    (m) => m.providerId !== 'paygate' && m.category === 'bank_transfer'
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

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 lg:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[93vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-7 py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="checkout-modal-title"
              className="text-base sm:text-lg font-bold text-[#1E293B]"
            >
              {c.title}
            </h2>
            <p className="text-xs text-slate-500 break-words">{c.subtitle}</p>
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

        {/* Pending Bank Transfer or Crypto Instructions View (NEVER auto-confirmed!) */}
        {pendingTx ? (
          <div className="p-5 sm:p-10 max-w-2xl mx-auto space-y-5">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center mx-auto">
                <Clock className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-[#1E293B]">
                Paiement en attente de confirmation
              </h3>
              <p className="text-xs text-slate-600">
                Commande <strong className="font-mono">{pendingTx.orderNumber}</strong> ·{' '}
                {pendingTx.methodLabel}. Votre commande sera validée dès réception et vérification serveur du règlement.
              </p>
            </div>

            {pendingTx.bankTransfer && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-[#065F46] leading-relaxed font-medium">
                  {pendingTx.bankTransfer.instructionText ||
                    LIBERTY_BANK_TRANSFER_INSTRUCTION}
                </div>
                <h4 className="font-bold text-[#1E293B] flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-[#059669]" />
                  <span>Coordonnées de virement bancaire (SEPA / International)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-slate-500 block">Bénéficiaire</span>
                    <span className="font-semibold text-[#1E293B]">
                      {pendingTx.bankTransfer.beneficiaryName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Banque</span>
                    <span className="font-semibold text-[#1E293B]">
                      {pendingTx.bankTransfer.bankName}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">IBAN</span>
                    <span className="font-mono font-bold text-[#1E293B] break-all">
                      {pendingTx.bankTransfer.ibanMaskedOrDisplay}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">BIC / SWIFT</span>
                    <span className="font-mono font-bold text-[#1E293B]">
                      {pendingTx.bankTransfer.bic}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">
                      Référence obligatoire du virement
                    </span>
                    <span className="font-mono font-bold text-[#059669]">
                      {pendingTx.bankTransfer.paymentReference}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Montant à virer</span>
                    <span className="font-mono font-bold text-[#1E293B] tabular-nums">
                      {pendingTx.amountEur.toFixed(2)} €
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <p className="font-semibold text-[#1E293B]">
                    Transmettre votre référence ou justificatif (facultatif)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={bankTransferRefInput}
                      onChange={(e) => setBankTransferRefInput(e.target.value)}
                      placeholder="Référence virement bancaire"
                      className="px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs"
                    />
                    <input
                      type="text"
                      value={bankProofNoteInput}
                      onChange={(e) => setBankProofNoteInput(e.target.value)}
                      placeholder="Nom banque émettrice / date"
                      className="px-3 py-2 border border-slate-300 rounded-lg bg-white text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await submitBankTransferProofApi(
                          pendingTx.orderNumber,
                          bankTransferRefInput,
                          bankProofNoteInput
                        );
                        setPendingTx(res.transaction);
                        setProofFeedback(
                          'Référence transmise. Statut maintenu en attente de validation comptable.'
                        );
                      } catch (err) {
                        setProofFeedback(
                          err instanceof Error ? err.message : 'Erreur envoi.'
                        );
                      }
                    }}
                    className="px-4 py-2 bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    Envoyer ma référence de virement
                  </button>
                </div>
              </div>
            )}

            {pendingTx.crypto && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-[#1E293B] flex items-center gap-2">
                    <Coins className="w-4 h-4 text-[#059669]" />
                    <span>
                      Paiement {pendingTx.crypto.coin} · Réseau{' '}
                      {pendingTx.crypto.network} uniquement
                    </span>
                  </h4>
                  <span className="font-mono text-[11px] font-bold text-[#059669] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                    {pendingTx.crypto.fixedParityNote ||
                      '1 USDC = 1 USD · Réseau Polygon uniquement'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <span className="text-slate-500 block">
                      Montant exact à envoyer
                    </span>
                    <span className="font-mono font-bold text-base text-[#059669] tabular-nums">
                      {pendingTx.crypto.amountCrypto} {pendingTx.crypto.coin}
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      ({pendingTx.crypto.exchangeRateInfo})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Expiration</span>
                    <span className="font-mono font-semibold text-[#1E293B]">
                      {new Date(pendingTx.crypto.expiresAt).toLocaleString(
                        'fr-FR'
                      )}
                    </span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-500 block">
                      Adresse de réception ({pendingTx.crypto.network})
                    </span>
                    <div className="flex items-center justify-between gap-2 mt-1 p-2.5 bg-white border border-slate-300 rounded-lg">
                      <span className="font-mono font-bold text-[#1E293B] break-all">
                        {pendingTx.crypto.receivingAddress}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(
                            pendingTx.crypto?.receivingAddress || ''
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
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-2">
                  <p className="font-semibold text-[#1E293B]">
                    Déjà envoyé ? Renseignez votre TxID blockchain
                  </p>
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
                        try {
                          const res = await submitCryptoTxHashApi(
                            pendingTx.orderNumber,
                            cryptoTxHashInput
                          );
                          setPendingTx(res.transaction);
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
              </div>
            )}

            {proofFeedback && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#065F46]">
                {proofFeedback}
              </div>
            )}

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                {c.backToStore}
              </button>
            </div>
          </div>
        ) : receipt ? (
          <div className="p-5 sm:p-12 max-w-xl mx-auto text-center space-y-5">
            <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#059669] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h3 className="text-2xl font-bold text-[#1E293B]">
              {c.confirmedTitle}
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              {c.confirmedSub}
            </p>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 text-left space-y-2.5 text-xs sm:text-sm">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-slate-500">{c.confirmedOrderNo}</span>
                <span className="font-mono font-bold text-[#1E293B] tabular-nums break-all">
                  {receipt.order.orderNumber}
                </span>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-slate-500">{c.confirmedTxNo}</span>
                <span className="font-mono font-semibold text-slate-800 tabular-nums break-all">
                  {receipt.order.transactionId}
                </span>
              </div>
              <div className="flex flex-wrap justify-between gap-2">
                <span className="text-slate-500">{c.confirmedProvider}</span>
                <span className="font-semibold text-[#1E293B] break-words">
                  {receipt.order.provider}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Statut</span>
                <span className="font-semibold text-[#059669]">
                  {receipt.order.paymentStatus}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between font-semibold text-[#1E293B]">
                <span>{c.payNowTotal}</span>
                <span className="font-mono tabular-nums">
                  {formatExactPrice(
                    receipt.order.paidNowEur,
                    currency,
                    language
                  )}
                </span>
              </div>
              {receipt.order.balanceOnDeliveryEur > 0 && (
                <div className="flex justify-between text-amber-800 font-semibold">
                  <span>{c.balanceLaterTotal}</span>
                  <span className="font-mono tabular-nums">
                    {formatExactPrice(
                      receipt.order.balanceOnDeliveryEur,
                      currency,
                      language
                    )}
                  </span>
                </div>
              )}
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
                className="px-5 py-3 bg-[#1E293B] hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {c.backToStore}
              </button>
            </div>

            {receipt.emailLogs.length > 0 && (
              <div className="pt-5 border-t border-slate-200 text-left space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#1E293B]">
                  <Mail className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>
                    Confirmation e-mail (Resend) &amp; Logistique (Make.com)
                  </span>
                </div>
                <div className="space-y-2">
                  {receipt.emailLogs.map((log) => {
                    const isOpenPreview = previewEmailId === log.id;
                    return (
                      <div
                        key={log.id}
                        className="border border-slate-200 rounded-lg bg-slate-50 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <span className="font-semibold text-[#1E293B]">
                              {log.recipientType === 'customer'
                                ? 'Client'
                                : 'Fournisseur'}{' '}
                              · {log.recipientName}
                            </span>
                            <div className="text-[11px] text-slate-500 truncate">
                              {log.recipientEmail} · {log.subject}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewEmailId(isOpenPreview ? null : log.id)
                            }
                            className="px-2.5 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold text-[#1E293B] hover:bg-slate-100 shrink-0 cursor-pointer"
                          >
                            {isOpenPreview ? 'Masquer' : 'Aperçu HTML'}
                          </button>
                        </div>
                        {isOpenPreview && (
                          <iframe
                            srcDoc={log.htmlPreview}
                            sandbox=""
                            title={log.subject}
                            className="mt-3 w-full h-72 bg-white border border-slate-200 rounded-lg"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
            {/* Left Form Column */}
            <div className="lg:col-span-7 min-w-0 space-y-7">
              {/* Step 1: Customer & Destination Country (VAT) */}
              <section className="space-y-4">
                <h3 className="text-sm font-bold text-[#1E293B]">
                  {c.stepCustomer}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {c.fullName}
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {c.email}
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {c.phone}
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {c.address}
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {c.postalCode}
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
                      {c.city}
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
                      {c.country}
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
                    <p
                      className={`mt-1.5 text-xs font-semibold ${
                        totals.vatRate > 0 ? 'text-slate-700' : 'text-[#059669]'
                      }`}
                    >
                      {(totals.vatRate > 0 ? c.vatBadgeEu : c.vatBadgeExport).replace(
                        '{vat}',
                        String(Math.round(totals.vatRate * 100))
                      )}
                    </p>
                  </div>
                </div>
              </section>

              {/* Step 2: 3 Delivery Modes */}
              <section className="space-y-3 pt-5 border-t border-slate-200">
                <h3 className="text-sm font-bold text-[#1E293B]">
                  {c.stepDelivery}
                </h3>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setDeliveryMode('pickup')}
                    className={`w-full p-4 rounded-xl border text-left flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                      deliveryMode === 'pickup'
                        ? 'border-[#059669] bg-emerald-50/50 ring-1 ring-[#059669]'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <Store className="w-4 h-4 text-[#059669] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                          {c.pickupTitle}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5 break-words">
                          {settings.logistics.pickupAddress}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#059669] whitespace-nowrap shrink-0">
                      {c.pickupFree}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeliveryMode('local_courier')}
                    className={`w-full p-4 rounded-xl border text-left flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                      deliveryMode === 'local_courier'
                        ? 'border-[#059669] bg-emerald-50/50 ring-1 ring-[#059669]'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <Bike className="w-4 h-4 text-[#059669] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                          {c.courierTitle}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5 break-words">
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
                    <span className="text-xs font-mono font-bold text-[#1E293B] whitespace-nowrap shrink-0 tabular-nums">
                      {totals.isFreeShippingThresholdMet
                        ? c.freeLabel
                        : totals.isCourierEligible
                        ? formatPrice(
                            calculateCheckoutTotals(
                              items,
                              countryCode,
                              postalCode,
                              'local_courier',
                              paymentPlan,
                              settings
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
                    className={`w-full p-4 rounded-xl border text-left flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                      deliveryMode === 'shipping'
                        ? 'border-[#059669] bg-emerald-50/50 ring-1 ring-[#059669]'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <Globe className="w-4 h-4 text-[#059669] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                          {c.shippingTitle}
                        </p>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {c.shippingDesc.replace(
                            '{threshold}',
                            formatPrice(thresholdEur, currency, language)
                          )}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                          {c.totalWeight}: {totals.totalWeightKg} kg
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
                      className={`text-xs font-mono font-bold whitespace-nowrap shrink-0 tabular-nums ${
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
                              countryCode,
                              postalCode,
                              'shipping',
                              paymentPlan,
                              settings
                            ).deliveryFeeEur,
                            currency,
                            language
                          )}
                    </span>
                  </button>
                </div>
              </section>

              {/* Step 3: Payment Plan (100% vs Deposit % + Balance %) */}
              <section className="space-y-3 pt-5 border-t border-slate-200">
                <h3 className="text-sm font-bold text-[#1E293B]">
                  {c.stepPaymentPlan}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentPlan('full')}
                    className={`p-4 rounded-xl border text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
                      paymentPlan === 'full'
                        ? 'border-[#059669] bg-emerald-50/50 ring-1 ring-[#059669]'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                        {c.planFullTitle}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {c.planFullDesc}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500">{c.dueTodayLabel}</span>
                      <span className="font-mono font-bold text-[#1E293B] tabular-nums">
                        {formatExactPrice(
                          totals.grandTotalEur,
                          currency,
                          language
                        )}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentPlan('deposit30')}
                    className={`p-4 rounded-xl border text-left flex flex-col justify-between gap-3 transition-colors cursor-pointer ${
                      paymentPlan === 'deposit30'
                        ? 'border-[#059669] bg-emerald-50/50 ring-1 ring-[#059669]'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#1E293B]">
                        {c.planDepositTitle
                          .replace('{pct}', String(depositPct))
                          .replace('{balancePct}', String(balancePct))}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {c.planDepositDesc
                          .replace('{pct}', String(depositPct))
                          .replace('{balancePct}', String(balancePct))}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">{c.dueTodayLabel}</span>
                        <span className="font-mono font-bold text-[#059669] tabular-nums">
                          {formatExactPrice(
                            totals.grandTotalEur * (depositPct / 100),
                            currency,
                            language
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">
                          {c.balanceDeliveryLabel.replace(
                            '{balancePct}',
                            String(balancePct)
                          )}
                        </span>
                        <span className="font-mono font-semibold text-slate-700 tabular-nums">
                          {formatExactPrice(
                            totals.grandTotalEur * (balancePct / 100),
                            currency,
                            language
                          )}
                        </span>
                      </div>
                    </div>
                  </button>
                </div>
              </section>

              {/* Step 4: 4 Modular Payment Gateways (Stripe, Mollie, PayPal Business, Demo Mode) */}
              <section className="space-y-4 pt-5 border-t border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#059669]" />
                    <span>{c.stepGateway}</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {c.gatewaySubtitle}
                  </p>
                </div>

                {errorMsg && (
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* 0. PRIORITÉ : Virement Bancaire (SEPA / International) actif par défaut */}
                {bankMethods.length > 0 && (
                  <div className="border-2 border-[#059669] rounded-xl p-4 bg-emerald-50/40 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#1E293B]">
                      <span className="flex items-center gap-1.5">
                        <Landmark className="w-4 h-4 text-[#059669]" />
                        <span>Virement Bancaire (SEPA / International) · Traitement Prioritaire</span>
                      </span>
                      <span className="text-[11px] font-bold text-[#059669]">
                        Recommandé · 0 € frais
                      </span>
                    </div>
                    <p className="text-xs text-[#065F46] bg-white/90 border border-emerald-200 rounded-lg p-3 leading-relaxed">
                      {LIBERTY_BANK_TRANSFER_INSTRUCTION}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {bankMethods.map((method) => (
                        <button
                          key={method.id}
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => void initiateHubMethod(method)}
                          className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer min-h-[44px]"
                        >
                          <Landmark className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{method.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 1. Stripe */}
                {settings.payments.stripe.enabled && (
                  <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-[#1E293B]">
                      <span>{c.stripeGroupTitle}</span>
                      <span className="font-mono text-[10px] uppercase text-slate-500">
                        {settings.payments.stripe.mode}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => initiatePayment('stripe')}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#635BFF] hover:bg-[#5248f5] disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer min-h-[44px]"
                    >
                      <CreditCard className="w-4 h-4 shrink-0" />
                      <span>
                        {isSubmitting ? c.processing : c.stripeCardAppleGoogle}
                      </span>
                    </button>
                  </div>
                )}

                {/* 2. Mollie (Cards, Klarna, SOFORT, Giropay) */}
                {settings.payments.mollie.enabled && (
                  <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-[#1E293B]">
                      <span>{c.mollieGroupTitle}</span>
                      <span className="font-mono text-[10px] uppercase text-slate-500">
                        {settings.payments.mollie.mode}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => initiatePayment('mollie', 'creditcard')}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-[#1E293B] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer min-h-[42px]"
                      >
                        <CreditCard className="w-3.5 h-3.5 shrink-0" />
                        <span>{c.mollieCard}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => initiatePayment('mollie', 'klarna')}
                        className="inline-flex items-center justify-center px-3 py-2.5 bg-[#FFB3C7] hover:bg-[#ff9bb5] disabled:opacity-60 text-[#1E293B] text-xs font-bold rounded-lg transition-colors cursor-pointer min-h-[42px]"
                      >
                        <span>{c.mollieKlarna}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => initiatePayment('mollie', 'sofort')}
                        className="inline-flex items-center justify-center px-3 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-60 text-[#1E293B] text-xs font-bold rounded-lg transition-colors cursor-pointer min-h-[42px]"
                      >
                        <span>{c.mollieSofort}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => initiatePayment('mollie', 'giropay')}
                        className="inline-flex items-center justify-center px-3 py-2.5 bg-[#003087] hover:bg-[#00246b] disabled:opacity-60 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer min-h-[42px]"
                      >
                        <span>{c.mollieGiropay}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 3. PayPal Business */}
                {settings.payments.paypal.enabled && (
                  <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-bold text-[#1E293B]">
                      <span>{c.paypalGroupTitle}</span>
                      <span className="font-mono text-[10px] uppercase text-slate-500">
                        {settings.payments.paypal.mode}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => initiatePayment('paypal')}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#0070BA] hover:bg-[#005EA6] disabled:opacity-60 text-white text-sm font-bold rounded-lg transition-colors cursor-pointer min-h-[44px]"
                    >
                      <span>
                        {isSubmitting ? c.processing : c.paypalBusiness}
                      </span>
                    </button>
                  </div>
                )}

                {/* 4. Active Multi-Gateway Methods (PayGate.to & NOWPayments Sans KYC, USDC Polygon strict) */}
                {paygateMethods.length > 0 && (
                  <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#1E293B]">
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[#059669]" />
                        <span>PayGate.to · Cartes, Wallets &amp; USDC Polygon (Sans KYC)</span>
                      </span>
                      <OfficialPaymentBrandLogos />
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Versement automatique vers votre portefeuille sans vérification KYC · Stablecoin restreint uniquement à <strong>USDC (Polygon, 1 USDC = 1 USD)</strong>.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {paygateMethods.map((method) => (
                        <button
                          key={method.id}
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => void initiateHubMethod(method)}
                          className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-[#1E293B] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer min-h-[42px]"
                        >
                          {method.category === 'crypto' ? (
                            <Coins className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                          ) : (
                            <CreditCard className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span className="truncate">{method.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {nowpaymentsMethods.length > 0 && (
                  <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#1E293B]">
                      <span className="flex items-center gap-1.5">
                        <Coins className="w-4 h-4 text-[#059669]" />
                        <span>NOWPayments · Crypto Stablecoin USDC (Polygon · Sans KYC)</span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#059669]">
                        1 USDC = 1 USD
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {nowpaymentsMethods.map((method) => (
                        <button
                          key={method.id}
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => void initiateHubMethod(method)}
                          className="inline-flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-60 text-[#1E293B] text-xs font-bold rounded-lg transition-colors cursor-pointer min-h-[42px]"
                        >
                          <span className="truncate">{method.label}</span>
                          <span className="font-mono text-[10px] text-[#059669] shrink-0">
                            Polygon · 1:1 USD
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {otherCardWalletMethods.length > 0 && (
                  <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#1E293B]">
                      <span>Autres moyens Cartes &amp; Wallets actifs</span>
                      <OfficialPaymentBrandLogos />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {otherCardWalletMethods.map((method) => (
                        <button
                          key={method.id}
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => void initiateHubMethod(method)}
                          className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 bg-[#1E293B] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer min-h-[42px]"
                        >
                          <CreditCard className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{method.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {cryptoDirectMethods.length > 0 && (
                  <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#1E293B]">
                      <span className="flex items-center gap-1.5">
                        <Coins className="w-4 h-4 text-[#059669]" />
                        <span>USDC Direct (Réseau Polygon uniquement)</span>
                      </span>
                      <span className="font-mono text-[11px] font-bold text-[#059669]">
                        1 USDC = 1 USD
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {cryptoDirectMethods.map((method) => (
                        <button
                          key={method.id}
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => void initiateHubMethod(method)}
                          className="inline-flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 disabled:opacity-60 text-[#1E293B] text-xs font-bold rounded-lg transition-colors cursor-pointer min-h-[42px]"
                        >
                          <span className="truncate">{method.label}</span>
                          <span className="font-mono text-[10px] text-[#059669] shrink-0">
                            Polygon
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Built-in Free Demo / Test Mode */}
                {settings.payments.demoEnabled && (
                  <div className="border border-emerald-200 rounded-xl p-4 bg-emerald-50/60 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#065F46]">
                      <FlaskConical className="w-4 h-4 text-[#059669] shrink-0" />
                      <span>{c.demoGroupTitle}</span>
                    </div>
                    <p className="text-xs text-slate-600">{c.demoDesc}</p>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => initiatePayment('demo')}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-sm font-bold rounded-lg transition-colors cursor-pointer min-h-[44px]"
                    >
                      <span>
                        {isSubmitting ? c.processing : c.demoPayBtn}
                      </span>
                    </button>
                  </div>
                )}
              </section>
            </div>

            {/* Right Sticky Order Summary Column */}
            <aside className="lg:col-span-5 min-w-0 lg:sticky lg:top-24 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
              <h3 className="text-base font-bold text-[#1E293B]">
                {c.summaryTitle}
              </h3>

              {hasReservationItem && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
                  <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{c.reservationNotice}</span>
                </div>
              )}

              <ul className="divide-y divide-slate-200 max-h-60 overflow-y-auto pr-1">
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
                      className="py-3 first:pt-0 flex items-center gap-3"
                    >
                      <ProductImage
                        src={item.product.image}
                        alt={item.product.name[language]}
                        className="w-14 h-11 object-cover rounded border border-slate-200 shrink-0 bg-white"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-[#1E293B] truncate">
                          {item.quantity} × {item.product.name[language]}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {col?.label[language]} · {bat?.label[language]}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-bold text-[#1E293B] tabular-nums shrink-0">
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

              <div className="pt-3 border-t border-slate-200 space-y-2 text-xs">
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
                    {countryCode === 'DE'
                      ? `MwSt. Allemagne (${Math.round(totals.vatRate * 100)} %)`
                      : `${c.vatLabel} (${Math.round(totals.vatRate * 100)} %)`}
                  </span>
                  <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                    {formatExactPrice(totals.vatAmountEur, currency, language)}
                  </span>
                </div>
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
                {totals.shippingBreakdown.accessoriesFreeViaVehicle && (
                  <div className="text-[11px] font-semibold text-[#059669] text-right">
                    Livraison accessoire offerte (0,00 €) avec votre véhicule
                  </div>
                )}

                <div className="pt-2.5 border-t border-slate-200 flex justify-between text-sm font-bold text-[#1E293B]">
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
                        jusqu’à -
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
