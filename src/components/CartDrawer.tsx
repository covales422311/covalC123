import { useState, useEffect, useRef } from 'react';
import {
  X,
  Trash2,
  ShoppingBag,
  Clock,
  Truck,
  Leaf,
  Plus,
  Check,
  Package,
  Tag,
} from 'lucide-react';
import type {
  CartItem,
  Currency,
  Language,
  Product,
  SeasonalCampaign,
} from '../types/store';
import type { TranslationDictionary } from '../i18n/translations';
import {
  calculateCategoryShipping,
  isCartItemBulky,
} from '../utils/checkout';
import { formatPrice } from '../utils/currency';
import {
  ECO_PROFILE_OPTIONS,
  EcoBonusProfile,
  calculateCartEcoBonus,
} from '../utils/ecoBonus';
import { getSmartCrossSellSuggestions } from '../utils/crossSell';
import { validatePromoCode } from '../utils/seasonalCampaigns';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  allProducts: Product[];
  campaigns?: SeasonalCampaign[];
  bulkySurchargeEur?: number;
  appliedPromoCode?: string;
  onApplyPromoCode?: (code: string, discountPercent: number) => void;
  language: Language;
  currency: Currency;
  freeShippingThresholdEur?: number;
  t: TranslationDictionary;
  onUpdateQuantity: (
    productId: string,
    colorId: string,
    batteryId: string,
    delta: number
  ) => void;
  onRemoveItem: (productId: string, colorId: string, batteryId: string) => void;
  onQuickAddProduct: (product: Product) => void;
  onProceedToCheckout: (selectedItems?: CartItem[]) => void;
}

