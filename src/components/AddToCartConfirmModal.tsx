import { CheckCircle2, ShoppingBag, ArrowRight, X, Truck, Clock } from 'lucide-react';
import type { Currency, Language, Product } from '../types/store';
import { formatPrice } from '../utils/currency';
import { computeDiscountBadgePercent } from '../utils/seasonalCampaigns';
import { ProductImage } from './ProductImage';

interface AddToCartConfirmModalProps {
  isOpen: boolean;
  product: Product | null;
  colorId: string;
  batteryId: string;
  quantity: number;
  language: Language;
  currency: Currency;
  onClose: () => void;
  onViewCart: () => void;
}

export function AddToCartConfirmModal({
  isOpen,
  product,
  colorId,
  batteryId,
  quantity,
  language,
  currency,
  onClose,
  onViewCart,
}: AddToCartConfirmModalProps) {
  if (!isOpen || !product) return null;

  const activeColor =
    product.colorOptions.find((c) => c.id === colorId) ?? product.colorOptions[0];
  const activeBattery =
    product.batteryOptions.find((b) => b.id === batteryId) ??
    product.batteryOptions[0];

  const unitPriceEur =
    product.priceEur +
    (activeColor?.priceDeltaEur ?? 0) +
    (activeBattery?.priceDeltaEur ?? 0);
  const originalUnitPriceEur =
    product.originalPriceEur && product.originalPriceEur > product.priceEur
      ? product.originalPriceEur +
        (activeColor?.priceDeltaEur ?? 0) +
        (activeBattery?.priceDeltaEur ?? 0)
      : undefined;
  const discountPct = computeDiscountBadgePercent(
    unitPriceEur,
    originalUnitPriceEur
  );
  const isInStock =
    product.inStock &&
    product.stockCount > 0 &&
    (activeColor?.inStock ?? true) &&
    (activeBattery?.inStock ?? true);

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="atc-confirm-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-emerald-50 border-b border-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-6 h-6 text-[#059669] shrink-0" />
            <h3
              id="atc-confirm-title"
              className="text-base sm:text-lg font-bold text-[#003314]"
            >
              Ajouté au panier !
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-emerald-100/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex gap-4 items-start">
            <div className="relative w-24 h-20 rounded-xl overflow-hidden border border-slate-200 bg-[#F3F4F6] shrink-0">
              <ProductImage
                src={product.image}
                alt={product.name[language]}
                className="w-full h-full object-cover"
              />
              {discountPct > 0 && (
                <span className="absolute top-1 left-1 bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                  -{discountPct}%
                </span>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              {product.brand && (
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  {product.brand}
                </div>
              )}
              <h4 className="text-sm sm:text-base font-bold text-[#1E293B] leading-snug">
                {product.name[language]}
              </h4>
              <p className="text-xs text-slate-600">
                {activeColor?.label[language]} · {activeBattery?.label[language]} ·{' '}
                <span className="font-semibold text-[#1E293B]">Qté : {quantity}</span>
              </p>

              <div className="flex items-baseline gap-2 pt-1">
                {originalUnitPriceEur && (
                  <span className="text-xs text-slate-400 line-through font-mono tabular-nums">
                    {formatPrice(originalUnitPriceEur * quantity, currency, language)}
                  </span>
                )}
                <span
                  className={`text-base font-bold font-mono tabular-nums ${
                    originalUnitPriceEur ? 'text-red-600' : 'text-[#1E293B]'
                  }`}
                >
                  {formatPrice(unitPriceEur * quantity, currency, language)}
                </span>
                <span className="text-[11px] text-slate-500">TTC</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center gap-2 text-xs text-slate-700">
            {isInStock ? (
              <>
                <Truck className="w-4 h-4 text-[#059669] shrink-0" />
                <span>
                  <strong className="text-emerald-700">En stock</strong> ·{' '}
                  {product.deliveryWindow[language]}
                </span>
              </>
            ) : (
              <>
                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Sur réservation · Expédition sous 15 jours ouvrés</span>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="w-full px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-[#1E293B] transition-colors cursor-pointer"
            >
              Continuer mes achats
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onViewCart();
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" />
              <span>Voir mon panier</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
