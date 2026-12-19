import { useState, useEffect, useMemo } from 'react';
import {
  Check,
  Clock,
  SlidersHorizontal,
  ShoppingBag,
  RotateCcw,
  CarFront,
  ChevronLeft,
  ChevronRight,
  Home,
  ArrowLeftRight,
} from 'lucide-react';
import {
  ELECTRIC_SCOOTER_SUBCATEGORIES,
  type Currency,
  type Language,
  type Product,
  type ProductCategory,
  type SortOption,
} from '../types/store';
import type { TranslationDictionary } from '../i18n/translations';
import { V2_TRANSLATIONS } from '../i18n/v2Translations';
import { formatPrice } from '../utils/currency';
import { computeDiscountBadgePercent } from '../utils/seasonalCampaigns';
import { ProductImage } from './ProductImage';
import { StarRating } from './StarRating';

export type AvailabilityFilter = 'all' | 'in_stock' | 'preorder';
export type BudgetFilter = 'all' | 'under_600' | 'under_3000' | 'under_11000';
export type RangeFilter = 'all' | '100' | '140';
export type PowerFilter = 'all' | '250w' | '4000w_plus';
export type HomologationFilter = 'all' | 'en15194' | 'l6e' | 'l1e_l3e';
export type SpeedFilter = 'all' | '25' | '45';

interface CatalogSectionProps {
  products: Product[];
  allProducts?: Product[];
  language: Language;
  currency: Currency;
  selectedCategory: ProductCategory | 'all';
  onSelectCategory: (cat: ProductCategory | 'all') => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  availabilityFilter: AvailabilityFilter;
  onAvailabilityChange: (v: AvailabilityFilter) => void;
  budgetFilter: BudgetFilter;
  onBudgetChange: (v: BudgetFilter) => void;
  maxPriceEur: number;
  catalogMaxPriceEur?: number;
  onMaxPriceChange: (v: number) => void;
  rangeFilter: RangeFilter;
  onRangeChange: (v: RangeFilter) => void;
  powerFilter: PowerFilter;
  onPowerChange: (v: PowerFilter) => void;
  homologationFilter: HomologationFilter;
  onHomologationChange: (v: HomologationFilter) => void;
  subCategoryFilter?: string;
  onSubCategoryChange?: (v: string) => void;
  brandFilter?: string;
  onBrandChange?: (v: string) => void;
  availableBrands?: string[];
  speedFilter?: SpeedFilter;
  onSpeedChange?: (v: SpeedFilter) => void;
  searchQuery: string;
  garageModels?: string[];
  selectedGarageModel?: string;
  onSelectGarageModel?: (model: string) => void;
  onResetFilters: () => void;
  onSelectProduct: (
    product: Product,
    colorId?: string,
    batteryId?: string
  ) => void;
  onAddToCart: (
    product: Product,
    colorId: string,
    batteryId: string,
    quantity?: number
  ) => void;
  t: TranslationDictionary;
  compareIds?: string[];
  onToggleCompare?: (product: Product) => void;
}

interface ProductCardProps {
  product: Product;
  language: Language;
  currency: Currency;
  categoryLabel: string;
  t: TranslationDictionary;
  isCompared?: boolean;
  onToggleCompare?: (product: Product) => void;
  onSelectProduct: (
    product: Product,
    colorId: string,
    batteryId: string
  ) => void;
  onAddToCart: (
    product: Product,
    colorId: string,
    batteryId: string,
    quantity?: number
  ) => void;
}

