import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
} from 'lucide-react';
import type {
  Currency,
  Language,
  Product,
  SortOption,
} from '../types/store';
import {
  EDITORIAL_TAXONOMY,
  countProductsByEditorialCategory,
  getEditorialCategoryLabel,
  resolveProductEditorialCategory,
  type CatalogCategorySelection,
} from '../data/taxonomy';
import { formatPrice } from '../utils/currency';
import { V2_TRANSLATIONS } from '../i18n/v2Translations';
import { formatHomologationBadge } from './HomeView';
import { ProductVisual } from './ProductVisual';

export type CatalogAvailabilityFilter = 'all' | 'in_stock' | 'preorder';
export type CatalogHomologationFilter =
  | 'all'
  | 'en15194'
  | 'l1e'
  | 'l3e'
  | 'l1e_l3e'
  | 'l6e'
  | 'l7e';

interface CatalogViewProps {
  products: Product[];
  allProducts: Product[];
  language: Language;
  currency: Currency;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: CatalogCategorySelection;
  onSelectCategory: (cat: CatalogCategorySelection) => void;
  homologationFilter: CatalogHomologationFilter;
  onHomologationChange: (v: CatalogHomologationFilter) => void;
  availabilityFilter: CatalogAvailabilityFilter;
  onAvailabilityChange: (v: CatalogAvailabilityFilter) => void;
  minRangeKm: number;
  onMinRangeChange: (v: number) => void;
  maxPriceEur: number;
  catalogMaxPriceEur: number;
  onMaxPriceChange: (v: number) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  selectedGarageModel: string;
  onSelectGarageModel: (model: string) => void;
  compareIds: string[];
  onToggleCompare: (product: Product) => void;
  onResetFilters: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (
    product: Product,
    colorId: string,
    batteryId: string,
    quantity?: number
  ) => void;
}

const ALL_CATEGORIES_LABEL: Record<Language, string> = {
  fr: 'Toutes catégories',
  de: 'Alle Kategorien',
  en: 'All categories',
};

function getProductTaxonomyLabel(product: Product, language: Language): string {
  return getEditorialCategoryLabel(
    resolveProductEditorialCategory(product),
    language
  );
}

