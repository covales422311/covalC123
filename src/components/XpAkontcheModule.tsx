import { useState, ChangeEvent, FormEvent } from 'react';
import {
  Sparkles,
  Camera,
  FileText,
  Upload,
  Plus,
  Trash2,
  Star,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ImagePlus,
  Download,
  FileSpreadsheet,
  Tags,
  Film,
} from 'lucide-react';
import type {
  ExpeditionMode,
  Product,
  ProductCategory,
  ProductSpec,
  SupplierPartner,
} from '../types/store';
import {
  migrateProductMediaToCloud,
  uploadAdminMediaFile,
} from '../services/mediaUploadService';
import {
  runLocalXpAnalyze,
  safeParseJson,
} from '../services/localAdminFallback';
import { fetchCatalogProducts } from '../services/storeRepository';
import { PRODUCTS as SEED_PRODUCTS } from '../data/products';
import {
  CSV_MAPPING_FIELDS,
  WEB_SCRAPER_DEFAULT_CATEGORIES,
  autoDetectCsvMapping,
  buildProductFromNormalizedRow,
  cleanWebScraperRawCsv,
  generateSampleCsvTemplate,
  isWebScraperRawCsvHeaders,
  normalizeImportRow,
  parseCsvTable,
  type CsvColumnMapping,
  type WebScraperCleanStats,
} from '../utils/csvCatalogImport';
import { parseSafeVideoSource } from '../utils/videoUrl';
import { MediaUploadProgress } from './admin/MediaUploadProgress';

interface XpAkontcheModuleProps {
  token: string;
  suppliers: SupplierPartner[];
  imagePresets: { label: string; url: string }[];
  canEditCatalog?: boolean;
  onPublishProduct: (product: Product) => Promise<void>;
  onCatalogImported?: (products: Product[]) => void;
  onCancel: () => void;
}

type XpMode = 'smart_photo' | 'guided_form' | 'batch_import';

interface XpAnalyzeResult {
  name: { fr: string; de: string; en: string };
  subtitle: { fr: string; de: string; en: string };
  description: { fr: string; de: string; en: string };
  category: ProductCategory;
  priceEur: number;
  weightKg: number;
  compatibiliteTags?: string[];
  homologation: { fr: string; de: string; en: string };
  highlights: {
    range: { fr: string; de: string; en: string };
    maxSpeed: { fr: string; de: string; en: string };
    power: { fr: string; de: string; en: string };
    weight: { fr: string; de: string; en: string };
    chargingTime: { fr: string; de: string; en: string };
  };
  specs: ProductSpec[];
  colorLabelFr: string;
  colorHex: string;
  batteryLabelFr: string;
  analysisMode?: string;
}

const DEFAULT_IMAGE = '/src/assets/images/bike_urban_pro_1795076866358.jpg';

