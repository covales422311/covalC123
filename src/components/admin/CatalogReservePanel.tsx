import { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Package,
  Search,
  Sliders,
  Sparkles,
  Star,
} from 'lucide-react';
import type { Product, ProductCategory } from '../../types/store';
import {
  DEFAULT_CATALOG_DISPLAY_CONFIG,
  PARENT_CATEGORY_ORDER,
  getEditorialCategoryLabel,
  getParentCategoryLabel,
  resolveProductEditorialCategory,
} from '../../data/taxonomy';
import { ProductImage } from '../ProductImage';
import {
  countProductMedia,
  detectRecommendedFlagships,
} from '../../utils/catalogIntelligence';

interface CatalogReservePanelProps {
  products: Product[];
  canEditCatalog: boolean;
  catalogDisplay?: { maxFlagship: number; maxVisibleTotal: number };
  onToggleReserve: (product: Product, nextReserve: boolean) => void;
  onToggleFlagship: (product: Product, nextFlagship: boolean) => void;
  onBulkUpdate: (
    productIds: string[],
    patch: { isReserveCatalog?: boolean; isFlagship?: boolean }
  ) => Promise<void>;
  onEnforceShowcaseLimit: (maxVisibleTotal: number, maxFlagship: number) => Promise<void>;
  onSwitchToMainCatalog: () => void;
}

