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
} from 'lucide-react';
import type { CartItem, Currency, Language, Product } from '../types/store';
import type { TranslationDictionary } from '../i18n/translations';
import {
  FREE_SHIPPING_THRESHOLD_EUR,
  calculateCategoryShipping,
} from '../utils/checkout';
import { formatPrice } from '../utils/currency';
import {
  ECO_PROFILE_OPTIONS,
  EcoBonusProfile,
  calculateCartEcoBonus,
} from '../utils/ecoBonus';
import { getSmartCrossSellSuggestions } from '../utils/crossSell';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  allProducts: Product[];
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
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  items,
  allProducts,
  language,
  currency,
  freeShippingThresholdEur = FREE_SHIPPING_THRESHOLD_EUR,
  t,
  onUpdateQuantity,
  onRemoveItem,
  onQuickAddProduct,
  onProceedToCheckout,
}: CartDrawerProps) {
  const [ecoProfile, setEcoProfile] = useState<EcoBonusProfile>('rfr_low');
  const [includeConversion, setIncludeConversion] = useState(false);
  const [showEcoPanel, setShowEcoPanel] = useState(true);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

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

  const subtotalEur = items.reduce((acc, item) => {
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

  const totalWeightKg =
    Math.round(
      items.reduce(
        (sum, item) => sum + item.product.weightKg * item.quantity,
        0
      ) * 100
    ) / 100;

  const shippingBreakdown = calculateCategoryShipping(items);
  const isFreeShipping = shippingBreakdown.shippingTotalEur === 0;

  const ecoBreakdown = calculateCartEcoBonus(
    items,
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

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[1px] flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={t.cart.title}
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-md h-full flex flex-col border-l border-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[var(--brand-accent,#059669)]" />
            <h2 className="text-base font-bold text-[var(--brand-primary,#1E293B)]">
              {t.cart.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.pdp.close}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {items.length === 0 ? (
            <div className="py-14 text-center space-y-4">
              <ShoppingBag
                className="w-10 h-10 text-slate-300 mx-auto"
                strokeWidth={1.5}
              />
              <h3 className="text-base font-bold text-[#1E293B]">
                {t.cart.emptyTitle}
              </h3>
              <p className="text-sm text-slate-500 max-w-xs mx-auto">
                {t.cart.emptyDesc}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 bg-[#1E293B] hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {t.cart.continueShopping}
              </button>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-slate-200">
                {items.map((item) => {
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

                  const unitPriceEur =
                    item.product.priceEur +
                    (color?.priceDeltaEur ?? 0) +
                    (battery?.priceDeltaEur ?? 0);

                  return (
                    <li
                      key={`${item.product.id}-${item.colorId}-${item.batteryId}`}
                      className="py-4 first:pt-0 flex gap-3.5"
                    >
                      <ProductImage
                        src={item.product.image}
                        alt={item.product.name[language]}
                        className="w-20 h-16 object-cover rounded-lg border border-slate-200 shrink-0 bg-[#F3F4F6]"
                      />
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold text-[#1E293B] leading-snug line-clamp-2">
                          {item.product.name[language]}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {color?.label[language]} · {battery?.label[language]}
                        </p>

                        {!isInStock && (
                          <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                            <Clock className="w-3 h-3 text-amber-700 shrink-0" />
                            <span>{t.cart.reservationTag}</span>
                          </div>
                        )}

                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="inline-flex items-center border border-slate-200 rounded-md">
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
                              className="px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                              aria-label="Decrease"
                            >
                              -
                            </button>
                            <span className="px-2 py-0.5 text-xs font-mono font-semibold text-[#1E293B] tabular-nums">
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
                              className="px-2 py-0.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                              aria-label="Increase"
                            >
                              +
                            </button>
                          </div>

                          <span className="text-sm font-bold text-[#1E293B] font-mono tabular-nums">
                            {formatPrice(
                              unitPriceEur * item.quantity,
                              currency,
                              language
                            )}
                          </span>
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
                          className="mt-2 inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>{t.cart.remove}</span>
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Automated Cross-Selling Module */}
              {crossSellItems.length > 0 && (
                <div className="border-t border-slate-200 pt-4 space-y-2.5">
                  <div className="text-xs font-bold text-[#1E293B]">
                    {t.cart.crossSellTitle}
                  </div>
                  <div className="space-y-2">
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

              {/* Automatic State Ecological Bonus Estimator */}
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
                      <div>
                        <label
                          htmlFor="cart-eco-profile"
                          className="block text-[11px] font-semibold text-slate-700 mb-1"
                        >
                          {t.cart.ecoProfileLabel}
                        </label>
                        <select
                          id="cart-eco-profile"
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
                      </div>

                      <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={includeConversion}
                          onChange={(e) => setIncludeConversion(e.target.checked)}
                          className="accent-[#059669]"
                        />
                        <span>{t.cart.ecoConversionToggle}</span>
                      </label>

                      <div className="bg-white rounded-lg border border-emerald-100 p-2.5 space-y-1 text-xs">
                        <div className="flex justify-between text-slate-600">
                          <span>{t.cart.ecoEstimatedAid}</span>
                          <span className="font-mono font-bold text-[#059669] tabular-nums">
                            -
                            {formatPrice(
                              ecoBreakdown.totalBonusEur,
                              currency,
                              language
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between font-bold text-[#1E293B]">
                          <span>{t.cart.ecoNetPayable}</span>
                          <span className="font-mono tabular-nums">
                            {formatPrice(
                              ecoBreakdown.netEstimatedEur,
                              currency,
                              language
                            )}
                          </span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {t.cart.ecoDisclaimer}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Drawer Footer */}
        {items.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50 p-5 space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>{t.cart.subtotal}</span>
                <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                  {formatPrice(subtotalEur, currency, language)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>{t.catalog.specWeight}</span>
                <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                  {totalWeightKg} kg
                </span>
              </div>
              {shippingBreakdown.registrationFeeEur > 0 && (
                <div className="flex justify-between text-amber-800 font-semibold">
                  <span>Frais de mise à la route et immatriculation</span>
                  <span className="font-mono tabular-nums">
                    {formatPrice(shippingBreakdown.registrationFeeEur, currency, language)}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2 text-[11px] pt-1 text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                  <span>{t.cart.shipping}</span>
                </span>
                <span className="font-mono font-semibold text-[#1E293B] tabular-nums">
                  {isFreeShipping
                    ? t.cart.shippingFree
                    : formatPrice(shippingBreakdown.shippingTotalEur, currency, language)}
                </span>
              </div>
              {shippingBreakdown.accessoriesFreeViaVehicle && (
                <div className="text-[11px] font-semibold text-[#059669]">
                  Livraison accessoire offerte (0,00 €) avec votre véhicule
                </div>
              )}
              <p className="text-[11px] text-slate-500 pt-1">
                {t.cart.vatIncluded}
              </p>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full py-3 bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              {t.cart.checkoutCta}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