export function XpAkontcheModule({
  token,
  suppliers,
  imagePresets,
  canEditCatalog = true,
  onPublishProduct,
  onCatalogImported,
  onCancel,
}: XpAkontcheModuleProps) {
  const [mode, setMode] = useState<XpMode>('smart_photo');

  // Shared editable product preview / guided fields
  const [nameFr, setNameFr] = useState('');
  const [nameDe, setNameDe] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [subtitleFr, setSubtitleFr] = useState('');
  const [descriptionFr, setDescriptionFr] = useState('');
  const [descriptionDe, setDescriptionDe] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [category, setCategory] = useState<ProductCategory>('ebikes');
  const [sku, setSku] = useState('');
  const [priceEur, setPriceEur] = useState<number>(1695);
  const [applyMinus26, setApplyMinus26] = useState<boolean>(false);
  const [weightKg, setWeightKg] = useState<number>(21.5);
  const [stockCount, setStockCount] = useState<number>(6);
  const [supplierId, setSupplierId] = useState<string>(
    suppliers[0]?.id || 'sup-lyon-vae'
  );
  const [modeExpedition, setModeExpedition] =
    useState<ExpeditionMode>('stock_propre');
  const [emailFabricant, setEmailFabricant] = useState<string>('');
  const [compatibiliteTagsRaw, setCompatibiliteTagsRaw] = useState<string>('');

  // Multi-photo gallery & video
  const [photos, setPhotos] = useState<string[]>([
    imagePresets[0]?.url || DEFAULT_IMAGE,
  ]);
  const [urlInput, setUrlInput] = useState('');
  const [videoUrl, setVideoUrl] = useState('');

  // Enriched specs & highlights
  const [rangeText, setRangeText] = useState('120 km');
  const [speedText, setSpeedText] = useState('25 km/h');
  const [powerText, setPowerText] = useState('250 W (85 Nm)');
  const [chargingText, setChargingText] = useState('3h30');
  const [homologationText, setHomologationText] = useState(
    'CE EN 15194 · VAE 25 km/h'
  );
  const [specs, setSpecs] = useState<ProductSpec[]>([]);
  const [colorLabelFr, setColorLabelFr] = useState('Gris Anthracite');
  const [colorHex, setColorHex] = useState('#1E293B');
  const [batteryLabelFr, setBatteryLabelFr] = useState('Batterie 630 Wh');

  // Batch CSV/JSON import state
  const [batchFormat, setBatchFormat] = useState<'csv' | 'json'>('csv');
  const [batchRaw, setBatchRaw] = useState('');
  const [columnMapping, setColumnMapping] = useState<Partial<CsvColumnMapping>>({});
  const [isImportingBatch, setIsImportingBatch] = useState(false);
  const [cloudBatchProgress, setCloudBatchProgress] = useState<{
    percent: number;
    label: string;
  } | null>(null);
  const [defaultImportCategory, setDefaultImportCategory] = useState<string>(
    WEB_SCRAPER_DEFAULT_CATEGORIES[0]
  );
  const [rawWebScraperSource, setRawWebScraperSource] = useState<string>('');
  const [webScraperStats, setWebScraperStats] =
    useState<WebScraperCleanStats | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [photoUploadProgress, setPhotoUploadProgress] = useState<number | null>(null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [videoUploadProgress, setVideoUploadProgress] = useState<number | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const parseJsonSafely = <T,>(raw: string): T | null => {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  };

  const handlePhotoFilesUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setAiError(null);
    setAiStatus(null);
    setIsUploadingPhotos(true);
    setPhotoUploadProgress(0);
    try {
      const uploadedUrls: string[] = [];
      let hostedCount = 0;
      let cloudinaryCount = 0;
      const list = Array.from(files).slice(0, 7);
      for (let i = 0; i < list.length; i++) {
        const file = list[i];
        const res = await uploadAdminMediaFile(file, token, {
          optimizeImageFallback: true,
          onProgress: (pct) => {
            const overall = Math.round(((i + pct / 100) / list.length) * 100);
            setPhotoUploadProgress(overall);
          },
        });
        if (res.mediaType === 'video') {
          setVideoUrl(res.url);
        } else {
          uploadedUrls.push(res.url);
        }
        if (res.hosted) hostedCount += 1;
        if (res.provider === 'cloudinary') cloudinaryCount += 1;
      }
      if (uploadedUrls.length > 0) {
        setPhotos((prev) => {
          const cleaned = prev.filter((p) => p.trim().length > 0);
          const wasOnlyDefault =
            cleaned.length === 1 && cleaned[0] === imagePresets[0]?.url;
          return wasOnlyDefault ? uploadedUrls : [...uploadedUrls, ...cleaned];
        });
      }
      if (cloudinaryCount > 0) {
        setAiStatus(
          `${cloudinaryCount} média(s) envoyé(s) sur Cloudinary (f_auto,q_auto WebP/AVIF).`
        );
      } else if (hostedCount > 0) {
        setAiStatus(
          `${hostedCount} média(s) hébergé(s) automatiquement (/uploads).`
        );
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Erreur lors du chargement des médias.'
      );
    } finally {
      setIsUploadingPhotos(false);
      window.setTimeout(() => setPhotoUploadProgress(null), 900);
      e.target.value = '';
    }
  };

  const handleProductVideoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAiError(null);
    setAiStatus(null);
    setIsUploadingVideo(true);
    setVideoUploadProgress(0);
    try {
      const res = await uploadAdminMediaFile(file, token, {
        optimizeImageFallback: false,
        onProgress: (pct) => setVideoUploadProgress(pct),
      });
      setVideoUrl(res.url);
      setAiStatus(
        res.provider === 'cloudinary'
          ? 'Vidéo produit importée sur Cloudinary ! Aperçu prêt ci-dessous.'
          : 'Vidéo produit hébergée (/uploads) ! Aperçu prêt ci-dessous.'
      );
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Erreur lors du téléversement de la vidéo.'
      );
    } finally {
      setIsUploadingVideo(false);
      window.setTimeout(() => setVideoUploadProgress(null), 900);
      e.target.value = '';
    }
  };

  const handleAddPhotoUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setPhotos((prev) => [trimmed, ...prev.filter((p) => p !== trimmed)]);
    setUrlInput('');
  };

  const handleAnalyzeWithXpAkontche = async () => {
    const primaryPhoto = photos[0]?.trim();
    if (mode === 'smart_photo' && !primaryPhoto) {
      setAiError(
        'Ajoutez ou sélectionnez au moins une photo produit pour lancer XP AKONTCHE.'
      );
      return;
    }
    if (
      mode === 'guided_form' &&
      !descriptionFr.trim() &&
      !nameFr.trim() &&
      !primaryPhoto
    ) {
      setAiError(
        'Saisissez une description générale ou ajoutez une photo pour structurer la fiche.'
      );
      return;
    }
    if (!token) {
      setAiError(
        'Session administrateur absente. Veuillez vous connecter pour utiliser XP AKONTCHE.'
      );
      return;
    }

    const applyAnalyzeResult = (r: XpAnalyzeResult) => {
      setNameFr(r.name.fr);
      setNameDe(r.name.de);
      setNameEn(r.name.en);
      setSubtitleFr(r.subtitle.fr);
      setDescriptionFr(r.description.fr);
      setDescriptionDe(r.description.de);
      setDescriptionEn(r.description.en);
      setCategory(r.category);
      if (r.priceEur > 0 && (mode === 'smart_photo' || !priceEur)) {
        setPriceEur(Math.round(r.priceEur));
      }
      if (r.weightKg > 0) setWeightKg(r.weightKg);
      if (Array.isArray(r.compatibiliteTags) && r.compatibiliteTags.length > 0) {
        setCompatibiliteTagsRaw(r.compatibiliteTags.join(', '));
      }
      setRangeText(r.highlights.range.fr);
      setSpeedText(r.highlights.maxSpeed.fr);
      setPowerText(r.highlights.power.fr);
      setChargingText(r.highlights.chargingTime?.fr || '4h00');
      setHomologationText(r.homologation.fr);
      setSpecs(r.specs || []);
      if (r.colorLabelFr) setColorLabelFr(r.colorLabelFr);
      if (r.colorHex) setColorHex(r.colorHex);
      if (r.batteryLabelFr) setBatteryLabelFr(r.batteryLabelFr);

      if (r.category === 'quadricycles') {
        const l6e = suppliers.find((s) => s.id.includes('l6e'));
        if (l6e) setSupplierId(l6e.id);
      } else if (r.category === 'accessories') {
        const acc = suppliers.find((s) => s.id.includes('powercell'));
        if (acc) setSupplierId(acc.id);
      }

      const modeBadge =
        r.analysisMode === 'gemini' || r.analysisMode === 'gemini-vision'
          ? 'Analyse multimodale Gemini'
          : 'Analyse intelligente XP AKONTCHE';
      setAiStatus(
        `${modeBadge} terminée avec succès. Vérifiez les champs ci-dessous puis publiez.`
      );
    };

    const runClientSmartAnalysis = () => {
      const localResult = runLocalXpAnalyze({
        nameHint: nameFr.trim() || undefined,
        description: descriptionFr.trim() || undefined,
        imageUrl: primaryPhoto,
        priceHintEur: priceEur > 0 ? priceEur : undefined,
        categoryHint: category,
      });
      applyAnalyzeResult(localResult);
    };

    if (token === 'local-admin-session') {
      runClientSmartAnalysis();
      return;
    }

    setIsAnalyzing(true);
    setAiError(null);
    setAiStatus(null);

    try {
      const res = await fetch('/api/admin/xp-akontche/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          imageDataUrl: primaryPhoto?.startsWith('data:image/')
            ? primaryPhoto
            : undefined,
          imageUrl:
            primaryPhoto && !primaryPhoto.startsWith('data:image/')
              ? primaryPhoto
              : undefined,
          description: descriptionFr.trim() || undefined,
          nameHint: nameFr.trim() || undefined,
          priceHintEur: priceEur > 0 ? priceEur : undefined,
          categoryHint: category,
        }),
      });

      const parsed = await safeParseJson<{
        result?: XpAnalyzeResult;
        error?: string;
      }>(res);

      if (parsed.apiUnavailable) {
        runClientSmartAnalysis();
        return;
      }

      if (res.status === 401) {
        setAiError(
          parsed.error ||
            'Session administrateur expirée ou non reconnue. Reconnectez-vous via Espace Client.'
        );
        return;
      }
      if (res.status === 403) {
        setAiError(
          parsed.error ||
            'Votre rôle staff ne dispose pas de la permission "XP AKONTCHE".'
        );
        return;
      }

      if (!parsed.ok || !parsed.data?.result) {
        runClientSmartAnalysis();
        return;
      }

      applyAnalyzeResult(parsed.data.result);
    } catch {
      runClientSmartAnalysis();
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleExportCatalog = async (format: 'csv' | 'json') => {
    setAiError(null);
    const triggerClientExport = async () => {
      let catalogList: Product[] = SEED_PRODUCTS;
      try {
        const fetched = await fetchCatalogProducts();
        if (Array.isArray(fetched) && fetched.length > 0) {
          catalogList = fetched;
        }
      } catch {
        // use seed
      }
      let content = '';
      let mime = 'application/json;charset=utf-8';
      if (format === 'json') {
        content = JSON.stringify(catalogList, null, 2);
      } else {
        mime = 'text/csv;charset=utf-8';
        const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const header = ['id', 'sku', 'category', 'name_fr', 'price_eur', 'weight_kg', 'stock_count', 'in_stock', 'supplier_id'].join(',');
        const rows = catalogList.map((p) =>
          [p.id, p.sku, p.category, p.name.fr, p.priceEur, p.weightKg, p.stockCount, p.inStock, p.supplierId || ''].map(esc).join(',')
        );
        content = [header, ...rows].join('\n');
      }
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = format === 'csv' ? 'catalogue-libertysport.csv' : 'catalogue-libertysport.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setAiStatus(`Export ${format.toUpperCase()} généré (${catalogList.length} articles).`);
    };

    if (token === 'local-admin-session') {
      await triggerClientExport();
      return;
    }

    try {
      const res = await fetch(`/api/admin/products/export?format=${format}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.status === 404 || ct.includes('text/html')) {
        await triggerClientExport();
        return;
      }
      if (!res.ok) {
        const txt = await res.text();
        const errJson = parseJsonSafely<{ error?: string }>(txt);
        setAiError(errJson?.error || `Export impossible (${res.status}).`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        format === 'csv'
          ? 'catalogue-libertysport.csv'
          : 'catalogue-libertysport.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setAiStatus(`Export ${format.toUpperCase()} téléchargé avec succès.`);
    } catch {
      await triggerClientExport();
    }
  };

  const csvPreviewTable =
    batchFormat === 'csv' && batchRaw.trim()
      ? parseCsvTable(batchRaw)
      : { delimiter: ';', headers: [], rows: [] };

  const applyRawCsvContent = (text: string) => {
    const tbl = parseCsvTable(text);
    if (tbl.headers.length > 0 && isWebScraperRawCsvHeaders(tbl.headers)) {
      applyCleanedWebScraperContent(text);
      return;
    }
    setBatchRaw(text);
    if (tbl.headers.length > 0) {
      setColumnMapping(autoDetectCsvMapping(tbl.headers));
    }
  };

  const handleDownloadCsvTemplate = () => {
    const csv = generateSampleCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modele-import-catalogue-12-colonnes.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setAiStatus(
      'Modèle CSV (12 colonnes · séparateur ;) téléchargé. Ouvrez-le dans Excel ou LibreOffice.'
    );
  };

  const handleBatchFileLoad = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawWebScraperSource('');
    setWebScraperStats(null);
    if (file.name.toLowerCase().endsWith('.json')) {
      setBatchFormat('json');
      setBatchRaw(text);
    } else {
      setBatchFormat('csv');
      applyRawCsvContent(text);
    }
    e.target.value = '';
  };

  const applyCleanedWebScraperContent = (
    rawText: string,
    categoryOverride?: string
  ) => {
    const targetCategory = categoryOverride ?? defaultImportCategory;
    const { cleanedCsv, stats } = cleanWebScraperRawCsv(rawText, targetCategory);
    setBatchFormat('csv');
    setRawWebScraperSource(rawText);
    setWebScraperStats(stats);
    setBatchRaw(cleanedCsv);
    const cleanedTbl = parseCsvTable(cleanedCsv);
    if (cleanedTbl.headers.length > 0) {
      setColumnMapping(autoDetectCsvMapping(cleanedTbl.headers));
    }
    if (stats.productsCleaned > 0) {
      setAiError(null);
      setAiStatus(
        `Nettoyage Web Scraper terminé : ${stats.productsCleaned} produit(s) nettoyé(s), ${stats.hdPhotosConverted} photo(s) HD convertie(s), ${stats.skusGenerated} SKU généré(s).`
      );
    } else {
      setAiError(
        'Aucune ligne produit exploitable détectée dans ce fichier Web Scraper.'
      );
    }
  };

  const handleWebScraperFileLoad = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    applyCleanedWebScraperContent(text);
    e.target.value = '';
  };

  const prepareEffectiveBatchPayload = () => {
    if (batchFormat === 'json') {
      return { effectiveRaw: batchRaw, effectiveMapping: undefined };
    }
    let effectiveRaw = batchRaw;
    let tbl = parseCsvTable(effectiveRaw);
    if (tbl.headers.length > 0 && isWebScraperRawCsvHeaders(tbl.headers)) {
      const { cleanedCsv } = cleanWebScraperRawCsv(effectiveRaw, defaultImportCategory);
      effectiveRaw = cleanedCsv;
      tbl = parseCsvTable(effectiveRaw);
    }
    const detected =
      tbl.headers.length > 0 ? autoDetectCsvMapping(tbl.headers) : {};
    const effectiveMapping: Partial<CsvColumnMapping> = {
      ...detected,
      ...Object.fromEntries(
        Object.entries(columnMapping).filter(
          ([, v]) => typeof v === 'string' && v.trim().length > 0
        )
      ),
    };
    return { effectiveRaw, effectiveMapping };
  };

  const handleRunBatchImport = async () => {
    if (!batchRaw.trim()) {
      setAiError('Collez un contenu CSV/JSON ou chargez un fichier d’import.');
      return;
    }
    if (!token || token === 'local-admin-session') {
      setAiError(
        'Session serveur administrateur requise pour transférer les médias vers le cloud et enregistrer les produits dans Supabase.'
      );
      return;
    }

    setIsImportingBatch(true);
    setAiError(null);
    setAiStatus(null);
    setCloudBatchProgress({
      percent: 5,
      label: 'Analyse et normalisation du fichier catalogue…',
    });

    const { effectiveRaw, effectiveMapping } = prepareEffectiveBatchPayload();
    try {
      let rawRows: Record<string, unknown>[] = [];
      if (batchFormat === 'json') {
        const decoded = parseJsonSafely<unknown>(effectiveRaw);
        const arr = Array.isArray(decoded)
          ? decoded
          : (decoded as { products?: unknown[] } | null)?.products || [];
        if (!Array.isArray(arr)) {
          setAiError('Format JSON invalide.');
          return;
        }
        rawRows = arr as Record<string, unknown>[];
      } else {
        rawRows = parseCsvTable(effectiveRaw).rows;
      }

      const builtItems: Product[] = [];
      for (let idx = 0; idx < rawRows.length; idx += 1) {
        const norm = normalizeImportRow(rawRows[idx], effectiveMapping, idx);
        if (!norm) continue;
        builtItems.push(buildProductFromNormalizedRow(norm));
      }

      if (builtItems.length === 0) {
        setAiError(
          'Aucune ligne produit exploitable détectée (Nom / colonnes obligatoires manquantes).'
        );
        return;
      }

      let totalMigrated = 0;
      let totalFailed = 0;
      for (let i = 0; i < builtItems.length; i += 1) {
        const item = builtItems[i];
        setCloudBatchProgress({
          percent: Math.round(((i + 0.2) / builtItems.length) * 88),
          label: `Migration Cloudinary (${i + 1}/${builtItems.length}) : ${item.name.fr.slice(0, 32)}…`,
        });
        const migrated = await migrateProductMediaToCloud(
          {
            image: item.image,
            gallery: item.gallery,
            videoUrl: item.videoUrl,
          },
          token
        );
        item.image = migrated.image || item.image;
        item.gallery =
          migrated.gallery.length > 0 ? migrated.gallery : item.gallery;
        item.videoUrl = migrated.videoUrl || undefined;
        totalMigrated += migrated.migratedCount;
        totalFailed += migrated.failedCount;
      }

      setCloudBatchProgress({
        percent: 94,
        label: 'Enregistrement dans Supabase…',
      });

      const res = await fetch('/api/admin/products/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          items: builtItems,
          defaultCategory: defaultImportCategory,
        }),
      });
      const parsed = await safeParseJson<{
        importedCount?: number;
        products?: Product[];
        supabaseSynced?: boolean;
        error?: string;
      }>(res);
      if (parsed.apiUnavailable || !parsed.ok || !parsed.data?.products) {
        setAiError(
          parsed.error ||
            `Échec de l’importation Supabase (${res.status}). Vérifiez votre connexion et les données.`
        );
        return;
      }

      setCloudBatchProgress({
        percent: 100,
        label: 'Import terminé !',
      });
      onCatalogImported?.(parsed.data.products);
      setAiStatus(
        `${parsed.data.importedCount || builtItems.length} article(s) importé(s) · ${totalMigrated} média(s) transféré(s) vers le cloud${
          totalFailed > 0 ? ` (${totalFailed} média(s) conservé(s) en secours)` : ''
        } · Enregistré(s) dans Supabase.`
      );
      setBatchRaw('');
      setColumnMapping({});
      setRawWebScraperSource('');
      setWebScraperStats(null);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Erreur réseau lors de la migration cloud et de l’import Supabase.'
      );
    } finally {
      setIsImportingBatch(false);
      window.setTimeout(() => setCloudBatchProgress(null), 1100);
    }
  };

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || token === 'local-admin-session') {
      setAiError(
        'Session serveur administrateur requise pour publier un produit dans Supabase.'
      );
      return;
    }

    const resolvedTitleFr =
      nameFr.trim() ||
      descriptionFr.trim().split(/[.!?\n]/)[0]?.slice(0, 68) ||
      'Nouveau modèle électrique';
    const rawGallery = photos.filter((p) => p.trim().length > 0);
    const rawMainImg = rawGallery[0] || imagePresets[0]?.url || DEFAULT_IMAGE;
    const rawVideo = videoUrl.trim();
    const finalPrice = applyMinus26
      ? Math.max(1, Math.round(priceEur * 0.74))
      : Math.max(1, Math.round(priceEur));
    const stockNum = Math.max(0, Math.round(Number(stockCount)));
    const weightNum = Math.max(0.1, Number(weightKg) || 20);
    const parsedTags = compatibiliteTagsRaw
      .split(/[,;]/)
      .map((s) => s.trim())
      .filter(Boolean);

    setIsPublishing(true);
    setAiError(null);
    try {
      const migrated = await migrateProductMediaToCloud(
        {
          image: rawMainImg,
          gallery: rawGallery.length > 0 ? rawGallery : [rawMainImg],
          videoUrl: rawVideo || undefined,
        },
        token
      );
      const gallery =
        migrated.gallery.length > 0 ? migrated.gallery : [migrated.image || rawMainImg];
      const mainImg = migrated.image || gallery[0] || rawMainImg;
      const finalVideoUrl = migrated.videoUrl || undefined;
      const subCategory =
        category === 'electric_scooters'
          ? /125|l3e/i.test(`${resolvedTitleFr} ${homologationText}`)
            ? 'Scooters 125cc équiv.'
            : 'Scooters Urbains 50cc équiv.'
          : undefined;

      const newProduct: Product = {
        id: `prod-xp-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
        sku:
          sku.trim() ||
          `XP-${category.slice(0, 2).toUpperCase()}-${Math.floor(
            1000 + Math.random() * 9000
          )}`,
        category,
        subCategory,
        isBulky:
          category === 'quadricycles' ||
          category === 'ebikes' ||
          category === 'electric_scooters',
        name: {
          fr: resolvedTitleFr,
          de: nameDe.trim() || resolvedTitleFr,
          en: nameEn.trim() || resolvedTitleFr,
        },
        subtitle: {
          fr:
            subtitleFr.trim() ||
            `Modèle ${
              category === 'quadricycles'
                ? 'L6e sans permis'
                : category === 'electric_scooters'
                ? 'Scooter Électrique CE L1e / L3e (50cc / 125cc)'
                : category === 'scooters'
                ? 'Trottinette CE EN 17128'
                : category === 'evolutive'
                ? 'Évolutif sans outil'
                : 'certifié CE'
            } · Préparé en France`,
          de:
            subtitleFr.trim() || 'Geprüftes Elektromodell · CE-Zertifizierung',
          en:
            subtitleFr.trim() || 'Certified electric mobility · Prepared in France',
        },
        description: {
          fr:
            descriptionFr.trim() ||
            'Produit ajouté via XP AKONTCHE : contrôlé sur banc d’essai en France avec garantie légale de conformité 2 ans.',
          de:
            descriptionDe.trim() ||
            descriptionFr.trim() ||
            'In Frankreich geprüftes Elektromodell mit 2 Jahren Garantie.',
          en:
            descriptionEn.trim() ||
            descriptionFr.trim() ||
            'Electric mobility model bench-tested in France with 2-year EU warranty.',
        },
        priceEur: finalPrice,
        weightKg: weightNum,
        image: mainImg,
        gallery,
        videoUrl: finalVideoUrl,
      inStock: stockNum > 0,
      stockCount: stockNum,
      rating: 4.9,
      reviewCount: 1,
      homologation: {
        fr: homologationText,
        de: homologationText,
        en: homologationText,
      },
      deliveryWindow: {
        fr:
          stockNum > 0
            ? 'Livraison assurée en 48–72h ouvrées'
            : 'Disponible sur réservation / précommande (15 jours)',
        de:
          stockNum > 0
            ? 'Versicherter Versand in 48–72 Std.'
            : 'Auf Vorbestellung / Reservierung verfügbar (15 Tage)',
        en:
          stockNum > 0
            ? 'Insured delivery in 48–72 business hours'
            : 'Available on reservation / pre-order (15 days)',
      },
      warranty: {
        fr: 'Garantie légale & constructeur 2 ans (France & UE)',
        de: '2 Jahre gesetzliche & Herstellergarantie',
        en: '2-year legal & manufacturer warranty',
      },
      highlights: {
        range: { fr: rangeText, de: rangeText, en: rangeText },
        maxSpeed: { fr: speedText, de: speedText, en: speedText },
        power: { fr: powerText, de: powerText, en: powerText },
        weight: {
          fr: `${weightNum} kg`,
          de: `${weightNum} kg`,
          en: `${weightNum} kg`,
        },
        chargingTime: {
          fr: chargingText,
          de: chargingText,
          en: chargingText,
        },
      },
      colorOptions: [
        {
          id: 'default-color',
          label: {
            fr: colorLabelFr || 'Anthracite',
            de: colorLabelFr || 'Anthrazit',
            en: colorLabelFr || 'Charcoal',
          },
          colorHex: /^#[0-9a-fA-F]{6}$/.test(colorHex) ? colorHex : '#1E293B',
          priceDeltaEur: 0,
          inStock: stockNum > 0,
        },
      ],
      batteryOptions: [
        {
          id: 'default-pack',
          label: {
            fr: batteryLabelFr || 'Configuration Standard',
            de: batteryLabelFr || 'Standard-Ausführung',
            en: batteryLabelFr || 'Standard Configuration',
          },
          priceDeltaEur: 0,
          inStock: stockNum > 0,
        },
      ],
      specs:
        specs.length > 0
          ? specs
          : [
              {
                label: { fr: 'Autonomie', de: 'Reichweite', en: 'Range' },
                value: { fr: rangeText, de: rangeText, en: rangeText },
              },
              {
                label: {
                  fr: 'Vitesse maximale',
                  de: 'Höchstgeschwindigkeit',
                  en: 'Max Speed',
                },
                value: { fr: speedText, de: speedText, en: speedText },
              },
              {
                label: {
                  fr: 'Puissance moteur',
                  de: 'Motorleistung',
                  en: 'Motor Power',
                },
                value: { fr: powerText, de: powerText, en: powerText },
              },
              {
                label: {
                  fr: 'Homologation CE',
                  de: 'EU/CE-Zulassung',
                  en: 'EU CE Homologation',
                },
                value: {
                  fr: homologationText,
                  de: homologationText,
                  en: homologationText,
                },
              },
            ],
      reviews: [],
      supplierId,
      modeExpedition,
      isDropship: modeExpedition === 'dropshipping',
      emailFabricant:
        modeExpedition === 'dropshipping' && emailFabricant.trim()
          ? emailFabricant.trim()
          : undefined,
      compatibiliteTags: parsedTags.length > 0 ? parsedTags : undefined,
      };

      await onPublishProduct(newProduct);
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <form
      onSubmit={handlePublish}
      className="bg-slate-50 border-2 border-[var(--brand-accent,#059669)]/30 rounded-xl p-5 space-y-5"
    >
      {/* Header & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#1E293B] text-[#10B981] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#1E293B] tracking-tight">
              Module XP AKONTCHE · Catalogue Intelligent &amp; Import CSV/JSON
            </h3>
            <p className="text-xs text-slate-600">
              Analyse visuelle native, fiche guidée avec tags de compatibilité
              ou import/export de lots CSV &amp; JSON.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('smart_photo')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'smart_photo'
                ? 'bg-[#1E293B] text-white'
                : 'text-slate-600 hover:text-[#1E293B]'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Champ Intelligent (Photo)</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('guided_form')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'guided_form'
                ? 'bg-[#1E293B] text-white'
                : 'text-slate-600 hover:text-[#1E293B]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Formulaire Guidé</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('batch_import')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'batch_import'
                ? 'bg-[#1E293B] text-white'
                : 'text-slate-600 hover:text-[#1E293B]'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Import / Export CSV &amp; JSON</span>
          </button>
        </div>
      </div>

      {/* Feedback messages */}
      {aiStatus && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#047857]">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{aiStatus}</span>
        </div>
      )}
      {aiError && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{aiError}</span>
        </div>
      )}

      {/* Batch CSV / JSON Mode with 12-Column Interactive Mapper */}
      {mode === 'batch_import' ? (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <div className="text-xs font-bold text-[#1E293B]">
                Importation Massive CSV / Excel (Mapper 12 Colonnes) &amp; JSON
              </div>
              <p className="text-[11px] text-slate-500">
                Supporte les séparateurs <code className="font-mono">;</code>,{' '}
                <code className="font-mono">,</code>, tabulation, virgules décimales FR, calcul automatique HT / TVA / TTC, JSON Caractéristiques &amp; multi-images.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadCsvTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-[#065F46] cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Télécharger Modèle CSV (12 col.)</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportCatalog('csv')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exporter CSV</span>
              </button>
              <button
                type="button"
                onClick={() => handleExportCatalog('json')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exporter JSON</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={batchFormat}
              onChange={(e) => setBatchFormat(e.target.value as 'csv' | 'json')}
              className="px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white"
            >
              <option value="csv">Format CSV / Excel (; , tab auto-détecté)</option>
              <option value="json">Format JSON (tableau ou &#123;products&#125;)</option>
            </select>

            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Charger un fichier .csv / .txt / .json</span>
              <input
                type="file"
                accept=".csv,.txt,.tsv,.json,text/csv,application/json"
                onChange={handleBatchFileLoad}
                className="sr-only"
              />
            </label>

            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold shadow-xs cursor-pointer">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Import Brut Web Scraper (Nettoyage Auto)</span>
              <input
                type="file"
                accept=".csv,.txt,.tsv,text/csv"
                onChange={handleWebScraperFileLoad}
                className="sr-only"
              />
            </label>

            {batchFormat === 'csv' && batchRaw.trim().length > 0 && !webScraperStats && (
              <button
                type="button"
                onClick={() => applyCleanedWebScraperContent(batchRaw)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-xs font-bold text-[#065F46] cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Nettoyer texte collé (Web Scraper)</span>
              </button>
            )}

            {batchFormat === 'csv' && csvPreviewTable.headers.length > 0 && (
              <span className="text-[11px] font-mono text-[#059669] bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded">
                {csvPreviewTable.rows.length} ligne(s) détectée(s) · Séparateur{' '}
                <strong>
                  {csvPreviewTable.delimiter === ';'
                    ? 'Point-virgule (;)'
                    : csvPreviewTable.delimiter === '\t'
                    ? 'Tabulation'
                    : 'Virgule (,)'}
                </strong>
              </span>
            )}
          </div>

          {/* Catégorie par défaut pour l'import brut Web Scraper */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <label
                htmlFor="xp-default-import-cat"
                className="text-xs font-bold text-[#1E293B]"
              >
                Catégorie par défaut pour cet import :
              </label>
              <select
                id="xp-default-import-cat"
                value={defaultImportCategory}
                onChange={(e) => {
                  const nextCat = e.target.value;
                  setDefaultImportCategory(nextCat);
                  if (rawWebScraperSource) {
                    applyCleanedWebScraperContent(rawWebScraperSource, nextCat);
                  }
                }}
                className="px-3 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-[#1E293B]"
              >
                {WEB_SCRAPER_DEFAULT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-slate-500">
              Remplit automatiquement « Catégorie » si absente, convertit les images &lt; 800 px en{' '}
              <code className="font-mono font-semibold text-emerald-700">1200 px HD</code> et génère{' '}
              <code className="font-mono font-semibold text-slate-700">IMP-001…</code>
            </p>
          </div>

          {webScraperStats && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#065F46] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[#059669]" />
                  <span>Résumé Nettoyage Auto Web Scraper</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <span className="px-2.5 py-1 rounded bg-white border border-emerald-200 text-[#065F46] tabular-nums">
                    {webScraperStats.productsCleaned} produits nettoyés
                  </span>
                  <span className="px-2.5 py-1 rounded bg-white border border-emerald-200 text-[#065F46] tabular-nums">
                    {webScraperStats.hdPhotosConverted} photos HD converties
                    {webScraperStats.totalPhotos > 0
                      ? ` (${webScraperStats.totalPhotos} au total)`
                      : ''}
                  </span>
                  <span className="px-2.5 py-1 rounded bg-white border border-emerald-200 text-[#065F46] tabular-nums">
                    {webScraperStats.skusGenerated} SKU générés
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-emerald-900/80">
                <span>Colonnes détectées :</span>
                {webScraperStats.detectedColumns.nameCol && (
                  <span className="px-2 py-0.5 rounded bg-white/80 border border-emerald-200 font-mono">
                    Nom ← {webScraperStats.detectedColumns.nameCol}
                  </span>
                )}
                {webScraperStats.detectedColumns.priceCol && (
                  <span className="px-2 py-0.5 rounded bg-white/80 border border-emerald-200 font-mono">
                    Prix ← {webScraperStats.detectedColumns.priceCol}
                  </span>
                )}
                {webScraperStats.detectedColumns.specsCol && (
                  <span className="px-2 py-0.5 rounded bg-white/80 border border-emerald-200 font-mono">
                    Specs ← {webScraperStats.detectedColumns.specsCol}
                  </span>
                )}
                {webScraperStats.detectedColumns.imageCols.length > 0 && (
                  <span className="px-2 py-0.5 rounded bg-white/80 border border-emerald-200 font-mono">
                    Images ← {webScraperStats.detectedColumns.imageCols.join(', ')}
                  </span>
                )}
              </div>
            </div>
          )}

          <textarea
            rows={5}
            value={batchRaw}
            onChange={(e) => {
              setWebScraperStats(null);
              setRawWebScraperSource('');
              if (batchFormat === 'csv') {
                applyRawCsvContent(e.target.value);
              } else {
                setBatchRaw(e.target.value);
              }
            }}
            placeholder={
              batchFormat === 'csv'
                ? 'SKU;EAN;Nom;Catégorie;Prix HT;TVA (%);Prix TTC;Stock;Poids;Dimensions;Description;JSON Caractéristiques;URLs Images\nLS-VTT-PRO;3760111222333;VTT Électrique Enduro 800Wh;vtt;2499,17;20;2999;6;23,5;185x72x108 cm;"VTT tout-suspendu Bosch 85 Nm";"{""Moteur"":""Bosch CX 85 Nm"",""Autonomie"":""110 km""}";/src/assets/images/bike_urban_pro_1795076866358.jpg'
                : '{"products":[{"sku":"CEC-TR-09","category":"scooters","name":{"fr":"Trottinette City S9"},"priceEur":499,"weightKg":15.5,"stockCount":8}]}'
            }
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-slate-50"
          />

          {/* Interactive 12-Field Column Mapping Grid */}
          {batchFormat === 'csv' && csvPreviewTable.headers.length > 0 && (
            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#1E293B]">
                    Correspondance Interactive des 12+ Colonnes Catalogue
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Les en-têtes sont pré-associés automatiquement. Ajustez les correspondances avant l’import en 1 clic.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setColumnMapping(autoDetectCsvMapping(csvPreviewTable.headers))
                  }
                  className="px-2.5 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Ré-auto-détecter
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {CSV_MAPPING_FIELDS.map((field) => (
                  <div key={field.key} className="bg-white border border-slate-200 rounded-lg p-2">
                    <label className="block text-[11px] font-bold text-[#1E293B] mb-1">
                      {field.label}
                    </label>
                    <select
                      value={columnMapping[field.key] ?? ''}
                      onChange={(e) =>
                        setColumnMapping((prev) => ({
                          ...prev,
                          [field.key]: e.target.value,
                        }))
                      }
                      className="w-full px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                    >
                      <option value="">— Ignorer / Auto —</option>
                      {csvPreviewTable.headers.map((header) => (
                        <option key={`${field.key}-${header}`} value={header}>
                          {header}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              {/* Live Cleaned Preview */}
              {csvPreviewTable.rows.length > 0 && (
                <div className="overflow-x-auto max-h-96 border border-slate-200 rounded-lg bg-white">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead className="sticky top-0 z-10">
                      <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                        <th className="py-2 px-2.5 font-bold">SKU / EAN</th>
                        <th className="py-2 px-2.5 font-bold">Nom &amp; Segment</th>
                        <th className="py-2 px-2.5 font-bold">HT → TVA → TTC</th>
                        <th className="py-2 px-2.5 font-bold">Stock / Poids</th>
                        <th className="py-2 px-2.5 font-bold">Specs &amp; Photos HD</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {csvPreviewTable.rows
                        .slice(0, webScraperStats ? 50 : 10)
                        .map((rawRow, idx) => {
                          const preview = normalizeImportRow(
                            rawRow,
                            columnMapping,
                            idx
                          );
                          if (!preview) {
                            return (
                              <tr key={`prev-${idx}`} className="bg-amber-50/50">
                                <td colSpan={5} className="py-2 px-2.5 text-amber-800">
                                  Ligne {idx + 1} ignorée (Nom manquant dans la colonne mappée)
                                </td>
                              </tr>
                            );
                          }
                          return (
                            <tr key={`prev-${idx}`}>
                              <td className="py-2 px-2.5 font-mono text-slate-700">
                                <div className="font-bold">{preview.sku}</div>
                                {preview.ean && (
                                  <div className="text-[10px] text-slate-500">
                                    EAN {preview.ean}
                                  </div>
                                )}
                              </td>
                              <td className="py-2 px-2.5">
                                <div className="font-bold text-[#1E293B]">
                                  {preview.nameFr}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {preview.category}
                                  {preview.subCategory ? ` / ${preview.subCategory}` : ''}
                                </div>
                              </td>
                              <td className="py-2 px-2.5 font-mono">
                                {preview.priceHtEur.toFixed(2)} € HT +{' '}
                                {preview.vatRatePercent}% →{' '}
                                <strong className="text-[#059669]">
                                  {preview.priceEur.toFixed(2)} € TTC
                                </strong>
                              </td>
                              <td className="py-2 px-2.5 font-mono">
                                {preview.stockCount} u. · {preview.weightKg} kg
                                {preview.dimensions ? ` · ${preview.dimensions}` : ''}
                              </td>
                              <td className="py-2 px-2.5 text-slate-600">
                                <div className="flex items-center gap-2">
                                  {preview.image && (
                                    <img
                                      src={preview.image}
                                      alt={preview.nameFr}
                                      referrerPolicy="no-referrer"
                                      className="w-8 h-8 rounded object-cover border border-slate-200 shrink-0 bg-slate-100"
                                    />
                                  )}
                                  <span>
                                    {preview.specs.length} carac. ·{' '}
                                    {preview.gallery.length} photo(s)
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <MediaUploadProgress
            percent={cloudBatchProgress?.percent ?? null}
            label={cloudBatchProgress?.label || 'Migration cloud & sauvegarde Supabase…'}
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 cursor-pointer"
            >
              Fermer
            </button>
            <button
              type="button"
              disabled={!canEditCatalog || isImportingBatch}
              onClick={handleRunBatchImport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {isImportingBatch ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>
                {isImportingBatch
                  ? 'Migration cloud & import…'
                  : 'Importer en 1 clic dans le catalogue'}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Photos Upload & Multi-Gallery Manager */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#1E293B] flex items-center gap-1.5">
                  <ImagePlus className="w-4 h-4 text-[var(--brand-accent,#059669)]" />
                  <span>
                    {mode === 'smart_photo'
                      ? '1. Déposez ou sélectionnez la photo du produit pour XP AKONTCHE'
                      : 'Galerie Multi-Photos du produit (jusqu’à 6 photos)'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Formats JPG, PNG ou WebP acceptés · La première photo sert de
                  visuel principal et d’entrée pour l’analyse visuelle.
                </p>
              </div>

              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
                {isUploadingPhotos ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>
                  {isUploadingPhotos
                    ? 'Hébergement...'
                    : 'Importer & héberger photo(s)'}
                </span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  multiple
                  disabled={isUploadingPhotos}
                  onChange={handlePhotoFilesUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <MediaUploadProgress
              percent={photoUploadProgress}
              label="Envoi des médias produit vers Cloudinary..."
            />

            {/* Add URL or pick preset */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-6 flex gap-2">
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="Ou coller l’URL d’une photo produit (https://...)"
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
                <button
                  type="button"
                  onClick={handleAddPhotoUrl}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-[#1E293B] cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 inline mr-1" />
                  Ajouter
                </button>
              </div>
              <div className="sm:col-span-6">
                <select
                  aria-label="Choisir une photo de démonstration"
                  value=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    const val = e.target.value;
                    setPhotos((prev) => [
                      val,
                      ...prev.filter((p) => p !== val),
                    ]);
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">
                    + Ajouter un visuel depuis la bibliothèque atelier...
                  </option>
                  {imagePresets.map((preset) => (
                    <option key={preset.url} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Multi-photo Thumbnails */}
            {photos.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-1">
                {photos.map((src, idx) => (
                  <div
                    key={`${src.slice(0, 40)}-${idx}`}
                    className={`relative aspect-[4/3] rounded-lg overflow-hidden border-2 bg-slate-100 group ${
                      idx === 0
                        ? 'border-[var(--brand-accent,#059669)]'
                        : 'border-slate-200'
                    }`}
                  >
                    <img
                      src={src}
                      alt={`Photo ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    {idx === 0 && (
                      <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-[#059669] text-white text-[10px] font-bold">
                        Principale
                      </span>
                    )}
                    <div className="absolute top-1 right-1 flex gap-1">
                      {idx > 0 && (
                        <button
                          type="button"
                          title="Définir comme photo principale"
                          onClick={() =>
                            setPhotos((prev) => [
                              src,
                              ...prev.filter((_, i) => i !== idx),
                            ])
                          }
                          className="p-1 rounded bg-white/90 text-slate-700 hover:text-[#059669] cursor-pointer"
                        >
                          <Star className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        title="Retirer cette photo"
                        onClick={() =>
                          setPhotos((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1 rounded bg-white/90 text-rose-700 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Product Video Upload (Cloudinary) + Secondary YouTube Link */}
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#1E293B] flex items-center gap-1.5">
                  <Film className="w-4 h-4 text-[#059669]" />
                  <span>Vidéo de démonstration produit (Cloudinary ou YouTube)</span>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
                  {isUploadingVideo ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 text-[#10B981]" />
                  )}
                  <span>
                    {isUploadingVideo
                      ? 'Envoi vidéo...'
                      : 'Importer une vidéo (PC / Téléphone)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    disabled={isUploadingVideo}
                    onChange={handleProductVideoUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              <MediaUploadProgress
                percent={videoUploadProgress}
                label="Envoi de la vidéo produit..."
              />

              <div className="flex gap-2">
                <input
                  type="text"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="Ou coller manuellement un lien YouTube (https://www.youtube.com/watch?v=...) ou URL vidéo"
                  className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
                {videoUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => setVideoUrl('')}
                    className="px-3 py-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                  >
                    Retirer
                  </button>
                )}
              </div>

              {(() => {
                const parsedVid = parseSafeVideoSource(videoUrl);
                if (!parsedVid) return null;
                return (
                  <div className="rounded-lg overflow-hidden border border-slate-300 bg-black max-w-sm">
                    {parsedVid.kind === 'youtube' ? (
                      <iframe
                        src={parsedVid.src}
                        title="Aperçu vidéo produit"
                        className="w-full aspect-video border-0"
                        allow="autoplay; encrypted-media; picture-in-picture"
                        allowFullScreen
                      />
                    ) : (
                      <video
                        src={parsedVid.src}
                        controls
                        muted
                        playsInline
                        className="w-full max-h-48 object-cover"
                      />
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Smart AI Trigger Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <div className="text-[11px] text-slate-600">
                {mode === 'smart_photo'
                  ? 'XP AKONTCHE identifie le modèle sur la photo et génère la fiche technique complète (FR / DE / EN).'
                  : 'Collez votre description générale ci-dessous et cliquez pour auto-structurer les caractéristiques.'}
              </div>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleAnalyzeWithXpAkontche}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] disabled:opacity-60 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                {isAnalyzing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                <span>
                  {isAnalyzing
                    ? 'Analyse XP AKONTCHE en cours...'
                    : mode === 'smart_photo'
                    ? 'Rechercher & Adapter la fiche avec XP AKONTCHE'
                    : 'Structurer la description avec XP AKONTCHE'}
                </span>
              </button>
            </div>
          </div>

          {/* Product Form Fields */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nom du produit (FR) *
                </label>
                <input
                  type="text"
                  required
                  value={nameFr}
                  onChange={(e) => setNameFr(e.target.value)}
                  placeholder="Ex : Aero S3 Pro — Trottinette Électrique"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catégorie (6 Univers) *
                </label>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ProductCategory)
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="ebikes">Vélos Électriques (VAE)</option>
                  <option value="quadricycles">
                    Voitures Sans Permis (L6e)
                  </option>
                  <option value="electric_scooters">
                    Scooters Électriques (50cc / 125cc)
                  </option>
                  <option value="scooters">Trottinettes Électriques</option>
                  <option value="evolutive">
                    Engins Évolutifs (4-en-1 / 6-en-1)
                  </option>
                  <option value="accessories">Accessoires &amp; Pièces</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Référence SKU
                </label>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Auto si vide"
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description générale du produit
                </label>
                <textarea
                  rows={3}
                  value={descriptionFr}
                  onChange={(e) => setDescriptionFr(e.target.value)}
                  placeholder="Décrivez le véhicule ou équipement (moteur, batterie, freins, transformation sans outil, usage)..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prix TTC (€) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={priceEur}
                  onChange={(e) => setPriceEur(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
                <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyMinus26}
                    onChange={(e) => setApplyMinus26(e.target.checked)}
                    className="accent-[var(--brand-accent,#059669)]"
                  />
                  <span>
                    Appliquer -26 % ({Math.round(priceEur * 0.74)} €)
                  </span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Poids (kg)
                </label>
                <input
                  type="number"
                  min={0.1}
                  step={0.1}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Stock initial (0 = Précommande)
                </label>
                <input
                  type="number"
                  min={0}
                  value={stockCount}
                  onChange={(e) => setStockCount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fournisseur partenaire
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {suppliers.map((sup) => (
                    <option key={sup.id} value={sup.id}>
                      {sup.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mode d&apos;expédition *
                </label>
                <select
                  value={modeExpedition}
                  onChange={(e) => {
                    const next = e.target.value as ExpeditionMode;
                    setModeExpedition(next);
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-semibold text-[#1E293B]"
                >
                  <option value="stock_propre">
                    stock_propre (Stock propre entrepôt)
                  </option>
                  <option value="dropshipping">
                    dropshipping (Expédition fabricant)
                  </option>
                </select>
              </div>

              {modeExpedition === 'dropshipping' && (
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    E-mail du fabricant (Dropshipping) *
                  </label>
                  <input
                    type="email"
                    required
                    value={emailFabricant}
                    onChange={(e) => setEmailFabricant(e.target.value)}
                    placeholder="expedition@fabricant-partenaire.com"
                    className="w-full px-3 py-2 text-xs border border-emerald-300 rounded-lg bg-emerald-50/40 font-mono"
                  />
                </div>
              )}

              <div className="sm:col-span-2 lg:col-span-4">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  <Tags className="w-3.5 h-3.5 inline mr-1 text-slate-500" />
                  Tags de compatibilité Garage Virtuel (séparés par des virgules)
                </label>
                <input
                  type="text"
                  value={compatibiliteTagsRaw}
                  onChange={(e) => setCompatibiliteTagsRaw(e.target.value)}
                  placeholder="Ex : Urban Glide S7, Aero S3 Pro, Trail GT 1000, Quadricycle L6e"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>

              {/* Technical Highlights */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Autonomie / Âge
                </label>
                <input
                  type="text"
                  value={rangeText}
                  onChange={(e) => setRangeText(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vitesse max / Usage
                </label>
                <input
                  type="text"
                  value={speedText}
                  onChange={(e) => setSpeedText(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Puissance moteur / Charge
                </label>
                <input
                  type="text"
                  value={powerText}
                  onChange={(e) => setPowerText(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Homologation CE
                </label>
                <input
                  type="text"
                  value={homologationText}
                  onChange={(e) => setHomologationText(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isPublishing || !canEditCatalog}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#1E293B] hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {isPublishing
                    ? 'Publication...'
                    : 'Publier dans le catalogue XP AKONTCHE'}
                </span>
              </button>
            </div>
          </div>
        </>
      )}
    </form>
  );
}
