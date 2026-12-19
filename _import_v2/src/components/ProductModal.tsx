import { useEffect, useState } from 'react';
import { Check, Star, X } from 'lucide-react';
import type { CatalogItem, Locale, MarketCode, ReviewItem } from '../types';
import { categoryLabel, TRANSLATIONS } from '../i18n';
import { formatBatteryCap, formatEur, formatPower } from '../utils/format';
import { ProductVisual } from './ProductVisual';

interface ProductModalProps {
  product: CatalogItem;
  locale: Locale;
  market: MarketCode;
  onClose: () => void;
  onAddToCart: (item: CatalogItem, variantId?: string) => void;
}

export function ProductModal({ product, locale, market, onClose, onAddToCart }: ProductModalProps) {
  const t = TRANSLATIONS[locale];
  const [variantId, setVariantId] = useState(product.variants[0]?.id ?? 'default');
  const [compatible, setCompatible] = useState<CatalogItem[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewStatus, setReviewStatus] = useState('');

  useEffect(() => {
    setVariantId(product.variants[0]?.id ?? 'default');
    let active = true;
    fetch(`/api/catalog/${encodeURIComponent(product.id)}?market=${market}`)
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        setCompatible(Array.isArray(data.compatibleAccessories) ? data.compatibleAccessories : []);
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [product.id, market, product.variants]);

  const activeVariant = product.variants.find((v) => v.id === variantId) ?? product.variants[0];
  const unitHt = product.priceHt + (activeVariant?.priceHtDelta ?? 0);
  const unitTtc = unitHt * (1 + product.tax.vatRatePct / 100);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewStatus('');
    const resp = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productSku: product.sku,
        authorName: reviewAuthor,
        market,
        rating: reviewRating,
        comment: reviewComment,
      }),
    });
    const data = await resp.json();
    if (resp.ok && data.review) {
      setReviews((prev) => [data.review, ...prev]);
      setReviewAuthor('');
      setReviewComment('');
      setReviewStatus('Review published.');
    } else {
      setReviewStatus(data.error || 'Could not submit review.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={product.name[locale]}
    >
      <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label={t.product.close}
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/90 dark:bg-slate-800/90 text-[#0F172A] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-6 bg-slate-100 dark:bg-slate-900 min-h-[300px] lg:min-h-[460px]">
            <ProductVisual
              imageUrl={product.imageUrl}
              alt={product.name[locale]}
              category={product.category}
              sku={product.sku}
              accent={product.visualAccent}
            />
          </div>

          <div className="lg:col-span-6 p-6 md:p-8 space-y-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{categoryLabel(product.category, locale)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.sku}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{product.homologation.replace(/_/g, ' ')}</span>
              </div>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                {product.name[locale]}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {product.description[locale]}
              </p>
            </div>

            {/* Pricing & EU VAT Transparency */}
            <div className="py-4 border-y border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                  {formatEur(unitTtc, locale)}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {t.product.inclVat} ({product.tax.vatRatePct}% {product.tax.vatRegime.replace('_', ' ')})
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {formatEur(unitHt, locale)} {t.product.exclVat} · Shipping from {formatEur(product.shippingHt, locale)} HT ({product.shippingClass.replace(/_/g, ' ')})
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {t.product.warehouse}: <strong className="font-mono">{product.availability.preferredWarehouse}</strong> · {t.product.leadTime}: {product.leadTimeDays} {t.product.days}
              </p>
            </div>

            {/* Variants */}
            {product.variants.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Finish / Configuration</p>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVariantId(v.id)}
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        variantId === v.id
                          ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#0F172A] dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15"
                        style={{ backgroundColor: v.colorHex }}
                      />
                      <span>{v.label[locale]}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Dynamic BOM notice */}
            {product.bom.length > 0 && (
              <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3">
                {t.product.bomNotice}: <span className="font-mono font-semibold">{product.bom.map((b) => `${b.quantity}x ${b.componentSku}`).join(', ')}</span>.
                Available bundle count: <strong className="font-mono">{product.availability.bomConstrainedAvailable}</strong>.
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                onAddToCart(product, variantId);
                onClose();
              }}
              disabled={product.availability.bomConstrainedAvailable <= 0}
              className="w-full py-3.5 text-sm font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-40 rounded-md transition-colors cursor-pointer"
            >
              {product.availability.bomConstrainedAvailable > 0 ? t.product.addToBag : t.product.outOfStock}
            </button>

            {/* Key Specs */}
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2 text-xs">
              {product.rangeKm !== null && (
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">{t.product.range}</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">{product.rangeKm} km</dd>
                </div>
              )}
              {product.batteryWh !== null && (
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">{t.product.battery}</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">{formatBatteryCap(product.batteryWh)}</dd>
                </div>
              )}
              {product.motorPowerW !== null && (
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">{t.product.power}</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">{formatPower(product.motorPowerW)}</dd>
                </div>
              )}
              {product.chargeTimeHours !== null && (
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">{t.product.chargeTime}</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">{product.chargeTimeHours} h</dd>
                </div>
              )}
              <div>
                <dt className="text-slate-500 dark:text-slate-400">{t.product.weight}</dt>
                <dd className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">{product.weightKg} kg</dd>
              </div>
              {product.maxSpeedKmh !== null && (
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">{t.product.topSpeed}</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">{product.maxSpeedKmh} km/h</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        {/* Bottom sections: Compatible Accessories & Verified Reviews */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-6 md:p-8 space-y-10">
          {compatible.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-[#0F172A] dark:text-white">
                {t.product.compatibleAccessories}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {compatible.map((acc) => (
                  <div
                    key={acc.sku}
                    className="flex items-center justify-between gap-3 p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#0F172A] dark:text-white truncate">{acc.name[locale]}</p>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatEur(acc.priceTtc, locale)} · {acc.sku}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddToCart(acc)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F172A] dark:bg-[#2563EB] rounded-md shrink-0 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4">
              <h3 className="text-lg font-semibold text-[#0F172A] dark:text-white">{t.product.reviews}</h3>
              {reviews.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">No reviews yet for this model.</p>
              ) : (
                <div className="space-y-4">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="pb-4 border-b border-slate-100 dark:border-slate-800 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-[#0F172A] dark:text-white">
                          {rev.authorName} · {rev.market}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-amber-600 dark:text-amber-400">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          {rev.rating}/5
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{rev.comment}</p>
                      {rev.verifiedPurchase && (
                        <p className="inline-flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                          <Check className="w-3 h-3" /> Verified post-delivery purchase
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form onSubmit={handleReviewSubmit} className="lg:col-span-5 space-y-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5">
              <h4 className="text-sm font-semibold text-[#0F172A] dark:text-white">Write a review</h4>
              <input
                type="text"
                required
                value={reviewAuthor}
                onChange={(e) => setReviewAuthor(e.target.value)}
                placeholder="Your name"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
              />
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
              >
                <option value={5}>5 / 5</option>
                <option value={4}>4 / 5</option>
                <option value={3}>3 / 5</option>
              </select>
              <textarea
                required
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share your feedback on range, charging, or delivery…"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md"
              />
              <button
                type="submit"
                className="w-full py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] rounded-md cursor-pointer"
              >
                Submit review
              </button>
              {reviewStatus && <p className="text-xs text-slate-600 dark:text-slate-300">{reviewStatus}</p>}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
