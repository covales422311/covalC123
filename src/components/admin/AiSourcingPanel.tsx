import { useEffect, useState } from 'react';
import {
  Sparkles,
  Globe,
  TrendingUp,
  Plus,
  ExternalLink,
  Loader2,
  CheckCircle2,
  Building2,
  Mail,
  ChevronDown,
  ChevronUp,
  Images,
  Flame,
  Search,
  PlugZap,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type { Product } from '../../types/store';
import {
  getParentCategoryLabel,
  resolveEditorialCategoryFromAlias,
} from '../../data/taxonomy';
import { emitStoreRefresh } from '../../services/storeRepository';
import { migrateProductMediaToCloud } from '../../services/mediaUploadService';
import { AiProviderSelector } from './AiProviderSelector';
import {
  buildAlgorithmicMockCategory,
  buildAlgorithmicMockOpportunities,
  DEFAULT_CONNECTOR_CONFIG,
  fetchWithTimeout,
  parseSafeJsonResponse,
  type MarketOpportunityItem,
  type SourcingCacheState,
  type SourcingConnectorConfig,
  type SourcingModelSuggestion,
  type SourcingVehicleCategory,
} from '../../services/sourcingProvider';

interface AiSourcingPanelProps {
  adminToken: string;
  companyName: string;
  existingProducts: Product[];
  onProductImported: (products: Product[]) => void;
  onNotify: (message: string) => void;
  onError: (message: string) => void;
}

const CATEGORY_TAB_ORDER: SourcingVehicleCategory[] = [
  'ebikes',
  'electric_scooters',
  'scooters',
  'quadricycles',
  'evolutive',
];

const CATEGORY_TABS: Array<{
  id: SourcingVehicleCategory;
  label: string;
  shortLabel: string;
}> = CATEGORY_TAB_ORDER.map((id) => {
  const label = getParentCategoryLabel(id, 'fr');
  return { id, label, shortLabel: label };
});

function createInstantFallbackCache(): SourcingCacheState {
  const now = new Date().toISOString();
  const opp = buildAlgorithmicMockOpportunities();
  return {
    byCategory: {
      quadricycles: buildAlgorithmicMockCategory('quadricycles'),
      ebikes: buildAlgorithmicMockCategory('ebikes'),
      electric_scooters: buildAlgorithmicMockCategory('electric_scooters'),
      scooters: buildAlgorithmicMockCategory('scooters'),
      evolutive: buildAlgorithmicMockCategory('evolutive'),
    },
    categoryUpdatedAt: {
      quadricycles: now,
      ebikes: now,
      electric_scooters: now,
      scooters: now,
      evolutive: now,
    },
    opportunities: opp.opportunities,
    opportunitySources: opp.sources,
    opportunitiesUpdatedAt: now,
    connectorConfig: { ...DEFAULT_CONNECTOR_CONFIG },
  };
}

export function AiSourcingPanel({
  adminToken,
  companyName,
  existingProducts,
  onProductImported,
  onNotify,
  onError,
}: AiSourcingPanelProps) {
  const [subMode, setSubMode] = useState<'range' | 'opportunities'>('range');
  const [selectedCategory, setSelectedCategory] =
    useState<SourcingVehicleCategory>('quadricycles');
  const [cache, setCache] = useState<SourcingCacheState>(() =>
    createInstantFallbackCache()
  );
  const [connectorConfig, setConnectorConfig] =
    useState<SourcingConnectorConfig>({ ...DEFAULT_CONNECTOR_CONFIG });
  const [connectorPanelOpen, setConnectorPanelOpen] = useState(false);
  const [savingConnector, setSavingConnector] = useState(false);

  const [loadingCache, setLoadingCache] = useState(false);
  const [analyzingCategory, setAnalyzingCategory] = useState<string | null>(null);
  const [scanningOpportunities, setScanningOpportunities] = useState(false);
  const [focusPrompt, setFocusPrompt] = useState('');
  const [importingId, setImportingId] = useState<string | null>(null);
  const [importedIds, setImportedIds] = useState<Record<string, boolean>>({});
  const [expandedSpecs, setExpandedSpecs] = useState<Record<string, boolean>>({});
  const [activePhotoIndex, setActivePhotoIndex] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!adminToken || adminToken === 'local-admin-session') return;
    let active = true;
    setLoadingCache(true);
    fetchWithTimeout(
      '/api/admin/sourcing/cache',
      { headers: { Authorization: `Bearer ${adminToken}` } },
      6000
    )
      .then((res) => parseSafeJsonResponse<SourcingCacheState>(res))
      .then((parsed) => {
        if (!active || !parsed.ok || !parsed.data) return;
        const fallback = createInstantFallbackCache();
        setCache({
          ...fallback,
          ...parsed.data,
          byCategory: {
            ...fallback.byCategory,
            ...(parsed.data.byCategory || {}),
          },
          opportunities:
            parsed.data.opportunities && parsed.data.opportunities.length > 0
              ? parsed.data.opportunities
              : fallback.opportunities,
        });
        if (parsed.data.connectorConfig) {
          setConnectorConfig(parsed.data.connectorConfig);
        }
      })
      .catch(() => {
        // Keep instant local algorithmic cache on offline/local mode
      })
      .finally(() => {
        if (active) setLoadingCache(false);
      });
    return () => {
      active = false;
    };
  }, [adminToken]);

  const handleSaveConnectorConfig = async () => {
    setSavingConnector(true);
    try {
      if (!adminToken || adminToken === 'local-admin-session') {
        onNotify(
          `Structure connecteur mise à jour (${connectorConfig.mode === 'algorithmic_mock' ? 'Mode Algorithmique Local' : 'Connecteur API Externe'}).`
        );
        return;
      }
      const res = await fetchWithTimeout(
        '/api/admin/sourcing/connector',
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify(connectorConfig),
        },
        8000
      );
      const parsed = await parseSafeJsonResponse<{
        connectorConfig?: SourcingConnectorConfig;
        cache?: SourcingCacheState;
        error?: string;
      }>(res);
      if (!parsed.ok) {
        onError(
          parsed.rawError ||
            'Impossible de sauvegarder la configuration du connecteur.'
        );
        return;
      }
      if (parsed.data?.connectorConfig) {
        setConnectorConfig(parsed.data.connectorConfig);
      }
      onNotify('Configuration du connecteur Sourcing enregistrée.');
    } catch {
      onError('Délai dépassé lors de la sauvegarde du connecteur.');
    } finally {
      setSavingConnector(false);
    }
  };

  const handleAnalyzeCategory = async (category: SourcingVehicleCategory | 'all') => {
    setAnalyzingCategory(category);
    const targets: SourcingVehicleCategory[] =
      category === 'all'
        ? ['quadricycles', 'ebikes', 'electric_scooters', 'scooters', 'evolutive']
        : [category];

    // Mode local sans session serveur : calcul instantané hors-ligne
    if (!adminToken || adminToken === 'local-admin-session') {
      const now = new Date().toISOString();
      const nextByCat = { ...cache.byCategory };
      const nextDates = { ...cache.categoryUpdatedAt };
      for (const cat of targets) {
        nextByCat[cat] = buildAlgorithmicMockCategory(cat);
        nextDates[cat] = now;
      }
      setCache((prev) => ({
        ...prev,
        byCategory: nextByCat,
        categoryUpdatedAt: nextDates,
      }));
      setAnalyzingCategory(null);
      onNotify(
        category === 'all'
          ? 'Aperçu local prêt : modèles générés sur les 5 catégories.'
          : 'Aperçu local prêt : 2 modèles de référence générés avec fiche technique.'
      );
      return;
    }

    // Appel serveur : routeur IA gratuit multi-fournisseurs (OpenRouter / Groq / Gemini) ou connecteur externe, avec repli automatique
    try {
      let latestCache = cache;
      for (const cat of targets) {
        const res = await fetchWithTimeout(
          '/api/admin/sourcing/analyze-category',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({
              category: cat,
              connectorOverride: connectorConfig,
            }),
          },
          connectorConfig.timeoutMs
        );
        const parsed = await parseSafeJsonResponse<{
          cache?: SourcingCacheState;
          error?: string;
        }>(res);
        if (!parsed.ok || !parsed.data?.cache) {
          if (connectorConfig.mode === 'external_api') {
            onError(
              parsed.rawError ||
                `Le connecteur externe n’a pas répondu pour ${cat}.`
            );
            return;
          }
          // Repli déterministe transparent si l'API est indisponible
          const now = new Date().toISOString();
          latestCache = {
            ...latestCache,
            byCategory: {
              ...latestCache.byCategory,
              [cat]: buildAlgorithmicMockCategory(cat),
            },
            categoryUpdatedAt: {
              ...latestCache.categoryUpdatedAt,
              [cat]: now,
            },
          };
          continue;
        }
        latestCache = parsed.data.cache;
      }
      setCache(latestCache);
      onNotify(
        connectorConfig.mode === 'external_api'
          ? category === 'all'
            ? 'Analyse connecteur externe terminée sur les 5 catégories.'
            : 'Analyse connecteur externe terminée avec succès.'
          : category === 'all'
          ? 'Analyse IA Sourcing terminée sur les 5 catégories (avec repli sécurisé si nécessaire).'
          : 'Analyse IA Sourcing terminée et mise en cache.'
      );
      return;
    } catch (err) {
      if (connectorConfig.mode === 'external_api') {
        const msg =
          err instanceof DOMException && err.name === 'AbortError'
            ? `Requête interrompue par le délai maximal (${Math.round(connectorConfig.timeoutMs / 1000)}s).`
            : 'Connexion au connecteur API externe impossible.';
        onError(msg);
        return;
      }
      const now = new Date().toISOString();
      const nextByCat = { ...cache.byCategory };
      const nextDates = { ...cache.categoryUpdatedAt };
      for (const cat of targets) {
        nextByCat[cat] = buildAlgorithmicMockCategory(cat);
        nextDates[cat] = now;
      }
      setCache((prev) => ({
        ...prev,
        byCategory: nextByCat,
        categoryUpdatedAt: nextDates,
      }));
      onNotify('Aperçu généré localement (serveur momentanément inaccessible).');
      return;
    } finally {
      setAnalyzingCategory(null);
    }
  };

  const handleScanOpportunities = async () => {
    setScanningOpportunities(true);

    if (
      connectorConfig.mode === 'algorithmic_mock' ||
      !adminToken ||
      adminToken === 'local-admin-session'
    ) {
      const mock = buildAlgorithmicMockOpportunities(focusPrompt.trim() || undefined);
      const now = new Date().toISOString();
      setCache((prev) => ({
        ...prev,
        opportunities: mock.opportunities,
        opportunitySources: mock.sources,
        opportunitiesUpdatedAt: now,
      }));

      if (adminToken && adminToken !== 'local-admin-session') {
        void fetchWithTimeout(
          '/api/admin/sourcing/market-opportunities',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({
              focusPrompt: focusPrompt.trim() || undefined,
              connectorOverride: { mode: 'algorithmic_mock' },
            }),
          },
          6000
        ).catch(() => {});
      }

      setScanningOpportunities(false);
      onNotify(
        `Veille marché algorithmique prête (${mock.opportunities.length} exemples structurés).`
      );
      return;
    }

    try {
      const res = await fetchWithTimeout(
        '/api/admin/sourcing/market-opportunities',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            focusPrompt: focusPrompt.trim() || undefined,
            connectorOverride: connectorConfig,
          }),
        },
        connectorConfig.timeoutMs
      );
      const parsed = await parseSafeJsonResponse<{
        cache?: SourcingCacheState;
        error?: string;
      }>(res);
      if (!parsed.ok || !parsed.data?.cache) {
        onError(
          parsed.rawError ||
            'Le connecteur externe de veille marché a retourné une erreur.'
        );
        return;
      }
      setCache(parsed.data.cache);
      onNotify(
        `Veille marché externe terminée (${parsed.data.cache.opportunities.length} opportunités).`
      );
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === 'AbortError'
          ? `Timeout du connecteur externe (${Math.round(connectorConfig.timeoutMs / 1000)}s).`
          : 'Impossible de joindre le connecteur API externe.';
      onError(msg);
    } finally {
      setScanningOpportunities(false);
    }
  };

  const handleImportToStore = async (
    item: SourcingModelSuggestion | MarketOpportunityItem
  ) => {
    if (!adminToken || adminToken === 'local-admin-session') {
      onError(
        'Session serveur administrateur requise pour héberger les médias sur le cloud et enregistrer le produit dans Supabase.'
      );
      return;
    }

    setImportingId(item.id);
    const retailPrice =
      'suggestedRetailEur' in item
        ? item.suggestedRetailEur
        : item.recommendedResaleEur;
    const primaryImage = item.gallery[0];

    try {
      const migrated = await migrateProductMediaToCloud(
        {
          image: primaryImage,
          gallery: item.gallery,
        },
        adminToken
      );

      const resolvedGallery =
        migrated.gallery.length > 0 ? migrated.gallery : item.gallery;
      const resolvedPrimary = migrated.image || resolvedGallery[0] || primaryImage;

      const newProductPayload: Omit<Product, 'id'> = {
        sku: item.sku,
        category: item.category,
        subCategory:
          resolveEditorialCategoryFromAlias(
            `${item.name.fr} ${item.subtitle.fr} ${item.homologation.fr}`
          ) ||
          (item.category === 'electric_scooters'
            ? 'escooter_50'
            : item.category === 'quadricycles'
            ? 'quad_l6e'
            : item.category === 'scooters'
            ? 'kick_scooter'
            : item.category === 'ebikes'
            ? 'ebike_urban'
            : 'accessories_parts'),
        name: item.name,
        subtitle: item.subtitle,
        description: item.description,
        priceEur: retailPrice,
        weightKg: item.weightKg,
        isBulky:
          item.category === 'quadricycles' ||
          item.category === 'ebikes' ||
          item.category === 'electric_scooters',
        image: resolvedPrimary,
        gallery: resolvedGallery,
        inStock: true,
        stockCount: 5,
        reserveStockCount: 10,
        rating: 4.8,
        reviewCount: 0,
        homologation: item.homologation,
        deliveryWindow: {
          fr: 'Expédition sous 48h – 72h',
          de: 'Versand in 48–72 Std.',
          en: 'Ships in 48–72h',
        },
        warranty: {
          fr: 'Garantie constructeur 24 mois',
          de: '24 Monate Herstellergarantie',
          en: '24-month manufacturer warranty',
        },
        highlights: item.highlights,
        specs: item.specs,
        reviews: [],
        supplierContactUrl: item.supplier.contactUrl || item.supplier.contactEmail,
        colorOptions: [
          {
            id: 'primary',
            label: {
              fr: item.colorLabelFr || 'Anthracite',
              de: item.colorLabelFr || 'Anthrazit',
              en: item.colorLabelFr || 'Charcoal',
            },
            colorHex: item.colorHex || '#1E293B',
            priceDeltaEur: 0,
            inStock: true,
          },
        ],
        batteryOptions: [
          {
            id: 'standard',
            label: {
              fr: item.batteryLabelFr || 'Batterie Haute Capacité',
              de: item.batteryLabelFr || 'Hochleistungsakku',
              en: item.batteryLabelFr || 'High-Capacity Battery',
            },
            priceDeltaEur: 0,
            inStock: true,
          },
        ],
      };

      const res = await fetchWithTimeout(
        '/api/admin/products',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify(newProductPayload),
        },
        20000
      );
      const parsed = await parseSafeJsonResponse<{
        products?: Product[];
        error?: string;
      }>(res);
      if (!parsed.ok || !parsed.data?.products) {
        onError(
          parsed.data?.error ||
            parsed.rawError ||
            "Échec de l'enregistrement du produit dans Supabase."
        );
        return;
      }
      setImportedIds((prev) => ({ ...prev, [item.id]: true }));
      onProductImported(parsed.data.products);
      emitStoreRefresh('catalog_import', parsed.data.products);
      onNotify(
        `"${item.name.fr}" importé avec succès (${resolvedGallery.length} photos · ${migrated.migratedCount} hébergée(s) sur le cloud).`
      );
    } catch {
      onError("Impossible d'importer le produit dans Supabase pour le moment.");
    } finally {
      setImportingId(null);
    }
  };

  const isAlreadyInCatalog = (sku: string, id: string) =>
    Boolean(importedIds[id]) || existingProducts.some((p) => p.sku === sku);

  const currentModels = cache.byCategory[selectedCategory] || [];

  const renderCard = (
    item: SourcingModelSuggestion | MarketOpportunityItem,
    isOpportunity: boolean
  ) => {
    const wholesale =
      'wholesalePriceEur' in item
        ? item.wholesalePriceEur
        : item.avgSupplierWholesaleEur;
    const resale =
      'suggestedRetailEur' in item
        ? item.suggestedRetailEur
        : item.recommendedResaleEur;
    const marginEur =
      'estimatedMarginEur' in item
        ? item.estimatedMarginEur
        : item.profitPotentialEur;
    const marginPct =
      'estimatedMarginPercent' in item
        ? item.estimatedMarginPercent
        : item.profitPotentialPercent;

    const alreadyImported = isAlreadyInCatalog(item.sku, item.id);
    const specsOpen = Boolean(expandedSpecs[item.id]);
    const photoIdx = activePhotoIndex[item.id] ?? 0;
    const heroPhoto = item.gallery[photoIdx] || item.gallery[0];

    return (
      <article
        key={item.id}
        className="border border-slate-200 rounded-2xl bg-white overflow-hidden shadow-2xs flex flex-col"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: 7-Photo Gallery Preview */}
          <div className="lg:col-span-4 bg-slate-50 border-b lg:border-b-0 lg:border-r border-slate-200 p-4 space-y-3">
            <div className="relative aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-white">
              <img
                src={heroPhoto}
                alt={item.name.fr}
                className="w-full h-full object-cover"
              />
              <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-slate-900/85 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                <Images className="w-3 h-3 text-emerald-400" />
                <span>{item.gallery.length} visuels prêts</span>
              </span>
              {'profitabilityScore' in item && (
                <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-md bg-[#059669] text-white text-[11px] font-mono font-bold">
                  Score {item.profitabilityScore}/100
                </span>
              )}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {item.gallery.slice(0, 7).map((url, idx) => (
                <button
                  key={`${item.id}-thumb-${idx}`}
                  type="button"
                  onClick={() =>
                    setActivePhotoIndex((prev) => ({
                      ...prev,
                      [item.id]: idx,
                    }))
                  }
                  className={`aspect-square rounded-md overflow-hidden border-2 cursor-pointer transition-all ${
                    photoIdx === idx
                      ? 'border-[#059669] ring-1 ring-[#059669]'
                      : 'border-slate-200 opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={url}
                    alt={`${item.name.fr} vue ${idx + 1}`}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Right: Specs, Economics, Supplier Contact & Import Action */}
          <div className="lg:col-span-8 p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500">
                  <span className="font-bold text-slate-700">{item.sku}</span>
                  <span>·</span>
                  <span>{item.homologation.fr}</span>
                  <span>·</span>
                  <span>{item.weightKg} kg</span>
                </div>
                <h4 className="text-base sm:text-lg font-bold text-[#1E293B]">
                  {item.name.fr}
                </h4>
                <p className="text-xs text-slate-600">{item.subtitle.fr}</p>
              </div>

              <button
                type="button"
                disabled={importingId === item.id || alreadyImported}
                onClick={() => void handleImportToStore(item)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors shrink-0 ${
                  alreadyImported
                    ? 'bg-emerald-50 text-[#059669] border border-emerald-200 cursor-default'
                    : 'bg-[#059669] hover:bg-[#047857] text-white cursor-pointer'
                }`}
              >
                {importingId === item.id ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Importation...</span>
                  </>
                ) : alreadyImported ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Déjà importé</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>[ + Importer dans la boutique ]</span>
                  </>
                )}
              </button>
            </div>

            {isOpportunity && 'shortageSignal' in item && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                <Flame className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Signal rupture / demande : </span>
                  <span>{item.shortageSignal}</span>
                  {item.trendRationale && (
                    <span className="block text-[11px] text-amber-800 mt-0.5">
                      {item.trendRationale}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Pricing & Margin Economics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-500 block">
                  {isOpportunity
                    ? "Prix d'achat fournisseur moyen"
                    : "Prix d'achat usine / grossiste"}
                </span>
                <span className="text-base font-mono font-bold text-[#1E293B] tabular-nums">
                  {wholesale.toLocaleString('fr-FR')} € HT
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[11px] text-slate-500 block">
                  Prix de revente conseillé ({companyName})
                </span>
                <span className="text-base font-mono font-bold text-[#1E293B] tabular-nums">
                  {resale.toLocaleString('fr-FR')} € TTC
                </span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-[11px] text-[#065F46] block">
                  {isOpportunity
                    ? 'Potentiel de profit net'
                    : 'Marge brute estimée'}
                </span>
                <span className="text-base font-mono font-bold text-[#059669] tabular-nums">
                  +{marginEur.toLocaleString('fr-FR')} € ({marginPct} %)
                </span>
              </div>
            </div>

            {/* Key Performance Specs */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
              <div className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block">Autonomie</span>
                <span className="font-bold text-[#1E293B]">
                  {item.highlights.range.fr}
                </span>
              </div>
              <div className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block">Vitesse max</span>
                <span className="font-bold text-[#1E293B]">
                  {item.highlights.maxSpeed.fr}
                </span>
              </div>
              <div className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block">Motorisation</span>
                <span className="font-bold text-[#1E293B]">
                  {item.highlights.power.fr}
                </span>
              </div>
              <div className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block">Poids</span>
                <span className="font-bold text-[#1E293B]">
                  {item.highlights.weight.fr}
                </span>
              </div>
              <div className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block">Recharge</span>
                <span className="font-bold text-[#1E293B]">
                  {item.highlights.chargingTime.fr}
                </span>
              </div>
            </div>

            {/* Supplier Contact Card */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-bold text-[#1E293B] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#059669]" />
                  <span>
                    Fournisseur : {item.supplier.name} ({item.supplier.country})
                  </span>
                </div>
                <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-3">
                  <span>MOQ : {item.supplier.moq} unité(s)</span>
                  <span>Délai usine : {item.supplier.leadTimeDays} jours</span>
                  {item.supplier.contactEmail && (
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Mail className="w-3 h-3 text-slate-400" />
                      {item.supplier.contactEmail}
                    </span>
                  )}
                </div>
              </div>
              {item.supplier.contactUrl && (
                <a
                  href={item.supplier.contactUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[#1E293B] font-semibold text-xs"
                >
                  <span>Portail / Fiche B2B</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            {/* Expandable Tech Sheet */}
            <div className="border-t border-slate-100 pt-2">
              <button
                type="button"
                onClick={() =>
                  setExpandedSpecs((prev) => ({
                    ...prev,
                    [item.id]: !specsOpen,
                  }))
                }
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 hover:text-[#059669] cursor-pointer"
              >
                {specsOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
                <span>
                  {specsOpen
                    ? 'Masquer la fiche technique exhaustive'
                    : `Voir la fiche technique complète en français (${item.specs.length} caractéristiques)`}
                </span>
              </button>

              {specsOpen && (
                <div className="mt-3 space-y-3 text-xs">
                  <p className="text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-200">
                    {item.description.fr}
                  </p>
                  {'profitabilityRationale' in item &&
                    item.profitabilityRationale && (
                      <p className="text-[11px] font-medium text-[#065F46] bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200">
                        Calcul rentabilité algorithmique : {item.profitabilityRationale}
                      </p>
                    )}
                  {item.specs.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {item.specs.map((sp, i) => (
                        <div
                          key={`${item.id}-sp-${i}`}
                          className="flex justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200"
                        >
                          <span className="text-slate-500">{sp.label.fr}</span>
                          <span className="font-semibold text-[#1E293B] text-right">
                            {sp.value.fr}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner + External API Connector Architecture Switch */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[#1E293B] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#059669]" />
              <span>
                Module Sourcing &amp; Veille Internationale · {companyName}
              </span>
            </h2>
            <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">
              Interface modulaire anti-timeout branchée sur le routeur IA serveur
              (modèles gratuits OpenRouter, Groq, Gemini avec repli automatique)
              ou sur votre flux fournisseurs externe.
            </p>
          </div>

          <AiProviderSelector
            adminToken={adminToken}
            onNotify={onNotify}
            onError={onError}
          />

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubMode('range')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                subMode === 'range'
                  ? 'bg-[#1E293B] text-white'
                  : 'text-slate-700 hover:text-[#1E293B]'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Enrichissement Gamme (2 ex./cat.)</span>
            </button>
            <button
              type="button"
              onClick={() => setSubMode('opportunities')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                subMode === 'opportunities'
                  ? 'bg-[#059669] text-white'
                  : 'text-slate-700 hover:text-[#1E293B]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Opportunités de Marché (2 ex.)</span>
            </button>
          </div>
        </div>

        {/* External API Connector Readiness Bar */}
        <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-semibold border ${
                connectorConfig.mode === 'algorithmic_mock'
                  ? 'bg-emerald-50 text-[#065F46] border-emerald-200'
                  : 'bg-sky-50 text-sky-900 border-sky-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {connectorConfig.mode === 'algorithmic_mock'
                  ? 'Mode Aperçu Algorithmique (Sans Timeout)'
                  : 'Connecteur API Externe Actif'}
              </span>
            </span>
            <span className="text-[11px] text-slate-500">
              Adaptateur : {connectorConfig.providerLabel} · Garde-fou{' '}
              {Math.round(connectorConfig.timeoutMs / 1000)}s
            </span>
          </div>

          <button
            type="button"
            onClick={() => setConnectorPanelOpen((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#1E293B] cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              {connectorPanelOpen
                ? 'Masquer la structure connecteur API'
                : 'Configurer le connecteur API externe'}
            </span>
          </button>
        </div>

        {connectorPanelOpen && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
            <div className="flex items-center gap-2 font-bold text-[#1E293B]">
              <PlugZap className="w-4 h-4 text-[#059669]" />
              <span>
                Architecture Connecteur Externe (Google Search / API Fournisseurs B2B)
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Source d’exécution
                </label>
                <select
                  value={connectorConfig.mode}
                  onChange={(e) =>
                    setConnectorConfig((prev) => ({
                      ...prev,
                      mode: e.target.value as SourcingConnectorConfig['mode'],
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                >
                  <option value="algorithmic_mock">
                    Aperçu Algorithmique Local (2 exemples · 0 ms)
                  </option>
                  <option value="external_api">
                    Connecteur API Externe (Webhook / Google Search)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  URL Endpoint Externe (optionnel)
                </label>
                <input
                  type="url"
                  value={connectorConfig.externalEndpointUrl}
                  onChange={(e) =>
                    setConnectorConfig((prev) => ({
                      ...prev,
                      externalEndpointUrl: e.target.value,
                    }))
                  }
                  placeholder="https://api-fournisseur.exemple.com/sourcing"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Garde-fou Timeout (ms)
                </label>
                <input
                  type="number"
                  min={3000}
                  max={30000}
                  step={1000}
                  value={connectorConfig.timeoutMs}
                  onChange={(e) =>
                    setConnectorConfig((prev) => ({
                      ...prev,
                      timeoutMs: Number(e.target.value) || 12000,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-mono"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500">
                En mode Aperçu Algorithmique, aucun appel bloquant n’est lancé :
                la page s’affiche instantanément sans risque de dépassement de délai.
              </p>
              <button
                type="button"
                disabled={savingConnector}
                onClick={() => void handleSaveConnectorConfig()}
                className="px-4 py-2 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {savingConnector
                  ? 'Enregistrement...'
                  : 'Enregistrer la structure connecteur'}
              </button>
            </div>
          </div>
        )}
      </div>

      {loadingCache ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#059669]" />
          <span>Chargement de la structure Sourcing...</span>
        </div>
      ) : subMode === 'range' ? (
        <div className="space-y-5">
          {/* Category Selector & Launch Controls */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {CATEGORY_TABS.map((tab) => {
                const count = (cache.byCategory[tab.id] || []).length;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedCategory(tab.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                      selectedCategory === tab.id
                        ? 'bg-[#1E293B] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span>{tab.shortLabel}</span>
                    {count > 0 && (
                      <span className="font-mono text-[10px] opacity-80">
                        ({count})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={analyzingCategory !== null}
                onClick={() => void handleAnalyzeCategory(selectedCategory)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {analyzingCategory === selectedCategory ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>Simuler / Actualiser (2 exemples)</span>
              </button>

              <button
                type="button"
                disabled={analyzingCategory !== null}
                onClick={() => void handleAnalyzeCategory('all')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1E293B] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
              >
                {analyzingCategory === 'all' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>Tout actualiser (5 catégories)</span>
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {currentModels.map((item) => renderCard(item, false))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Market Watch Controls */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={focusPrompt}
                  onChange={(e) => setFocusPrompt(e.target.value)}
                  placeholder="Optionnel : cibler un segment (ex: Cargo utilitaire L6e, vélo pliant...)"
                  className="w-full pl-9 pr-3 py-2.5 text-xs border border-slate-300 rounded-xl bg-white"
                />
              </div>
              <button
                type="button"
                disabled={scanningOpportunities}
                onClick={() => void handleScanOpportunities()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                {scanningOpportunities ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Globe className="w-4 h-4" />
                )}
                <span>
                  {scanningOpportunities
                    ? 'Actualisation en cours...'
                    : 'Actualiser les opportunités (2 exemples)'}
                </span>
              </button>
            </div>

            {cache.opportunitiesUpdatedAt && (
              <p className="text-[11px] text-slate-500">
                Dernière mise à jour :{' '}
                {new Date(cache.opportunitiesUpdatedAt).toLocaleString('fr-FR')}
              </p>
            )}
          </div>

          <div className="space-y-4">
            {cache.opportunities.map((item) => renderCard(item, true))}

            {cache.opportunitySources.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2">
                <div className="text-xs font-bold text-[#1E293B]">
                  Documentation / Connecteur API prêt pour la veille temps réel
                </div>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                  {cache.opportunitySources.map((src, i) => (
                    <li key={`${src.uri}-${i}`}>
                      <a
                        href={src.uri}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#059669] hover:underline truncate max-w-full"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{src.title || src.uri}</span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
