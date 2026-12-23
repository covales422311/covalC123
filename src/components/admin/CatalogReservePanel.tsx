import { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Eye,
  Package,
  Search,
  Star,
} from 'lucide-react';
import type { Product, ProductCategory } from '../../types/store';
import {
  PARENT_CATEGORY_ORDER,
  getEditorialCategoryLabel,
  getParentCategoryLabel,
  resolveProductEditorialCategory,
} from '../../data/taxonomy';
import { ProductImage } from '../ProductImage';

interface CatalogReservePanelProps {
  products: Product[];
  canEditCatalog: boolean;
  onToggleReserve: (product: Product, nextReserve: boolean) => void;
  onToggleFlagship: (product: Product, nextFlagship: boolean) => void;
  onSwitchToMainCatalog: () => void;
}

export function CatalogReservePanel({
  products,
  canEditCatalog,
  onToggleReserve,
  onToggleFlagship,
  onSwitchToMainCatalog,
}: CatalogReservePanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [sortBy, setSortBy] = useState<'default' | 'price_asc' | 'price_desc' | 'stock_asc' | 'name_asc'>('default');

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
    } else if (sortBy === 'name_asc') {
      list = [...list].sort((a, b) => a.name.fr.localeCompare(b.name.fr, 'fr'));
    }
    return list;
  }, [reserveProducts, searchQuery, categoryFilter, sortBy]);

  return (
    <div className="space-y-5">
      {/* Summary Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 flex items-center justify-center shrink-0">
            <Archive className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#1E293B]">
              Articles en réserve ({reserveProducts.length})
            </h3>
            <p className="text-xs text-slate-600">
              Produits conservés hors vitrine publique. Republiez n&apos;importe quel article
              en 1 clic pour renforcer une catégorie ou renouveler la sélection.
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

      {/* Category Coverage Health */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="font-semibold text-slate-500 mr-1">
          Couverture vitrine :
        </span>
        {PARENT_CATEGORY_ORDER.map((cat) => {
          const count = visibleCountByCat[cat] || 0;
          const ok = count >= 4;
          return (
            <span
              key={cat}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold border tabular-nums ${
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
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher en réserve (nom, SKU, marque…)"
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={categoryFilter}
            onChange={(e) =>
              setCategoryFilter(e.target.value as 'all' | ProductCategory)
            }
            className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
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
        <div className="md:col-span-3">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="default">Tri par défaut</option>
            <option value="price_asc">Prix croissant</option>
            <option value="price_desc">Prix décroissant</option>
            <option value="stock_asc">Stock réserve croissant</option>
            <option value="name_asc">Nom (A → Z)</option>
          </select>
        </div>
      </div>

      {/* Empty State or Reserve Table */}
      {filteredReserve.length === 0 ? (
        <div className="text-center py-12 px-6 border border-dashed border-slate-300 rounded-xl bg-white space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
          <p className="text-sm font-bold text-[#1E293B]">
            {reserveProducts.length === 0
              ? 'Aucun article en réserve actuellement'
              : 'Aucun article en réserve ne correspond à votre filtre'}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {reserveProducts.length === 0
              ? 'Tous vos produits sont actuellement visibles sur la boutique. Pour déplacer un article ici, utilisez le bouton « Réserve » depuis l’onglet Catalogue.'
              : 'Modifiez votre recherche ou changez de catégorie pour afficher les articles.'}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-3.5 font-semibold">Produit &amp; SKU</th>
                <th className="py-3 px-3.5 font-semibold">Catégorie</th>
                <th className="py-3 px-3.5 font-semibold">Prix TTC</th>
                <th className="py-3 px-3.5 font-semibold">Stock réserve</th>
                <th className="py-3 px-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredReserve.map((product) => {
                const edLabel = getEditorialCategoryLabel(
                  resolveProductEditorialCategory(product),
                  'fr'
                );
                return (
                  <tr key={product.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-3.5 min-w-[230px]">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                          <ProductImage
                            src={product.image}
                            alt={product.name.fr}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#1E293B] truncate max-w-[280px]">
                            {product.name.fr}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {product.sku}
                            {product.brand ? ` · ${product.brand}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">
                        {getParentCategoryLabel(product.category, 'fr')}
                      </div>
                      <div className="text-[11px] text-slate-500">{edLabel}</div>
                    </td>
                    <td className="py-3 px-3.5 font-mono font-semibold tabular-nums whitespace-nowrap text-slate-900">
                      {product.priceEur.toLocaleString('fr-FR')} €
                    </td>
                    <td className="py-3 px-3.5 font-mono tabular-nums whitespace-nowrap">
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
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      {canEditCatalog ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleReserve(product, false)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Publier en vitrine</span>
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
      )}
    </div>
  );
}
