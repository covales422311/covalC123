import { useMemo } from 'react';
import { ArrowLeftRight, RotateCcw, Search } from 'lucide-react';
import type { CatalogItem, Locale } from '../types';
import { categoryLabel, TRANSLATIONS } from '../i18n';
import { formatBatteryCap, formatEur, formatPower } from '../utils/format';
import { ProductVisual } from './ProductVisual';

export interface CatalogFilters {
  q: string;
  category: string;
  homologation: string;
  compatibleWith: string;
  minRange: number;
  maxPrice: number;
  inStockOnly: boolean;
  sort: 'featured' | 'price_asc' | 'price_desc' | 'range_desc';
}

interface CatalogViewProps {
  locale: Locale;
  catalog: CatalogItem[];
  filters: CatalogFilters;
  compareIds: string[];
  onFiltersChange: (next: CatalogFilters) => void;
  onResetFilters: () => void;
  onSelectProduct: (item: CatalogItem) => void;
  onToggleCompare: (item: CatalogItem) => void;
  onAddToCart: (item: CatalogItem) => void;
}

export function CatalogView({
  locale,
  catalog,
  filters,
  compareIds,
  onFiltersChange,
  onResetFilters,
  onSelectProduct,
  onToggleCompare,
  onAddToCart,
}: CatalogViewProps) {
  const t = TRANSLATIONS[locale];

  const categories = useMemo(
    () => Array.from(new Set(catalog.map((c) => c.category))),
    [catalog]
  );

  const homologations = useMemo(
    () => Array.from(new Set(catalog.map((c) => c.homologation).filter((h) => h !== 'NONE'))),
    [catalog]
  );

  const vehicles = useMemo(() => catalog.filter((c) => c.isVehicle), [catalog]);

  const filtered = useMemo(() => {
    const query = filters.q.trim().toLowerCase();
    const list = catalog.filter((item) => {
      if (query) {
        const hay = [
          item.name[locale],
          item.subtitle[locale],
          item.sku,
          item.homologation,
          item.category,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (filters.category !== 'all' && item.category !== filters.category) return false;
      if (filters.homologation !== 'all' && item.homologation !== filters.homologation) return false;
      if (filters.compatibleWith !== 'all' && !item.compatibleWithSkus.includes(filters.compatibleWith)) {
        return false;
      }
      if (filters.minRange > 0 && (item.rangeKm ?? 0) < filters.minRange) return false;
      if (filters.maxPrice < 20000 && item.priceTtc > filters.maxPrice) return false;
      if (filters.inStockOnly && item.availability.bomConstrainedAvailable <= 0) return false;
      return true;
    });

    if (filters.sort === 'price_asc') return [...list].sort((a, b) => a.priceTtc - b.priceTtc);
    if (filters.sort === 'price_desc') return [...list].sort((a, b) => b.priceTtc - a.priceTtc);
    if (filters.sort === 'range_desc') return [...list].sort((a, b) => (b.rangeKm ?? 0) - (a.rangeKm ?? 0));
    return list;
  }, [catalog, filters, locale]);

  return (
    <section className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 space-y-10">
      <div className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-6">
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[#0F172A] dark:text-white">
          {t.sections.catalogTitle}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">{t.sections.catalogSub}</p>
      </div>

      {/* Faceted Search & Filter Bar */}
      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={filters.q}
              onChange={(e) => onFiltersChange({ ...filters, q: e.target.value })}
              placeholder={t.filters.searchPlaceholder}
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={filters.category}
              onChange={(e) => onFiltersChange({ ...filters, category: e.target.value })}
              aria-label={t.filters.category}
              className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
            >
              <option value="all">{t.filters.allCategories}</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {categoryLabel(cat, locale)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={filters.homologation}
              onChange={(e) => onFiltersChange({ ...filters, homologation: e.target.value })}
              aria-label={t.filters.homologation}
              className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
            >
              <option value="all">{t.filters.allHomologations}</option>
              {homologations.map((h) => (
                <option key={h} value={h}>
                  {h.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={filters.sort}
              onChange={(e) =>
                onFiltersChange({ ...filters, sort: e.target.value as CatalogFilters['sort'] })
              }
              aria-label="Sort results"
              className="w-full px-3 py-2.5 text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price ↑</option>
              <option value="price_desc">Price ↓</option>
              <option value="range_desc">Range ↓</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 items-center">
          <label className="space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400">{t.filters.compatibleWith}</span>
            <select
              value={filters.compatibleWith}
              onChange={(e) => onFiltersChange({ ...filters, compatibleWith: e.target.value })}
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
            >
              <option value="all">{t.filters.anyVehicle}</option>
              {vehicles.map((v) => (
                <option key={v.sku} value={v.sku}>
                  {v.name[locale]} ({v.sku})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="flex justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{t.filters.minRange}</span>
              <span className="font-mono">{filters.minRange} km</span>
            </span>
            <input
              type="range"
              min={0}
              max={200}
              step={20}
              value={filters.minRange}
              onChange={(e) => onFiltersChange({ ...filters, minRange: Number(e.target.value) })}
              className="w-full accent-[#2563EB]"
            />
          </label>

          <label className="space-y-1">
            <span className="flex justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              <span>{t.filters.maxPrice}</span>
              <span className="font-mono">{formatEur(filters.maxPrice, locale)}</span>
            </span>
            <input
              type="range"
              min={500}
              max={20000}
              step={500}
              value={filters.maxPrice}
              onChange={(e) => onFiltersChange({ ...filters, maxPrice: Number(e.target.value) })}
              className="w-full accent-[#2563EB]"
            />
          </label>

          <div className="flex items-center justify-between gap-4 pt-3 sm:pt-5">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={filters.inStockOnly}
                onChange={(e) => onFiltersChange({ ...filters, inStockOnly: e.target.checked })}
                className="rounded border-slate-300 accent-[#2563EB]"
              />
              <span>{t.filters.inStockOnly}</span>
            </label>

            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.filters.reset}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Results count */}
      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="font-mono tabular-nums">
          {filtered.length} {t.filters.results}
        </span>
        {filters.compatibleWith !== 'all' && (
          <span>Filtering guaranteed compatible items for {filters.compatibleWith}</span>
        )}
      </div>

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-20 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">No matching vehicles or accessories found.</p>
          <button
            type="button"
            onClick={onResetFilters}
            className="px-4 py-2 text-xs font-medium bg-[#0F172A] dark:bg-[#2563EB] text-white rounded-md cursor-pointer"
          >
            {t.filters.reset}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {filtered.map((item) => {
            const avail = item.availability.bomConstrainedAvailable;
            const isCompared = compareIds.includes(item.id);
            return (
              <article
                key={item.id}
                className="flex flex-col bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(item)}
                  className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900 cursor-pointer"
                >
                  <ProductVisual
                    imageUrl={item.imageUrl}
                    alt={item.name[locale]}
                    category={item.category}
                    sku={item.sku}
                    accent={item.visualAccent}
                  />
                </button>
                <div className="p-5 flex flex-col flex-1 justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>{categoryLabel(item.category, locale)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{item.homologation.replace(/_/g, ' ')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(item)}
                      className="block text-left text-base font-semibold text-[#0F172A] dark:text-white hover:text-[#2563EB] transition-colors cursor-pointer"
                    >
                      {item.name[locale]}
                    </button>
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{item.subtitle[locale]}</p>
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      <div>
                        <span className="block text-slate-400 font-sans">Range</span>
                        <span>{item.rangeKm ? `${item.rangeKm} km` : '—'}</span>
                      </div>
                      <div>
                        <span className="block text-slate-400 font-sans">Battery</span>
                        <span>{formatBatteryCap(item.batteryWh)}</span>
                      </div>
                      <div>
                        <span className="block text-slate-400 font-sans">Power</span>
                        <span>{formatPower(item.motorPowerW)}</span>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                      <span className={avail > 0 ? 'text-emerald-700 dark:text-emerald-400 font-medium' : 'text-rose-600 font-medium'}>
                        {avail > 0 ? `${avail} ${t.product.inStock}` : t.product.outOfStock}
                      </span>
                      <span className="font-mono tabular-nums">
                        {item.availability.preferredWarehouse} · {item.leadTimeDays}{t.product.days}
                      </span>
                    </div>

                    {item.availability.limitingComponentSku && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-400 font-mono">
                        BOM: {item.availability.limitingComponentSku} ({avail})
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div>
                        <p className="text-base font-semibold font-mono tabular-nums text-[#0F172A] dark:text-white">
                          {formatEur(item.priceTtc, locale)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {t.product.inclVat} {item.tax.vatRatePct}%
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.isVehicle && (
                          <button
                            type="button"
                            onClick={() => onToggleCompare(item)}
                            title={isCompared ? t.product.inCompare : t.product.compare}
                            aria-label={isCompared ? t.product.inCompare : t.product.compare}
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
                          onClick={() => onAddToCart(item)}
                          disabled={avail <= 0}
                          className="px-3.5 py-2 text-xs font-medium text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {t.product.addToBag}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