function makeCartKey(item: CartItem): string {
  return `${item.product.id}__${item.colorId}__${item.batteryId}`;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  allProducts,
  campaigns = [],
  bulkySurchargeEur = 0,
  appliedPromoCode = '',
  onApplyPromoCode,
  language,
  currency,
  t,
  onUpdateQuantity,
  onRemoveItem,
  onQuickAddProduct,
  onProceedToCheckout,
}: CartDrawerProps) {
  const [ecoProfile, setEcoProfile] = useState<EcoBonusProfile>('rfr_low');
  const [includeConversion, setIncludeConversion] = useState(false);
  const [showEcoPanel, setShowEcoPanel] = useState(false);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [selectedKeys, setSelectedKeys] = useState<Record<string, boolean>>({});
  const [promoInput, setPromoInput] = useState(appliedPromoCode);
  const [promoFeedback, setPromoFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Keep newly added items selected by default without resetting user toggles
  useEffect(() => {
    setSelectedKeys((prev) => {
      const next: Record<string, boolean> = {};
      for (const it of items) {
        const key = makeCartKey(it);
        next[key] = key in prev ? prev[key] : true;
      }
      return next;
    });
  }, [items]);

  useEffect(() => {
    setPromoInput(appliedPromoCode);
  }, [appliedPromoCode]);

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') onCloseRef.current();
    }
    if (isOpen) {
      document.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const activeItems = items.filter(
    (it) => selectedKeys[makeCartKey(it)] !== false
  );

  const subtotalEur = activeItems.reduce((acc, item) => {
    const color = item.product.colorOptions.find((c) => c.id === item.colorId);
    const battery = item.product.batteryOptions.find(
      (b) => b.id === item.batteryId
    );
    const unitPrice =
      item.product.priceEur +
      (color?.priceDeltaEur ?? 0) +
      (battery?.priceDeltaEur ?? 0);
    return acc + unitPrice * item.quantity;
  }, 0);

  const hasBulkyItems = activeItems.some((it) => isCartItemBulky(it));
  const computedBulkyEur = hasBulkyItems
    ? Math.max(0, Number(bulkySurchargeEur || 0))
    : 0;

  const shippingBreakdown = calculateCategoryShipping(activeItems);
  const isFreeShipping = shippingBreakdown.shippingTotalEur === 0;

  const promoCheck = appliedPromoCode
    ? validatePromoCode(appliedPromoCode, campaigns)
    : { valid: false, code: '', discountPercent: 0, label: '' };

  const discountEur =
    promoCheck.valid && promoCheck.discountPercent > 0
      ? Math.round(subtotalEur * (promoCheck.discountPercent / 100) * 100) / 100
      : 0;

  const totalTtcEur = Math.max(
    0,
    subtotalEur -
      discountEur +
      shippingBreakdown.shippingTotalEur +
      shippingBreakdown.registrationFeeEur +
      computedBulkyEur
  );

  const ecoBreakdown = calculateCartEcoBonus(
    activeItems,
    subtotalEur,
    ecoProfile,
    includeConversion,
    language
  );

  const crossSellItems = getSmartCrossSellSuggestions(
    items,
    allProducts,
    language,
    2
  );

  const handleApplyPromo = () => {
    const trimmed = promoInput.trim();
    if (!trimmed) {
      onApplyPromoCode?.('', 0);
      setPromoFeedback(null);
      return;
    }
    const check = validatePromoCode(trimmed, campaigns);
    if (!check.valid) {
      setPromoFeedback({
        type: 'error',
        text: 'Code promo ou carte cadeau invalide ou expiré.',
      });
      return;
    }
    onApplyPromoCode?.(check.code, check.discountPercent);
    setPromoFeedback({
      type: 'success',
      text: `Code ${check.code} appliqué (-${check.discountPercent} % · ${check.label}).`,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={t.cart.title}
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl h-full flex flex-col border-l border-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[var(--brand-accent,#059669)]" />
            <h2 className="text-lg font-bold text-[var(--brand-primary,#1E293B)]">
              {t.cart.title} ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.pdp.close}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <ShoppingBag
                className="w-12 h-12 text-slate-300 mx-auto"
                strokeWidth={1.5}
              />
              <h3 className="text-lg font-bold text-[#1E293B]">
                {t.cart.emptyTitle}
              </h3>
              <p className="text-sm text-slate-500 max-w-xs mx-auto">
                {t.cart.emptyDesc}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 bg-[#1E293B] hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {t.cart.continueShopping}
              </button>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-slate-200">
                {items.map((item) => {
                  const key = makeCartKey(item);
                  const isChecked = selectedKeys[key] !== false;
                  const color =
                    item.product.colorOptions.find(
                      (c) => c.id === item.colorId
                    ) ?? item.product.colorOptions[0];
                  const battery =
                    item.product.batteryOptions.find(
                      (b) => b.id === item.batteryId
                    ) ?? item.product.batteryOptions[0];

                  const isInStock =
                    item.product.inStock &&
                    item.product.stockCount > 0 &&
                    (color?.inStock ?? true) &&
                    (battery?.inStock ?? true);

                  const delta =
                    (color?.priceDeltaEur ?? 0) + (battery?.priceDeltaEur ?? 0);
                  const unitPriceEur = item.product.priceEur + delta;
                  const originalUnitPriceEur =
                    item.product.originalPriceEur &&
                    item.product.originalPriceEur > item.product.priceEur
                      ? item.product.originalPriceEur + delta
                      : undefined;

                  const bulky = isCartItemBulky(item);

                  return (
                    <li
                      key={key}
                      className={`py-4 first:pt-0 flex items-start gap-3.5 transition-opacity ${
                        isChecked ? 'opacity-100' : 'opacity-55'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={(e) =>
                          setSelectedKeys((prev) => ({
                            ...prev,
                            [key]: e.target.checked,
                          }))
                        }
                        aria-label={`Sélectionner ${item.product.name[language]}`}
                        className="mt-2 h-4 w-4 rounded accent-[#059669] cursor-pointer shrink-0"
                      />

                      <ProductImage
                        src={item.product.image}
                        alt={item.product.name[language]}
                        className="w-24 h-20 object-cover rounded-lg border border-slate-200 shrink-0 bg-[#F3F4F6]"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            {item.product.brand && (
                              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                {item.product.brand}
                              </div>
                            )}
                            <h3 className="text-sm sm:text-base font-bold text-[#1E293B] leading-snug">
                              {item.product.name[language]}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {color?.label[language]} · {battery?.label[language]}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            {originalUnitPriceEur && (
                              <div className="text-xs text-slate-400 line-through font-mono tabular-nums">
                                {formatPrice(
                                  originalUnitPriceEur * item.quantity,
                                  currency,
                                  language
                                )}
                              </div>
                            )}
                            <div
                              className={`text-sm sm:text-base font-bold font-mono tabular-nums ${
                                originalUnitPriceEur
                                  ? 'text-red-600'
                                  : 'text-[#1E293B]'
                              }`}
                            >
                              {formatPrice(
                                unitPriceEur * item.quantity,
                                currency,
                                language
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {bulky && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                              <Package className="w-3 h-3 shrink-0" />
                              <span>Marchandises encombrantes</span>
                            </span>
                          )}
                          {!isInStock && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>{t.cart.reservationTag}</span>
                            </span>
                          )}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-3">
                          <div className="inline-flex items-center border border-slate-300 rounded-lg bg-slate-50">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQuantity(
                                  item.product.id,
                                  item.colorId,
                                  item.batteryId,
                                  -1
                                )
                              }
                              className="px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200 rounded-l-lg cursor-pointer"
                              aria-label="Diminuer la quantité"
                            >
                              -
                            </button>
                            <span className="px-3 py-1 text-xs font-mono font-bold text-[#1E293B] tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateQuantity(
                                  item.product.id,
                                  item.colorId,
                                  item.batteryId,
                                  1
                                )
                              }
                              className="px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200 rounded-r-lg cursor-pointer"
                              aria-label="Augmenter la quantité"
                            >
                              +
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onRemoveItem(
                                item.product.id,
                                item.colorId,
                                item.batteryId
                              )
                            }
                            className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Supprimer</span>
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Promo Code / Gift Card Input */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <label
                  htmlFor="cart-promo-input"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#1E293B]"
                >
                  <Tag className="w-3.5 h-3.5 text-[#059669]" />
                  <span>Ajouter un code promo / carte cadeau</span>
                </label>
                <div className="flex gap-2">
                  <input
                    id="cart-promo-input"
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Ex. NOEL15, HIVER15..."
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-4 py-2 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Appliquer
                  </button>
                  {appliedPromoCode && (
                    <button
                      type="button"
                      onClick={() => {
                        setPromoInput('');
                        setPromoFeedback(null);
                        onApplyPromoCode?.('', 0);
                      }}
                      className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-600 hover:text-red-600 cursor-pointer shrink-0"
                    >
                      Retirer
                    </button>
                  )}
                </div>
                {promoFeedback && (
                  <p
                    className={`text-xs font-semibold ${
                      promoFeedback.type === 'success'
                        ? 'text-emerald-700'
                        : 'text-red-600'
                    }`}
                  >
                    {promoFeedback.text}
                  </p>
                )}
              </div>

              {/* Cross-Sell Suggestions */}
              {crossSellItems.length > 0 && (
                <div className="border-t border-slate-200 pt-4 space-y-2.5">
                  <div className="text-xs font-bold text-[#1E293B]">
                    {t.cart.crossSellTitle}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {crossSellItems.map(({ product, reason }) => {
                      const added = justAddedId === product.id;
                      return (
                        <div
                          key={product.id}
                          className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 bg-slate-50/70"
                        >
                          <ProductImage
                            src={product.image}
                            alt={product.name[language]}
                            className="w-12 h-10 object-cover rounded border border-slate-200 shrink-0 bg-white"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-[#1E293B] truncate">
                              {product.name[language]}
                            </div>
                            <div className="text-[11px] text-[#059669] truncate">
                              {reason}
                            </div>
                            <div className="text-xs font-mono font-bold text-slate-700 tabular-nums">
                              {formatPrice(product.priceEur, currency, language)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onQuickAddProduct(product);
                              setJustAddedId(product.id);
                              window.setTimeout(() => setJustAddedId(null), 1200);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-[11px] font-semibold shrink-0 transition-colors cursor-pointer"
                          >
                            {added ? (
                              <>
                                <Check className="w-3 h-3 text-[#10B981]" />
                                <span>{t.cart.crossSellAdded}</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" />
                                <span>{t.cart.crossSellAdd}</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Ecological Bonus Estimator (Collapsible) */}
              {ecoBreakdown.eligibleItemsCount > 0 && (
                <div className="border border-emerald-200 bg-emerald-50/50 rounded-xl p-3.5 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setShowEcoPanel((v) => !v)}
                    className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#065F46]">
                      <Leaf className="w-4 h-4 text-[#059669] shrink-0" />
                      <span>{t.cart.ecoTitle}</span>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#059669] tabular-nums">
                      -{formatPrice(ecoBreakdown.totalBonusEur, currency, language)}
                    </span>
                  </button>

                  {showEcoPanel && (
                    <div className="space-y-2.5 pt-2 border-t border-emerald-200/70">
                      <select
                        id="cart-eco-profile"
                        aria-label={t.cart.ecoProfileLabel}
                        value={ecoProfile}
                        onChange={(e) =>
                          setEcoProfile(e.target.value as EcoBonusProfile)
                        }
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-200 rounded-lg text-[#1E293B] cursor-pointer"
                      >
                        {ECO_PROFILE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label[language]}
                          </option>
                        ))}
                      </select>
                      <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeConversion}
                          onChange={(e) => setIncludeConversion(e.target.checked)}
                          className="accent-[#059669]"
                        />
                        <span>{t.cart.ecoConversionToggle}</span>
                      </label>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Structured Checkout Summary Footer */}
        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 p-5 sm:p-6 space-y-3">
            <div className="space-y-1.5 text-xs sm:text-sm">
              <div className="flex justify-between text-slate-600">
                <span>
                  {language === 'de'
                    ? 'Warenwert inkl. MwSt.'
                    : language === 'en'
                    ? 'Merchandise value (incl. VAT)'
                    : 'Valeur des marchandises TVA incluse'}
                </span>
                <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                  {formatPrice(subtotalEur, currency, language)}
                </span>
              </div>

              {hasBulkyItems && (
                <div className="flex justify-between text-slate-600">
                  <span>
                    {language === 'de'
                      ? 'Sperrgut-Zuschlag'
                      : language === 'en'
                      ? 'Bulky freight handling'
                      : 'Colis volumineux (marchandises encombrantes)'}
                  </span>
                  <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                    {computedBulkyEur === 0
                      ? language === 'de'
                        ? 'Inklusive (0,00 €)'
                        : language === 'en'
                        ? 'Included (€0.00)'
                        : 'Inclus (0,00 €)'
                      : formatPrice(computedBulkyEur, currency, language)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>
                    {language === 'de'
                      ? 'Versandkosten'
                      : language === 'en'
                      ? 'Shipping'
                      : 'Frais d’expédition'}
                  </span>
                </span>
                <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                  {isFreeShipping
                    ? t.cart.shippingFree
                    : formatPrice(shippingBreakdown.shippingTotalEur, currency, language)}
                </span>
              </div>

              {shippingBreakdown.registrationFeeEur > 0 && (
                <div className="flex justify-between text-amber-800 text-xs font-semibold">
                  <span>
                    {language === 'de'
                      ? 'Zulassung & Bereitstellung'
                      : language === 'en'
                      ? 'Registration & road setup'
                      : 'Mise à la route et immatriculation'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {formatPrice(shippingBreakdown.registrationFeeEur, currency, language)}
                  </span>
                </div>
              )}

              {discountEur > 0 && (
                <div className="flex justify-between text-red-600 font-semibold">
                  <span>
                    {language === 'de'
                      ? `Rabattcode (${promoCheck.code} · -${promoCheck.discountPercent}%)`
                      : language === 'en'
                      ? `Promo discount (${promoCheck.code} · -${promoCheck.discountPercent}%)`
                      : `Remise promo (${promoCheck.code} · -${promoCheck.discountPercent}%)`}
                  </span>
                  <span className="font-mono tabular-nums">
                    -{formatPrice(discountEur, currency, language)}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-baseline pt-2.5 border-t border-slate-200 text-base font-bold text-[#1E293B]">
                <span>
                  {language === 'de'
                    ? 'Gesamtbetrag inkl. MwSt.'
                    : language === 'en'
                    ? 'Total (incl. VAT)'
                    : 'Montant total TVA incluse'}
                </span>
                <span className="font-mono text-lg tabular-nums">
                  {formatPrice(totalTtcEur, currency, language)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={activeItems.length === 0}
              onClick={() => onProceedToCheckout(activeItems)}
              className="w-full py-3.5 bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] disabled:opacity-50 text-white text-sm font-bold rounded-lg transition-colors cursor-pointer"
            >
              {(() => {
                const qty = activeItems.reduce((s, i) => s + i.quantity, 0);
                if (language === 'de') {
                  return `Zur Kasse (${qty} Artikel)`;
                }
                if (language === 'en') {
                  return `Checkout (${qty} item${qty > 1 ? 's' : ''})`;
                }
                return `Paiement (${qty} article${qty > 1 ? 's' : ''})`;
              })()}
            </button>

            <p className="text-[11px] text-center text-slate-500">
              {language === 'de'
                ? 'Sichere Zahlung · 2 Jahre Garantie · 14 Tage Widerrufsrecht'
                : language === 'en'
                ? 'Secure payment · 2-year warranty · 14-day returns'
                : 'Paiement sécurisé · Garantie 2 ans · Rétractation 14 jours'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