export function CatalogView({
  products,
  allProducts,
  language,
  currency,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  homologationFilter,
  onHomologationChange,
  availabilityFilter,
  onAvailabilityChange,
  minRangeKm,
  onMinRangeChange,
  maxPriceEur,
  catalogMaxPriceEur,
  onMaxPriceChange,
  sortBy,
  onSortChange,
  selectedGarageModel,
  onSelectGarageModel,
  compareIds,
  onToggleCompare,
  onResetFilters,
  onSelectProduct,
  onAddToCart,
}: CatalogViewProps) {
  const [page, setPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    setPage(1);
  }, [
    products.length,
    selectedCategory,
    homologationFilter,
    availabilityFilter,
    minRangeKm,
    maxPriceEur,
    searchQuery,
    sortBy,
    selectedGarageModel,
  ]);

  const editorialCounts = useMemo(
    () => countProductsByEditorialCategory(allProducts),
    [allProducts]
  );

  const vehicleModels = useMemo(
    () =>
      allProducts
        .filter((p) => p.category !== 'accessories')
        .map((p) => ({ sku: p.sku, label: `${p.name[language]} (${p.sku})` })),
    [allProducts, language]
  );

  const totalPages = Math.max(1, Math.ceil(products.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = products.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const sliderMax = Math.max(12000, catalogMaxPriceEur);
  const copy = useMemo(() => {
    if (language === 'de') {
      return {
        title: 'Katalog & Homologationen',
        subtitle:
          'Filtern Sie nach Kategorie, EU-Zulassung (EN 15194, AM/L1e, A1/L3e, L6e, L7e), Reichweite, Kompatibilität und Lagerbestand.',
        searchPlaceholder: 'Modell, SKU, Marke, Homologation suchen…',
        allHomolog: 'Alle Zulassungen',
        sortFeatured: 'Empfohlen',
        sortAsc: 'Preis ↑',
        sortDesc: 'Preis ↓',
        sortRating: 'Bewertung ↓',
        compatibleWith: 'Kompatibel mit Fahrzeug',
        anyVehicle: 'Alle Fahrzeuge',
        minRange: 'Min. Reichweite',
        maxPrice: 'Max. Preis',
        inStockOnly: 'Nur auf Lager',
        reset: 'Zurücksetzen',
        results: 'Ergebnisse',
        noResults: 'Keine passenden Fahrzeuge oder Zubehörteile gefunden.',
        range: 'Reichweite',
        power: 'Leistung',
        speed: 'V-max',
        inStock: 'auf Lager',
        preorder: 'Reservierung',
        inclVat: 'inkl. MwSt.',
        addToBag: 'In den Warenkorb',
        prev: 'Zurück',
        next: 'Weiter',
      };
    }
    if (language === 'en') {
      return {
        title: 'Catalog & Homologations',
        subtitle:
          'Filter by category, EU homologation (EN 15194, AM/L1e, A1/L3e, L6e, L7e), range, vehicle compatibility, and live stock.',
        searchPlaceholder: 'Search model, SKU, brand, homologation…',
        allHomolog: 'All homologations',
        sortFeatured: 'Featured',
        sortAsc: 'Price ↑',
        sortDesc: 'Price ↓',
        sortRating: 'Rating ↓',
        compatibleWith: 'Compatible with vehicle',
        anyVehicle: 'Any vehicle',
        minRange: 'Min range',
        maxPrice: 'Max price',
        inStockOnly: 'In stock only',
        reset: 'Reset',
        results: 'results',
        noResults: 'No matching vehicles or accessories found.',
        range: 'Range',
        power: 'Power',
        speed: 'Top speed',
        inStock: 'in stock',
        preorder: 'Pre-order',
        inclVat: 'incl. VAT',
        addToBag: 'Add to bag',
        prev: 'Previous',
        next: 'Next',
      };
    }
    return {
      title: 'Catalogue & homologations',
      subtitle:
        'Filtrez par catégorie, homologation UE (EN 15194, AM/L1e, A1/L3e, L6e, L7e), autonomie, compatibilité et disponibilité réelle.',
      searchPlaceholder: 'Rechercher un modèle, SKU, marque, homologation…',
      allHomolog: 'Toutes homologations',
      sortFeatured: 'En vedette',
      sortAsc: 'Prix croissant',
      sortDesc: 'Prix décroissant',
      sortRating: 'Mieux notés',
      compatibleWith: 'Compatible avec le véhicule',
      anyVehicle: 'Tous les véhicules',
      minRange: 'Autonomie min.',
      maxPrice: 'Budget max.',
      inStockOnly: 'En stock uniquement',
      reset: 'Réinitialiser',
      results: 'résultats',
      noResults: 'Aucun véhicule ni accessoire ne correspond à vos filtres.',
      range: 'Autonomie',
      power: 'Puissance',
      speed: 'Vitesse',
      inStock: 'en stock',
      preorder: 'Réservation',
      inclVat: 'TTC',
      addToBag: 'Ajouter au panier',
      prev: 'Précédent',
      next: 'Suivant',
    };
  }, [language]);

  const compareLabels = V2_TRANSLATIONS[language].compare;

  return (
    <section
      id="catalog"
      className="max-w-[1280px] mx-auto px-5 md:px-8 py-14 sm:py-16 space-y-10 scroll-mt-24"
    >
      <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[#0F172A] dark:text-white">
          {copy.title}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {copy.subtitle}
        </p>
      </div>

      {/* Faceted Search & Filter Bar */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={copy.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={selectedCategory}
              onChange={(e) =>
                onSelectCategory(e.target.value as CatalogCategorySelection)
              }
              aria-label="Category"
              className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
            >
              <option value="all">
                {ALL_CATEGORIES_LABEL[language]} ({allProducts.length})
              </option>
              {EDITORIAL_TAXONOMY.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label[language]} ({editorialCounts[cat.id] ?? 0})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={homologationFilter}
              onChange={(e) =>
                onHomologationChange(e.target.value as CatalogHomologationFilter)
              }
              aria-label="Homologation"
              className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
            >
              <option value="all">{copy.allHomolog}</option>
              <option value="en15194">EN 15194 (25 km/h)</option>
              <option value="l1e">AM / L1e (50cc)</option>
              <option value="l3e">A1 / L3e (125cc)</option>
              <option value="l1e_l3e">AM / L1e &amp; A1 / L3e</option>
              <option value="l6e">L6e (45 km/h)</option>
              <option value="l7e">L7e (80 km/h)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              aria-label="Sort results"
              className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
            >
              <option value="featured">{copy.sortFeatured}</option>
              <option value="price-asc">{copy.sortAsc}</option>
              <option value="price-desc">{copy.sortDesc}</option>
              <option value="rating-desc">{copy.sortRating}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 items-center">
          <label className="space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {copy.compatibleWith}
            </span>
            <select
              value={selectedGarageModel}
              onChange={(e) => onSelectGarageModel(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
            >
              <option value="">{copy.anyVehicle}</option>
              {vehicleModels.map((v) => (
                <option key={v.sku} value={v.sku}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="flex justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{copy.minRange}</span>
              <span className="font-mono">{minRangeKm} km</span>
            </span>
            <input
              type="range"
              min={0}
              max={160}
              step={20}
              value={minRangeKm}
              onChange={(e) => onMinRangeChange(Number(e.target.value))}
              className="w-full accent-[#2563EB]"
            />
          </label>

          <label className="space-y-1">
            <span className="flex justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{copy.maxPrice}</span>
              <span className="font-mono">
                {formatPrice(maxPriceEur, currency, language)}
              </span>
            </span>
            <input
              type="range"
              min={500}
              max={sliderMax}
              step={500}
              value={Math.min(maxPriceEur, sliderMax)}
              onChange={(e) => onMaxPriceChange(Number(e.target.value))}
              className="w-full accent-[#2563EB]"
            />
          </label>

          <div className="flex items-center justify-between gap-4 pt-3 sm:pt-5">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={availabilityFilter === 'in_stock'}
                onChange={(e) =>
                  onAvailabilityChange(e.target.checked ? 'in_stock' : 'all')
                }
                className="rounded border-slate-300 accent-[#2563EB]"
              />
              <span>{copy.inStockOnly}</span>
            </label>

            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{copy.reset}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Ordered 13-category taxonomy navigation (keeps 0-count categories visible) */}
      <nav
        aria-label={ALL_CATEGORIES_LABEL[language]}
        className="flex flex-wrap gap-2"
      >
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
            selectedCategory === 'all'
              ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white border-[#0F172A] dark:border-[#2563EB]'
              : 'bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
          }`}
        >
          <span>{ALL_CATEGORIES_LABEL[language]}</span>
          <span className="font-mono tabular-nums text-[11px] opacity-80">
            ({allProducts.length})
          </span>
        </button>
        {EDITORIAL_TAXONOMY.map((cat) => {
          const count = editorialCounts[cat.id] ?? 0;
          const isActive = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#0F172A] dark:bg-[#2563EB] text-white border-[#0F172A] dark:border-[#2563EB]'
                  : count === 0
                  ? 'bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border-dashed border-slate-300 dark:border-slate-700 hover:border-slate-400'
                  : 'bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
              }`}
            >
              <span>{cat.label[language]}</span>
              <span className="font-mono tabular-nums text-[11px] opacity-80">
                ({count})
              </span>
            </button>
          );
        })}
      </nav>

      {/* Results count */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono tabular-nums">
          {products.length} {copy.results}
        </span>
        {homologationFilter !== 'all' && (
          <span className="font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-200">
            {homologationFilter.toUpperCase()}
          </span>
        )}
      </div>

      {/* Product Grid */}
      {products.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {copy.noResults}
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="px-4 py-2 text-xs font-medium bg-[#0F172A] dark:bg-[#2563EB] text-white rounded-md cursor-pointer"
          >
            {copy.reset}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {paginated.map((item) => {
              const isInStock = item.inStock && item.stockCount > 0;
              const isCompared = compareIds.includes(item.id);
              const homBadge = formatHomologationBadge(
                item.homologation[language]
              );
              return (
                <article
                  key={item.id}
                  className="group flex flex-col bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(item)}
                    className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900 cursor-pointer"
                  >
                    <ProductVisual
                      imageUrl={item.image}
                      alt={item.name[language]}
                      category={item.category}
                      sku={item.sku}
                      className="transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </button>
                  <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="truncate">
                          {getProductTaxonomyLabel(item, language)}
                        </span>
                        <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 shrink-0">
                          {homBadge}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(item)}
                        className="block text-left text-base font-semibold text-[#0F172A] dark:text-white hover:text-[#2563EB] transition-colors cursor-pointer"
                      >
                        {item.name[language]}
                      </button>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {item.subtitle[language]}
                      </p>
                    </div>

                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        <div className="min-w-0">
                          <span className="block text-slate-400 font-sans">
                            {copy.range}
                          </span>
                          <span className="truncate block">
                            {item.highlights.range[language] || '—'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="block text-slate-400 font-sans">
                            {copy.power}
                          </span>
                          <span className="truncate block">
                            {item.highlights.power[language] || '—'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <span className="block text-slate-400 font-sans">
                            {copy.speed}
                          </span>
                          <span className="truncate block">
                            {item.highlights.maxSpeed[language] || '—'}
                          </span>
                        </div>
                      </div>

                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
                        <span
                          className={
                            isInStock
                              ? 'text-[#10B981] font-medium'
                              : 'text-amber-600 dark:text-amber-400 font-medium'
                          }
                        >
                          {isInStock
                            ? `${item.stockCount} ${copy.inStock}`
                            : copy.preorder}
                        </span>
                        <span className="font-mono tabular-nums truncate">
                          {item.deliveryWindow[language]}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div>
                          <p className="text-base font-semibold font-mono tabular-nums text-[#0F172A] dark:text-white">
                            {formatPrice(item.priceEur, currency, language)}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {copy.inclVat}{' '}
                            {item.vatRatePercent ?? (language === 'de' ? 19 : 20)}%
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {item.category !== 'accessories' && (
                            <button
                              type="button"
                              onClick={() => onToggleCompare(item)}
                              title={
                                isCompared
                                  ? compareLabels.addedBtn
                                  : compareLabels.addBtn
                              }
                              aria-label={
                                isCompared
                                  ? compareLabels.addedBtn
                                  : compareLabels.addBtn
                              }
                              aria-pressed={isCompared}
                              className={`p-2 rounded-md border transition-colors cursor-pointer ${
                                isCompared
                                  ? 'bg-[#2563EB]/10 border-[#2563EB] text-[#2563EB]'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                              }`}
                            >
                              <ArrowLeftRight className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onAddToCart(
                                item,
                                item.colorOptions[0]?.id ?? '',
                                item.batteryOptions[0]?.id ?? '',
                                1
                              )
                            }
                            className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {copy.addToBag}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-4 pt-6 border-t border-slate-200 dark:border-slate-800 text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                Page {safePage} / {totalPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{copy.prev}</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <span>{copy.next}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
