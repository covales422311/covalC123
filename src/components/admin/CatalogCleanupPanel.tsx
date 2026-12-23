import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Eraser,
  ImageOff,
  ImagePlus,
  Loader2,
  RefreshCw,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ExpeditionMode,
  Product,
  ProductCategory,
} from '../../types/store';
import { formatPrice } from '../../utils/currency';
import { safeParseJson } from '../../services/localAdminFallback';
import { emitStoreRefresh } from '../../services/storeRepository';
import {
  PARENT_CATEGORY_ORDER,
  getEditorialCategoryLabel,
  getParentCategoryLabel,
  resolveProductEditorialCategory,
} from '../../data/taxonomy';
import { ProductImage } from '../ProductImage';

interface CatalogCleanupPanelProps {
  token: string;
  products: Product[];
  onProductsUpdated: (products: Product[]) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

type ConfirmActionState =
  | { kind: 'delete_products'; productIds: string[] }
  | {
      kind: 'delete_images';
      items: Array<{ productId: string; removeUrls: string[] }>;
      totalImages: number;
    }
  | null;

type MediaSourceFilter = 'all' | 'basemcode' | 'external';

/**
 * Matches base / AI-generated studio assets bundled under /src/assets/images/
 * or filenames bearing the generated timestamp suffix (e.g. *_1795076866358.jpg).
 */
export function isBasemcodeMediaUrl(rawUrl: string): boolean {
  const url = String(rawUrl || '').trim();
  if (!url) return false;
  if (/^\/src\/assets\/images\//i.test(url)) return true;
  if (/\/[a-z0-9_]+_\d{10,}\.(?:jpe?g|png|webp)(?:\?|$)/i.test(url)) return true;
  return false;
}

function getProductUniquePhotos(product: Product): Array<{ url: string; isMain: boolean }> {
  const allPhotos: Array<{ url: string; isMain: boolean }> = [];
  const seenUrls = new Set<string>();
  if (product.image && product.image.trim()) {
    seenUrls.add(product.image.trim());
    allPhotos.push({ url: product.image.trim(), isMain: true });
  }
  for (const gUrl of product.gallery || []) {
    const trimmed = String(gUrl || '').trim();
    if (!trimmed || seenUrls.has(trimmed)) continue;
    seenUrls.add(trimmed);
    allPhotos.push({ url: trimmed, isMain: false });
  }
  return allPhotos;
}

export function CatalogCleanupPanel({
  token,
  products,
  onProductsUpdated,
  onNotify,
  onError,
}: CatalogCleanupPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductCategory>('all');
  const [expeditionFilter, setExpeditionFilter] = useState<'all' | ExpeditionMode>('all');
  const [mediaSourceFilter, setMediaSourceFilter] = useState<MediaSourceFilter>('all');

  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  // Map of productId -> array of image URLs selected for removal
  const [selectedImagesByProduct, setSelectedImagesByProduct] = useState<
    Record<string, string[]>
  >({});

  const [replaceTarget, setReplaceTarget] = useState<{
    productId: string;
    productName: string;
    oldUrl: string;
    isMain: boolean;
  } | null>(null);
  const [replaceUrlInput, setReplaceUrlInput] = useState('');
  const [isReplacingImage, setIsReplacingImage] = useState(false);

  const [confirmAction, setConfirmAction] = useState<ConfirmActionState>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const mediaStats = useMemo(() => {
    let total = 0;
    let basemcode = 0;
    let external = 0;
    for (const p of products) {
      for (const ph of getProductUniquePhotos(p)) {
        total += 1;
        if (isBasemcodeMediaUrl(ph.url)) basemcode += 1;
        else external += 1;
      }
    }
    return { total, basemcode, external };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all') {
        const matchesExtra =
          Array.isArray(p.extraCategories) &&
          p.extraCategories.includes(categoryFilter);
        if (p.category !== categoryFilter && !matchesExtra) return false;
      }
      const mode: ExpeditionMode =
        p.modeExpedition === 'dropshipping' || p.isDropship
          ? 'dropshipping'
          : 'stock_propre';
      if (expeditionFilter !== 'all' && mode !== expeditionFilter) {
        return false;
      }
      if (mediaSourceFilter !== 'all') {
        const photos = getProductUniquePhotos(p);
        const hasMatch = photos.some((ph) =>
          mediaSourceFilter === 'basemcode'
            ? isBasemcodeMediaUrl(ph.url)
            : !isBasemcodeMediaUrl(ph.url)
        );
        if (!hasMatch) return false;
      }
      if (!q) return true;
      const hay = `${p.name.fr} ${p.name.en} ${p.sku} ${p.brand || ''} ${
        p.subCategory || ''
      }`.toLowerCase();
      return hay.includes(q);
    });
  }, [products, searchQuery, categoryFilter, expeditionFilter, mediaSourceFilter]);

  const selectAllBasemcodeImages = () => {
    const next: Record<string, string[]> = { ...selectedImagesByProduct };
    let count = 0;
    for (const p of filteredProducts) {
      const bmUrls = getProductUniquePhotos(p)
        .filter((ph) => isBasemcodeMediaUrl(ph.url))
        .map((ph) => ph.url);
      if (bmUrls.length > 0) {
        const merged = Array.from(new Set([...(next[p.id] || []), ...bmUrls]));
        next[p.id] = merged;
        count += bmUrls.length;
      }
    }
    setSelectedImagesByProduct(next);
    if (count > 0) {
      onNotify(`${count} média(s) « basemcode » sélectionné(s) pour suppression ou remplacement.`);
    }
  };

  const handleReplaceImageSubmit = async () => {
    if (!replaceTarget) return;
    const trimmedNewUrl = replaceUrlInput.trim();
    if (
      !trimmedNewUrl ||
      !(
        /^https?:\/\//i.test(trimmedNewUrl) ||
        trimmedNewUrl.startsWith('/')
      )
    ) {
      onError('Saisissez une URL valide commençant par https://, http:// ou /.');
      return;
    }
    const product = products.find((p) => p.id === replaceTarget.productId);
    if (!product) return;
    setIsReplacingImage(true);
    try {
      const updatedImage =
        product.image === replaceTarget.oldUrl || replaceTarget.isMain
          ? trimmedNewUrl
          : product.image;
      const updatedGallery = (product.gallery || []).map((g) =>
        g.trim() === replaceTarget.oldUrl ? trimmedNewUrl : g
      );
      if (updatedGallery.length === 0) updatedGallery.push(updatedImage);
      const res = await fetch(
        `/api/admin/products/${encodeURIComponent(product.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            image: updatedImage,
            gallery: updatedGallery,
          }),
        }
      );
      const parsed = await safeParseJson<{
        products?: Product[];
        error?: string;
      }>(res);
      if (!parsed.ok || !parsed.data?.products) {
        throw new Error(
          parsed.error || "Impossible de remplacer l'image produit."
        );
      }
      onProductsUpdated(parsed.data.products);
      emitStoreRefresh('cleanup', parsed.data.products);
      onNotify(`Image remplacée sur « ${replaceTarget.productName} ».`);
      setReplaceTarget(null);
      setReplaceUrlInput('');
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Erreur lors du remplacement de la photo.'
      );
    } finally {
      setIsReplacingImage(false);
    }
  };

  const allFilteredSelected =
    filteredProducts.length > 0 &&
    filteredProducts.every((p) => selectedProductIds.includes(p.id));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredProducts.map((p) => p.id));
      setSelectedProductIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const merged = new Set([
        ...selectedProductIds,
        ...filteredProducts.map((p) => p.id),
      ]);
      setSelectedProductIds(Array.from(merged));
    }
  };

  const toggleProductSelection = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleImageSelection = (productId: string, url: string) => {
    setSelectedImagesByProduct((prev) => {
      const curr = prev[productId] || [];
      const next = curr.includes(url)
        ? curr.filter((u) => u !== url)
        : [...curr, url];
      if (next.length === 0) {
        const clone = { ...prev };
        delete clone[productId];
        return clone;
      }
      return { ...prev, [productId]: next };
    });
  };

  const selectedImagesEntries = useMemo(() => {
    const items: Array<{ productId: string; removeUrls: string[] }> = [];
    let totalImages = 0;
    for (const [productId, removeUrls] of Object.entries(
      selectedImagesByProduct
    )) {
      if (removeUrls.length > 0) {
        items.push({ productId, removeUrls });
        totalImages += removeUrls.length;
      }
    }
    return { items, totalImages };
  }, [selectedImagesByProduct]);

  const handleRefreshFromSupabase = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/admin/products/refresh-supabase', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const parsed = await safeParseJson<{
        refreshed?: boolean;
        products?: Product[];
        error?: string;
      }>(res);
      if (!parsed.ok || !parsed.data?.products) {
        throw new Error(
          parsed.error || 'Impossible de rafraîchir depuis Supabase.'
        );
      }
      onProductsUpdated(parsed.data.products);
      onNotify(
        parsed.data.refreshed
          ? `${parsed.data.products.length} produits synchronisés depuis Supabase.`
          : 'Catalogue local actualisé.'
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Erreur lors du rafraîchissement Supabase.'
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleExecuteConfirmed = async () => {
    if (!confirmAction) return;
    setIsExecuting(true);
    try {
      if (confirmAction.kind === 'delete_products') {
        const res = await fetch('/api/admin/products/bulk-delete', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ productIds: confirmAction.productIds }),
        });
        const parsed = await safeParseJson<{
          deletedCount?: number;
          products?: Product[];
          error?: string;
        }>(res);
        if (!parsed.ok || !parsed.data?.products) {
          throw new Error(
            parsed.error || 'Échec de la suppression groupée des produits.'
          );
        }
        onProductsUpdated(parsed.data.products);
        emitStoreRefresh('cleanup', parsed.data.products);
        setSelectedProductIds([]);
        setSelectedImagesByProduct((prev) => {
          const next = { ...prev };
          for (const id of confirmAction.productIds) delete next[id];
          return next;
        });
        onNotify(
          `${parsed.data.deletedCount ?? confirmAction.productIds.length} produit(s) supprimé(s) définitivement.`
        );
      } else if (confirmAction.kind === 'delete_images') {
        const res = await fetch('/api/admin/products/cleanup-images', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ items: confirmAction.items }),
        });
        const parsed = await safeParseJson<{
          removedImagesCount?: number;
          updatedProductsCount?: number;
          products?: Product[];
          error?: string;
        }>(res);
        if (!parsed.ok || !parsed.data?.products) {
          throw new Error(
            parsed.error || 'Échec de la suppression sélective des images.'
          );
        }
        onProductsUpdated(parsed.data.products);
        emitStoreRefresh('cleanup', parsed.data.products);
        setSelectedImagesByProduct({});
        onNotify(
          `${parsed.data.removedImagesCount ?? confirmAction.totalImages} photo(s) retirée(s) sur ${parsed.data.updatedProductsCount ?? confirmAction.items.length} fiche(s) produit.`
        );
      }
      setConfirmAction(null);
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Erreur lors du nettoyage dans Supabase.'
      );
    } finally {
      setIsExecuting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-[#1E293B] flex items-center gap-2">
            <Eraser className="w-5 h-5 text-red-600" />
            <span>Nettoyage Catalogue &amp; Médias Supabase</span>
          </h2>
          <p className="text-xs text-slate-600 max-w-2xl">
            Cochez des produits complets pour les supprimer définitivement de
            Supabase, ou cochez individuellement des miniatures floues /
            doublons pour les retirer sans effacer la fiche produit.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefreshFromSupabase}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
          />
          <span>Rafraîchir depuis Supabase</span>
        </button>
      </div>

      {/* Filters & Bulk Action Toolbar */}
      <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher par nom, SKU ou marque..."
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm bg-white"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as 'all' | ProductCategory)
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm bg-white"
            >
              <option value="all">Toutes les catégories ({products.length})</option>
              {PARENT_CATEGORY_ORDER.map((cat) => (
                <option key={cat} value={cat}>
                  {getParentCategoryLabel(cat, 'fr')}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={expeditionFilter}
              onChange={(e) =>
                setExpeditionFilter(e.target.value as 'all' | ExpeditionMode)
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm bg-white"
            >
              <option value="all">Tous modes d’expédition</option>
              <option value="stock_propre">Stock propre (atelier)</option>
              <option value="dropshipping">Dropshipping fabricant</option>
            </select>
          </div>
        </div>
        {/* Media Origin Filter Pills (including basemcode) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Catégorie média :
            </span>
            <button
              type="button"
              onClick={() => setMediaSourceFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                mediaSourceFilter === 'all'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              Tous médias ({mediaStats.total})
            </button>
            <button
              type="button"
              onClick={() => setMediaSourceFilter('basemcode')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                mediaSourceFilter === 'basemcode'
                  ? 'bg-purple-700 text-white border-purple-700'
                  : 'bg-purple-50 text-purple-900 border-purple-300 hover:bg-purple-100'
              }`}
            >
              basemcode ({mediaStats.basemcode})
            </button>
            <button
              type="button"
              onClick={() => setMediaSourceFilter('external')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                mediaSourceFilter === 'external'
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              Médias externes / cloud ({mediaStats.external})
            </button>
          </div>

          {mediaStats.basemcode > 0 && (
            <button
              type="button"
              onClick={selectAllBasemcodeImages}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-900 border border-purple-300 text-xs font-bold cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Sélectionner tous les « basemcode » affichés</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAllFiltered}
              disabled={filteredProducts.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer disabled:opacity-50"
            >
              {allFilteredSelected ? (
                <CheckSquare className="w-3.5 h-3.5 text-[#059669]" />
              ) : (
                <Square className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>
                {allFilteredSelected
                  ? 'Tout désélectionner'
                  : `Tout sélectionner (${filteredProducts.length})`}
              </span>
            </button>

            <span className="text-xs text-slate-600 tabular-nums">
              {filteredProducts.length} article(s) affiché(s) ·{' '}
              <strong>{selectedProductIds.length}</strong> produit(s) coché(s) ·{' '}
              <strong>{selectedImagesEntries.totalImages}</strong> photo(s)
              cochée(s)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={selectedImagesEntries.totalImages === 0 || isExecuting}
              onClick={() =>
                setConfirmAction({
                  kind: 'delete_images',
                  items: selectedImagesEntries.items,
                  totalImages: selectedImagesEntries.totalImages,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-45 text-xs font-bold text-amber-900 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              <ImageOff className="w-3.5 h-3.5" />
              <span>
                Supprimer les images sélectionnées ({selectedImagesEntries.totalImages})
              </span>
            </button>

            <button
              type="button"
              disabled={selectedProductIds.length === 0 || isExecuting}
              onClick={() =>
                setConfirmAction({
                  kind: 'delete_products',
                  productIds: selectedProductIds,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white text-xs font-bold cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                Supprimer les produits sélectionnés ({selectedProductIds.length})
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Product & Images Grid/Table */}
      {filteredProducts.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-slate-300 rounded-xl bg-slate-50 space-y-2">
          <p className="text-sm font-semibold text-slate-700">
            Aucun produit ne correspond aux filtres sélectionnés.
          </p>
          <p className="text-xs text-slate-500">
            Modifiez votre recherche ou réinitialisez les filtres de catégorie.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredProducts.map((product) => {
            const isProductChecked = selectedProductIds.includes(product.id);
            const mode: ExpeditionMode =
              product.modeExpedition === 'dropshipping' || product.isDropship
                ? 'dropshipping'
                : 'stock_propre';
            const checkedImages = selectedImagesByProduct[product.id] || [];

            // Collect deduplicated non-empty photos (main + gallery), filtered by media source category
            const allUnique = getProductUniquePhotos(product);
            const allPhotos =
              mediaSourceFilter === 'all'
                ? allUnique
                : allUnique.filter((ph) =>
                    mediaSourceFilter === 'basemcode'
                      ? isBasemcodeMediaUrl(ph.url)
                      : !isBasemcodeMediaUrl(ph.url)
                  );

            return (
              <div
                key={product.id}
                className={`border rounded-xl p-4 transition-colors ${
                  isProductChecked
                    ? 'border-red-300 bg-red-50/35'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                  <label className="flex items-start gap-3 cursor-pointer min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={isProductChecked}
                      onChange={() => toggleProductSelection(product.id)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500 cursor-pointer shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#1E293B] break-words">
                        {product.name.fr}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5 tabular-nums">
                        <span className="font-mono">{product.sku}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {getEditorialCategoryLabel(
                            resolveProductEditorialCategory(product),
                            'fr'
                          )}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {mode === 'dropshipping'
                            ? 'Dropshipping'
                            : 'Stock propre'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{allPhotos.length} photo(s)</span>
                      </div>
                    </div>
                  </label>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-bold text-[#003314] tabular-nums">
                      {formatPrice(product.priceEur, 'EUR', 'fr')}
                    </span>
                  </div>
                </div>

                {/* Product Photos Strip with Individual Selection Checkboxes */}
                <div className="pt-3">
                  {allPhotos.length === 0 ? (
                    <div className="text-xs text-slate-400 italic">
                      Aucune image associée à cette fiche produit.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
                      {allPhotos.map((photo, photoIdx) => {
                        const isImgChecked = checkedImages.includes(photo.url);
                        const isBasemcode = isBasemcodeMediaUrl(photo.url);
                        return (
                          <div
                            key={`${product.id}-img-${photoIdx}-${photo.url}`}
                            onClick={() =>
                              toggleImageSelection(product.id, photo.url)
                            }
                            className={`group relative rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                              isImgChecked
                                ? 'border-amber-500 ring-2 ring-amber-400/40'
                                : isBasemcode
                                  ? 'border-purple-300 hover:border-purple-500'
                                  : 'border-slate-200 hover:border-slate-400'
                            }`}
                          >
                            <div className="aspect-[4/3] bg-slate-100 relative">
                              <ProductImage
                                src={photo.url}
                                alt={`${product.name.fr} photo ${photoIdx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              {isBasemcode && (
                                <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-purple-700/90 text-white text-[9px] font-bold tracking-wide shadow-sm">
                                  basemcode
                                </span>
                              )}
                            </div>

                            <label
                              onClick={(e) => e.stopPropagation()}
                              className="absolute top-1.5 right-1.5 bg-white/95 rounded p-0.5 shadow-sm border border-slate-300 flex items-center justify-center cursor-pointer"
                              title="Sélectionner cette image pour suppression"
                            >
                              <input
                                type="checkbox"
                                checked={isImgChecked}
                                onChange={() =>
                                  toggleImageSelection(product.id, photo.url)
                                }
                                className="h-3.5 w-3.5 rounded border-slate-400 text-amber-600 cursor-pointer"
                              />
                            </label>

                            <div className="px-1.5 py-1 bg-white border-t border-slate-100 flex items-center justify-between gap-1 text-[10px]">
                              <span className="font-semibold text-slate-600 truncate">
                                {photo.isMain ? 'Principale' : `Galerie #${photoIdx}`}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReplaceTarget({
                                    productId: product.id,
                                    productName: product.name.fr,
                                    oldUrl: photo.url,
                                    isMain: photo.isMain,
                                  });
                                  setReplaceUrlInput('');
                                }}
                                title="Remplacer cette image par une nouvelle URL"
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-emerald-900 font-semibold shrink-0 cursor-pointer"
                              >
                                <ImagePlus className="w-2.5 h-2.5" />
                                <span>Rempl.</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal (No window.confirm) */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cleanup-confirm-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 text-red-600">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3
                  id="cleanup-confirm-title"
                  className="text-base font-bold text-slate-900"
                >
                  {confirmAction.kind === 'delete_products'
                    ? 'Confirmer la suppression définitive'
                    : 'Confirmer la suppression des photos'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={isExecuting}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmAction.kind === 'delete_products' ? (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Vous êtes sur le point de supprimer définitivement{' '}
                <strong>{confirmAction.productIds.length} produit(s)</strong> de
                votre table <span className="font-mono">products</span> dans
                Supabase. Cette action est irréversible.
              </p>
            ) : (
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Vous allez retirer{' '}
                <strong>{confirmAction.totalImages} photo(s)</strong> sur{' '}
                <strong>{confirmAction.items.length} fiche(s) produit</strong>.
                Si la photo principale est retirée, la photo suivante de la
                galerie deviendra automatiquement la photo principale.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                disabled={isExecuting}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleExecuteConfirmed}
                disabled={isExecuting}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-bold cursor-pointer disabled:opacity-60 ${
                  confirmAction.kind === 'delete_products'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                {isExecuting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>
                  {confirmAction.kind === 'delete_products'
                    ? 'Supprimer définitivement'
                    : 'Retirer les photos'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Replace Image Modal */}
      {replaceTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="replace-image-title"
          onClick={() => !isReplacingImage && setReplaceTarget(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-[#059669]">
                <ImagePlus className="w-5 h-5 shrink-0" />
                <h3
                  id="replace-image-title"
                  className="text-base font-bold text-slate-900"
                >
                  Remplacer l’image
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReplaceTarget(null)}
                disabled={isReplacingImage}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Fiche : <strong>{replaceTarget.productName}</strong>{' '}
              {isBasemcodeMediaUrl(replaceTarget.oldUrl) && (
                <span className="ml-1 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[10px] font-bold">
                  basemcode
                </span>
              )}
            </p>

            <div className="space-y-1.5">
              <label
                htmlFor="replace-image-url-input"
                className="block text-xs font-semibold text-slate-700"
              >
                Nouvelle URL d’image (Cloudinary ou HTTPS)
              </label>
              <input
                id="replace-image-url-input"
                type="url"
                value={replaceUrlInput}
                onChange={(e) => setReplaceUrlInput(e.target.value)}
                placeholder="https://res.cloudinary.com/.../image.jpg"
                className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setReplaceTarget(null)}
                disabled={isReplacingImage}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void handleReplaceImageSubmit()}
                disabled={isReplacingImage || !replaceUrlInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {isReplacingImage && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Remplacer</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
