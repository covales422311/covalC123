import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ShoppingBag,
  Sparkles,
  Tag,
  Timer,
  ArrowRight,
  Star,
} from 'lucide-react';
import type {
  Currency,
  HomeSectionLayoutConfig,
  Language,
  Product,
  SeasonalCampaign,
} from '../types/store';
import { formatPrice } from '../utils/currency';
import {
  getDesktopGridColumnsClass,
  getHomeContainerClass,
  resolveSectionTargetHeightPx,
} from '../utils/homeLayout';
import {
  computeDiscountBadgePercent,
  getPromotedProductsForCampaign,
  resolveActiveSeasonalCampaign,
} from '../utils/seasonalCampaigns';
import { ProductImage } from './ProductImage';

interface SeasonalCampaignBannerProps {
  campaigns: SeasonalCampaign[];
  products: Product[];
  language: Language;
  currency: Currency;
  appliedPromoCode?: string;
  displayMode?: 'full' | 'banner_only' | 'carousel_only';
  layoutConfig?: HomeSectionLayoutConfig;
  onApplyPromoCode: (code: string, discountPercent: number) => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (
    product: Product,
    colorId: string,
    batteryId: string,
    quantity?: number
  ) => void;
}

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  expired: boolean;
}

function computeCountdown(endDateIso: string, nowMs: number): CountdownParts {
  const target = new Date(endDateIso).getTime();
  if (!Number.isFinite(target)) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const diff = Math.max(0, target - nowMs);
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, expired: false };
}

