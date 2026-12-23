import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  PackagePlus,
  Play,
  RefreshCw,
  Save,
  Server,
  Sparkles,
  StopCircle,
  Trash2,
  Video,
} from 'lucide-react';
import type {
  ExpeditionMode,
  Product,
  ProductCategory,
} from '../../types/store';
import { parseSafeJsonResponse } from '../../services/sourcingProvider';
import { migrateProductMediaToCloud } from '../../services/mediaUploadService';
import { MediaUploadProgress } from './MediaUploadProgress';
import { ProductImage } from '../ProductImage';
import {
  DEFAULT_CATALOG_DISPLAY_CONFIG,
  PARENT_CATEGORY_ORDER,
  getEditorialCategoryLabel,
  getParentCategoryForEditorial,
  getParentCategoryLabel,
  resolveEditorialCategoryFromAlias,
} from '../../data/taxonomy';
import { emitStoreRefresh } from '../../services/storeRepository';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { sanitizeImportedProduct } from '../../utils/catalogSanitizer';
import {
  enhanceAndFrameProductImage,
  normalizeAndDedupeGallery,
} from '../../utils/imageEnhancer';
import {
  countProductMedia,
  normalizeProductMatchKey,
} from '../../utils/catalogIntelligence';
import { useAdminTasks } from '../../context/AdminTaskContext';