export function CatalogReservePanel({
  products,
  canEditCatalog,
  catalogDisplay,
  onToggleReserve,
  onToggleFlagship,
  onBulkUpdate,
  onEnforceShowcaseLimit,
  onSwitchToMainCatalog,
}: CatalogReservePanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc' | 'stock_asc' | 'name_asc' | 'media_desc'>('default');
  const [pageSize, setPageSize] = useState(15);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBusy, setIsBusy] = useState(false);

  const [limitVisibleInput, setLimitVisibleInput] = useState<number>(
    catalogDisplay?.maxVisibleTotal ?? DEFAULT_CATALOG_DISPLAY_CONFIG.maxVisibleTotal
  );
  const [limitFlagshipInput, setLimitFlagshipInput] = useState<number>(
    catalogDisplay?.maxFlagship ?? DEFAULT_CATALOG_DISPLAY_CONFIG.maxFlagship
  );

  const reserveProducts = useMemo(
    () => products.filter((p) => Boolean(p.isReserveCatalog)),
    [products]
  );

  const visibleCountByCat = useMemo(() => {
    const map: Record<string, number> = {};
    for (const cat of PARENT_CATEGORY_ORDER) map[cat] = 0;
    for (const p of products) {
      if (!p.isReserveCatalog) {
        map[p.category] = (map[p.category] || 0) + 1;
      }
    }
    return map;
  }, [products]);

  const totalVisible = products.length - reserveProducts.length;

  const filteredReserve = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = reserveProducts.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.fr.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.subCategory || '').toLowerCase().includes(q)
      );
    });
    if (sortBy === 'price_asc') list = [...list].sort((a, b) => a.priceEur - b.priceEur);
    else if (sortBy === 'price_desc') list = [...list].sort((a, b) => b.priceEur - a.priceEur);
    else if (sortBy === 'stock_asc') {
      list = [...list].sort(
        (a, b) => (a.reserveStockCount ?? 0) - (b.reserveStockCount ?? 0)
      );
    } else if (sortBy === 'media_desc') {
      list = [...list].sort((a, b) => countProductMedia(b) - countProductMedia(a));
    } else if (sortBy === 'name_asc') {
      list = [...list].sort((a, b) => a.name.fr.localeCompare(b.name.fr, 'fr'));
    }
    return list;
  }, [reserveProducts, searchQuery, categoryFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredReserve.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = filteredReserve.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const allPageSelected =
    paginatedRows.length > 0 && paginatedRows.every((p) => selectedSet.has(p.id));

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectPage = () => {
    if (allPageSelected) {
      const pageIdSet = new Set(paginatedRows.map((p) => p.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIdSet.has(id)));
    } else {
      setSelectedIds((prev) =>
        Array.from(new Set([...prev, ...paginatedRows.map((p) => p.id)]))
      );
    }
  };

  const handleAutoDetectFlagships = () => {
    const picks = detectRecommendedFlagships(filteredReserve, Math.min(limitFlagshipInput, filteredReserve.length));
    setSelectedIds(picks.map((p) => p.id));
  };

  const runBatch = async (patch: { isReserveCatalog?: boolean; isFlagship?: boolean }) => {
    if (selectedIds.length === 0) return;
    setIsBusy(true);
    try {
      await onBulkUpdate(selectedIds, patch);
      setSelectedIds([]);
    } finally {
      setIsBusy(false);
    }
  };

  const handleApplyLimit = async () => {
    setIsBusy(true);
    try {
      await onEnforceShowcaseLimit(
        Math.max(5, Math.min(500, Math.round(limitVisibleInput) || 60)),
        Math.max(5, Math.min(20, Math.round(limitFlagshipInput) || 12))
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
            <Archive className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#1E293B]">
              Articles en réserve ({reserveProducts.length}) · Vitrine ({totalVisible})
            </h3>
            <p className="text-xs text-slate-600">
              Sélectionnez un ou plusieurs articles pour les basculer en lot vers la vitrine
              ou les produits phares sans défilement inutile.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSwitchToMainCatalog}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <Package className="w-3.5 h-3.5" />
          <span>Voir le catalogue complet</span>
        </button>
      </div>

      {/* Inline Showcase Limit Configuration */}
      {canEditCatalog && (
        <div className="flex flex-wrap items-end justify-between gap-3 bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 pb-2">
              <Sliders className="w-4 h-4 text-[#059669]" />
              <span>Limite Vitrine :</span>
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-emerald-900 mb-0.5">
                Max articles en vitrine
              </label>
              <input
                type="number"
                min={5}
                max={500}
                value={limitVisibleInput}
                onChange={(e) => setLimitVisibleInput(Number(e.target.value) || 30)}
                className="w-24 px-2.5 py-1.5 text-xs bg-white border border-emerald-300 rounded-lg font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-emerald-900 mb-0.5">
                Max phares
              </label>
              <input
                type="number"
                min={5}
                max={20}
                value={limitFlagshipInput}
                onChange={(e) => setLimitFlagshipInput(Number(e.target.value) || 12)}
                className="w-20 px-2.5 py-1.5 text-xs bg-white border border-emerald-300 rounded-lg font-semibold tabular-nums"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleApplyLimit()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sliders className="w-3.5 h-3.5" />}
            <span>Appliquer &amp; envoyer le surplus en réserve</span>
          </button>
        </div>
      )}

      {/* Category Coverage Health */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="font-semibold text-slate-500 mr-1">
          Couverture vitrine :
        </span>
        {PARENT_CATEGORY_ORDER.map((cat) => {
          const count = visibleCountByCat[cat] || 0;
          const ok = count >= 4;
          return (
            <span
              key={cat}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold border tabular-nums ${
                ok
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border-amber-300'
              }`}
            >
              <span>{getParentCategoryLabel(cat, 'fr')}</span>
              <span className="font-bold">{count}</span>
            </span>
          );
        })}
      </div>

      {/* Easy Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Rechercher en réserve (nom, SKU, marque…)"
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value as 'all' | ProductCategory);
              setCurrentPage(1);
            }}
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="all">Toutes catégories ({reserveProducts.length})</option>
            {PARENT_CATEGORY_ORDER.map((cat) => (
              <option key={cat} value={cat}>
                {getParentCategoryLabel(cat, 'fr')} (
                {reserveProducts.filter((p) => p.category === cat).length})
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="default">Tri par défaut</option>
            <option value="media_desc">Plus de médias</option>
            <option value="price_asc">Prix croissant</option>
            <option value="price_desc">Prix décroissant</option>
            <option value="stock_asc">Stock croissant</option>
            <option value="name_asc">Nom (A → Z)</option>
          </select>
        </div>
        <div className="md:col-span-2">
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value={15}>15 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
          </select>
        </div>
      </div>

      {/* Multi-select Batch Action Bar */}
      {canEditCatalog && filteredReserve.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white rounded-xl px-3.5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold tabular-nums">
              {selectedIds.length} sélectionné(s)
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds(filteredReserve.map((p) => p.id))}
              className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-medium cursor-pointer"
            >
              Tout cocher ({filteredReserve.length})
            </button>
            <button
              type="button"
              onClick={handleAutoDetectFlagships}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              <span>Détecter les phares</span>
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
              >
                Effacer
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isBusy || selectedIds.length === 0}
              onClick={() => void runBatch({ isReserveCatalog: false })}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-bold cursor-pointer disabled:opacity-40"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Publier en Vitrine</span>
            </button>
            <button
              type="button"
              disabled={isBusy || selectedIds.length === 0}
              onClick={() => void runBatch({ isReserveCatalog: false, isFlagship: true })}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold cursor-pointer disabled:opacity-40"
            >
              <Star className="w-3.5 h-3.5" />
              <span>Vitrine + Phare</span>
            </button>
          </div>
        </div>
      )}

      {/* Empty State or Compact Reserve Table */}
      {filteredReserve.length === 0 ? (
        <div className="text-center py-10 px-6 border border-dashed border-slate-300 rounded-xl bg-white space-y-2">
          <CheckCircle2 className="w-7 h-7 text-emerald-500 mx-auto" />
          <p className="text-sm font-bold text-[#1E293B]">
            {reserveProducts.length === 0
              ? 'Aucun article en réserve actuellement'
              : 'Aucun article en réserve ne correspond à votre filtre'}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {reserveProducts.length === 0
              ? 'Tous vos produits sont actuellement visibles sur la boutique. Pour déplacer un article ici, utilisez l’onglet Catalogue ou appliquez la Limite Vitrine ci-dessus.'
              : 'Modifiez votre recherche ou changez de catégorie pour afficher les articles.'}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  {canEditCatalog && (
                    <th className="py-2.5 px-3 w-8">
                      <input
                        type="checkbox"
                        checked={allPageSelected}
                        onChange={toggleSelectPage}
                        aria-label="Tout sélectionner sur la page"
                        className="accent-[#059669] w-3.5 h-3.5"
                      />
                    </th>
                  )}
                  <th className="py-2.5 px-3 font-semibold">Produit &amp; SKU</th>
                  <th className="py-2.5 px-3 font-semibold">Catégorie</th>
                  <th className="py-2.5 px-3 font-semibold">Médias</th>
                  <th className="py-2.5 px-3 font-semibold">Prix TTC</th>
                  <th className="py-2.5 px-3 font-semibold">Stock réserve</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paginatedRows.map((product) => {
                  const edLabel = getEditorialCategoryLabel(
                    resolveProductEditorialCategory(product),
                    'fr'
                  );
                  const isChecked = selectedSet.has(product.id);
                  return (
                    <tr
                      key={product.id}
                      className={`hover:bg-slate-50/70 ${isChecked ? 'bg-emerald-50/40' : ''}`}
                    >
                      {canEditCatalog && (
                        <td className="py-2 px-3">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectOne(product.id)}
                            aria-label={`Sélectionner ${product.name.fr}`}
                            className="accent-[#059669] w-3.5 h-3.5"
                          />
                        </td>
                      )}
                      <td className="py-2 px-3 min-w-[220px]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                            <ProductImage
                              src={product.image}
                              alt={product.name.fr}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#1E293B] truncate max-w-[260px]">
                              {product.name.fr}
                            </p>
                            <p className="font-mono text-[10px] text-slate-500">
                              {product.sku}
                              {product.brand ? ` · ${product.brand}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <div className="font-semibold text-slate-800 text-[11px]">
                          {getParentCategoryLabel(product.category, 'fr')}
                        </div>
                        <div className="text-[10px] text-slate-500">{edLabel}</div>
                      </td>
                      <td className="py-2 px-3 tabular-nums text-slate-600 font-semibold">
                        {countProductMedia(product)}
                      </td>
                      <td className="py-2 px-3 font-mono font-semibold tabular-nums whitespace-nowrap text-slate-900">
                        {product.priceEur.toLocaleString('fr-FR')} €
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded font-semibold ${
                            (product.reserveStockCount ?? 0) > 0
                              ? 'bg-slate-100 text-slate-800'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {product.reserveStockCount ?? 0} u.
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        {canEditCatalog ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onToggleReserve(product, false)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Publier</span>
                            </button>
                            <button
                              type="button"
                              title={
                                product.isFlagship
                                  ? 'Retirer des produits phares'
                                  : 'Marquer comme produit phare'
                              }
                              onClick={() =>
                                onToggleFlagship(product, !product.isFlagship)
                              }
                              className={`p-1.5 rounded-lg border cursor-pointer ${
                                product.isFlagship
                                  ? 'bg-amber-50 border-amber-300 text-amber-600'
                                  : 'bg-white border-slate-200 text-slate-400 hover:text-amber-500'
                              }`}
                            >
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  product.isFlagship ? 'fill-amber-400' : ''
                                }`}
                              />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] font-semibold text-slate-400">
                            Lecture seule
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
              <span>
                Page <strong>{safePage}</strong> / {totalPages} ({filteredReserve.length} articles)
              </span>
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Préc.</span>
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                >
                  <span>Suiv.</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