export function SeasonalCampaignBanner({
  campaigns,
  products,
  language,
  currency,
  appliedPromoCode,
  displayMode = 'full',
  layoutConfig,
  onApplyPromoCode,
  onSelectProduct,
  onAddToCart,
}: SeasonalCampaignBannerProps) {
  const activeCampaign = useMemo(
    () => resolveActiveSeasonalCampaign(campaigns),
    [campaigns]
  );

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!activeCampaign?.endDate) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeCampaign?.endDate]);

  const maxCards =
    layoutConfig?.desktopColumns === 3
      ? 6
      : layoutConfig?.desktopColumns === 4
      ? 8
      : layoutConfig?.desktopColumns === 5
      ? 5
      : 6;

  const promotedProducts = useMemo(
    () =>
      getPromotedProductsForCampaign(activeCampaign, products).slice(
        0,
        maxCards
      ),
    [activeCampaign, products, maxCards]
  );

  if (!activeCampaign) return null;

  const showBanner = displayMode === 'full' || displayMode === 'banner_only';
  const showCarousel = displayMode === 'full' || displayMode === 'carousel_only';
  if (displayMode === 'carousel_only' && promotedProducts.length === 0) {
    return null;
  }

  const countdown = computeCountdown(activeCampaign.endDate, nowMs);
  const gradFrom = activeCampaign.bannerGradientFrom || '#003314';
  const gradTo = activeCampaign.bannerGradientTo || '#059669';
  const normalizedPromo = (activeCampaign.promoCode || '').trim().toUpperCase();
  const isPromoApplied =
    Boolean(normalizedPromo) &&
    appliedPromoCode?.trim().toUpperCase() === normalizedPromo;

  const handleCopyAndApply = () => {
    if (!normalizedPromo) return;
    try {
      void navigator.clipboard.writeText(normalizedPromo);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
    onApplyPromoCode(normalizedPromo, activeCampaign.discountPercent);
  };

  const containerClass = getHomeContainerClass(layoutConfig?.containerWidth);
  const paddingY = layoutConfig?.verticalPaddingPx ?? 24;
  const targetBannerHeight = resolveSectionTargetHeightPx(
    layoutConfig,
    'campaign_banner'
  );
  const gridColsClass = getDesktopGridColumnsClass(
    layoutConfig?.desktopColumns ?? 6
  );
  const cardAspectClass =
    layoutConfig?.heightPreset === 'compact'
      ? 'aspect-[16/9]'
      : layoutConfig?.heightPreset === 'large'
      ? 'aspect-square'
      : 'aspect-[4/3]';
  const customCardMinHeight =
    layoutConfig?.heightPreset === 'custom'
      ? resolveSectionTargetHeightPx(layoutConfig, 'promo_carousel')
      : undefined;

  return (
    <section
      aria-label={
        displayMode === 'carousel_only'
          ? `Sélection Spéciale ${activeCampaign.title}`
          : activeCampaign.title
      }
      className="bg-white border-b border-slate-200"
      style={{
        paddingTop: `${paddingY}px`,
        paddingBottom: `${paddingY}px`,
      }}
    >
      <div className={`${containerClass} mx-auto px-4 sm:px-6 lg:px-8 space-y-6`}>
        {/* Green-harmonized seasonal hero strip */}
        {showBanner && (
          <div
            className="relative overflow-hidden rounded-2xl border border-emerald-900/20 text-white shadow-sm flex items-center"
            style={{
              background: `linear-gradient(125deg, ${gradFrom} 0%, ${gradTo} 100%)`,
              minHeight: targetBannerHeight ? `${targetBannerHeight}px` : undefined,
            }}
          >
          {activeCampaign.bannerImageUrl && (
            <img
              src={activeCampaign.bannerImageUrl}
              alt={activeCampaign.title}
              className="absolute inset-0 w-full h-full object-cover opacity-25 mix-blend-luminosity pointer-events-none"
            />
          )}

          <div className="relative z-10 w-full p-5 sm:p-7 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-white/15 backdrop-blur-sm border border-white/20 text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                <Sparkles className="w-3.5 h-3.5 text-emerald-200 shrink-0" />
                <span>{activeCampaign.badgeText || 'OFFRE SAISONNIÈRE'}</span>
                {activeCampaign.discountPercent > 0 && (
                  <span className="bg-red-600 text-white px-1.5 py-0.5 rounded text-[10px]">
                    -{activeCampaign.discountPercent}%
                  </span>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-white">
                {activeCampaign.title}
              </h2>
              <p className="text-xs sm:text-sm text-emerald-50/90 leading-relaxed max-w-xl">
                {activeCampaign.subtitle}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-start sm:items-center lg:items-end xl:items-center gap-4 shrink-0">
              {!countdown.expired && (
                <div className="bg-black/25 backdrop-blur-sm border border-white/15 rounded-xl px-4 py-2.5">
                  <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-100 font-semibold mb-1">
                    <Timer className="w-3.5 h-3.5" />
                    <span>Fin de l’opération dans</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono font-bold text-base sm:text-lg tabular-nums">
                    <div className="text-center">
                      <span>{String(countdown.days).padStart(2, '0')}</span>
                      <span className="text-[10px] font-normal text-emerald-200 ml-0.5">
                        j
                      </span>
                    </div>
                    <span className="text-emerald-300">:</span>
                    <div className="text-center">
                      <span>{String(countdown.hours).padStart(2, '0')}</span>
                      <span className="text-[10px] font-normal text-emerald-200 ml-0.5">
                        h
                      </span>
                    </div>
                    <span className="text-emerald-300">:</span>
                    <div className="text-center">
                      <span>{String(countdown.minutes).padStart(2, '0')}</span>
                      <span className="text-[10px] font-normal text-emerald-200 ml-0.5">
                        m
                      </span>
                    </div>
                    <span className="text-emerald-300">:</span>
                    <div className="text-center">
                      <span>{String(countdown.seconds).padStart(2, '0')}</span>
                      <span className="text-[10px] font-normal text-emerald-200 ml-0.5">
                        s
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {normalizedPromo && (
                <div className="bg-white text-slate-900 rounded-xl p-3 shadow-md border border-emerald-200 flex items-center gap-3">
                  <div>
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                      <Tag className="w-3 h-3 text-[#059669]" />
                      <span>Code promo (-{activeCampaign.discountPercent}%)</span>
                    </div>
                    <div className="font-mono font-extrabold text-base text-[#003314] tracking-wider">
                      {normalizedPromo}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyAndApply}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      isPromoApplied
                        ? 'bg-emerald-100 text-[#003314] border border-emerald-300'
                        : 'bg-[#059669] hover:bg-[#047857] text-white'
                    }`}
                  >
                    {isPromoApplied || copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{isPromoApplied ? 'Appliqué au panier' : 'Copié'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Appliquer</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        )}

        {/* Sélection Spéciale Période */}
        {showCarousel && promotedProducts.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#003314]">
                  Sélection Spéciale · {activeCampaign.badgeText || activeCampaign.title}
                </h3>
                <p className="text-xs text-slate-600">
                  Modèles disponibles en stock vérifié, éligibles à l’opération saisonnière en cours.
                </p>
              </div>
              <a
                href="#catalog"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#059669] hover:text-[#047857]"
              >
                <span>Voir tout le catalogue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className={`grid ${gridColsClass} gap-3 sm:gap-4`}>
              {promotedProducts.map((product) => {
                const badgeDiscount = computeDiscountBadgePercent(
                  product.priceEur,
                  product.originalPriceEur
                );
                const promoPercent =
                  badgeDiscount > 0
                    ? badgeDiscount
                    : activeCampaign.discountPercent > 0
                    ? activeCampaign.discountPercent
                    : 0;
                const displayOldPrice =
                  product.originalPriceEur &&
                  product.originalPriceEur > product.priceEur
                    ? product.originalPriceEur
                    : activeCampaign.discountPercent > 0
                    ? Math.round(
                        product.priceEur /
                          (1 - activeCampaign.discountPercent / 100)
                      )
                    : undefined;

                return (
                  <article
                    key={product.id}
                    style={
                      customCardMinHeight
                        ? { minHeight: `${customCardMinHeight}px` }
                        : undefined
                    }
                    className="group bg-white border border-slate-200 hover:border-emerald-300 rounded-xl overflow-hidden flex flex-col transition-shadow hover:shadow-md"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className={`relative ${cardAspectClass} bg-[#F3F4F6] overflow-hidden cursor-pointer block w-full text-left`}
                    >
                      <ProductImage
                        src={product.image}
                        alt={product.name[language]}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      {promoPercent > 0 && (
                        <span className="absolute top-2 left-2 bg-red-600 text-white text-[11px] font-bold px-2 py-0.5 rounded shadow-sm">
                          -{promoPercent}%
                        </span>
                      )}
                    </button>

                    <div className="p-3 flex-1 flex flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        {product.brand && (
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                            {product.brand}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product)}
                          className="text-left text-xs font-bold text-[#1E293B] hover:text-[#059669] line-clamp-2 leading-snug cursor-pointer"
                        >
                          {product.name[language]}
                        </button>
                        <div className="flex items-center gap-1 text-[11px] text-slate-600">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400 shrink-0" />
                          <span className="font-semibold text-[#1E293B] tabular-nums">
                            {product.rating.toFixed(1)}
                          </span>
                          <span className="text-slate-400">
                            ({product.reviewCount})
                          </span>
                        </div>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <div className="flex items-baseline flex-wrap gap-1.5">
                          {displayOldPrice && (
                            <span className="text-[11px] text-slate-400 line-through font-mono tabular-nums">
                              {formatPrice(displayOldPrice, currency, language)}
                            </span>
                          )}
                          <span className="text-sm font-bold text-red-600 font-mono tabular-nums">
                            {formatPrice(product.priceEur, currency, language)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="flex-1 py-1.5 px-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-[11px] font-semibold text-[#1E293B] cursor-pointer"
                          >
                            Voir
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onAddToCart(
                                product,
                                product.colorOptions[0]?.id ?? '',
                                product.batteryOptions[0]?.id ?? '',
                                1
                              )
                            }
                            aria-label={`Ajouter ${product.name[language]} au panier`}
                            className="py-1.5 px-2.5 rounded-lg bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>+</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