interface CatalogImporterPanelProps {
  adminToken: string;
  companyName: string;
  existingProducts: Product[];
  catalogDisplay?: { maxFlagship: number; maxVisibleTotal: number };
  onProductImported: (updatedProducts: Product[]) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

interface RenderExtractorConfig {
  renderUrl: string;
  apiSecretKey: string;
}

interface ExtractedProductRow {
  id: string;
  source_url: string;
  title: string;
  price: number | null;
  currency: string | null;
  description: string | null;
  images: string[] | null;
  videos: string[] | null;
  created_at?: string | null;
}

interface RenderJobStatus {
  job_id: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  url?: string;
  max_items?: number;
  extracted_count?: number;
  saved_count?: number;
  skipped_count?: number;
  extract_all?: boolean;
  error?: string | null;
  started_at?: string;
  finished_at?: string | null;
}

const RENDER_CONFIG_LS_KEY = 'liberty_render_extractor_config_v1';

const CATEGORY_OPTIONS: Array<{ value: ProductCategory; label: string }> =
  PARENT_CATEGORY_ORDER.map((cat) => ({
    value: cat,
    label: getParentCategoryLabel(cat, 'fr'),
  }));

function loadSavedRenderConfig(): RenderExtractorConfig {
  try {
    const raw = window.localStorage.getItem(RENDER_CONFIG_LS_KEY);
    if (!raw) return { renderUrl: '', apiSecretKey: '' };
    const parsed = JSON.parse(raw) as Partial<RenderExtractorConfig>;
    return {
      renderUrl: typeof parsed.renderUrl === 'string' ? parsed.renderUrl : '',
      apiSecretKey:
        typeof parsed.apiSecretKey === 'string' ? parsed.apiSecretKey : '',
    };
  } catch {
    return { renderUrl: '', apiSecretKey: '' };
  }
}

function normalizeBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.origin + u.pathname.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

function toSafeHttpHref(rawUrl: string): string | null {
  try {
    const parsed = new URL((rawUrl || '').trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URL
  }
  return null;
}

function safeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((entry) => (typeof entry === 'string' ? toSafeHttpHref(entry) : null))
    .filter((u): u is string => Boolean(u));
}

function formatDateShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function CatalogImporterPanel({
  adminToken,
  companyName,
  existingProducts,
  catalogDisplay,
  onProductImported,
  onNotify,
  onError,
}: CatalogImporterPanelProps) {
  const effectiveMaxVisible =
    catalogDisplay?.maxVisibleTotal ??
    DEFAULT_CATALOG_DISPLAY_CONFIG.maxVisibleTotal;
  const initialCfg = useMemo(() => loadSavedRenderConfig(), []);
  const [renderUrlInput, setRenderUrlInput] = useState(initialCfg.renderUrl);
  const [apiKeyInput, setApiKeyInput] = useState(initialCfg.apiSecretKey);
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingHealth, setTestingHealth] = useState(false);
  const [healthBadge, setHealthBadge] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Extraction trigger form
  const [targetUrl, setTargetUrl] = useState('');
  const [maxItems, setMaxItems] = useState(50);
  const [extractAll, setExtractAll] = useState(false);
  const [matchStoreCategories, setMatchStoreCategories] = useState(true);
  const [autoSanitize, setAutoSanitize] = useState(true);
  const [autoEnhanceImages, setAutoEnhanceImages] = useState(true);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isWipingTable, setIsWipingTable] = useState(false);
  const [defaultCategory, setDefaultCategory] =
    useState<ProductCategory>('ebikes');
  const [modeExpedition, setModeExpedition] =
    useState<ExpeditionMode>('stock_propre');
  const [emailFabricant, setEmailFabricant] = useState('');
  const [isTriggering, setIsTriggering] = useState(false);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [jobStatus, setJobStatus] = useState<RenderJobStatus | null>(null);
  const {
    tasks,
    startTask,
    updateTask,
    finishTask,
    cancelTask,
    isTaskCancelled,
  } = useAdminTasks();

  // Live Supabase extracted_products table
  const [rows, setRows] = useState<ExtractedProductRow[]>([]);
  const [isLoadingRows, setIsLoadingRows] = useState(false);
  const [tableError, setTableError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(false);

  // Import state
  const [categoryOverrides, setCategoryOverrides] = useState<
    Record<string, ProductCategory>
  >({});
  const [importingIds, setImportingIds] = useState<Record<string, boolean>>({});
  const [importedIds, setImportedIds] = useState<Record<string, boolean>>({});
  const [deletingIds, setDeletingIds] = useState<Record<string, boolean>>({});
  const [isBulkImporting, setIsBulkImporting] = useState(false);
  const [cloudImportProgress, setCloudImportProgress] = useState<{
    percent: number | null;
    label: string;
  }>({ percent: null, label: '' });

  const onNotifyRef = useRef(onNotify);
  const onErrorRef = useRef(onError);
  onNotifyRef.current = onNotify;
  onErrorRef.current = onError;

  const normalizedRenderUrl = useMemo(
    () => normalizeBaseUrl(renderUrlInput),
    [renderUrlInput]
  );

  const saveConfig = useCallback(() => {
    const cleanUrl = normalizeBaseUrl(renderUrlInput);
    if (renderUrlInput.trim() && !cleanUrl) {
      onError("L'URL du service Render doit commencer par https:// ou http://.");
      return false;
    }
    try {
      window.localStorage.setItem(
        RENDER_CONFIG_LS_KEY,
        JSON.stringify({
          renderUrl: cleanUrl || renderUrlInput.trim(),
          apiSecretKey: apiKeyInput.trim(),
        })
      );
      setRenderUrlInput(cleanUrl || renderUrlInput.trim());
      onNotify('Configuration Render & API_SECRET_KEY sauvegardée dans ce navigateur.');
      return true;
    } catch {
      onError('Impossible de sauvegarder la configuration dans localStorage.');
      return false;
    }
  }, [renderUrlInput, apiKeyInput, onError, onNotify]);

  const clearSavedApiKey = () => {
    setApiKeyInput('');
    try {
      window.localStorage.setItem(
        RENDER_CONFIG_LS_KEY,
        JSON.stringify({
          renderUrl: normalizedRenderUrl || renderUrlInput.trim(),
          apiSecretKey: '',
        })
      );
      onNotify('Clé API_SECRET_KEY effacée du navigateur.');
    } catch {
      // ignore storage failures
    }
  };

  const handleTestHealth = async () => {
    if (!normalizedRenderUrl) {
      onError("Saisissez une URL Render valide (ex. https://mon-extracteur.onrender.com).");
      return;
    }
    setTestingHealth(true);
    setHealthBadge(null);
    try {
      const res = await fetch(`${normalizedRenderUrl}/health`, { method: 'GET' });
      const parsed = await parseSafeJsonResponse<{ status?: string }>(res);
      if (res.ok && parsed.data?.status === 'online') {
        setHealthBadge({
          ok: true,
          text: 'Service Render en ligne (status: online)',
        });
      } else {
        setHealthBadge({
          ok: false,
          text: `Réponse inattendue (${res.status}). Vérifiez que main.py est déployé.`,
        });
      }
    } catch {
      setHealthBadge({
        ok: false,
        text: 'Service injoignable (peut être en réveil Free Tier — réessayez dans 30s).',
      });
    } finally {
      setTestingHealth(false);
    }
  };

  const fetchExtractedRows = useCallback(async (silent = false) => {
    if (!supabase || !isSupabaseConfigured) {
      setTableError(
        'Supabase non configuré côté front-end (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY manquants).'
      );
      return;
    }
    if (!silent) setIsLoadingRows(true);
    setTableError(null);
    try {
      const { data, error } = await supabase
        .from('extracted_products')
        .select('id, source_url, title, price, currency, description, images, videos, created_at')
        .order('created_at', { ascending: false })
        .limit(500);

      if (error) {
        setTableError(
          error.message ||
            "Impossible de lire la table Supabase 'extracted_products'. Vérifiez la table et les règles RLS."
        );
        return;
      }
      setRows((data as ExtractedProductRow[]) || []);
    } catch {
      setTableError("Erreur réseau lors de la lecture de 'extracted_products'.");
    } finally {
      if (!silent) setIsLoadingRows(false);
    }
  }, []);

  useEffect(() => {
    void fetchExtractedRows();
  }, [fetchExtractedRows]);

  // Check if an extraction or bulk import task is currently running in global context
  const activeExtractTask = tasks.find(
    (t) => t.kind === 'extraction' && t.status === 'running'
  );
  const activeBulkImportTask = tasks.find(
    (t) => t.kind === 'bulk_import' && t.status === 'running'
  );
  const isJobActive =
    Boolean(activeExtractTask) ||
    jobStatus?.status === 'queued' ||
    jobStatus?.status === 'running';

  useEffect(() => {
    if (!autoRefresh && !isJobActive) return;
    const timer = window.setInterval(() => {
      void fetchExtractedRows(true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, isJobActive, fetchExtractedRows]);

  // Persistent background poller (lives independently of this component mount via AdminTaskContext)
  const startBackgroundJobPolling = useCallback(
    (
      taskId: string,
      jobId: string,
      renderBaseUrl: string,
      apiKey: string,
      signal: AbortSignal
    ) => {
      const intervalId = window.setInterval(async () => {
        if (signal.aborted || isTaskCancelled(taskId)) {
          window.clearInterval(intervalId);
          return;
        }
        try {
          const res = await fetch(
            `${renderBaseUrl}/extract/status/${encodeURIComponent(jobId)}`,
            {
              method: 'GET',
              headers: { 'x-api-key': apiKey },
              signal,
            }
          );
          if (!res.ok) return;
          const parsed = await parseSafeJsonResponse<RenderJobStatus>(res);
          if (!parsed.data || signal.aborted || isTaskCancelled(taskId)) return;
          const data = parsed.data;
          setJobStatus(data);

          if (data.status === 'running' || data.status === 'queued') {
            updateTask(taskId, {
              status: 'running',
              detail: `${data.extracted_count ?? 0} article(s) détecté(s) · ${
                data.saved_count ?? 0
              } enregistré(s)${
                data.skipped_count ? ` · ${data.skipped_count} ignoré(s)` : ''
              }`,
            });
          } else if (data.status === 'completed') {
            window.clearInterval(intervalId);
            setAutoRefresh(false);
            const saved = data.saved_count ?? data.extracted_count ?? 0;
            finishTask(
              taskId,
              'completed',
              `Terminé : ${saved} article(s) enregistré(s) dans Supabase.`
            );
            void fetchExtractedRows(true);
            onNotifyRef.current(
              `Extraction terminée : ${saved} article(s) enregistré(s) dans Supabase.`
            );
          } else if (data.status === 'cancelled') {
            window.clearInterval(intervalId);
            setAutoRefresh(false);
            finishTask(
              taskId,
              'cancelled',
              data.error || 'Extraction annulée par l’administrateur.'
            );
          } else if (data.status === 'failed') {
            window.clearInterval(intervalId);
            setAutoRefresh(false);
            finishTask(
              taskId,
              'failed',
              data.error || "L'extraction Render a échoué."
            );
            onErrorRef.current(data.error || "L'extraction Render a échoué.");
          }
        } catch {
          // Ignore transient network errors while polling (abort stops cleanly above)
        }
      }, 4000);

      signal.addEventListener(
        'abort',
        () => {
          window.clearInterval(intervalId);
        },
        { once: true }
      );
    },
    [fetchExtractedRows, finishTask, isTaskCancelled, updateTask]
  );

  const handleStartExtraction = async (e: FormEvent) => {
    e.preventDefault();
    if (!normalizedRenderUrl) {
      onError("Renseignez d'abord l'URL de votre service Render.");
      return;
    }
    if (!apiKeyInput.trim()) {
      onError("Renseignez votre API_SECRET_KEY (header x-api-key).");
      return;
    }
    const safeTarget = toSafeHttpHref(targetUrl);
    if (!safeTarget) {
      onError('Saisissez une URL cible valide commençant par https:// ou http://.');
      return;
    }
    if (modeExpedition === 'dropshipping' && !emailFabricant.trim()) {
      onError("En mode dropshipping, renseignez l'e-mail du fabricant.");
      return;
    }

    saveConfig();
    setIsTriggering(true);
    try {
      const clampedMax = extractAll
        ? 500
        : Math.max(1, Math.min(100, Number(maxItems) || 50));
      const res = await fetch(`${normalizedRenderUrl}/extract`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKeyInput.trim(),
        },
        body: JSON.stringify({
          url: safeTarget,
          max_items: clampedMax,
          extract_all: extractAll,
          match_store_categories: matchStoreCategories,
        }),
      });
      const parsed = await parseSafeJsonResponse<{
        ok?: boolean;
        job_id?: string;
        status?: string;
        detail?: string;
        message?: string;
      }>(res);

      if (res.status === 401) {
        onError('Clé API_SECRET_KEY refusée par Render (header x-api-key invalide).');
        return;
      }
      if (!res.ok) {
        onError(
          parsed.data?.detail ||
            parsed.rawError ||
            `Échec du lancement (${res.status}).`
        );
        return;
      }

      if (parsed.data?.job_id) {
        const newJobId = parsed.data.job_id;
        const cleanRender = normalizedRenderUrl;
        const cleanKey = apiKeyInput.trim();
        const hostname = (() => {
          try {
            return new URL(safeTarget).hostname;
          } catch {
            return safeTarget;
          }
        })();
        const { id: taskId, signal } = startTask({
          id: `extract-${newJobId}`,
          kind: 'extraction',
          label: `Extraction · ${hostname}`,
          detail: extractAll
            ? 'Exploration complète des pages publiques en cours…'
            : `Exploration en cours (max ${clampedMax} articles)…`,
          progress: null,
          onCancel: async () => {
            setJobStatus((prev) =>
              prev && prev.job_id === newJobId
                ? {
                    ...prev,
                    status: 'cancelled',
                    error: 'Extraction annulée par l’administrateur.',
                  }
                : prev
            );
            setAutoRefresh(false);
            try {
              await fetch(
                `${cleanRender}/extract/cancel/${encodeURIComponent(newJobId)}`,
                {
                  method: 'POST',
                  headers: { 'x-api-key': cleanKey },
                }
              );
            } catch {
              // ignore network errors on remote cancel
            }
          },
        });
        setActiveTaskId(taskId);
        setJobStatus({
          job_id: newJobId,
          status: 'queued',
          url: safeTarget,
          max_items: clampedMax,
          extracted_count: 0,
          saved_count: 0,
        });
        startBackgroundJobPolling(taskId, newJobId, cleanRender, cleanKey, signal);
      }
      setAutoRefresh(true);
      onNotify(
        extractAll
          ? `Extraction complète lancée en arrière-plan (continue même si vous changez d'onglet).`
          : `Extraction lancée en arrière-plan (max ${clampedMax} articles). Vous pouvez changer d'onglet ou l'annuler à tout moment.`
      );
      void fetchExtractedRows(true);
    } catch {
      onError(
        "Impossible de joindre l'extracteur Render. Vérifiez l'URL, CORS (ALLOWED_ORIGINS) et le réveil du service."
      );
    } finally {
      setIsTriggering(false);
    }
  };

  const resolveRowCategory = (row: ExtractedProductRow): ProductCategory => {
    if (categoryOverrides[row.id]) return categoryOverrides[row.id];
    const detected = resolveEditorialCategoryFromAlias(
      `${row.title} ${row.description || ''}`
    );
    if (detected) return getParentCategoryForEditorial(detected);
    return defaultCategory;
  };

  const buildStorePayload = (
    row: ExtractedProductRow,
    category: ProductCategory,
    activeVisibleCount: number
  ): Product => {
    const rawTitle = (row.title || 'Produit extrait').trim();
    const rawDesc = (row.description || '').trim();
    const categoryLabel = getParentCategoryLabel(category, 'fr');

    const sanitized = autoSanitize
      ? sanitizeImportedProduct({
          title: rawTitle,
          description: rawDesc,
          sourceUrl: row.source_url,
          companyName,
          categoryLabel,
        })
      : {
          title: rawTitle,
          subtitle: `${categoryLabel} · ${companyName}`,
          description:
            rawDesc ||
            `${rawTitle} — Sélection mobilité électrique distribuée par ${companyName}.`,
          specs: [],
          strippedTokens: [],
          changesApplied: 0,
        };

    const cleanTitle = sanitized.title;
    const cleanDesc = sanitized.description;
    const rawImages = safeStringArray(row.images);
    const videos = safeStringArray(row.videos);
    const images = normalizeAndDedupeGallery(rawImages, 20);
    const primaryImage =
      images[0] || '/src/assets/images/product_ebike_urban_1797680979948.jpg';
    const gallery = images.length > 0 ? images : [primaryImage];
    const detectedEditorial = resolveEditorialCategoryFromAlias(
      `${cleanTitle} ${cleanDesc}`
    );
    const cleanPrice = Math.max(1, Math.round(Number(row.price) || 990));
    const isQuad = category === 'quadricycles';
    const isAcc = category === 'accessories';
    const isElecScooter = category === 'electric_scooters';
    const inferredWeight = isQuad ? 410 : isAcc ? 4.5 : isElecScooter ? 82 : 23;
    const shouldPlaceInReserve = activeVisibleCount >= effectiveMaxVisible;

    return {
      id: `imp-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      sku: `IMP-${category.slice(0, 2).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
      category,
      subCategory: detectedEditorial || undefined,
      name: { fr: cleanTitle, de: cleanTitle, en: cleanTitle },
      subtitle: {
        fr: isQuad
          ? `Quadricycle électrique · Homologation CE L6e · ${companyName}`
          : isElecScooter
            ? `Scooter électrique homologué route · CE L1e-B / L3e · ${companyName}`
            : sanitized.subtitle,
        de: cleanTitle,
        en: cleanTitle,
      },
      description: { fr: cleanDesc, de: cleanDesc, en: cleanDesc },
      priceEur: cleanPrice,
      weightKg: inferredWeight,
      isBulky: isQuad || category === 'ebikes' || isElecScooter,
      image: primaryImage,
      gallery,
      videoUrl: videos[0] || undefined,
      inStock: true,
      stockCount: shouldPlaceInReserve ? 0 : 5,
      reserveStockCount: shouldPlaceInReserve ? 15 : 10,
      isFlagship: false,
      isReserveCatalog: shouldPlaceInReserve,
      createdAt: new Date().toISOString(),
      rating: 0,
      reviewCount: 0,
      homologation: {
        fr: isQuad
          ? 'CE L6e-BP · Sans permis'
          : isElecScooter
            ? 'CE L1e-B / L3e · 50cc / 125cc'
            : 'CE EN 15194 · Garantie 2 ans',
        de: 'CE · 2 Jahre Garantie',
        en: 'CE · 2-year warranty',
      },
      deliveryWindow: {
        fr:
          modeExpedition === 'dropshipping'
            ? 'Expédition directe partenaire sous 4 à 7 jours ouvrés'
            : 'Expédition sous 48h – 72h ouvrées',
        de: 'Versand in 48–72 Std.',
        en: 'Ships in 48–72h',
      },
      warranty: {
        fr: 'Garantie constructeur 24 mois',
        de: '24 Monate Herstellergarantie',
        en: '24-month warranty',
      },
      highlights: {
        range: { fr: isAcc ? 'Universel' : '90 km', de: '90 km', en: '90 km' },
        maxSpeed: {
          fr: isQuad || isElecScooter ? '45 km/h' : '25 km/h',
          de: isQuad || isElecScooter ? '45 km/h' : '25 km/h',
          en: isQuad || isElecScooter ? '45 km/h' : '25 km/h',
        },
        power: {
          fr: isQuad ? '6 kW' : isElecScooter ? '3 000 W' : '250 W',
          de: isQuad ? '6 kW' : isElecScooter ? '3 000 W' : '250 W',
          en: isQuad ? '6 kW' : isElecScooter ? '3 000 W' : '250 W',
        },
        weight: {
          fr: `${inferredWeight} kg`,
          de: `${inferredWeight} kg`,
          en: `${inferredWeight} kg`,
        },
      },
      colorOptions: [
        {
          id: 'standard',
          label: { fr: 'Finition Origine', de: 'Standard', en: 'Standard' },
          colorHex: '#1E293B',
          priceDeltaEur: 0,
          inStock: true,
        },
      ],
      batteryOptions: [
        {
          id: 'standard',
          label: {
            fr: isAcc ? 'Version Standard' : 'Batterie Lithium Origine',
            de: 'Standard',
            en: 'Standard',
          },
          priceDeltaEur: 0,
          inStock: true,
        },
      ],
      specs: [],
      reviews: [],
      modeExpedition,
      isDropship: modeExpedition === 'dropshipping',
      emailFabricant:
        modeExpedition === 'dropshipping' ? emailFabricant.trim() : undefined,
      supplierContactUrl: toSafeHttpHref(row.source_url) || undefined,
    };
  };

  // Deduplicate extracted rows by normalized title, keeping & merging the version with the MOST media
  const { dedupedRows, duplicateMergedCountById, totalDuplicatesMerged } = useMemo(() => {
    const map = new Map<string, ExtractedProductRow>();
    const mergedCount: Record<string, number> = {};
    let totalMerged = 0;

    for (const rawRow of rows) {
      const key = normalizeProductMatchKey(rawRow.title) || rawRow.source_url;
      const incomingImgs = normalizeAndDedupeGallery(safeStringArray(rawRow.images), 20);
      const incomingVids = safeStringArray(rawRow.videos);
      const existing = map.get(key);

      if (!existing) {
        map.set(key, {
          ...rawRow,
          images: incomingImgs,
          videos: incomingVids,
        });
        continue;
      }

      totalMerged += 1;
      const existingImgs = normalizeAndDedupeGallery(safeStringArray(existing.images), 20);
      const existingVids = safeStringArray(existing.videos);
      const winner = incomingImgs.length > existingImgs.length ? rawRow : existing;
      const loser = winner === rawRow ? existing : rawRow;
      const mergedImgs = normalizeAndDedupeGallery(
        [
          ...(winner === rawRow ? incomingImgs : existingImgs),
          ...(loser === rawRow ? incomingImgs : existingImgs),
        ],
        20
      );
      const mergedVids = Array.from(
        new Set([
          ...(winner === rawRow ? incomingVids : existingVids),
          ...(loser === rawRow ? incomingVids : existingVids),
        ])
      ).slice(0, 8);
      map.set(key, {
        ...winner,
        images: mergedImgs,
        videos: mergedVids,
        price: winner.price ?? loser.price ?? null,
        description:
          (winner.description || '').length >= (loser.description || '').length
            ? winner.description
            : loser.description,
      });
      mergedCount[winner.id] = (mergedCount[existing.id] || 0) + 1;
    }

    const sorted = Array.from(map.values()).sort(
      (a, b) => safeStringArray(b.images).length - safeStringArray(a.images).length
    );
    return {
      dedupedRows: sorted,
      duplicateMergedCountById: mergedCount,
      totalDuplicatesMerged: totalMerged,
    };
  }, [rows]);

  // Index existing storefront products to prevent duplicate creations
  const findExistingStoreMatch = useCallback(
    (row: ExtractedProductRow): Product | null => {
      const rowKey = normalizeProductMatchKey(row.title);
      const rowUrl = (row.source_url || '').trim().toLowerCase();
      for (const p of existingProducts) {
        if (rowUrl && (p.supplierContactUrl || '').trim().toLowerCase() === rowUrl) {
          return p;
        }
        if (rowKey && normalizeProductMatchKey(p.name?.fr || '') === rowKey) {
          return p;
        }
      }
      return null;
    },
    [existingProducts]
  );

  const enhanceGalleryIfEnabled = useCallback(
    async (urls: string[]): Promise<string[]> => {
      const cleaned = normalizeAndDedupeGallery(urls, 20);
      if (!autoEnhanceImages || cleaned.length === 0) return cleaned;
      const enhanced: string[] = [];
      for (const url of cleaned) {
        const result = await enhanceAndFrameProductImage(url);
        enhanced.push(result.url || url);
      }
      return enhanced;
    },
    [autoEnhanceImages]
  );

  const importSingleRow = async (
    row: ExtractedProductRow,
    silent = false,
    visibleOffset = 0
  ): Promise<{ products: Product[]; inReserve: boolean; mergedExisting?: boolean } | null> => {
    if (!adminToken || adminToken === 'local-admin-session') {
      if (!silent) {
        onError(
          'Session serveur administrateur requise pour publier un produit dans le catalogue.'
        );
      }
      return null;
    }
    const existingMatch = findExistingStoreMatch(row);
    const extractedImages = normalizeAndDedupeGallery(safeStringArray(row.images), 20);
    const extractedVideos = safeStringArray(row.videos);

    // Anti-duplicate: if product is already in storefront, enrich its gallery when extracted row has MORE media!
    if (existingMatch) {
      const existingMediaCount = countProductMedia(existingMatch);
      if (extractedImages.length <= existingMediaCount) {
        setImportedIds((prev) => ({ ...prev, [row.id]: true }));
        if (!silent) {
          onNotify(
            `"${existingMatch.name.fr}" est déjà en boutique (${existingMediaCount} média(s)). Doublon ignoré.`
          );
        }
        return {
          products: existingProducts,
          inReserve: Boolean(existingMatch.isReserveCatalog),
          mergedExisting: true,
        };
      }
      setImportingIds((prev) => ({ ...prev, [row.id]: true }));
      try {
        const enhancedGallery = await enhanceGalleryIfEnabled(extractedImages);
        const mergedGallery = normalizeAndDedupeGallery(
          [
            existingMatch.image,
            ...(Array.isArray(existingMatch.gallery) ? existingMatch.gallery : []),
            ...enhancedGallery,
          ],
          20
        );
        const migrated = await migrateProductMediaToCloud(
          {
            image: mergedGallery[0] || existingMatch.image,
            gallery: mergedGallery,
            videoUrl: existingMatch.videoUrl || extractedVideos[0],
          },
          adminToken
        );
        const patchRes = await fetch(
          `/api/admin/products/${encodeURIComponent(existingMatch.id)}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({
              image: migrated.image || existingMatch.image,
              gallery: migrated.gallery.length > 0 ? migrated.gallery : mergedGallery,
              videoUrl: migrated.videoUrl || existingMatch.videoUrl || undefined,
            }),
          }
        );
        const patchParsed = await parseSafeJsonResponse<{
          products?: Product[];
          error?: string;
        }>(patchRes);
        if (!patchRes.ok || !patchParsed.data?.products) {
          if (!silent) {
            onError(patchParsed.data?.error || 'Impossible de fusionner les médias.');
          }
          return null;
        }
        setImportedIds((prev) => ({ ...prev, [row.id]: true }));
        onProductImported(patchParsed.data.products);
        emitStoreRefresh('catalog_import', patchParsed.data.products);
        if (!silent) {
          onNotify(
            `Fiche existante "${existingMatch.name.fr}" enrichie (${existingMediaCount} → ${mergedGallery.length} médias) sans créer de doublon.`
          );
        }
        return {
          products: patchParsed.data.products,
          inReserve: Boolean(existingMatch.isReserveCatalog),
          mergedExisting: true,
        };
      } catch {
        if (!silent) onError(`Erreur lors de l'enrichissement de "${row.title}".`);
        return null;
      } finally {
        setImportingIds((prev) => ({ ...prev, [row.id]: false }));
      }
    }

    const category = resolveRowCategory(row);
    const activeVisibleCount =
      existingProducts.filter((p) => !p.isReserveCatalog).length + visibleOffset;
    const payload = buildStorePayload(row, category, activeVisibleCount);

    setImportingIds((prev) => ({ ...prev, [row.id]: true }));
    if (!silent) {
      setCloudImportProgress({
        percent: 25,
        label: autoEnhanceImages
          ? `Nettoyage & cadrage photo : ${payload.name.fr.slice(0, 28)}…`
          : `Import en cours : ${payload.name.fr.slice(0, 32)}…`,
      });
    }
    try {
      const sharpenedGallery = await enhanceGalleryIfEnabled(
        payload.gallery ?? []
      );
      const migrated = await migrateProductMediaToCloud(
        {
          image: sharpenedGallery[0] || payload.image,
          gallery: sharpenedGallery.length > 0 ? sharpenedGallery : payload.gallery,
          videoUrl: payload.videoUrl,
        },
        adminToken
      );
      const finalPayload: Product = {
        ...payload,
        image: migrated.image || sharpenedGallery[0] || payload.image,
        gallery:
          migrated.gallery.length > 0
            ? migrated.gallery
            : sharpenedGallery.length > 0
              ? sharpenedGallery
              : payload.gallery,
        videoUrl: migrated.videoUrl || undefined,
      };

      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(finalPayload),
      });
      const parsed = await parseSafeJsonResponse<{
        products?: Product[];
        error?: string;
      }>(res);
      if (!res.ok || !parsed.data?.products) {
        if (!silent) {
          onError(
            parsed.data?.error ||
              parsed.rawError ||
              "Erreur lors de l'importation du produit."
          );
        }
        return null;
      }
      setImportedIds((prev) => ({ ...prev, [row.id]: true }));
      onProductImported(parsed.data.products);
      emitStoreRefresh('catalog_import', parsed.data.products);
      if (!silent) {
        setCloudImportProgress({ percent: 100, label: 'Import terminé !' });
        onNotify(
          `"${finalPayload.name.fr}" importé (${(finalPayload.gallery ?? []).length} média(s) · ${
            finalPayload.isReserveCatalog
              ? 'stock de réserve'
              : 'publié en vitrine'
          }).`
        );
      }
      return {
        products: parsed.data.products,
        inReserve: Boolean(finalPayload.isReserveCatalog),
      };
    } catch {
      if (!silent) {
        onError(`Impossible d'importer "${row.title}".`);
      }
      return null;
    } finally {
      setImportingIds((prev) => ({ ...prev, [row.id]: false }));
      if (!silent) {
        setTimeout(
          () => setCloudImportProgress({ percent: null, label: '' }),
          1000
        );
      }
    }
  };

  const handleBulkImport = async () => {
    const candidates = dedupedRows.filter((r) => !importedIds[r.id]);
    if (candidates.length === 0) return;
    if (!adminToken || adminToken === 'local-admin-session') {
      onError('Session serveur administrateur requise pour importer les articles.');
      return;
    }
    const { id: bulkTaskId, signal } = startTask({
      kind: 'bulk_import',
      label: `Import groupé (${candidates.length} fiches uniques)`,
      detail: 'Nettoyage texte, amélioration photo & anti-doublon…',
      progress: 5,
    });
    setIsBulkImporting(true);
    let okCount = 0;
    let mergedCount = 0;
    let visibleAdded = 0;
    let reserveCount = 0;
    try {
      for (let i = 0; i < candidates.length; i += 1) {
        if (signal.aborted || isTaskCancelled(bulkTaskId)) {
          finishTask(
            bulkTaskId,
            'cancelled',
            `Import annulé (${okCount}/${candidates.length} traité(s) avant arrêt).`
          );
          return;
        }
        const row = candidates[i];
        const pct = Math.round(((i + 0.1) / candidates.length) * 95);
        const stepLabel = `Import (${i + 1}/${candidates.length}) : ${row.title.slice(0, 28)}…`;
        setCloudImportProgress({ percent: pct, label: stepLabel });
        updateTask(bulkTaskId, { progress: pct, detail: stepLabel });
        const res = await importSingleRow(row, true, visibleAdded);
        if (res) {
          okCount += 1;
          if (res.mergedExisting) mergedCount += 1;
          else if (res.inReserve) reserveCount += 1;
          else visibleAdded += 1;
        }
      }
      setCloudImportProgress({ percent: 100, label: 'Import groupé terminé !' });
      if (okCount > 0) {
        const msg = `${okCount} fiche(s) traitée(s) (${visibleAdded} vitrine, ${reserveCount} réserve, ${mergedCount} doublon(s) fusionné(s)/ignoré(s)).`;
        finishTask(bulkTaskId, 'completed', msg);
        onNotifyRef.current(msg);
      } else {
        finishTask(bulkTaskId, 'failed', "Aucun produit n'a pu être importé.");
        onErrorRef.current("Aucun produit n'a pu être importé.");
      }
    } finally {
      setIsBulkImporting(false);
      setTimeout(
        () => setCloudImportProgress({ percent: null, label: '' }),
        1200
      );
    }
  };

  const handleResetInterface = async (wipeSupabaseTable: boolean) => {
    setIsWipingTable(wipeSupabaseTable);
    try {
      if (wipeSupabaseTable && supabase && isSupabaseConfigured) {
        const allIds = rows.map((r) => r.id).filter(Boolean);
        if (allIds.length > 0) {
          const { error } = await supabase
            .from('extracted_products')
            .delete()
            .in('id', allIds);
          if (error) {
            onError(
              "Impossible de vider la table Supabase (vérifiez la règle RLS DELETE sur 'extracted_products')."
            );
            return;
          }
        }
        setRows([]);
      }
      setTargetUrl('');
      setJobStatus(null);
      setActiveTaskId(null);
      setCategoryOverrides({});
      setImportedIds({});
      setAutoRefresh(false);
      setShowResetConfirm(false);
      onNotify(
        wipeSupabaseTable
          ? "Interface remise à zéro et file d'attente Supabase vidée."
          : "Interface de l'extracteur remise à zéro."
      );
    } finally {
      setIsWipingTable(false);
    }
  };

  const handleDeleteRow = async (row: ExtractedProductRow) => {
    if (!supabase) return;
    setDeletingIds((prev) => ({ ...prev, [row.id]: true }));
    try {
      const { error } = await supabase
        .from('extracted_products')
        .delete()
        .eq('id', row.id);
      if (error) {
        onError("Suppression refusée (vérifiez la règle RLS DELETE sur 'extracted_products').");
        return;
      }
      setRows((prev) => prev.filter((r) => r.id !== row.id));
    } finally {
      setDeletingIds((prev) => ({ ...prev, [row.id]: false }));
    }
  };

  const visibleCount = existingProducts.filter((p) => !p.isReserveCatalog).length;
  const reserveCount = existingProducts.length - visibleCount;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#0F172A] text-white rounded-xl p-6 border border-slate-700 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#10B981]">
            <Sparkles className="w-4 h-4" />
            <span>Extracteur Catalogue Léger · Render Free + Supabase</span>
          </div>
          <h2 className="text-xl font-bold">
            Extraction JSON-LD &amp; URLs directes (sans navigateur lourd)
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Propulsé par <code className="font-mono text-emerald-300">curl-cffi</code>{' '}
            + BeautifulSoup (<code className="font-mono text-emerald-300">backend_scraper/main.py</code>,
            compatible 512 Mo RAM). Les données sont insérées en tâche de fond dans
            la table Supabase <code className="font-mono text-emerald-300">extracted_products</code>{' '}
            puis prêtes à être importées en 1 clic dans votre boutique.
          </p>
        </div>
        <div className="text-right text-xs text-slate-300 space-y-1 bg-white/5 border border-white/10 rounded-lg px-4 py-2.5">
          <p className="font-semibold text-white">Catalogue actuel</p>
          <p className="tabular-nums">
            {visibleCount} / {effectiveMaxVisible} vitrine · {reserveCount} réserve
          </p>
          {visibleCount >= effectiveMaxVisible && (
            <p className="text-[10px] text-amber-300 font-semibold">
              Limite vitrine atteinte → imports vers réserve
            </p>
          )}
        </div>
      </div>

      {/* 1. Render Endpoint & API_SECRET_KEY Configuration */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#059669] border border-emerald-200 flex items-center justify-center">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1E293B]">
                Connexion au microservice Render
              </h3>
              <p className="text-[11px] text-slate-500">
                L&apos;URL et la clé <code className="font-mono">API_SECRET_KEY</code>{' '}
                sont enregistrées localement dans votre navigateur. Pensez à effacer
                la clé sur un ordinateur partagé.
              </p>
            </div>
          </div>
          {healthBadge && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                healthBadge.ok
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              {healthBadge.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              {healthBadge.text}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="render-url-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              URL publique du service Render *
            </label>
            <div className="relative">
              <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="render-url-input"
                type="url"
                value={renderUrlInput}
                onChange={(e) => setRenderUrlInput(e.target.value)}
                placeholder="https://liberty-extractor.onrender.com"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="render-api-key-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Clé secrète (header <code className="font-mono text-[#059669]">x-api-key</code>) *
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="render-api-key-input"
                type={showApiKey ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="API_SECRET_KEY (64 caractères hex)"
                className="w-full pl-9 pr-10 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((v) => !v)}
                aria-label="Afficher ou masquer la clé"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showApiKey ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={saveConfig}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Sauvegarder localement</span>
          </button>
          <button
            type="button"
            onClick={() => void handleTestHealth()}
            disabled={testingHealth}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#059669] border border-emerald-200 text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {testingHealth ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Activity className="w-3.5 h-3.5" />
            )}
            <span>Tester /health</span>
          </button>
          {apiKeyInput && (
            <button
              type="button"
              onClick={clearSavedApiKey}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-medium cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Effacer la clé</span>
            </button>
          )}
        </div>
      </section>

      {/* 2. Launch Extraction Form */}
      <form
        onSubmit={handleStartExtraction}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
      >
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
            <Play className="w-4 h-4 text-[#059669]" />
            <span>Lancer une extraction vers Supabase (POST /extract)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Priorité aux données structurées JSON-LD avec repli HTML automatique.
            Maximum 100 fiches par lot, URLs photos/vidéos uniquement.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6">
            <label
              htmlFor="extract-target-url"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              URL de la boutique, catégorie ou fiche produit *
            </label>
            <input
              id="extract-target-url"
              type="url"
              required
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://boutique-fournisseur.com/collections/velos-electriques"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="extract-max-items"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Max articles (1–100)
            </label>
            <input
              id="extract-max-items"
              type="number"
              min={1}
              max={100}
              disabled={extractAll}
              value={extractAll ? 500 : maxItems}
              onChange={(e) =>
                setMaxItems(Math.max(1, Math.min(100, Number(e.target.value) || 50)))
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="extract-default-cat"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Catégorie par défaut
            </label>
            <select
              id="extract-default-cat"
              value={defaultCategory}
              onChange={(e) =>
                setDefaultCategory(e.target.value as ProductCategory)
              }
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="extract-exp-mode"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Expédition
            </label>
            <select
              id="extract-exp-mode"
              value={modeExpedition}
              onChange={(e) =>
                setModeExpedition(e.target.value as ExpeditionMode)
              }
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="stock_propre">Stock propre</option>
              <option value="dropshipping">Dropshipping</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 p-3 rounded-lg bg-emerald-50/60 border border-emerald-200 text-xs text-slate-800">
          <label className="inline-flex items-center gap-2 font-bold text-[#065F46] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={extractAll}
              onChange={(e) => setExtractAll(e.target.checked)}
              className="accent-[#059669] w-4 h-4"
            />
            <span>Tout extraire (catalogue complet — toutes pages publiques, jusqu&apos;à 500 articles)</span>
          </label>
          <label className="inline-flex items-center gap-2 font-medium text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={matchStoreCategories}
              onChange={(e) => setMatchStoreCategories(e.target.checked)}
              className="accent-[#059669] w-4 h-4"
            />
            <span>
              Filtrer uniquement les articles correspondant à notre catalogue mobilité
            </span>
          </label>
          <label className="inline-flex items-center gap-2 font-medium text-emerald-900 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoSanitize}
              onChange={(e) => setAutoSanitize(e.target.checked)}
              className="accent-[#059669] w-4 h-4"
            />
            <span>
              Nettoyage &amp; adaptation automatique à notre boutique (retrait marque source, e-mails, liens, tél.)
            </span>
          </label>
          <label className="inline-flex items-center gap-2 font-medium text-emerald-900 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoEnhanceImages}
              onChange={(e) => setAutoEnhanceImages(e.target.checked)}
              className="accent-[#059669] w-4 h-4"
            />
            <span>
              Amélioration netteté &amp; recadrage photo automatique (4:3 · dédoublonnage médias)
            </span>
          </label>
        </div>

        {modeExpedition === 'dropshipping' && (
          <div className="max-w-sm">
            <label
              htmlFor="extract-fab-email"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              E-mail du fabricant / partenaire *
            </label>
            <input
              id="extract-fab-email"
              type="email"
              required
              value={emailFabricant}
              onChange={(e) => setEmailFabricant(e.target.value)}
              placeholder="logistique@partenaire.eu"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isTriggering}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
            >
              {isTriggering ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-4 h-4" />
              )}
              <span>Lancer l&apos;extraction</span>
            </button>

            {isJobActive && (activeTaskId || activeExtractTask?.id) && (
              <button
                type="button"
                onClick={() =>
                  void cancelTask(activeExtractTask?.id || activeTaskId || '')
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <StopCircle className="w-4 h-4" />
                <span>Annuler l&apos;extraction</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowResetConfirm(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Réinitialiser / Mettre à zéro</span>
            </button>
          </div>

          {jobStatus && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
              {isJobActive && (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#059669]" />
              )}
              <span className="font-semibold">
                Job {jobStatus.job_id.slice(0, 8)} :
              </span>
              <span className="uppercase font-mono text-[11px]">
                {jobStatus.status}
              </span>
              {typeof jobStatus.saved_count === 'number' &&
                jobStatus.status === 'completed' && (
                  <span className="text-emerald-700 font-semibold">
                    ({jobStatus.saved_count} enregistré(s)
                    {typeof jobStatus.skipped_count === 'number' &&
                    jobStatus.skipped_count > 0
                      ? ` · ${jobStatus.skipped_count} hors catalogue ignoré(s)`
                      : ''}
                    )
                  </span>
                )}
            </div>
          )}
        </div>
      </form>

      {/* Media upload progress */}
      {cloudImportProgress.percent !== null && (
        <MediaUploadProgress
          percent={cloudImportProgress.percent}
          label={cloudImportProgress.label}
        />
      )}

      {/* 3. Live Supabase extracted_products Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1E293B]">
                Résultats dédoublonnés · Supabase{' '}
                <code className="font-mono text-[#059669]">extracted_products</code>{' '}
                ({dedupedRows.length}
                {totalDuplicatesMerged > 0 ? ` · ${totalDuplicatesMerged} doublon(s) fusionné(s)` : ''})
              </h3>
              <p className="text-[11px] text-slate-500">
                Les doublons sont fusionnés automatiquement en gardant la fiche ayant le plus de médias.
                Les fiches dépassant la limite vitrine ({effectiveMaxVisible}) vont en réserve.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="accent-[#059669]"
              />
              <span>Auto-actualiser (5s)</span>
            </label>
            <button
              type="button"
              onClick={() => void fetchExtractedRows()}
              disabled={isLoadingRows}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isLoadingRows ? 'animate-spin' : ''}`}
              />
              <span>Rafraîchir</span>
            </button>
            {dedupedRows.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() => void handleBulkImport()}
                  disabled={isBulkImporting || Boolean(activeBulkImportTask)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {isBulkImporting || activeBulkImportTask ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <PackagePlus className="w-3.5 h-3.5" />
                  )}
                  <span>Importer tout ({dedupedRows.filter((r) => !importedIds[r.id]).length})</span>
                </button>
                {activeBulkImportTask && (
                  <button
                    type="button"
                    onClick={() => void cancelTask(activeBulkImportTask.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    <StopCircle className="w-3.5 h-3.5" />
                    <span>Annuler</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {tableError && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>{tableError}</span>
          </div>
        )}

        {!tableError && dedupedRows.length === 0 && !isLoadingRows && (
          <div className="text-center py-10 text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
            Aucun article dans <code className="font-mono">extracted_products</code>{' '}
            pour le moment. Lancez une extraction ci-dessus puis rafraîchissez.
          </div>
        )}

        {dedupedRows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px]">
                  <th className="py-2 pr-3">Article</th>
                  <th className="py-2 px-2">Prix</th>
                  <th className="py-2 px-2">Médias</th>
                  <th className="py-2 px-2">Catégorie cible</th>
                  <th className="py-2 px-2">Date</th>
                  <th className="py-2 pl-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dedupedRows.map((row) => {
                  const images = safeStringArray(row.images);
                  const videos = safeStringArray(row.videos);
                  const safeSource = toSafeHttpHref(row.source_url);
                  const resolvedCat = resolveRowCategory(row);
                  const detectedEditorial = resolveEditorialCategoryFromAlias(
                    `${row.title} ${row.description || ''}`
                  );
                  const storeMatch = findExistingStoreMatch(row);
                  const existingMediaCount = storeMatch ? countProductMedia(storeMatch) : 0;
                  const canEnrichExisting = Boolean(
                    storeMatch && images.length > existingMediaCount
                  );
                  const mergedCopies = duplicateMergedCountById[row.id] || 0;
                  const isImported = Boolean(importedIds[row.id]);
                  const isImporting = Boolean(importingIds[row.id]);
                  const isDeleting = Boolean(deletingIds[row.id]);

                  return (
                    <tr key={row.id} className="hover:bg-slate-50/70 align-middle">
                      <td className="py-2.5 pr-3 min-w-[240px]">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-11 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                            {images[0] ? (
                              <ProductImage
                                src={images[0]}
                                alt={row.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-400">
                                <ImageIcon className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 line-clamp-1">
                              {row.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                              {detectedEditorial && (
                                <span className="text-[10px] text-emerald-700 font-medium">
                                  Auto : {getEditorialCategoryLabel(detectedEditorial, 'fr')}
                                </span>
                              )}
                              {mergedCopies > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold">
                                  +{mergedCopies} doublon(s) fusionné(s)
                                </span>
                              )}
                              {storeMatch && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                    canEnrichExisting
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-slate-100 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {canEnrichExisting
                                    ? `Boutique: ${existingMediaCount} → ${images.length} médias`
                                    : `Déjà en boutique (${existingMediaCount} médias)`}
                                </span>
                              )}
                            </div>
                            {safeSource && (
                              <a
                                href={safeSource}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] text-slate-500 hover:text-[#059669] truncate max-w-[240px]"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                <span className="truncate">{safeSource}</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-2.5 px-2 font-semibold tabular-nums whitespace-nowrap text-slate-800">
                        {row.price !== null && Number.isFinite(Number(row.price))
                          ? `${Number(row.price).toLocaleString('fr-FR')} ${row.currency || 'EUR'}`
                          : 'À vérifier'}
                      </td>

                      <td className="py-2.5 px-2 whitespace-nowrap text-slate-600">
                        <span className="inline-flex items-center gap-1 mr-2 font-semibold">
                          <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
                          {images.length}
                        </span>
                        {videos.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <Video className="w-3.5 h-3.5" />
                            {videos.length}
                          </span>
                        )}
                      </td>

                      <td className="py-2.5 px-2">
                        <select
                          value={resolvedCat}
                          onChange={(e) =>
                            setCategoryOverrides((prev) => ({
                              ...prev,
                              [row.id]: e.target.value as ProductCategory,
                            }))
                          }
                          className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white max-w-[160px]"
                        >
                          {CATEGORY_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-2.5 px-2 whitespace-nowrap text-slate-500 tabular-nums">
                        {formatDateShort(row.created_at)}
                      </td>

                      <td className="py-2.5 pl-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isImporting || isImported || isBulkImporting}
                            onClick={() => void importSingleRow(row)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer disabled:opacity-60 ${
                              isImported
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : canEnrichExisting
                                  ? 'bg-amber-600 hover:bg-amber-700 text-white'
                                  : storeMatch
                                    ? 'bg-slate-200 text-slate-600'
                                    : 'bg-slate-900 hover:bg-[#059669] text-white'
                            }`}
                          >
                            {isImporting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : isImported ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <PackagePlus className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {isImported
                                ? 'Traité'
                                : canEnrichExisting
                                  ? 'Enrichir médias'
                                  : storeMatch
                                    ? 'Ignorer doublon'
                                    : 'Importer'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => void handleDeleteRow(row)}
                            title="Retirer de la file"
                            className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
                          >
                            {isDeleting ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Inline Reset Confirmation Modal (no window.confirm) */}
      {showResetConfirm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-extractor-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-xl">
            <h4 id="reset-extractor-title" className="text-base font-bold text-slate-900">
              Remettre à zéro l&apos;extracteur ?
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              Vous pouvez uniquement nettoyer l&apos;interface locale (URL, statut du job,
              surcharges), ou également vider la file d&apos;attente Supabase{' '}
              <code className="font-mono">extracted_products</code> ({rows.length} ligne(s)).
              Votre catalogue boutique publié ne sera pas touché.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={isWipingTable}
                onClick={() => void handleResetInterface(false)}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                Réinitialiser l&apos;interface uniquement
              </button>
              <button
                type="button"
                disabled={isWipingTable || rows.length === 0}
                onClick={() => void handleResetInterface(true)}
                className="w-full py-2.5 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {isWipingTable
                  ? 'Suppression en cours…'
                  : `Remettre à zéro + Vider Supabase (${rows.length})`}
              </button>
              <button
                type="button"
                disabled={isWipingTable}
                onClick={() => setShowResetConfirm(false)}
                className="w-full py-2 px-4 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
