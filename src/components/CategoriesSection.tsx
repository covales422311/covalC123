import { useState } from 'react';
import { ArrowRight, Check, ShoppingBag } from 'lucide-react';
import type {
  Currency,
  HomeSectionLayoutConfig,
  Language,
  Product,
  ProductCategory,
} from '../types/store';
import type { TranslationDictionary } from '../i18n/translations';
import { formatPrice } from '../utils/currency';
import {
  getDesktopGridColumnsClass,
  getHomeContainerClass,
  resolveSectionTargetHeightPx,
} from '../utils/homeLayout';
import { computeDiscountBadgePercent } from '../utils/seasonalCampaigns';
import { ProductImage } from './ProductImage';
import { StarRating } from './StarRating';

interface CategoriesSectionProps {
  t: TranslationDictionary;
  language: Language;
  currency: Currency;
  products: Product[];
  counts: Record<ProductCategory, number>;
  layoutConfig?: HomeSectionLayoutConfig;
  onSelectCategory: (category: ProductCategory | 'bestsellers') => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (
    product: Product,
    colorId: string,
    batteryId: string,
    quantity?: number
  ) => void;
}

export function CategoriesSection({
  t,
  language,
  currency,
  products,
  counts,
  layoutConfig,
  onSelectCategory,
  onSelectProduct,
  onAddToCart,
}: CategoriesSectionProps) {
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const categories: {
    id: ProductCategory | 'bestsellers';
    title: string;
    desc: string;
    count: number;
    image: string;
    alt: string;
  }[] = [
    {
      id: 'quadricycles',
      title: t.categories.quadsTitle,
      desc: t.categories.quadsDesc,
      count: counts.quadricycles,
      image: '/src/assets/images/quad_touring_gt4_1795079604401.jpg',
      alt: t.categories.quadsTitle,
    },
    {
      id: 'ebikes',
      title: t.categories.ebikesTitle,
      desc: t.categories.ebikesDesc,
      count: counts.ebikes,
      image: '/src/assets/images/bike_urban_pro_1795076866358.jpg',
      alt: t.categories.ebikesTitle,
    },
    {
      id: 'electric_scooters',
      title: t.categories.electricScootersTitle,
      desc: t.categories.electricScootersDesc,
      count: counts.electric_scooters,
      image: '/src/assets/images/electric_scooter_moto_1796742295299.jpg',
      alt: t.categories.electricScootersTitle,
    },
    {
      id: 'scooters',
      title: t.categories.scootersTitle,
      desc: t.categories.scootersDesc,
      count: counts.scooters,
      image: '/src/assets/images/scooter_urban_s3_1795950021369.jpg',
      alt: t.categories.scootersTitle,
    },
    {
      id: 'evolutive',
      title: t.categories.evolutiveTitle,
      desc: t.categories.evolutiveDesc,
      count: counts.evolutive,
      image: '/src/assets/images/evolutive_trike_6in1_1795950022663.jpg',
      alt: t.categories.evolutiveTitle,
    },
  ];

  const containerClass = getHomeContainerClass(layoutConfig?.containerWidth);
  const paddingY = layoutConfig?.verticalPaddingPx ?? 48;
  const gridColsClass = getDesktopGridColumnsClass(
    layoutConfig?.desktopColumns ?? 4
  );
  const universesGridColsClass =
    layoutConfig?.desktopColumns && layoutConfig.desktopColumns !== 4
      ? gridColsClass
      : 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5';
  const spotlightMinHeight =
    resolveSectionTargetHeightPx(layoutConfig, 'universes_spotlight') ?? 320;
  const cardAspectClass =
    layoutConfig?.heightPreset === 'compact'
      ? 'aspect-[16/9]'
      : layoutConfig?.heightPreset === 'large'
      ? 'aspect-square'
      : 'aspect-[4/3]';

  // Recommended products row: prioritize top-rated vehicles across all 4 universes
  const recommendedProducts = [...products]
    .sort((a, b) => b.rating * 10 + b.reviewCount * 0.01 - (a.rating * 10 + a.reviewCount * 0.01))
    .slice(0, layoutConfig?.desktopColumns === 5 ? 5 : layoutConfig?.desktopColumns === 6 ? 6 : layoutConfig?.desktopColumns === 3 ? 3 : 4);

  return (
    <section
      className="border-b border-slate-200 bg-slate-50"
      style={{
        paddingTop: `${paddingY}px`,
        paddingBottom: `${paddingY}px`,
      }}
    >
      <div className={`${containerClass} mx-auto px-4 sm:px-6 lg:px-8 space-y-12`}>
        {/* 4-Universe Mobility Grid */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--brand-primary,#1E293B)] text-balance">
                {t.categories.sectionTitle}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1.5">
                {t.categories.sectionSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectCategory('accessories')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs sm:text-sm font-semibold text-[var(--brand-primary,#1E293B)] transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <span>{t.categories.accTitle} ({counts.accessories})</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--brand-accent,#059669)]" />
            </button>
          </div>

          <div className={`grid ${universesGridColsClass} gap-5`}>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="group min-w-0 bg-white border border-slate-200 rounded-xl overflow-hidden text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md flex flex-col cursor-pointer"
              >
                <div className={`${cardAspectClass} w-full bg-[#F3F4F6] overflow-hidden border-b border-slate-100`}>
                  <ProductImage
                    src={cat.image}
                    alt={cat.alt}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between min-w-0">
                  <div>
                    <div className="text-xs font-medium text-slate-500 tabular-nums mb-1">
                      {cat.count} {t.categories.itemsCount}
                    </div>
                    <h3 className="text-base sm:text-lg font-bold text-[var(--brand-primary,#1E293B)]">
                      {cat.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
                      {cat.desc}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs sm:text-sm font-semibold text-[var(--brand-accent,#059669)] group-hover:text-[var(--brand-accent-hover,#047857)]">
                    <span>{t.categories.explore}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Dedicated Evolutive Systems Spotlight Banner */}
          <div
            className="mt-7 rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs grid grid-cols-1 lg:grid-cols-12 items-stretch"
            style={{ minHeight: `${spotlightMinHeight}px` }}
          >
            <div className="lg:col-span-5 aspect-[16/10] lg:aspect-auto lg:h-full bg-[#F3F4F6] overflow-hidden">
              <ProductImage
                src="/src/assets/images/evolutive_scooter_4in1_1795950022944.jpg"
                alt={t.categories.evolutiveSpotlightHeadline}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-7 p-6 sm:p-8 space-y-3.5">
              <div className="text-xs font-bold uppercase tracking-wider text-[var(--brand-accent,#059669)]">
                {t.categories.evolutiveTitle} · 4-en-1 / 5-en-1 / 6-en-1
              </div>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--brand-primary,#1E293B)]">
                {t.categories.evolutiveSpotlightHeadline}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {t.categories.evolutiveSpotlightBody}
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectCategory('evolutive')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                >
                  <span>{t.categories.evolutiveSpotlightCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <span className="text-xs text-slate-500 font-medium">
                  Livraison 8,90 € · Offerte dès 150 €
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Amazon-style Recommended Products Row */}
        {recommendedProducts.length > 0 && (
          <div className="pt-8 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
              <div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--brand-primary,#1E293B)]">
                  {t.categories.recommendedTitle}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  {t.categories.recommendedSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory('bestsellers')}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--brand-accent,#059669)] hover:text-[var(--brand-accent-hover,#047857)] cursor-pointer self-start sm:self-auto"
              >
                <span>{t.categories.explore}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className={`grid ${gridColsClass} gap-5`}>
              {recommendedProducts.map((product) => {
                const added = justAddedId === product.id;
                const defaultColorId = product.colorOptions[0]?.id ?? '';
                const defaultBatteryId = product.batteryOptions[0]?.id ?? '';
                const discountPct = computeDiscountBadgePercent(
                  product.priceEur,
                  product.originalPriceEur
                );
                return (
                  <article
                    key={product.id}
                    className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between min-w-0 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="aspect-[4/3] w-full bg-[#F3F4F6] overflow-hidden border-b border-slate-100 block cursor-pointer relative"
                      >
                        {discountPct > 0 && (
                          <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-bold tabular-nums">
                            -{discountPct}%
                          </span>
                        )}
                        <ProductImage
                          src={product.image}
                          alt={product.name[language]}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </button>

                      <div className="p-4 space-y-2 min-w-0">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 truncate">
                          {(product.brand || product.category).toUpperCase()} · {product.highlights.range[language]}
                        </div>

                        <h3 className="text-sm sm:text-base font-bold text-[var(--brand-primary,#1E293B)] leading-snug line-clamp-2">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="text-left hover:text-[var(--brand-accent,#059669)] transition-colors cursor-pointer"
                          >
                            {product.name[language]}
                          </button>
                        </h3>

                        <StarRating
                          rating={product.rating}
                          reviewCount={product.reviewCount}
                          reviewsLabel={t.catalog.reviews}
                        />
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3">
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        {discountPct > 0 && product.originalPriceEur && (
                          <span className="text-xs text-slate-400 line-through font-mono tabular-nums">
                            {formatPrice(product.originalPriceEur, currency, language)}
                          </span>
                        )}
                        <span
                          className={`text-lg sm:text-xl font-bold font-mono tabular-nums ${
                            discountPct > 0
                              ? 'text-red-600'
                              : 'text-[var(--brand-primary,#1E293B)]'
                          }`}
                        >
                          {formatPrice(product.priceEur, currency, language)}
                        </span>
                        <span className="text-xs font-bold text-slate-800">
                          {t.nav.ttcLabel}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product)}
                          className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          {t.categories.recommendedCta}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onAddToCart(
                              product,
                              defaultColorId,
                              defaultBatteryId,
                              1
                            );
                            setJustAddedId(product.id);
                            window.setTimeout(() => {
                              setJustAddedId((curr) =>
                                curr === product.id ? null : curr
                              );
                            }, 1300);
                          }}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          {added ? (
                            <>
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>{t.catalog.added}</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                              <span>{t.cart.crossSellAdd}</span>
                            </>
                          )}
                        </button>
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