function ProductCard({
  product,
  language,
  currency,
  categoryLabel,
  t,
  isCompared = false,
  onToggleCompare,
  onSelectProduct,
  onAddToCart,
}: ProductCardProps) {
  const [selectedColorId, setSelectedColorId] = useState<string>(
    product.colorOptions[0]?.id ?? ''
  );
  const [selectedBatteryId, setSelectedBatteryId] = useState<string>(
    product.batteryOptions[0]?.id ?? ''
  );
  const [justAdded, setJustAdded] = useState(false);

  const activeColor =
    product.colorOptions.find((c) => c.id === selectedColorId) ??
    product.colorOptions[0];
  const activeBattery =
    product.batteryOptions.find((b) => b.id === selectedBatteryId) ??
    product.batteryOptions[0];

  const isInStock =
    product.inStock &&
    product.stockCount > 0 &&
    (activeColor?.inStock ?? true) &&
    (activeBattery?.inStock ?? true);

  const deltaEur =
    (activeColor?.priceDeltaEur ?? 0) + (activeBattery?.priceDeltaEur ?? 0);
  const unitPriceEur = product.priceEur + deltaEur;
  const originalUnitPriceEur =
    typeof product.originalPriceEur === 'number' &&
    product.originalPriceEur > product.priceEur
      ? product.originalPriceEur + deltaEur
      : undefined;

  const discountPct = computeDiscountBadgePercent(
    unitPriceEur,
    originalUnitPriceEur
  );

  const handleAdd = () => {
    onAddToCart(
      product,
      activeColor?.id ?? '',
      activeBattery?.id ?? '',
      1
    );
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1400);
  };

  const variantLine = [
    activeColor?.label[language],
    activeBattery?.label[language],
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col min-w-0 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md">
      {/* Studio Product Image + Red Promo Badge top-left */}
      <button
        type="button"
        onClick={() =>
          onSelectProduct(product, activeColor?.id ?? '', activeBattery?.id ?? '')
        }
        className="aspect-[4/3] w-full bg-[#F3F4F6] overflow-hidden border-b border-slate-100 block text-left cursor-pointer relative"
      >
        {discountPct > 0 && (
          <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded bg-red-600 text-white text-[11px] sm:text-xs font-bold tabular-nums shadow-xs">
            -{discountPct}%
          </span>
        )}
        <ProductImage
          src={product.image}
          alt={product.name[language]}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </button>

      {/* Card Body */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-3 min-w-0">
        <div className="space-y-2 min-w-0">
          {/* Brand in UPPERCASE */}
          <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-slate-500">
            <span className="truncate">
              {(product.brand || categoryLabel).toUpperCase()}
            </span>
            {product.subCategory && (
              <span className="text-[10px] font-medium normal-case text-slate-400 truncate">
                {product.subCategory}
              </span>
            )}
          </div>

          {/* Full Title + Variants */}
          <div>
            <h3 className="text-sm sm:text-[15px] font-bold text-[var(--brand-primary,#1E293B)] leading-snug break-words">
              <button
                type="button"
                onClick={() =>
                  onSelectProduct(
                    product,
                    activeColor?.id ?? '',
                    activeBattery?.id ?? ''
                  )
                }
                className="text-left hover:text-[var(--brand-accent,#059669)] transition-colors cursor-pointer break-words"
              >
                {product.name[language]}
              </button>
            </h3>
            {variantLine && (
              <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                {variantLine}
              </p>
            )}
          </div>

          {/* Review Stars */}
          <div>
            <StarRating
              rating={product.rating}
              reviewCount={product.reviewCount}
              reviewsLabel={t.catalog.reviews}
            />
          </div>

          {/* Compact Swatches */}
          {product.colorOptions.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {product.colorOptions.map((col) => {
                const selected = col.id === activeColor?.id;
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setSelectedColorId(col.id)}
                    title={col.label[language]}
                    aria-label={col.label[language]}
                    aria-pressed={selected}
                    className={`w-4 h-4 rounded-full border transition-transform cursor-pointer ${
                      selected
                        ? 'ring-2 ring-offset-1 ring-[var(--brand-highlight,#10B981)] scale-110 border-[var(--brand-primary,#1E293B)]'
                        : 'border-slate-300 hover:scale-105'
                    }`}
                    style={{ backgroundColor: col.colorHex }}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Pricing + Green Availability Status + Action */}
        <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              {originalUnitPriceEur && (
                <span className="text-xs text-slate-400 line-through font-mono tabular-nums">
                  {formatPrice(originalUnitPriceEur, currency, language)}
                </span>
              )}
              <span
                className={`text-base sm:text-lg font-bold font-mono tabular-nums ${
                  discountPct > 0
                    ? 'text-red-600'
                    : 'text-[var(--brand-primary,#1E293B)]'
                }`}
              >
                {formatPrice(unitPriceEur, currency, language)}
              </span>
              <span className="text-[10px] font-semibold text-slate-500">
                {t.nav.ttcLabel}
              </span>
            </div>

            {isInStock ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                <span>En stock</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                <Clock className="w-3 h-3 shrink-0" />
                <span>Réservation</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer min-h-[38px] ${
              justAdded
                ? 'bg-[var(--brand-accent-hover,#047857)] text-white'
                : 'bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white'
            }`}
          >
            {justAdded ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{t.catalog.added}</span>
              </>
            ) : (
              <>
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isInStock ? t.catalog.addToCart : t.catalog.reserveToCart}
                </span>
              </>
            )}
          </button>

          {onToggleCompare && (
            <button
              type="button"
              onClick={() => onToggleCompare(product)}
              aria-pressed={isCompared}
              className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold rounded-lg border transition-colors cursor-pointer ${
                isCompared
                  ? 'border-[#2563EB] bg-blue-50 text-[#1D4ED8]'
                  : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-600'
              }`}
            >
              <ArrowLeftRight className="w-3 h-3 shrink-0" />
              <span>
                {isCompared
                  ? V2_TRANSLATIONS[language].compare.addedBtn
                  : V2_TRANSLATIONS[language].compare.addBtn}
              </span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function CatalogSection({
  products,
  allProducts,
  language,
  currency,
  selectedCategory,
  onSelectCategory,
  sortBy,
  onSortChange,
  availabilityFilter,
  onAvailabilityChange,
  budgetFilter,
  onBudgetChange,
  maxPriceEur,
  catalogMaxPriceEur = 12000,
  onMaxPriceChange,
  rangeFilter,
  onRangeChange,
  powerFilter,
  onPowerChange,
  homologationFilter,
  onHomologationChange,
  subCategoryFilter = 'all',
  onSubCategoryChange,
  brandFilter = 'all',
  onBrandChange,
  availableBrands = [],
  speedFilter = 'all',
  onSpeedChange,
  searchQuery,
  garageModels = [],
  selectedGarageModel = '',
  onSelectGarageModel,
  onResetFilters,
  onSelectProduct,
  onAddToCart,
  t,
  compareIds = [],
  onToggleCompare,
}: CatalogSectionProps) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  useEffect(() => {
    setPage(1);
  }, [
    products.length,
    selectedCategory,
    subCategoryFilter,
    brandFilter,
    speedFilter,
    availabilityFilter,
    budgetFilter,
    maxPriceEur,
    rangeFilter,
    powerFilter,
    homologationFilter,
    searchQuery,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(products.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedProducts = products.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const sliderMax = Math.max(12000, catalogMaxPriceEur);
  const categoryLabels: Record<ProductCategory, string> = {
    ebikes: t.catalog.ebikes,
    quadricycles: t.catalog.quadricycles,
    scooters: t.catalog.scooters,
    electric_scooters: t.catalog.electricScooters,
    evolutive: t.catalog.evolutive,
    accessories: t.catalog.accessories,
  };

  const tabs: { id: ProductCategory | 'all'; label: string }[] = [
    { id: 'all', label: t.catalog.all },
    { id: 'quadricycles', label: t.catalog.quadricycles },
    { id: 'ebikes', label: t.catalog.ebikes },
    { id: 'electric_scooters', label: t.catalog.electricScooters },
    { id: 'scooters', label: t.catalog.scooters },
    { id: 'evolutive', label: t.catalog.evolutive },
    { id: 'accessories', label: t.catalog.accessories },
  ];

  // Extract clickable sub-categories dynamically from real base products
  const dynamicSubCategories = useMemo(() => {
    const baseCatalog = allProducts && allProducts.length > 0 ? allProducts : products;
    const sourceList = baseCatalog.filter(
      (p) =>
        selectedCategory === 'all' ||
        p.category === selectedCategory ||
        Boolean(p.extraCategories?.includes(selectedCategory))
    );
    const countsMap = new Map<string, number>();
    for (const p of sourceList) {
      if (p.subCategory && p.subCategory.trim()) {
        const key = p.subCategory.trim();
        countsMap.set(key, (countsMap.get(key) || 0) + 1);
      }
    }

    if (selectedCategory === 'electric_scooters') {
      const merged = new Map<string, number>();
      for (const preset of ELECTRIC_SCOOTER_SUBCATEGORIES) {
        const lowerPreset = preset.toLowerCase();
        const directCount = countsMap.get(preset) || 0;
        const inferredCount = sourceList.filter((p) => {
          const corpus = `${p.subCategory || ''} ${p.name.fr} ${p.subtitle.fr} ${p.homologation.fr}`.toLowerCase();
          if (lowerPreset.includes('50cc')) {
            return (
              p.subCategory === preset ||
              corpus.includes('50cc') ||
              corpus.includes('50 cc') ||
              corpus.includes('l1e')
            );
          }
          if (lowerPreset.includes('125cc')) {
            return (
              p.subCategory === preset ||
              corpus.includes('125cc') ||
              corpus.includes('125 cc') ||
              corpus.includes('l3e') ||
              corpus.includes('maxi')
            );
          }
          return (
            p.subCategory === preset ||
            corpus.includes('batterie') ||
            corpus.includes('accessoire') ||
            corpus.includes('chargeur')
          );
        }).length;
        merged.set(preset, Math.max(directCount, inferredCount));
      }
      for (const [k, v] of countsMap.entries()) {
        if (!merged.has(k)) merged.set(k, v);
      }
      return Array.from(merged.entries()).map(([name, count]) => ({
        id: name,
        label: name,
        count,
      }));
    }

    const fromDb = Array.from(countsMap.entries())
      .map(([name, count]) => ({ id: name, label: name, count }))
      .sort((a, b) => a.label.localeCompare(b.label, 'fr'));

    if (fromDb.length > 0) return fromDb;

    // Smart fallback segments when subCategory is not yet filled in DB
    const segmentCounts: Array<{ id: string; label: string; count: number }> = [
      {
        id: 'vtt',
        label: 'VTT Électriques',
        count: sourceList.filter((p) =>
          `${p.name.fr} ${p.subtitle.fr}`.toLowerCase().includes('vtt')
        ).length,
      },
      {
        id: 'cargo',
        label: 'Vélos-Cargo & Famille',
        count: sourceList.filter((p) =>
          `${p.name.fr} ${p.subtitle.fr}`.toLowerCase().includes('cargo')
        ).length,
      },
      {
        id: 'vsp',
        label: 'Quadricycles L6e',
        count: sourceList.filter((p) => p.category === 'quadricycles').length,
      },
    ].filter((s) => s.count > 0);

    return segmentCounts;
  }, [allProducts, products, selectedCategory]);

  const hasActiveSidebarFilters =
    selectedCategory !== 'all' ||
    subCategoryFilter !== 'all' ||
    brandFilter !== 'all' ||
    speedFilter !== 'all' ||
    availabilityFilter !== 'all' ||
    budgetFilter !== 'all' ||
    maxPriceEur < sliderMax ||
    rangeFilter !== 'all' ||
    powerFilter !== 'all' ||
    homologationFilter !== 'all' ||
    Boolean(selectedGarageModel) ||
    searchQuery.trim().length > 0;

  return (
    <section id="catalog" className="py-10 lg:py-14 border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Breadcrumb */}
        <nav
          aria-label="Fil d'Ariane"
          className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mb-5 pb-3 border-b border-slate-100"
        >
          <button
            type="button"
            onClick={() => {
              onSelectCategory('all');
              onSubCategoryChange?.('all');
            }}
            className="inline-flex items-center gap-1 hover:text-[var(--brand-accent,#059669)] font-medium cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Accueil</span>
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          <button
            type="button"
            onClick={() => onSubCategoryChange?.('all')}
            className={`hover:text-[var(--brand-accent,#059669)] cursor-pointer ${
              subCategoryFilter === 'all' ? 'font-bold text-[#1E293B]' : ''
            }`}
          >
            {selectedCategory === 'all'
              ? 'Catalogue complet'
              : categoryLabels[selectedCategory]}
          </button>
          {subCategoryFilter !== 'all' && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-bold text-[var(--brand-primary,#1E293B)]">
                {subCategoryFilter}
              </span>
            </>
          )}
        </nav>

        {/* Section Header & Top Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-6">
          <div className="min-w-0">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--brand-primary,#1E293B)]">
              {selectedCategory === 'all'
                ? t.catalog.sectionTitle
                : categoryLabels[selectedCategory]}
            </h2>
            <p className="text-sm text-slate-500 mt-1 tabular-nums break-words">
              {products.length} {t.catalog.showingCount}
              {searchQuery.trim() ? ` · "${searchQuery.trim()}"` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <div
              role="tablist"
              aria-label={t.catalog.sectionTitle}
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full"
            >
              {tabs.map((tab) => {
                const active = selectedCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      onSelectCategory(tab.id);
                      if (tab.id !== selectedCategory) {
                        onSubCategoryChange?.('all');
                      }
                    }}
                    className={`px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-[#1E293B] shadow-sm font-semibold'
                        : 'text-slate-600 hover:text-[#1E293B]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 max-w-full">
              <label
                htmlFor="catalog-sort"
                className="text-xs text-slate-500 whitespace-nowrap"
              >
                {t.catalog.sortLabel}
              </label>
              <select
                id="catalog-sort"
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as SortOption)}
                className="max-w-full bg-white border border-slate-300 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#10B981] cursor-pointer"
              >
                <option value="featured">{t.catalog.sortFeatured}</option>
                <option value="price-asc">{t.catalog.sortPriceAsc}</option>
                <option value="price-desc">{t.catalog.sortPriceDesc}</option>
                <option value="rating-desc">{t.catalog.sortRating}</option>
              </select>
            </div>
          </div>
        </div>

        {/* Grouped Sub-Category Filter Strip for Accessories & Electric Scooters */}
        {(selectedCategory === 'accessories' ||
          selectedCategory === 'electric_scooters') &&
          onSubCategoryChange &&
          dynamicSubCategories.length > 0 && (
            <div className="mb-6 bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSubCategoryChange('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  subCategoryFilter === 'all'
                    ? 'bg-[#1E293B] text-white border-[#1E293B]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {selectedCategory === 'electric_scooters'
                  ? 'Tous les scooters électriques'
                  : 'Tous les accessoires'}
              </button>
              {dynamicSubCategories.map((seg) => {
                const active =
                  subCategoryFilter.toLowerCase() === seg.id.toLowerCase();
                return (
                  <button
                    key={`chip-${seg.id}`}
                    type="button"
                    onClick={() =>
                      onSubCategoryChange(active ? 'all' : seg.id)
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-[#059669] text-white border-[#059669]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/60'
                    }`}
                  >
                    <span>{seg.label}</span>
                    <span
                      className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {seg.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

        {/* Virtual Garage Compatibility Filter Bar */}
        {onSelectGarageModel && (garageModels.length > 0 || selectedGarageModel) && (
          <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#065F46]">
              <CarFront className="w-4 h-4 text-[#059669] shrink-0" />
              <span>{t.catalog.garageFilterTitle}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectGarageModel('')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  !selectedGarageModel
                    ? 'bg-[#1E293B] text-white border-[#1E293B]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {t.catalog.garageFilterAll}
              </button>
              {garageModels.map((model) => (
                <button
                  key={model}
                  type="button"
                  onClick={() =>
                    onSelectGarageModel(selectedGarageModel === model ? '' : model)
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    selectedGarageModel === model
                      ? 'bg-[#059669] text-white border-[#059669]'
                      : 'bg-white text-slate-800 border-emerald-200 hover:bg-emerald-100/60'
                  }`}
                >
                  {model}
                </button>
              ))}
              {selectedGarageModel && (
                <button
                  type="button"
                  onClick={() => onSelectGarageModel('')}
                  className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer ml-1"
                >
                  {t.catalog.garageFilterClear}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Left Sidebar (Clickable Sub-Categories + Filters) + Right Product Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          <aside className="lg:col-span-3 min-w-0 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-5 lg:sticky lg:top-20">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2 text-sm font-bold text-[var(--brand-primary,#1E293B)]">
                <SlidersHorizontal className="w-4 h-4 text-[var(--brand-accent,#059669)]" />
                <span>{t.catalog.filtersTitle}</span>
              </div>
              {hasActiveSidebarFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-accent,#059669)] hover:text-[var(--brand-accent-hover,#047857)] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{t.catalog.resetFilters}</span>
                </button>
              )}
            </div>

            {/* Clickable Sub-Categories from DB */}
            {onSubCategoryChange && dynamicSubCategories.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Sous-catégories
                </div>
                <ul className="space-y-1 text-xs">
                  <li>
                    <button
                      type="button"
                      onClick={() => onSubCategoryChange('all')}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between transition-colors cursor-pointer ${
                        subCategoryFilter === 'all'
                          ? 'bg-emerald-50 text-[#003314] font-bold border border-emerald-200'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <span>Toutes les sous-catégories</span>
                    </button>
                  </li>
                  {dynamicSubCategories.map((seg) => {
                    const active = subCategoryFilter === seg.id;
                    return (
                      <li key={seg.id}>
                        <button
                          type="button"
                          onClick={() => onSubCategoryChange(seg.id)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg flex items-center justify-between transition-colors cursor-pointer ${
                            active
                              ? 'bg-emerald-50 text-[#003314] font-bold border border-emerald-200'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <span className="truncate pr-2">{seg.label}</span>
                          <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                            {seg.count}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {/* Category Radio */}
            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t.catalog.filterCategory}
              </div>
              <div className="space-y-1.5 text-xs">
                {tabs.map((tab) => (
                  <label
                    key={tab.id}
                    className="flex items-center gap-2 text-slate-700 cursor-pointer hover:text-[#1E293B]"
                  >
                    <input
                      type="radio"
                      name="sidebar-cat"
                      checked={selectedCategory === tab.id}
                      onChange={() => onSelectCategory(tab.id)}
                      className="accent-[#059669]"
                    />
                    <span
                      className={
                        selectedCategory === tab.id
                          ? 'font-semibold text-[#1E293B]'
                          : ''
                      }
                    >
                      {tab.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Stock & Pre-order */}
            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t.catalog.filterAvailability}
              </div>
              <div className="space-y-1.5 text-xs">
                {(
                  [
                    { id: 'all', label: t.catalog.filterAllAvail },
                    { id: 'in_stock', label: t.catalog.inStockOnly },
                    { id: 'preorder', label: t.catalog.filterPreorderOnly },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.id}
                    className="flex items-center gap-2 text-slate-700 cursor-pointer hover:text-[#1E293B]"
                  >
                    <input
                      type="radio"
                      name="sidebar-avail"
                      checked={availabilityFilter === opt.id}
                      onChange={() => onAvailabilityChange(opt.id)}
                      className="accent-[#059669]"
                    />
                    <span
                      className={
                        availabilityFilter === opt.id
                          ? 'font-semibold text-[#1E293B]'
                          : ''
                      }
                    >
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Budget & Max Price Slider */}
            <div className="space-y-3 pt-3 border-t border-slate-200">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t.catalog.filterBudget}
              </div>
              <select
                aria-label={t.catalog.filterBudget}
                value={budgetFilter}
                onChange={(e) => onBudgetChange(e.target.value as BudgetFilter)}
                className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#10B981] cursor-pointer"
              >
                <option value="all">{t.catalog.filterAllPrices}</option>
                <option value="under_600">
                  ≤ {formatPrice(600, currency, language)}
                </option>
                <option value="under_3000">
                  ≤ {formatPrice(3000, currency, language)}
                </option>
                <option value="under_11000">
                  ≤ {formatPrice(11000, currency, language)}
                </option>
              </select>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>{t.catalog.filterMaxPriceLabel}</span>
                  <span className="font-mono font-bold text-[#1E293B] tabular-nums">
                    ≤ {formatPrice(maxPriceEur, currency, language)}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label={t.catalog.filterMaxPriceLabel}
                  min={100}
                  max={sliderMax}
                  step={100}
                  value={Math.min(maxPriceEur, sliderMax)}
                  onChange={(e) => onMaxPriceChange(Number(e.target.value))}
                  className="w-full accent-[#059669] cursor-pointer"
                />
              </div>
            </div>

            {/* Minimum Range */}
            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t.catalog.filterAutonomy}
              </div>
              <div className="space-y-1.5 text-xs">
                {(
                  [
                    { id: 'all', label: t.catalog.filterAllRanges },
                    { id: '100', label: '≥ 100 km' },
                    { id: '140', label: '≥ 140 km' },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.id}
                    className="flex items-center gap-2 text-slate-700 cursor-pointer hover:text-[#1E293B]"
                  >
                    <input
                      type="radio"
                      name="sidebar-range"
                      checked={rangeFilter === opt.id}
                      onChange={() => onRangeChange(opt.id)}
                      className="accent-[#059669]"
                    />
                    <span
                      className={
                        rangeFilter === opt.id
                          ? 'font-semibold text-[#1E293B]'
                          : ''
                      }
                    >
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Motor Power */}
            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t.catalog.filterPower}
              </div>
              <div className="space-y-1.5 text-xs">
                {(
                  [
                    { id: 'all', label: t.catalog.filterAllPower },
                    { id: '250w', label: t.catalog.filterPower250 },
                    { id: '4000w_plus', label: t.catalog.filterPower4000 },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.id}
                    className="flex items-center gap-2 text-slate-700 cursor-pointer hover:text-[#1E293B]"
                  >
                    <input
                      type="radio"
                      name="sidebar-power"
                      checked={powerFilter === opt.id}
                      onChange={() => onPowerChange(opt.id)}
                      className="accent-[#059669]"
                    />
                    <span
                      className={
                        powerFilter === opt.id
                          ? 'font-semibold text-[#1E293B]'
                          : ''
                      }
                    >
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Homologation */}
            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t.catalog.filterHomologation}
              </div>
              <div className="space-y-1.5 text-xs">
                {(
                  [
                    { id: 'all', label: t.catalog.filterAllHomologations },
                    { id: 'en15194', label: 'CE EN 15194 (VAE 25 km/h)' },
                    { id: 'l1e_l3e', label: 'CE L1e / L3e (Scooters 50/125cc)' },
                    { id: 'l6e', label: 'CE L6e (Sans permis 45 km/h)' },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.id}
                    className="flex items-center gap-2 text-slate-700 cursor-pointer hover:text-[#1E293B]"
                  >
                    <input
                      type="radio"
                      name="sidebar-homolog"
                      checked={homologationFilter === opt.id}
                      onChange={() => onHomologationChange(opt.id)}
                      className="accent-[#059669]"
                    />
                    <span
                      className={
                        homologationFilter === opt.id
                          ? 'font-semibold text-[#1E293B]'
                          : ''
                      }
                    >
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Brand */}
            {onBrandChange && availableBrands.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-slate-200">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Marque
                </div>
                <select
                  aria-label="Filtrer par marque"
                  value={brandFilter}
                  onChange={(e) => onBrandChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#10B981] cursor-pointer"
                >
                  <option value="all">Toutes marques</option>
                  {availableBrands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </aside>

          {/* Right Product Grid: 3 columns desktop, 2 columns mobile */}
          <div className="lg:col-span-9 min-w-0 space-y-6">
            {products.length === 0 ? (
              <div className="border border-slate-200 rounded-xl bg-slate-50 p-10 text-center max-w-xl mx-auto my-8">
                <h3 className="text-lg font-semibold text-[#1E293B]">
                  {t.catalog.noResultsTitle}
                </h3>
                <p className="text-sm text-slate-600 mt-1.5 mb-5">
                  {t.catalog.noResultsDesc}
                </p>
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="px-5 py-2.5 bg-[#1E293B] hover:bg-slate-800 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {t.catalog.resetFilters}
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
                  {paginatedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      language={language}
                      currency={currency}
                      categoryLabel={categoryLabels[product.category]}
                      t={t}
                      isCompared={compareIds.includes(product.id)}
                      onToggleCompare={onToggleCompare}
                      onSelectProduct={onSelectProduct}
                      onAddToCart={onAddToCart}
                    />
                  ))}
                </div>

                {(products.length > pageSize || totalPages > 1) && (
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200 text-xs">
                    <div className="flex items-center gap-2 text-slate-600">
                      <span>
                        Page <strong className="text-[#1E293B]">{safePage}</strong> / {totalPages} ·{' '}
                        <span className="font-mono">{products.length}</span> modèles
                      </span>
                      <select
                        aria-label="Produits par page"
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setPage(1);
                        }}
                        className="px-2 py-1 border border-slate-300 rounded bg-white text-xs font-medium cursor-pointer"
                      >
                        <option value={12}>12 / page</option>
                        <option value={24}>24 / page</option>
                        <option value={48}>48 / page</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        <span>Précédent</span>
                      </button>
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 font-semibold cursor-pointer"
                      >
                        <span>Suivant</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
