import { useState, useEffect } from 'react';
import {
  Check,
  Clock,
  FileText,
  SlidersHorizontal,
  ShoppingBag,
  ShieldCheck,
  Truck,
  RotateCcw,
  CarFront,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type {
  Currency,
  Language,
  Product,
  ProductCategory,
  SortOption,
} from '../types/store';
import type { TranslationDictionary } from '../i18n/translations';
import { formatPrice } from '../utils/currency';
import { estimateProductMaxBonusEur } from '../utils/ecoBonus';
import { ProductImage } from './ProductImage';
import { StarRating } from './StarRating';

export type AvailabilityFilter = 'all' | 'in_stock' | 'preorder';
export type BudgetFilter = 'all' | 'under_600' | 'under_3000' | 'under_11000';
export type RangeFilter = 'all' | '100' | '140';
export type PowerFilter = 'all' | '250w' | '4000w_plus';
export type HomologationFilter = 'all' | 'en15194' | 'l6e';
export type SpeedFilter = 'all' | '25' | '45';

interface CatalogSectionProps {
  products: Product[];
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
}

interface ProductCardProps {
  product: Product;
  language: Language;
  currency: Currency;
  categoryLabel: string;
  t: TranslationDictionary;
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

  const unitPriceEur =
    product.priceEur +
    (activeColor?.priceDeltaEur ?? 0) +
    (activeBattery?.priceDeltaEur ?? 0);

  const displayedRange =
    activeBattery?.rangeOverride?.[language] ??
    product.highlights.range[language];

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

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col min-w-0 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md">
      {/* Studio Product Image */}
      <button
        type="button"
        onClick={() =>
          onSelectProduct(product, activeColor?.id ?? '', activeBattery?.id ?? '')
        }
        className="aspect-[4/3] w-full bg-[#F3F4F6] overflow-hidden border-b border-slate-100 block text-left cursor-pointer relative"
      >
        <ProductImage
          src={product.image}
          alt={product.name[language]}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </button>

      {/* Card Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4 min-w-0">
        <div className="space-y-3 min-w-0">
          {/* Unboxed Metadata */}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mb-1">
              <span className="font-medium text-slate-700">{categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] break-all">{product.sku}</span>
            </div>

            <h3 className="text-base font-bold text-[var(--brand-primary,#1E293B)] leading-snug break-words">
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

            <div className="mt-1.5">
              <StarRating
                rating={product.rating}
                reviewCount={product.reviewCount}
                reviewsLabel={t.catalog.reviews}
              />
            </div>
          </div>

          {/* Clickable Variants: Color & Battery Capacity */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500 min-w-0">
                {t.catalog.colorLabel} :{' '}
                <span className="text-[var(--brand-primary,#1E293B)] font-medium">
                  {activeColor?.label[language]}
                </span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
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
                      className={`w-5 h-5 rounded-full border transition-transform cursor-pointer ${
                        selected
                          ? 'ring-2 ring-offset-1 ring-[var(--brand-highlight,#10B981)] scale-110 border-[var(--brand-primary,#1E293B)]'
                          : 'border-slate-300 hover:scale-105'
                      }`}
                      style={{ backgroundColor: col.colorHex }}
                    />
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                {t.catalog.batteryLabel}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {product.batteryOptions.map((bat) => {
                  const selected = bat.id === activeBattery?.id;
                  return (
                    <button
                      key={bat.id}
                      type="button"
                      onClick={() => setSelectedBatteryId(bat.id)}
                      aria-pressed={selected}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                        selected
                          ? 'border-[var(--brand-accent,#059669)] bg-slate-100 text-[var(--brand-primary,#1E293B)] font-semibold'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {bat.label[language]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Scannable Technical Characteristics Table */}
          <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
            <table className="w-full table-fixed border-collapse">
              <tbody className="divide-y divide-slate-100">
                <tr className="bg-slate-50/80">
                  <th
                    scope="row"
                    className="py-1.5 px-2.5 text-left font-medium text-slate-500"
                  >
                    {t.catalog.specRange}
                  </th>
                  <td className="py-1.5 px-2.5 text-right font-mono font-semibold text-[#1E293B] tabular-nums">
                    {displayedRange}
                  </td>
                </tr>
                <tr className="bg-white">
                  <th
                    scope="row"
                    className="py-1.5 px-2.5 text-left font-medium text-slate-500"
                  >
                    {t.catalog.specSpeed}
                  </th>
                  <td className="py-1.5 px-2.5 text-right font-mono font-semibold text-[#1E293B] tabular-nums">
                    {product.highlights.maxSpeed[language]}
                  </td>
                </tr>
                <tr className="bg-slate-50/80">
                  <th
                    scope="row"
                    className="py-1.5 px-2.5 text-left font-medium text-slate-500"
                  >
                    {t.catalog.specPower}
                  </th>
                  <td className="py-1.5 px-2.5 text-right font-mono font-semibold text-[#1E293B] tabular-nums">
                    {product.highlights.power[language]}
                  </td>
                </tr>
                <tr className="bg-white">
                  <th
                    scope="row"
                    className="py-1.5 px-2.5 text-left font-medium text-slate-500"
                  >
                    {t.catalog.specWeight}
                  </th>
                  <td className="py-1.5 px-2.5 text-right font-mono font-semibold text-[#1E293B] tabular-nums">
                    {product.highlights.weight[language]}
                  </td>
                </tr>
                {product.highlights.chargingTime && (
                  <tr className="bg-slate-50/80">
                    <th
                      scope="row"
                      className="py-1.5 px-2.5 text-left font-medium text-slate-500"
                    >
                      {t.catalog.specCharging}
                    </th>
                    <td className="py-1.5 px-2.5 text-right font-mono font-semibold text-[#1E293B] tabular-nums">
                      {product.highlights.chargingTime[language]}
                    </td>
                  </tr>
                )}
                <tr className="bg-white">
                  <th
                    scope="row"
                    className="py-1.5 px-2.5 text-left font-medium text-slate-500 w-[44%] align-top"
                  >
                    {t.catalog.specCe}
                  </th>
                  <td className="py-1.5 px-2.5 text-right font-medium text-slate-800 break-words">
                    {product.homologation[language]}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Non-Blocking Stock / Pre-order Availability */}
          <div className="space-y-1.5 text-xs">
            {isInStock ? (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[#065F46] font-semibold">
                <Truck className="w-3.5 h-3.5 shrink-0 text-[#059669]" />
                <span>{t.catalog.inStock}</span>
              </div>
            ) : (
              <div className="flex items-start gap-2 px-2.5 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold leading-snug">
                <Clock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-700" />
                <span>{t.catalog.reservationBadge}</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-slate-600">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>{t.catalog.warrantyShort}</span>
            </div>
            {estimateProductMaxBonusEur(product, 'rfr_low') > 0 && (
              <div className="text-[11px] font-semibold text-[#059669]">
                {t.catalog.ecoEligiblePrefix}{' '}
                <span className="font-mono tabular-nums">
                  {formatPrice(
                    estimateProductMaxBonusEur(product, 'rfr_low'),
                    currency,
                    language
                  )}
                </span>
              </div>
            )}
            {product.compatibiliteTags && product.compatibiliteTags.length > 0 && (
              <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-2 py-1">
                <span className="font-semibold text-slate-700">{t.catalog.garageFilterBadge} </span>
                <span>{product.compatibiliteTags.join(', ')}</span>
              </div>
            )}
          </div>
        </div>

        {/* Price & Non-Blocking Actions */}
        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="text-xl font-bold text-[var(--brand-primary,#1E293B)] tabular-nums font-mono">
                {formatPrice(unitPriceEur, currency, language)}
              </span>
              <span className="text-xs font-bold text-slate-800">
                {t.nav.ttcLabel}
              </span>
            </div>
            <div className="text-[11px] text-slate-500">
              {language === 'de' ? 'inkl. 19 % MwSt.' : 'TVA 20 %'}
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() =>
                onSelectProduct(
                  product,
                  activeColor?.id ?? '',
                  activeBattery?.id ?? ''
                )
              }
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-[var(--brand-primary,#1E293B)] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[40px]"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>{t.catalog.viewSpecs}</span>
            </button>

            <button
              type="button"
              onClick={handleAdd}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer min-h-[40px] ${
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
          </div>
        </div>
      </div>
    </article>
  );
}

export function CatalogSection({
  products,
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
    evolutive: t.catalog.evolutive,
    accessories: t.catalog.accessories,
  };

  const tabs: { id: ProductCategory | 'all'; label: string }[] = [
    { id: 'all', label: t.catalog.all },
    { id: 'quadricycles', label: t.catalog.quadricycles },
    { id: 'ebikes', label: t.catalog.ebikes },
    { id: 'scooters', label: t.catalog.scooters },
    { id: 'evolutive', label: t.catalog.evolutive },
    { id: 'accessories', label: t.catalog.accessories },
  ];

  const subCategoryOptions: Array<{ id: string; label: string }> = [
    { id: 'all', label: 'Tous les segments' },
    { id: 'vtt', label: 'VTT Électriques' },
    { id: 'cargo', label: 'Vélos-Cargo' },
    { id: 'biporteur', label: 'Biporteurs' },
    { id: 'triporteur', label: 'Triporteurs' },
    { id: 'poussette', label: 'Vélos-Poussettes' },
    { id: 'remorque', label: 'Remorques' },
    { id: 'vsp', label: 'VSP Électriques (Dropship)' },
  ];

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
    <section id="catalog" className="py-12 lg:py-16 border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header & Top Bar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-6">
          <div className="min-w-0">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--brand-primary,#1E293B)]">
              {t.catalog.sectionTitle}
            </h2>
            <p className="text-sm text-slate-500 mt-1 tabular-nums break-words">
              {products.length} {t.catalog.showingCount}
              {searchQuery.trim() ? ` · "${searchQuery.trim()}"` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 min-w-0">
            {/* Category Quick Tabs */}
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
                    onClick={() => onSelectCategory(tab.id)}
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

            {/* Sort Dropdown */}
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

        {/* Amazon-style Layout: Left Sidebar Filters + Product Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left Filter Sidebar */}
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

            {/* Filter 1: Category */}
            <div className="space-y-2">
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

            {/* Filter 2: Stock & Pre-order */}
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

            {/* Filter 3: Budget & Dynamic Max Price Slider */}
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
                  min={300}
                  max={sliderMax}
                  step={100}
                  value={Math.min(maxPriceEur, sliderMax)}
                  onChange={(e) => onMaxPriceChange(Number(e.target.value))}
                  className="w-full accent-[#059669] cursor-pointer"
                />
              </div>
            </div>

            {/* Filter 4: Minimum Range */}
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

            {/* Filter 5: Motor Power */}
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

            {/* Filter 5: Homologation */}
            <div className="space-y-2 pt-3 border-t border-slate-200">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t.catalog.filterHomologation}
              </div>
              <div className="space-y-1.5 text-xs">
                {(
                  [
                    { id: 'all', label: t.catalog.filterAllHomologations },
                    { id: 'en15194', label: 'CE EN 15194 (VAE 25 km/h)' },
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
            {/* Filter 6: Segment / Sous-catégorie (VTT, Cargo, Biporteurs, Triporteurs, Poussettes, Remorques, VSP) */}
            {onSubCategoryChange && (
              <div className="space-y-2 pt-3 border-t border-slate-200">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Segment / Format
                </div>
                <select
                  aria-label="Filtrer par segment"
                  value={subCategoryFilter}
                  onChange={(e) => onSubCategoryChange(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#10B981] cursor-pointer"
                >
                  {subCategoryOptions.map((seg) => (
                    <option key={seg.id} value={seg.id}>
                      {seg.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Filter 7: Vitesse maximale */}
            {onSpeedChange && (
              <div className="space-y-2 pt-3 border-t border-slate-200">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t.catalog.specSpeed}
                </div>
                <div className="space-y-1.5 text-xs">
                  {(
                    [
                      { id: 'all', label: 'Toutes vitesses' },
                      { id: '25', label: '≤ 25 km/h (VAE / EDPM)' },
                      { id: '45', label: '≥ 45 km/h (VSP L6e)' },
                    ] as const
                  ).map((opt) => (
                    <label
                      key={opt.id}
                      className="flex items-center gap-2 text-slate-700 cursor-pointer hover:text-[#1E293B]"
                    >
                      <input
                        type="radio"
                        name="sidebar-speed"
                        checked={speedFilter === opt.id}
                        onChange={() => onSpeedChange(opt.id)}
                        className="accent-[#059669]"
                      />
                      <span
                        className={
                          speedFilter === opt.id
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
            )}

            {/* Filter 8: Marque / Constructeur */}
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

          {/* Right Product Grid + Large-Catalog Pagination */}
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
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {paginatedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      language={language}
                      currency={currency}
                      categoryLabel={categoryLabels[product.category]}
                      t={t}
                      onSelectProduct={onSelectProduct}
                      onAddToCart={onAddToCart}
                    />
                  ))}
                </div>

                {/* Pagination Bar (supports 500 to 2,000+ products smoothly) */}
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
