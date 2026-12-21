import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  Check,
  CheckCircle2,
  Code2,
  DownloadCloud,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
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
  Terminal,
  Video,
} from 'lucide-react';
import type {
  ExpeditionMode,
  Product,
  ProductCategory,
  ProductSpec,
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
  isEditorialCategoryId,
  resolveEditorialCategoryFromAlias,
} from '../../data/taxonomy';
import { emitStoreRefresh } from '../../services/storeRepository';

interface CatalogImporterPanelProps {
  adminToken: string;
  companyName: string;
  existingProducts: Product[];
  onProductImported: (updatedProducts: Product[]) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

type ScraperProfile = 'auto' | 'shopify' | 'woocommerce' | 'custom';

interface ScraperConfig {
  apiUrl: string;
  apiKey: string;
}

interface CustomSelectorsDraft {
  product_link: string;
  title: string;
  price: string;
  description: string;
  images: string;
  video: string;
}

interface ScrapedProductItem {
  id: string;
  source_url: string;
  title: string;
  price_eur: number;
  currency?: string;
  sku: string;
  description: string;
  images: string[];
  video_url?: string | null;
  specs?: Record<string, string>;
  category?: ProductCategory;
  editorial_category?: string;
  brand?: string;
  ean?: string;
  homologation?: string;
  compatibility_tags?: string[];
  private_property_only?: boolean;
  is_flagship_candidate?: boolean;
  reserve_stock?: boolean;
}

interface ScrapeStatusResponse {
  job_id: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  stage: string;
  logs: string[];
  products_count: number;
  products: ScrapedProductItem[];
  download_ready: boolean;
  error?: string | null;
}

const SCRAPER_CONFIG_LS_KEY = 'liberty_scraper_api_config_v1';

const CATEGORY_OPTIONS: Array<{ value: ProductCategory; label: string }> =
  PARENT_CATEGORY_ORDER.map((cat) => ({
    value: cat,
    label: getParentCategoryLabel(cat, 'fr'),
  }));

function loadSavedScraperConfig(): ScraperConfig {
  try {
    const raw = window.localStorage.getItem(SCRAPER_CONFIG_LS_KEY);
    if (!raw) return { apiUrl: '', apiKey: '' };
    const parsed = JSON.parse(raw) as Partial<ScraperConfig>;
    const cleanUrl = typeof parsed.apiUrl === 'string' ? parsed.apiUrl : '';
    // Scrub any legacy apiKey previously stored in browser storage
    if ('apiKey' in parsed && parsed.apiKey) {
      window.localStorage.setItem(
        SCRAPER_CONFIG_LS_KEY,
        JSON.stringify({ apiUrl: cleanUrl })
      );
    }
    return {
      apiUrl: cleanUrl,
      apiKey: '',
    };
  } catch {
    return { apiUrl: '', apiKey: '' };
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

function isCloudinaryUrl(url: string): boolean {
  return /^https:\/\/res\.cloudinary\.com\//i.test((url || '').trim());
}

function resolveScrapedMediaUrl(rawMediaUrl: string, baseApiUrl: string): string {
  const cleaned = (rawMediaUrl || '').trim();
  if (!cleaned) return '';
  if (isCloudinaryUrl(cleaned)) {
    return cleaned;
  }
  if (cleaned.startsWith('/media/') && baseApiUrl) {
    return `${baseApiUrl}${cleaned}`;
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // ignore invalid URL
  }
  return '';
}

function toSafeHttpHref(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // ignore
  }
  return null;
}

export function CatalogImporterPanel({
  adminToken,
  companyName,
  existingProducts,
  onProductImported,
  onNotify,
  onError,
}: CatalogImporterPanelProps) {
  const initialCfg = useMemo(() => loadSavedScraperConfig(), []);
  const [apiUrlInput, setApiUrlInput] = useState(initialCfg.apiUrl);
  const [apiKeyInput, setApiKeyInput] = useState(initialCfg.apiKey);
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionBadge, setConnectionBadge] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Extraction form states
  const [targetStoreUrl, setTargetStoreUrl] = useState('');
  const [profile, setProfile] = useState<ScraperProfile>('auto');
  const [maxProducts, setMaxProducts] = useState(5);
  const [downloadMedia, setDownloadMedia] = useState(true);
  const [defaultCategories, setDefaultCategories] = useState<
    ProductCategory[]
  >(['ebikes']);
  const [modeExpedition, setModeExpedition] =
    useState<ExpeditionMode>('stock_propre');
  const [emailFabricant, setEmailFabricant] = useState('');
  const [customSelectors, setCustomSelectors] = useState<CustomSelectorsDraft>({
    product_link: 'a[href*="/product"]',
    title: 'h1',
    price: '.price',
    description: '.product-description',
    images: '.product-gallery img',
    video: 'video source, iframe[src*="youtube"]',
  });

  // Active job & polling state
  const [isStartingScrape, setIsStartingScrape] = useState(false);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [jobState, setJobState] = useState<ScrapeStatusResponse | null>(null);
  const [isDownloadingZip, setIsDownloadingZip] = useState(false);

  // Import state & per-product overrides
  const [categoryOverrides, setCategoryOverrides] = useState<
    Record<string, ProductCategory[]>
  >({});
  const [modeOverrides, setModeOverrides] = useState<
    Record<string, ExpeditionMode>
  >({});
  const [fabricantEmailOverrides, setFabricantEmailOverrides] = useState<
    Record<string, string>
  >({});
  const [importingIds, setImportingIds] = useState<Record<string, boolean>>({});
  const [importedIds, setImportedIds] = useState<Record<string, boolean>>({});
  const [isBulkImporting, setIsBulkImporting] = useState(false);
  const [cloudImportProgress, setCloudImportProgress] = useState<{
    percent: number | null;
    label: string;
  }>({ percent: null, label: '' });

  const toggleDefaultCategory = (cat: ProductCategory) => {
    setDefaultCategories((prev) => {
      if (prev.includes(cat)) {
        return prev.length > 1 ? prev.filter((c) => c !== cat) : prev;
      }
      return [...prev, cat];
    });
  };

  const toggleProductCategory = (itemId: string, cat: ProductCategory) => {
    setCategoryOverrides((prev) => {
      const current = prev[itemId] || defaultCategories;
      if (current.includes(cat)) {
        const next = current.length > 1 ? current.filter((c) => c !== cat) : current;
        return { ...prev, [itemId]: next };
      }
      return { ...prev, [itemId]: [...current, cat] };
    });
  };

  const onNotifyRef = useRef(onNotify);
  const onErrorRef = useRef(onError);
  onNotifyRef.current = onNotify;
  onErrorRef.current = onError;

  const normalizedApiUrl = useMemo(
    () => normalizeBaseUrl(apiUrlInput),
    [apiUrlInput]
  );

  const saveConfigToStorage = () => {
    const cleanUrl = normalizeBaseUrl(apiUrlInput);
    if (apiUrlInput.trim() && !cleanUrl) {
      onError(
        "L'URL du serveur Python doit commencer par http:// ou https://."
      );
      return;
    }
    try {
      // Only persist the server URL; the API key stays strictly in memory for the current session
      window.localStorage.setItem(
        SCRAPER_CONFIG_LS_KEY,
        JSON.stringify({
          apiUrl: cleanUrl || apiUrlInput.trim(),
        })
      );
      setApiUrlInput(cleanUrl || apiUrlInput.trim());
      onNotify("URL du serveur enregistrée (la clé API reste en mémoire uniquement pour cette session).");
    } catch {
      onError('Impossible de sauvegarder la configuration dans le navigateur.');
    }
  };

  const handleTestConnection = async () => {
    if (!normalizedApiUrl) {
      onError('Renseignez une URL de serveur API Python valide (https://...).');
      return;
    }
    if (!apiKeyInput.trim()) {
      onError('Renseignez la clé API (X-API-Key) du serveur Python.');
      return;
    }

    setTestingConnection(true);
    setConnectionBadge(null);
    try {
      const res = await fetch(`${normalizedApiUrl}/api/health`, {
        method: 'GET',
        headers: {
          'X-API-Key': apiKeyInput.trim(),
        },
      });
      const parsed = await parseSafeJsonResponse<{
        ok?: boolean;
        authenticated?: boolean;
        detail?: string;
      }>(res);

      if (res.ok && parsed.data?.authenticated) {
        saveConfigToStorage();
        setConnectionBadge({
          ok: true,
          text: 'Connexion FastAPI & X-API-Key vérifiée !',
        });
      } else if (res.status === 401) {
        setConnectionBadge({
          ok: false,
          text: 'Clé API (X-API-Key) refusée par le serveur Python.',
        });
      } else {
        setConnectionBadge({
          ok: false,
          text:
            parsed.data?.detail ||
            parsed.rawError ||
            `Réponse inattendue (${res.status}).`,
        });
      }
    } catch {
      setConnectionBadge({
        ok: false,
        text: 'Serveur Python injoignable. Vérifiez l’URL et la configuration CORS.',
      });
    } finally {
      setTestingConnection(false);
    }
  };

  // Real-time polling while activeJobId is queued or running
  const currentJobStatus = jobState?.status ?? null;
  useEffect(() => {
    if (!activeJobId || !normalizedApiUrl || !apiKeyInput.trim()) return;
    if (currentJobStatus === 'completed' || currentJobStatus === 'failed') {
      return;
    }

    let cancelled = false;

    const pollOnce = async () => {
      try {
        const res = await fetch(
          `${normalizedApiUrl}/api/status/${encodeURIComponent(activeJobId)}`,
          {
            method: 'GET',
            headers: {
              'X-API-Key': apiKeyInput.trim(),
            },
          }
        );
        const parsed = await parseSafeJsonResponse<
          ScrapeStatusResponse & { detail?: string }
        >(res);
        if (cancelled) return;

        if (!res.ok || !parsed.data) {
          setJobState((prev) =>
            prev
              ? {
                  ...prev,
                  status: 'failed',
                  error:
                    parsed.data?.detail ||
                    parsed.rawError ||
                    `Erreur polling (${res.status})`,
                }
              : null
          );
          return;
        }

        setJobState(parsed.data);
        if (parsed.data.status === 'completed') {
          onNotifyRef.current(
            `Extraction terminée : ${parsed.data.products_count} produit(s) trouvé(s).`
          );
        } else if (parsed.data.status === 'failed') {
          onErrorRef.current(
            parsed.data.error || "L'extraction a échoué côté serveur Python."
          );
        }
      } catch {
        // Keep polling transiently unless cancelled
      }
    };

    void pollOnce();
    const timer = window.setInterval(() => {
      void pollOnce();
    }, 1600);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeJobId, currentJobStatus, normalizedApiUrl, apiKeyInput]);

  const handleStartScrape = async (e: FormEvent) => {
    e.preventDefault();
    if (!normalizedApiUrl) {
      onError(
        "Configurez d'abord une URL valide pour votre serveur API Python."
      );
      return;
    }
    if (!apiKeyInput.trim()) {
      onError("Renseignez votre clé API (X-API-Key) avant de lancer l'extraction.");
      return;
    }

    const safeTarget = toSafeHttpHref(targetStoreUrl);
    if (!safeTarget) {
      onError(
        "Saisissez une URL valide de boutique externe commençant par https:// ou http://."
      );
      return;
    }

    if (modeExpedition === 'dropshipping' && !emailFabricant.trim()) {
      onError(
        'En mode dropshipping, renseignez l’e-mail du fabricant pour le routage automatique des commandes.'
      );
      return;
    }

    saveConfigToStorage();
    setIsStartingScrape(true);
    setImportedIds({});
    setCategoryOverrides({});
    setModeOverrides({});
    setFabricantEmailOverrides({});

    try {
      const res = await fetch(`${normalizedApiUrl}/api/scrape`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKeyInput.trim(),
        },
        body: JSON.stringify({
          url: safeTarget,
          profile,
          max_products: Math.max(1, Math.min(200, Number(maxProducts) || 5)),
          download_media: downloadMedia,
          custom_selectors: profile === 'custom' ? customSelectors : undefined,
        }),
      });

      const parsed = await parseSafeJsonResponse<{
        ok?: boolean;
        job_id?: string;
        status?: 'queued' | 'running';
        detail?: string;
      }>(res);

      if (!res.ok || !parsed.data?.job_id) {
        onError(
          parsed.data?.detail ||
            parsed.rawError ||
            "Impossible de démarrer l'extraction sur le serveur Python."
        );
        return;
      }

      const jobId = parsed.data.job_id;
      setActiveJobId(jobId);
      setJobState({
        job_id: jobId,
        status: 'queued',
        progress: 2,
        stage: 'Initialisation sur le serveur Python…',
        logs: [`Job ${jobId.slice(0, 8)} démarré sur ${normalizedApiUrl}`],
        products_count: 0,
        products: [],
        download_ready: false,
      });
    } catch {
      onError(
        'Erreur réseau lors de la connexion au serveur API Python. Vérifiez que le service est démarré et accessible.'
      );
    } finally {
      setIsStartingScrape(false);
    }
  };

  const handleDownloadZip = async () => {
    if (!activeJobId || !normalizedApiUrl || !apiKeyInput.trim()) return;
    setIsDownloadingZip(true);
    try {
      const res = await fetch(
        `${normalizedApiUrl}/api/download/${encodeURIComponent(activeJobId)}`,
        {
          method: 'GET',
          headers: {
            'X-API-Key': apiKeyInput.trim(),
          },
        }
      );
      if (!res.ok) {
        onError('Archive ZIP indisponible sur le serveur Python.');
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `catalogue_${activeJobId.slice(0, 8)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      onError('Impossible de télécharger l’archive ZIP.');
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const resolveScrapedCategories = (item: ScrapedProductItem): ProductCategory[] => {
    if (categoryOverrides[item.id]) return categoryOverrides[item.id];
    const ed = item.editorial_category
      ? isEditorialCategoryId(item.editorial_category)
        ? item.editorial_category
        : resolveEditorialCategoryFromAlias(item.editorial_category)
      : null;
    if (ed) return [getParentCategoryForEditorial(ed)];
    if (item.category && PARENT_CATEGORY_ORDER.includes(item.category)) {
      return [item.category];
    }
    return defaultCategories;
  };

  const buildStoreProductPayload = (
    item: ScrapedProductItem,
    categories: ProductCategory[],
    effectiveMode: ExpeditionMode,
    effectiveFabricantEmail: string,
    activeVisibleCount: number
  ): Product => {
    const category = categories[0] || 'ebikes';
    const extraCategories = categories.slice(1);
    const detectedEditorial = item.editorial_category
      ? isEditorialCategoryId(item.editorial_category)
        ? item.editorial_category
        : resolveEditorialCategoryFromAlias(item.editorial_category)
      : resolveEditorialCategoryFromAlias(`${item.title} ${item.description}`);
    const resolvedImagesRaw = item.images
      .map((u) => resolveScrapedMediaUrl(u, normalizedApiUrl))
      .filter(Boolean);
    const cloudinaryImages = resolvedImagesRaw.filter(isCloudinaryUrl);
    const resolvedImages =
      cloudinaryImages.length > 0 ? cloudinaryImages : resolvedImagesRaw;

    const primaryImage =
      resolvedImages[0] || '/src/assets/images/bike_urban_pro_1795076866358.jpg';
    const gallery = resolvedImages.length > 0 ? resolvedImages : [primaryImage];

    const resolvedVideo = item.video_url
      ? resolveScrapedMediaUrl(item.video_url, normalizedApiUrl)
      : '';

    const cleanPrice = Math.max(1, Math.round(Number(item.price_eur) || 990));
    const cleanTitle = (item.title || 'Produit importé').trim();
    const cleanDesc =
      (item.description || '').trim() ||
      `${cleanTitle} — Véhicule ou équipement électrique sélectionné et distribué par ${companyName}.`;

    const parsedSpecs: ProductSpec[] = Object.entries(item.specs || {})
      .slice(0, 12)
      .map(([k, v]) => ({
        label: { fr: k, de: k, en: k },
        value: { fr: String(v), de: String(v), en: String(v) },
      }));

    const isQuad = category === 'quadricycles';
    const isAcc = category === 'accessories';
    const isElecScooter = category === 'electric_scooters';
    const inferredWeight = isQuad ? 410 : isAcc ? 4.5 : isElecScooter ? 82 : 23;
    const subCategory =
      detectedEditorial ||
      (isElecScooter
        ? /125|l3e/i.test(`${cleanTitle} ${cleanDesc}`)
          ? 'escooter_125'
          : 'escooter_50'
        : undefined);
    const homText =
      (item.homologation || '').trim() ||
      (isQuad
        ? 'CE L6e-BP · Sans permis'
        : isElecScooter
          ? 'CE L1e-B / L3e · Équivalent 50cc / 125cc'
          : 'CE EN 15194 · Garantie 2 ans');
    const shouldPlaceInReserve =
      Boolean(item.reserve_stock) ||
      activeVisibleCount >= DEFAULT_CATALOG_DISPLAY_CONFIG.maxVisibleTotal;

    return {
      id: `imp-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      sku:
        (item.sku || '').trim() ||
        `IMP-${category.slice(0, 2).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
      ean: (item.ean || '').trim() || undefined,
      brand: (item.brand || '').trim() || undefined,
      category,
      subCategory,
      extraCategories: extraCategories.length > 0 ? extraCategories : undefined,
      name: { fr: cleanTitle, de: cleanTitle, en: cleanTitle },
      subtitle: {
        fr: isQuad
          ? 'Quadricycle léger électrique · Homologation CE L6e'
          : isElecScooter
            ? 'Scooter électrique homologué route · CE L1e-B / L3e'
            : isAcc
              ? `Équipement certifié · ${companyName}`
              : 'Mobilité électrique · Contrôlé & garanti 2 ans',
        de: cleanTitle,
        en: cleanTitle,
      },
      description: { fr: cleanDesc, de: cleanDesc, en: cleanDesc },
      priceEur: cleanPrice,
      weightKg: inferredWeight,
      isBulky: isQuad || category === 'ebikes' || isElecScooter,
      image: primaryImage,
      gallery,
      videoUrl: resolvedVideo || undefined,
      inStock: true,
      stockCount: shouldPlaceInReserve ? 0 : 5,
      reserveStockCount: shouldPlaceInReserve ? 15 : 10,
      isFlagship: Boolean(item.is_flagship_candidate && !shouldPlaceInReserve),
      isReserveCatalog: shouldPlaceInReserve,
      createdAt: new Date().toISOString(),
      rating: 0,
      reviewCount: 0,
      homologation: {
        fr: homText,
        de: homText,
        en: homText,
      },
      compatibiliteTags:
        Array.isArray(item.compatibility_tags) && item.compatibility_tags.length > 0
          ? item.compatibility_tags
          : undefined,
      deliveryWindow: {
        fr:
          effectiveMode === 'dropshipping'
            ? 'Expédition directe fabricant sous 4 à 7 jours ouvrés'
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
      specs: parsedSpecs,
      reviews: [],
      modeExpedition: effectiveMode,
      isDropship: effectiveMode === 'dropshipping',
      emailFabricant:
        effectiveMode === 'dropshipping'
          ? effectiveFabricantEmail.trim()
          : undefined,
      supplierContactUrl: toSafeHttpHref(item.source_url) || undefined,
    };
  };

  const importSingleProduct = async (
    item: ScrapedProductItem,
    silent = false,
    visibleOffset = 0
  ): Promise<{ products: Product[]; migratedCount: number; failedCount: number; inReserve: boolean } | null> => {
    const categories = resolveScrapedCategories(item);
    const effectiveMode = modeOverrides[item.id] || modeExpedition;
    const effectiveEmail =
      fabricantEmailOverrides[item.id] ?? emailFabricant;

    if (!adminToken || adminToken === 'local-admin-session') {
      if (!silent) {
        onError(
          'Session serveur administrateur requise pour transférer les médias vers le cloud et enregistrer les produits dans Supabase.'
        );
      }
      return null;
    }

    if (effectiveMode === 'dropshipping' && !effectiveEmail.trim()) {
      onError(
        `Renseignez l’e-mail du fabricant pour "${item.title}" avant l’import en dropshipping.`
      );
      return null;
    }

    const activeVisibleCount =
      existingProducts.filter((p) => !p.isReserveCatalog).length + visibleOffset;
    const payload = buildStoreProductPayload(
      item,
      categories,
      effectiveMode,
      effectiveEmail,
      activeVisibleCount
    );
    setImportingIds((prev) => ({ ...prev, [item.id]: true }));
    if (!silent) {
      setCloudImportProgress({
        percent: 15,
        label: `Transfert des médias vers le cloud : ${payload.name.fr.slice(0, 32)}…`,
      });
    }

    try {
      const migrated = await migrateProductMediaToCloud(
        {
          image: payload.image,
          gallery: payload.gallery,
          videoUrl: payload.videoUrl,
        },
        adminToken
      );
      const finalPayload = {
        ...payload,
        image: migrated.image || payload.image,
        gallery: migrated.gallery.length > 0 ? migrated.gallery : payload.gallery,
        videoUrl: migrated.videoUrl || undefined,
      };

      if (!silent) {
        setCloudImportProgress({
          percent: 82,
          label: 'Enregistrement dans Supabase…',
        });
      }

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
        supabaseSynced?: boolean;
        error?: string;
      }>(res);

      if (!res.ok || !parsed.data?.products) {
        if (!silent) {
          onError(
            parsed.data?.error ||
              parsed.rawError ||
              "Erreur serveur/Supabase lors de l'importation du produit."
          );
        }
        return null;
      }

      setImportedIds((prev) => ({ ...prev, [item.id]: true }));
      onProductImported(parsed.data.products);
      emitStoreRefresh('catalog_import', parsed.data.products);
      if (!silent) {
        setCloudImportProgress({ percent: 100, label: 'Import terminé !' });
        onNotify(
          `"${finalPayload.name.fr}" importé (${finalPayload.isReserveCatalog ? 'placé en stock de réserve — vitrine limitée à 28 articles' : 'publié en vitrine'} · ${migrated.migratedCount} média(s) hébergé(s)).`
        );
      }
      return {
        products: parsed.data.products,
        migratedCount: migrated.migratedCount,
        failedCount: migrated.failedCount,
        inReserve: Boolean(finalPayload.isReserveCatalog),
      };
    } catch {
      if (!silent) {
        onError(`Impossible d'importer "${item.title}" dans la boutique.`);
      }
      return null;
    } finally {
      setImportingIds((prev) => ({ ...prev, [item.id]: false }));
      if (!silent) {
        setTimeout(() => {
          setCloudImportProgress({ percent: null, label: '' });
        }, 1200);
      }
    }
  };

  const handleBulkImportAll = async () => {
    const candidates = (jobState?.products || []).filter(
      (p) => !importedIds[p.id]
    );
    if (candidates.length === 0) return;

    if (!adminToken || adminToken === 'local-admin-session') {
      onError(
        'Session serveur administrateur requise pour migrer les médias vers le cloud et enregistrer les produits dans Supabase.'
      );
      return;
    }

    setIsBulkImporting(true);
    let successCount = 0;
    let totalMigrated = 0;
    let totalFailed = 0;
    let reserveCount = 0;
    let visibleAdded = 0;
    try {
      for (let i = 0; i < candidates.length; i += 1) {
        const item = candidates[i];
        setCloudImportProgress({
          percent: Math.round(((i + 0.15) / candidates.length) * 95),
          label: `Import cloud + Supabase (${i + 1}/${candidates.length}) : ${item.title.slice(0, 32)}…`,
        });
        const result = await importSingleProduct(item, true, visibleAdded);
        if (result) {
          successCount += 1;
          totalMigrated += result.migratedCount;
          totalFailed += result.failedCount;
          if (result.inReserve) reserveCount += 1;
          else visibleAdded += 1;
        }
      }
      setCloudImportProgress({ percent: 100, label: 'Import groupé terminé !' });
      if (successCount > 0) {
        onNotify(
          `${successCount} produit(s) importé(s) (${visibleAdded} en vitrine, ${reserveCount} en stock de réserve) · ${totalMigrated} média(s) hébergé(s)${
            totalFailed > 0 ? ` (${totalFailed} non migré(s))` : ''
          }.`
        );
      } else {
        onError("Aucun produit n'a pu être enregistré dans Supabase.");
      }
    } finally {
      setIsBulkImporting(false);
      setTimeout(() => {
        setCloudImportProgress({ percent: null, label: '' });
      }, 1400);
    }
  };

  const scrapedProducts = jobState?.products || [];
  const isJobRunning =
    jobState?.status === 'queued' || jobState?.status === 'running';

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#1E293B] text-white rounded-xl p-6 border border-slate-700 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#10B981]">
            <DownloadCloud className="w-4 h-4" />
            <span>Importation Catalogue Externe · Playwright + yt-dlp</span>
          </div>
          <h2 className="text-xl font-bold">
            Importer textes, photos HD et vidéos depuis une boutique externe
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Connectez votre microservice Python FastAPI (hébergé sur Railway,
            Render ou VPS via{' '}
            <code className="font-mono text-emerald-300">backend_scraper/</code>
            ), collez simplement l’URL d’une fiche produit, d’une catégorie ou
            d’une boutique complète et importez textes, photos HD et vidéos en 1
            clic grâce à l’auto-détection universelle.
          </p>
        </div>
        {jobState?.download_ready && (
          <button
            type="button"
            onClick={() => void handleDownloadZip()}
            disabled={isDownloadingZip}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            {isDownloadingZip ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Archive className="w-4 h-4" />
            )}
            <span>Télécharger l’archive ZIP ({scrapedProducts.length})</span>
          </button>
        )}
      </div>

      {/* 1. Configuration Serveur Python API & X-API-Key */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#059669] border border-emerald-200 flex items-center justify-center">
              <Server className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#1E293B]">
                Configuration du serveur API Python
              </h3>
              <p className="text-[11px] text-slate-500">
                Sauvegardée localement dans votre navigateur pour communiquer
                avec votre backend FastAPI.
              </p>
            </div>
          </div>
          {connectionBadge && (
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                connectionBadge.ok
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              {connectionBadge.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              {connectionBadge.text}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="scraper-api-url"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              URL du serveur API Python (FastAPI) *
            </label>
            <div className="relative">
              <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="scraper-api-url"
                type="url"
                value={apiUrlInput}
                onChange={(e) => setApiUrlInput(e.target.value)}
                placeholder="https://mon-scraper.up.railway.app"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="scraper-api-key"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Clé API sécurisée (header{' '}
              <code className="font-mono text-[#059669]">X-API-Key</code>) *
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="scraper-api-key"
                type={showApiKey ? 'text' : 'password'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="Votre SCRAPER_API_KEY"
                className="w-full pl-9 pr-10 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((v) => !v)}
                aria-label="Afficher ou masquer la clé API"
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
            onClick={saveConfigToStorage}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Enregistrer la config</span>
          </button>
          <button
            type="button"
            onClick={() => void handleTestConnection()}
            disabled={testingConnection}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#059669] border border-emerald-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
          >
            {testingConnection ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>Tester la connexion</span>
          </button>
        </div>
      </section>

      {/* 2. Formulaire d'extraction */}
      <form
        onSubmit={handleStartScrape}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
      >
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-base font-bold text-[#1E293B] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#059669]" />
            <span>Paramètres d’extraction du catalogue externe</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Indiquez simplement l’URL d’une fiche produit, d’une collection ou
            d’une boutique : le moteur détecte automatiquement la structure
            (Shopify, WooCommerce, PrestaShop, Magento, sur mesure).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2">
            <label
              htmlFor="scraper-target-url"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              URL de la boutique, catégorie ou fiche produit externe *
            </label>
            <input
              id="scraper-target-url"
              type="url"
              required
              value={targetStoreUrl}
              onChange={(e) => setTargetStoreUrl(e.target.value)}
              placeholder="https://boutique-externe.com/vtt-electriques"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            />
          </div>

          <div>
            <label
              htmlFor="scraper-profile"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Mode d’extraction *
            </label>
            <select
              id="scraper-profile"
              value={profile}
              onChange={(e) => setProfile(e.target.value as ScraperProfile)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#10B981]"
            >
              <option value="auto">Auto-détection universelle (Recommandé)</option>
              <option value="shopify">Shopify (/products.json + HD)</option>
              <option value="woocommerce">WooCommerce (Store API + HTML)</option>
              <option value="custom">Sélecteurs CSS personnalisés</option>
            </select>
          </div>
        </div>

        {profile === 'custom' && (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#1E293B]">
              <Code2 className="w-4 h-4 text-[#059669]" />
              <span>Sélecteurs CSS personnalisés</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Liens produits (liste)
                </label>
                <input
                  type="text"
                  value={customSelectors.product_link}
                  onChange={(e) =>
                    setCustomSelectors((p) => ({
                      ...p,
                      product_link: e.target.value,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Titre produit
                </label>
                <input
                  type="text"
                  value={customSelectors.title}
                  onChange={(e) =>
                    setCustomSelectors((p) => ({ ...p, title: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Prix
                </label>
                <input
                  type="text"
                  value={customSelectors.price}
                  onChange={(e) =>
                    setCustomSelectors((p) => ({ ...p, price: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={customSelectors.description}
                  onChange={(e) =>
                    setCustomSelectors((p) => ({
                      ...p,
                      description: e.target.value,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Images HD
                </label>
                <input
                  type="text"
                  value={customSelectors.images}
                  onChange={(e) =>
                    setCustomSelectors((p) => ({ ...p, images: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Vidéo (src / iframe)
                </label>
                <input
                  type="text"
                  value={customSelectors.video}
                  onChange={(e) =>
                    setCustomSelectors((p) => ({ ...p, video: e.target.value }))
                  }
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono"
                />
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="scraper-max-products"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Limite max de produits (recommandé : 5)
            </label>
            <input
              id="scraper-max-products"
              type="number"
              min={1}
              max={200}
              value={maxProducts}
              onChange={(e) =>
                setMaxProducts(Math.max(1, Math.min(200, Number(e.target.value) || 5)))
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="sm:col-span-2">
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Catégories cibles par défaut (multi-sélection possible)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2.5 rounded-lg border border-slate-300 bg-slate-50">
              {CATEGORY_OPTIONS.map((opt) => {
                const checked = defaultCategories.includes(opt.value);
                return (
                  <label
                    key={opt.value}
                    className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDefaultCategory(opt.value)}
                      className="accent-[#059669]"
                    />
                    <span className="truncate font-medium">{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="scraper-expedition-mode"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Mode d’expédition obligatoire *
              </label>
              <select
                id="scraper-expedition-mode"
                value={modeExpedition}
                onChange={(e) =>
                  setModeExpedition(e.target.value as ExpeditionMode)
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="stock_propre">Stock propre (Entrepôt)</option>
                <option value="dropshipping">Dropshipping (Fabricant)</option>
              </select>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={downloadMedia}
                onChange={(e) => setDownloadMedia(e.target.checked)}
                className="rounded border-slate-300 text-[#059669] focus:ring-[#10B981]"
              />
              <span>Héberger médias HD &amp; vidéos sur Cloudinary</span>
            </label>
          </div>
        </div>

        {maxProducts > 10 && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>Attention (Plan gratuit Render — 512 Mo RAM) :</strong>{' '}
              extraire plus de 10 produits d’un coup peut saturer la mémoire de
              Chromium. Privilégiez des lots de <strong>5 à 10 produits</strong>{' '}
              pour une stabilité optimale.
            </div>
          </div>
        )}

        {modeExpedition === 'dropshipping' && (
          <div className="max-w-md">
            <label
              htmlFor="scraper-manufacturer-email"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              E-mail du fabricant (obligatoire en dropshipping) *
            </label>
            <input
              id="scraper-manufacturer-email"
              type="email"
              required
              value={emailFabricant}
              onChange={(e) => setEmailFabricant(e.target.value)}
              placeholder="logistique@fabricant.eu"
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-[11px] text-slate-500">
            L’extraction s’exécute de façon asynchrone via Playwright (lazy-load
            + JSON-LD) sans bloquer votre navigateur.
          </p>
          <button
            type="submit"
            disabled={isStartingScrape || isJobRunning}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
          >
            {isStartingScrape || isJobRunning ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            <span>
              {isStartingScrape
                ? 'Démarrage…'
                : isJobRunning
                  ? 'Extraction en cours…'
                  : "Lancer l'extraction"}
            </span>
          </button>
        </div>
      </form>

      {/* 3. Progression & Logs temps réel */}
      {jobState && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#1E293B]">
                  {jobState.stage}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                    jobState.status === 'completed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : jobState.status === 'failed'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {jobState.progress}%
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-mono">
                Job ID : {jobState.job_id}
              </p>
            </div>

            {jobState.error && (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-lg">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{jobState.error}</span>
              </div>
            )}
          </div>

          <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
            <div
              className={`h-full transition-all duration-300 ${
                jobState.status === 'failed'
                  ? 'bg-rose-500'
                  : 'bg-gradient-to-r from-[#059669] to-[#10B981]'
              }`}
              style={{ width: `${Math.max(4, Math.min(100, jobState.progress))}%` }}
            />
          </div>

          {/* Real-time logs console */}
          <div className="bg-slate-950 text-slate-200 rounded-xl p-4 border border-slate-800 space-y-2">
            <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
              <Terminal className="w-3.5 h-3.5" />
              <span>Journal d’extraction en temps réel</span>
            </div>
            <div className="max-h-44 overflow-y-auto font-mono text-[11px] leading-relaxed space-y-1">
              {jobState.logs.map((line, i) => (
                <div key={`${i}-${line.slice(0, 12)}`} className="break-words">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Aperçu des produits extraits & Importation */}
      {scrapedProducts.length > 0 && (
        <section className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#1E293B]">
                Aperçu des produits extraits ({scrapedProducts.length})
              </h3>
              <p className="text-xs text-slate-500">
                Vérifiez les photos HD, vidéos et tarifs avant d’importer chaque
                fiche dans votre boutique.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleBulkImportAll()}
              disabled={
                isBulkImporting ||
                scrapedProducts.every((p) => Boolean(importedIds[p.id]))
              }
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1E293B] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {isBulkImporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <PackagePlus className="w-4 h-4" />
              )}
              <span>
                {isBulkImporting
                  ? 'Migration cloud & import…'
                  : `Tout importer dans ma boutique (${scrapedProducts.filter((p) => !importedIds[p.id]).length})`}
              </span>
            </button>
          </div>

          <MediaUploadProgress
            percent={cloudImportProgress.percent}
            label={cloudImportProgress.label || 'Migration Cloudinary & sauvegarde Supabase…'}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {scrapedProducts.map((item) => {
              const isImported = Boolean(importedIds[item.id]);
              const isImporting = Boolean(importingIds[item.id]);
              const resolvedImages = item.images
                .map((u) => resolveScrapedMediaUrl(u, normalizedApiUrl))
                .filter(Boolean);
              const cover =
                resolvedImages[0] ||
                '/src/assets/images/bike_urban_pro_1795076866358.jpg';
              const safeSource = toSafeHttpHref(item.source_url);
              const selectedCats = resolveScrapedCategories(item);
              const itemMode = modeOverrides[item.id] || modeExpedition;
              const itemFabricantEmail =
                fabricantEmailOverrides[item.id] ?? emailFabricant;
              const detectedLabel =
                item.editorial_category && isEditorialCategoryId(item.editorial_category)
                  ? getEditorialCategoryLabel(item.editorial_category, 'fr')
                  : null;

              return (
                <article
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col shadow-xs"
                >
                  <div className="relative h-48 bg-slate-100">
                    <ProductImage
                      src={cover}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900/80 text-white text-[10px] font-semibold">
                        <ImageIcon className="w-3 h-3" />
                        {resolvedImages.length} photo
                        {resolvedImages.length > 1 ? 's' : ''} HD
                      </span>
                      {resolvedImages.some(isCloudinaryUrl) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#059669] text-white text-[10px] font-semibold">
                          Cloudinary
                        </span>
                      )}
                      {item.video_url && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-semibold">
                          <Film className="w-3 h-3" />
                          Vidéo
                        </span>
                      )}
                      {item.private_property_only && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-600 text-white text-[10px] font-semibold">
                          Terrain privé (&gt;25 km/h)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-bold text-[#1E293B] line-clamp-2">
                        {item.title}
                      </h4>
                      <span className="text-sm font-extrabold text-[#059669] shrink-0">
                        {item.price_eur > 0
                          ? `${item.price_eur.toLocaleString('fr-FR')} €`
                          : 'Prix à définir'}
                      </span>
                    </div>

                    {(detectedLabel || item.brand || item.homologation) && (
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                        {detectedLabel && (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {detectedLabel}
                          </span>
                        )}
                        {item.brand && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                            {item.brand}
                          </span>
                        )}
                        {item.homologation && (
                          <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                            {item.homologation}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-mono">SKU: {item.sku}</span>
                      {safeSource && (
                        <a
                          href={safeSource}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#059669] hover:underline font-medium"
                        >
                          <span>Source</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>

                    <p className="text-xs text-slate-600 line-clamp-3">
                      {item.description || 'Aucune description détectée.'}
                    </p>

                    {item.video_url && (
                      <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 rounded-lg truncate">
                        <Video className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate font-mono">
                          {resolveScrapedMediaUrl(
                            item.video_url,
                            normalizedApiUrl
                          ) || item.video_url}
                        </span>
                      </div>
                    )}

                    <div className="mt-auto pt-2 border-t border-slate-100 space-y-2.5">
                      <div className="space-y-1">
                        <span className="block text-[11px] font-semibold text-slate-600">
                          Catégories d&apos;import :
                        </span>
                        <div className="grid grid-cols-2 gap-1">
                          {CATEGORY_OPTIONS.map((opt) => (
                            <label
                              key={opt.value}
                              className="inline-flex items-center gap-1.5 text-[11px] text-slate-700 cursor-pointer truncate"
                            >
                              <input
                                type="checkbox"
                                disabled={isImported}
                                checked={selectedCats.includes(opt.value)}
                                onChange={() =>
                                  toggleProductCategory(item.id, opt.value)
                                }
                                className="accent-[#059669]"
                              />
                              <span className="truncate">{opt.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <select
                          aria-label={`Expédition pour ${item.title}`}
                          value={itemMode}
                          disabled={isImported}
                          onChange={(e) =>
                            setModeOverrides((prev) => ({
                              ...prev,
                              [item.id]: e.target.value as ExpeditionMode,
                            }))
                          }
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white disabled:bg-slate-50 font-semibold"
                        >
                          <option value="stock_propre">
                            Expédition : Stock propre
                          </option>
                          <option value="dropshipping">
                            Expédition : Dropshipping fabricant
                          </option>
                        </select>

                        {itemMode === 'dropshipping' && (
                          <input
                            type="email"
                            disabled={isImported}
                            value={itemFabricantEmail}
                            onChange={(e) =>
                              setFabricantEmailOverrides((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            placeholder="E-mail fabricant *"
                            className="w-full px-2.5 py-1.5 text-xs border border-emerald-300 rounded-lg bg-emerald-50/50"
                          />
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => void importSingleProduct(item)}
                        disabled={isImported || isImporting || isBulkImporting}
                        className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                          isImported
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                            : 'bg-[#059669] hover:bg-[#047857] text-white disabled:opacity-60'
                        }`}
                      >
                        {isImported ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>Importé dans la boutique</span>
                          </>
                        ) : isImporting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Importation…</span>
                          </>
                        ) : (
                          <>
                            <PackagePlus className="w-4 h-4" />
                            <span>Importer dans ma boutique</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
