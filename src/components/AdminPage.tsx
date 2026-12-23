import { useState, useEffect, useCallback, FormEvent, ChangeEvent } from 'react';
import {
  Lock,
  ArrowLeft,
  LogOut,
  Building2,
  CreditCard,
  Truck,
  Package,
  ShoppingCart,
  Eye,
  EyeOff,
  Check,
  Plus,
  Copy,
  Trash2,
  FileDown,
  FileSpreadsheet,
  AlertCircle,
  Save,
  Users,
  Mail,
  RotateCcw,
  Palette,
  Upload,
  ShieldCheck,
  Sparkles,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon,
  Loader2,
  FolderOpen,
  Wallet,
  Sliders,
  KeyRound,
  UserCog,
  BellRing,
  Globe,
  ImagePlus,
  Video,
  Star,
  X,
  DownloadCloud,
  Tag,
  LayoutTemplate,
  LayoutDashboard,
  Eraser,
  Archive,
  Search,
} from 'lucide-react';
import type {
  AdminSessionInfo,
  AdminStockAlert,
  EmailDispatchLog,
  ExpeditionMode,
  HeroSlide,
  HostedMediaItem,
  OrderFulfillmentStatus,
  OrderPaymentStatus,
  OrderRecord,
  Product,
  ProductCategory,
  StaffPermissions,
  StoreSettings,
  SupplierPartner,
} from '../types/store';
import {
  getLocalFallbackOrders,
  mergeSettings,
  saveAdminSettings,
  saveLocalProductsSnapshot,
  syncProductToSupabase,
} from '../services/storeRepository';
import {
  getSavedEmailLogs,
  resolveProductSupplierId,
} from '../services/emailService';
import {
  deleteHostedMediaFile,
  fetchHostedMediaList,
  migrateProductMediaToCloud,
  uploadAdminMediaFile,
} from '../services/mediaUploadService';
import {
  downloadFrenchInvoicePdf,
  downloadPickingSlipPdf,
} from '../utils/invoicePdf';
import { exportOrdersToExcelCsv } from '../utils/exportCsv';
import { THEME_PRESETS, applyBrandingTheme } from '../utils/theme';
import {
  extractCityFromAddress,
  extractPostalCodeFromAddress,
} from '../utils/storeText';
import { XpAkontcheModule } from './XpAkontcheModule';
import { BulkPricingPanel } from './admin/BulkPricingPanel';
import {
  EDITORIAL_TAXONOMY,
  PARENT_CATEGORY_ORDER,
  getParentCategoryForEditorial,
  getParentCategoryLabel,
  resolveProductEditorialCategory,
  type EditorialCategoryId,
} from '../data/taxonomy';
import { CatalogReservePanel } from './admin/CatalogReservePanel';
import {
  countProductMedia,
  detectRecommendedFlagships,
} from '../utils/catalogIntelligence';
import {
  PaymentManagementModule,
  type PaymentHubSubSection,
} from './payments/PaymentManagementModule';
import { StaffRbacPanel } from './admin/StaffRbacPanel';
import { CustomizationStudioPanel } from './admin/CustomizationStudioPanel';
import { CommunicationsWorkflowPanel } from './admin/CommunicationsWorkflowPanel';
import { AiSourcingPanel } from './admin/AiSourcingPanel';
import { CatalogImporterPanel } from './admin/CatalogImporterPanel';
import { CampaignsManagerPanel } from './admin/CampaignsManagerPanel';
import { EmailTemplatesPanel } from './admin/EmailTemplatesPanel';
import { HomeLayoutManagerPanel } from './admin/HomeLayoutManagerPanel';
import { CatalogCleanupPanel } from './admin/CatalogCleanupPanel';
import { VideoFlowStudioPanel } from './admin/VideoFlowStudioPanel';
import { AdminOverviewDashboard } from './admin/AdminOverviewDashboard';
import { MediaUploadProgress } from './admin/MediaUploadProgress';
import { parseSafeVideoSource } from '../utils/videoUrl';
import {
  authenticateLocalStaff,
  changeLocalStaffPassword,
  safeParseJson,
} from '../services/localAdminFallback';
import { AdminTaskBar, AdminTaskProvider } from '../context/AdminTaskContext';

interface AdminPageProps {
  products: Product[];
  settings: StoreSettings;
  initialToken?: string | null;
  initialSession?: AdminSessionInfo | null;
  onTokenChange?: (token: string | null) => void;
  onSessionChange?: (session: AdminSessionInfo | null) => void;
  onBackToStore: () => void;
  onProductsUpdated: (products: Product[]) => void;
  onSettingsUpdated: (settings: StoreSettings) => void;
}

type AdminTab =
  | 'overview'
  | 'legal'
  | 'studio'
  | 'home_layout'
  | 'staff'
  | 'comms'
  | 'payments'
  | 'payment_hub'
  | 'logistics'
  | 'catalog_orders'
  | 'catalog_import'
  | 'cleanup'
  | 'campaigns'
  | 'video_flow'
  | 'ai_sourcing';
type CatalogOrdersSubTab = 'catalog' | 'reserve' | 'suppliers' | 'orders';

const IMAGE_PRESETS: { label: string; url: string }[] = [
  {
    label: 'Vélo Urbain Pro',
    url: '/src/assets/images/bike_urban_pro_1795076866358.jpg',
  },
  {
    label: 'Vélo Trekking Allroad',
    url: '/src/assets/images/bike_trekking_allroad_1795076865960.jpg',
  },
  {
    label: 'Vélo Cargo Compact',
    url: '/src/assets/images/bike_cargo_compact_1795076865534.jpg',
  },
  {
    label: 'Quadricycle Urbain L6e',
    url: '/src/assets/images/quad_urban_l6e_1795076866352.jpg',
  },
  {
    label: 'Quadricycle Touring GT4',
    url: '/src/assets/images/quad_touring_gt4_1795079604401.jpg',
  },
  {
    label: 'Quadricycle Utilitaire Cargo',
    url: '/src/assets/images/quad_cargo_utility_1795076866209.jpg',
  },
  {
    label: 'Casque LED & Sécurité',
    url: '/src/assets/images/acc_smart_helmet_1795076866238.jpg',
  },
  {
    label: 'Batterie Lithium Extension',
    url: '/src/assets/images/acc_battery_pack_1795076866101.jpg',
  },
  {
    label: 'Borne Chargeur Wallbox',
    url: '/src/assets/images/acc_wallbox_charger_1795079604343.jpg',
  },
  {
    label: 'Trottinette Aero S3 Pro',
    url: '/src/assets/images/scooter_urban_s3_1795950021369.jpg',
  },
  {
    label: 'Trottinette Trail GT 1000',
    url: '/src/assets/images/scooter_pro_gt_1795950021676.jpg',
  },
  {
    label: 'Tricycle Évolutif 6-en-1',
    url: '/src/assets/images/evolutive_trike_6in1_1795950022663.jpg',
  },
  {
    label: 'Trottinette Évolutive 4-en-1',
    url: '/src/assets/images/evolutive_scooter_4in1_1795950022944.jpg',
  },
  {
    label: 'Kit Antivol & Clignotants Universel',
    url: '/src/assets/images/acc_universal_lock_kit_1795950023459.jpg',
  },
  {
    label: 'Porte-Bagages & Sacoche 25L',
    url: '/src/assets/images/acc_bike_rack_bag_1796710682828.jpg',
  },
  {
    label: 'Compteur GPS & Support Alu',
    url: '/src/assets/images/acc_phone_gps_mount_1796710684031.jpg',
  },
  {
    label: 'Kit Éclairage StVZO 1200 lm',
    url: '/src/assets/images/acc_bike_lights_set_1796710684938.jpg',
  },
  {
    label: 'Pack Rétroviseur, Pompe & Outils',
    url: '/src/assets/images/acc_repair_pump_mirror_1796710685987.jpg',
  },
  {
    label: 'Kit Upgrade VAE (Tige, Selle, Pédales)',
    url: '/src/assets/images/acc_ebike_upgrade_kit_1796710684474.jpg',
  },
  {
    label: 'Scooter Électrique Urbain (50cc / 125cc)',
    url: '/src/assets/images/electric_scooter_moto_1796742295299.jpg',
  },
  {
    label: 'Pack Sport Montre GPS & Capteurs',
    url: '/src/assets/images/acc_sport_sensors_watch_1796710684655.jpg',
  },
];

interface ProductDraft {
  nameFr: string;
  sku: string;
  brand: string;
  subCategory: string;
  category: ProductCategory;
  extraCategories: ProductCategory[];
  priceEur: number;
  originalPriceEur: number;
  weightKg: number;
  isBulky: boolean;
  stockCount: number;
  reserveStockCount: number;
  inStock: boolean;
  supplierId: string;
  modeExpedition: ExpeditionMode;
  emailFabricant: string;
}

const ROOT_DEFAULT_PERMISSIONS: StaffPermissions = {
  viewOrders: true,
  editOrders: true,
  hideRevenue: false,
  hideCatalog: false,
  editCatalog: true,
  manageXpAkontche: true,
  viewCustomers: true,
  manageBranding: true,
  manageSettings: true,
  managePayments: true,
  manageCommunications: true,
};

export function AdminPage({
  products: initialProducts,
  settings: initialSettings,
  initialToken = null,
  initialSession = null,
  onTokenChange,
  onSessionChange,
  onBackToStore,
  onProductsUpdated,
  onSettingsUpdated,
}: AdminPageProps) {
  const [token, setToken] = useState<string | null>(initialToken);
  const [session, setSession] = useState<AdminSessionInfo | null>(
    initialSession ?? null
  );
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showLoginPwd, setShowLoginPwd] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Staff mandatory first-login password change
  const [pwdCurrent, setPwdCurrent] = useState('');
  const [pwdNew, setPwdNew] = useState('');
  const [pwdConfirm, setPwdConfirm] = useState('');
  const [pwdChangeError, setPwdChangeError] = useState<string | null>(null);
  const [isChangingStaffPwd, setIsChangingStaffPwd] = useState(false);

  const updateAdminToken = (next: string | null) => {
    setToken(next);
    onTokenChange?.(next);
  };

  const updateAdminSession = (next: AdminSessionInfo | null) => {
    setSession(next);
    onSessionChange?.(next);
  };

  useEffect(() => {
    setToken(initialToken ?? null);
  }, [initialToken]);

  useEffect(() => {
    if (initialSession !== undefined) {
      setSession(initialSession);
    }
  }, [initialSession]);

  const isRoot = !session || session.role === 'root';
  const perms: StaffPermissions = session?.permissions || ROOT_DEFAULT_PERMISSIONS;
  const can = (key: keyof StaffPermissions): boolean =>
    isRoot ? true : Boolean(perms[key]);
  const hideRevenue = !isRoot && Boolean(perms.hideRevenue);
  const hideCatalog = !isRoot && Boolean(perms.hideCatalog);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [paymentHubSection, setPaymentHubSection] =
    useState<PaymentHubSubSection>('dashboard');
  const [catalogOrdersSubTab, setCatalogOrdersSubTab] =
    useState<CatalogOrdersSubTab>('catalog');
  const [adminCatalogSearch, setAdminCatalogSearch] = useState('');
  const [adminCatalogCategory, setAdminCatalogCategory] = useState<
    'all' | ProductCategory
  >('all');
  const [adminCatalogStatus, setAdminCatalogStatus] = useState<
    'all' | 'visible' | 'reserve' | 'flagship' | 'low_stock' | 'out_of_stock'
  >('all');
  const [adminCatalogSort, setAdminCatalogSort] = useState<
    'default' | 'price_asc' | 'price_desc' | 'stock_asc' | 'name_asc' | 'media_desc'
  >('default');
  const [adminCatalogPage, setAdminCatalogPage] = useState(1);
  const [adminCatalogPageSize, setAdminCatalogPageSize] = useState(15);
  const [selectedCatalogIds, setSelectedCatalogIds] = useState<string[]>([]);
  const [isBulkCatalogBusy, setIsBulkCatalogBusy] = useState(false);

  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(() =>
    mergeSettings(initialSettings)
  );
  const [catalogLimitVisibleInput, setCatalogLimitVisibleInput] = useState<number>(
    settingsDraft.catalogDisplay?.maxVisibleTotal ?? 60
  );
  const [catalogLimitFlagshipInput, setCatalogLimitFlagshipInput] = useState<number>(
    settingsDraft.catalogDisplay?.maxFlagship ?? 12
  );
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [productDrafts, setProductDrafts] = useState<Record<string, ProductDraft>>(
    {}
  );

  // Secret field visibility toggles
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});
  const [isLoadingAdminData, setIsLoadingAdminData] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);
  const [savedProductId, setSavedProductId] = useState<string | null>(null);
  const [stockAlerts, setStockAlerts] = useState<AdminStockAlert[]>([]);

  // New Product XP AKONTCHE module state
  const [showAddForm, setShowAddForm] = useState(false);

  // Media hosting & hero editor states
  const [hostedMedia, setHostedMedia] = useState<HostedMediaItem[]>([]);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoUploadProgress, setLogoUploadProgress] = useState<number | null>(null);
  const [isUploadingHeroSlide, setIsUploadingHeroSlide] = useState(false);
  const [heroSlideUploadProgress, setHeroSlideUploadProgress] = useState<number | null>(null);
  const [isUploadingHeroVideo, setIsUploadingHeroVideo] = useState(false);
  const [heroVideoUploadProgress, setHeroVideoUploadProgress] = useState<number | null>(null);
  const [isUploadingHeroPoster, setIsUploadingHeroPoster] = useState(false);
  const [heroPosterUploadProgress, setHeroPosterUploadProgress] = useState<number | null>(null);
  const [heroSlideUrlInput, setHeroSlideUrlInput] = useState('');
  const [heroSlideCaptionInput, setHeroSlideCaptionInput] = useState('');
  const [showHostedLibrary, setShowHostedLibrary] = useState(false);

  // Existing product media editor modal states
  const [editingMediaProductId, setEditingMediaProductId] = useState<string | null>(null);
  const [editingGallery, setEditingGallery] = useState<string[]>([]);
  const [editingGalleryUrlInput, setEditingGalleryUrlInput] = useState('');
  const [editingVideoUrl, setEditingVideoUrl] = useState('');
  const [isUploadingProductPhotos, setIsUploadingProductPhotos] = useState(false);
  const [productPhotosProgress, setProductPhotosProgress] = useState<number | null>(null);
  const [isUploadingProductVideo, setIsUploadingProductVideo] = useState(false);
  const [productVideoProgress, setProductVideoProgress] = useState<number | null>(null);
  const [isSavingProductMedia, setIsSavingProductMedia] = useState(false);

  // Suppliers & transactional notifications logs states
  const [newSupplier, setNewSupplier] = useState<{
    name: string;
    email: string;
    phone: string;
    city: string;
    specialty: string;
    leadTimeDays: number;
  }>({
    name: '',
    email: '',
    phone: '',
    city: '',
    specialty: 'Vélos & Accessoires',
    leadTimeDays: 3,
  });
  const [emailLogs, setEmailLogs] = useState<EmailDispatchLog[]>(() =>
    getSavedEmailLogs()
  );
  const [previewEmailLogId, setPreviewEmailLogId] = useState<string | null>(
    null
  );
  const [notifServerStatus, setNotifServerStatus] = useState<{
    resendConfigured: boolean;
    makeWebhookConfigured: boolean;
    fromEmail: string;
    zohoEmail: string;
  } | null>(null);

  const notifySaved = useCallback((msg: string) => {
    setErrorToast(null);
    setSaveToast(msg);
    window.setTimeout(() => {
      setSaveToast((curr) => (curr === msg ? null : curr));
    }, 3000);
  }, []);

  const notifyError = useCallback((msg: string) => {
    setSaveToast(null);
    setErrorToast(msg);
  }, []);

  const buildDraftsMap = (list: Product[]) => {
    const map: Record<string, ProductDraft> = {};
    for (const p of list) {
      map[p.id] = {
        nameFr: p.name.fr,
        sku: p.sku,
        brand: p.brand || '',
        subCategory: p.subCategory || '',
        category: p.category,
        extraCategories: Array.isArray(p.extraCategories) ? p.extraCategories : [],
        priceEur: p.priceEur,
        originalPriceEur: Number(p.originalPriceEur || 0),
        weightKg: p.weightKg,
        isBulky: Boolean(p.isBulky),
        stockCount: p.stockCount,
        reserveStockCount:
          typeof p.reserveStockCount === 'number' ? p.reserveStockCount : 10,
        inStock: productInStockFallback(p),
        supplierId: resolveProductSupplierId(p),
        modeExpedition:
          p.modeExpedition === 'dropshipping' || p.isDropship
            ? 'dropshipping'
            : 'stock_propre',
        emailFabricant: p.emailFabricant || '',
      };
    }
    return map;
  };

  function productInStockFallback(p: Product): boolean {
    return Boolean(p.inStock);
  }

  const loadAdminData = async (sessionToken: string) => {
    setEmailLogs(getSavedEmailLogs());
    if (sessionToken === 'local-admin-session') {
      if (!session) {
        updateAdminSession({
          role: 'root',
          identifier: 'topisaid0@gmail.com',
          displayName: 'Admin Principal (Direction)',
          mustChangePassword: false,
          permissions: ROOT_DEFAULT_PERMISSIONS,
        });
      }
      setOrders(getLocalFallbackOrders());
      setProducts(initialProducts);
      setProductDrafts(buildDraftsMap(initialProducts));
      setIsLoadingAdminData(false);
      return;
    }

    setIsLoadingAdminData(true);
    try {
      let activeSession = session;
      const meRes = await fetch('/api/admin/me', {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (meRes.status === 401) {
        updateAdminToken(null);
        updateAdminSession(null);
        setAuthError(
          'Session expirée suite à une mise à jour serveur. Veuillez vous reconnecter.'
        );
        return;
      }
      if (meRes.ok) {
        const meParsed = await safeParseJson<{ session?: AdminSessionInfo }>(meRes);
        if (meParsed.ok && meParsed.data?.session) {
          activeSession = meParsed.data.session;
          updateAdminSession(meParsed.data.session);
        }
      }

      if (activeSession?.mustChangePassword) {
        return;
      }

      const [ordersRes, settingsRes, productsRes] = await Promise.all([
        !activeSession ||
        activeSession.role === 'root' ||
        activeSession.permissions.viewOrders
          ? fetch('/api/admin/orders', {
              headers: { Authorization: `Bearer ${sessionToken}` },
            })
          : Promise.resolve(null),
        fetch('/api/admin/settings', {
          headers: { Authorization: `Bearer ${sessionToken}` },
        }),
        fetch('/api/products'),
      ]);

      if (ordersRes?.status === 401 || settingsRes.status === 401) {
        updateAdminToken(null);
        updateAdminSession(null);
        setAuthError(
          'Session expirée suite à une mise à jour serveur. Veuillez vous reconnecter.'
        );
        return;
      }

      if (ordersRes && ordersRes.ok) {
        const ordersParsed = await safeParseJson<{ orders: OrderRecord[] }>(ordersRes);
        const serverOrders = ordersParsed.data?.orders || [];
        const localOrders = getLocalFallbackOrders();
        const seen = new Set(serverOrders.map((o) => o.orderNumber));
        const mergedOrders = [
          ...serverOrders,
          ...localOrders.filter((o) => !seen.has(o.orderNumber)),
        ];
        setOrders(mergedOrders);
      } else if (!activeSession || activeSession.role === 'root' || activeSession.permissions.viewOrders) {
        setOrders(getLocalFallbackOrders());
      } else {
        setOrders([]);
      }

      if (settingsRes.ok) {
        const settingsParsed = await safeParseJson<{
          settings: StoreSettings;
        }>(settingsRes);
        if (settingsParsed.ok && settingsParsed.data?.settings) {
          const merged = mergeSettings(settingsParsed.data.settings);
          setSettingsDraft(merged);
        }
      }

      if (productsRes.ok) {
        const productsParsed = await safeParseJson<{
          products: Product[];
        }>(productsRes);
        const list =
          productsParsed.ok &&
          Array.isArray(productsParsed.data?.products) &&
          productsParsed.data.products.length > 0
            ? productsParsed.data.products
            : initialProducts;
        setProducts(list);
        setProductDrafts(buildDraftsMap(list));
      }

      const mediaList = await fetchHostedMediaList(sessionToken);
      setHostedMedia(mediaList);

      const alertsRes = await fetch('/api/admin/stock-alerts', {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (alertsRes.ok) {
        const alertsParsed = await safeParseJson<{ alerts?: AdminStockAlert[] }>(
          alertsRes
        );
        if (alertsParsed.ok && Array.isArray(alertsParsed.data?.alerts)) {
          setStockAlerts(alertsParsed.data.alerts);
        }
      }

      const notifRes = await fetch('/api/admin/notifications/status', {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (notifRes.ok) {
        const notifParsed = await safeParseJson<{
          resendConfigured: boolean;
          makeWebhookConfigured: boolean;
          fromEmail: string;
          zohoEmail: string;
        }>(notifRes);
        if (notifParsed.ok && notifParsed.data) {
          setNotifServerStatus(notifParsed.data);
        }
      }
    } catch {
      setOrders(getLocalFallbackOrders());
      setProducts(initialProducts);
      setProductDrafts(buildDraftsMap(initialProducts));
      notifyError(
        'Connexion serveur temporairement indisponible : affichage du mode secours local.'
      );
    } finally {
      setIsLoadingAdminData(false);
    }
  };

  useEffect(() => {
    if (!token) {
      setSettingsDraft(mergeSettings(initialSettings));
    }
  }, [initialSettings, token]);

  useEffect(() => {
    if (!token) {
      setProducts(initialProducts);
    }
  }, [initialProducts, token]);

  useEffect(() => {
    setProductDrafts(buildDraftsMap(products));
  }, [products]);

  useEffect(() => {
    if (token) {
      void loadAdminData(token);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Poll reserve stock alerts periodically so Admin receives real-time push alerts
  useEffect(() => {
    if (!token || token === 'local-admin-session') return;
    const interval = window.setInterval(() => {
      fetch('/api/admin/stock-alerts', {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then(async (res) => {
          const parsed = await safeParseJson<{ alerts?: AdminStockAlert[] }>(res);
          if (parsed.ok && parsed.data?.alerts) setStockAlerts(parsed.data.alerts);
        })
        .catch(() => {
          // ignore transient poll error
        });
    }, 20000);
    return () => window.clearInterval(interval);
  }, [token]);

  const handleAckStockAlert = async (alertId: string) => {
    if (!token || token === 'local-admin-session') return;
    try {
      const res = await fetch(
        `/api/admin/stock-alerts/${encodeURIComponent(alertId)}/ack`,
        {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      const parsed = await safeParseJson<{ alerts?: AdminStockAlert[] }>(res);
      if (parsed.ok && parsed.data?.alerts) setStockAlerts(parsed.data.alerts);
    } catch {
      // ignore
    }
  };

  const handleAckAllStockAlerts = async () => {
    if (!token || token === 'local-admin-session') return;
    try {
      const res = await fetch('/api/admin/stock-alerts/ack-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const parsed = await safeParseJson<{ alerts?: AdminStockAlert[] }>(res);
      if (parsed.ok && parsed.data?.alerts) setStockAlerts(parsed.data.alerts);
    } catch {
      // ignore
    }
  };

  // Keep activeTab compatible with RBAC permissions
  const sessionRole = session?.role ?? null;
  const sessionPermsKey = session?.permissions ? JSON.stringify(session.permissions) : '';

  useEffect(() => {
    if (!session || session.role === 'root') return;
    const p = session.permissions;
    const tabAllowed: Record<AdminTab, boolean> = {
      overview: true,
      legal: p.manageSettings,
      studio: p.manageBranding,
      home_layout: p.manageBranding || p.manageSettings,
      staff: false,
      comms: p.manageCommunications,
      payments: p.managePayments,
      payment_hub: p.managePayments,
      logistics: p.manageSettings,
      catalog_orders: !p.hideCatalog || p.viewOrders,
      catalog_import: p.editCatalog || p.manageXpAkontche,
      cleanup: p.editCatalog,
      campaigns: p.manageBranding || p.manageSettings || p.editCatalog,
      video_flow: p.manageBranding || p.manageSettings || p.editCatalog,
      ai_sourcing: p.manageXpAkontche,
    };
    if (!tabAllowed[activeTab]) {
      const order: AdminTab[] = [
        'catalog_orders',
        'cleanup',
        'catalog_import',
        'ai_sourcing',
        'home_layout',
        'studio',
        'comms',
        'payment_hub',
        'legal',
        'logistics',
        'payments',
      ];
      const firstOk = order.find((t) => tabAllowed[t]);
      if (firstOk) setActiveTab(firstOk);
    }
    if (catalogOrdersSubTab === 'catalog' && p.hideCatalog && p.viewOrders) {
      setCatalogOrdersSubTab('orders');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionRole, sessionPermsKey, activeTab, catalogOrdersSubTab]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!password.trim()) {
      setAuthError('Veuillez saisir votre mot de passe.');
      return;
    }
    setIsLoggingIn(true);
    try {
      const payload = JSON.stringify({
        identifier: loginIdentifier.trim() || undefined,
        password,
      });
      let res = await fetch('/api/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
      let parsed = await safeParseJson<{
        token?: string;
        session?: AdminSessionInfo;
        error?: string;
        code?: string;
      }>(res);

      if (parsed.apiUnavailable) {
        res = await fetch('/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
        });
        parsed = await safeParseJson<{
          token?: string;
          session?: AdminSessionInfo;
          error?: string;
          code?: string;
        }>(res);
      }

      if (parsed.ok && parsed.data?.token) {
        if (parsed.data.session) updateAdminSession(parsed.data.session);
        updateAdminToken(parsed.data.token);
        if (parsed.data.session?.mustChangePassword) {
          setPwdCurrent(password);
        }
        setPassword('');
        return;
      }

      if (!parsed.apiUnavailable) {
        setAuthError(
          parsed.error || 'Identifiant ou mot de passe administrateur invalide.'
        );
        return;
      }

      const cleanId = loginIdentifier.trim();
      const localStaff = cleanId ? authenticateLocalStaff(cleanId, password) : null;
      if (localStaff) {
        updateAdminSession(localStaff.session);
        updateAdminToken(localStaff.token);
        if (localStaff.session.mustChangePassword) {
          setPwdCurrent(password);
        }
        setPassword('');
      } else {
        setAuthError(
          'Serveur d’administration inaccessible ou identifiants invalides.'
        );
      }
    } catch {
      setAuthError(
        'Erreur réseau lors de la connexion au back-office. Vérifiez votre connexion.'
      );
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleChangeStaffPassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwdChangeError(null);
    if (!token) return;
    if (pwdNew.length < 8) {
      setPwdChangeError(
        'Le nouveau mot de passe doit contenir au moins 8 caractères.'
      );
      return;
    }
    if (pwdNew !== pwdConfirm) {
      setPwdChangeError('Les deux mots de passe ne correspondent pas.');
      return;
    }
    setIsChangingStaffPwd(true);

    const applyLocalPasswordChange = () => {
      if (!session?.identifier) {
        setPwdChangeError('Session collaborateur introuvable.');
        return;
      }
      const res = changeLocalStaffPassword(session.identifier, pwdCurrent, pwdNew);
      if (!res.ok) {
        setPwdChangeError(res.error || 'Impossible de modifier le mot de passe.');
        return;
      }
      const nextSession: AdminSessionInfo = {
        ...session,
        mustChangePassword: false,
      };
      updateAdminSession(nextSession);
      setPwdCurrent('');
      setPwdNew('');
      setPwdConfirm('');
      notifySaved('Votre mot de passe personnel a été enregistré. Accès activé.');
    };

    if (token === 'local-admin-session') {
      applyLocalPasswordChange();
      setIsChangingStaffPwd(false);
      return;
    }

    try {
      const res = await fetch('/api/admin/staff/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: pwdCurrent,
          newPassword: pwdNew,
        }),
      });
      const parsed = await safeParseJson<{
        session?: AdminSessionInfo;
        error?: string;
      }>(res);
      if (parsed.apiUnavailable) {
        applyLocalPasswordChange();
        return;
      }
      if (!parsed.ok || !parsed.data?.session) {
        setPwdChangeError(
          parsed.error || 'Impossible de modifier le mot de passe.'
        );
        return;
      }
      updateAdminSession(parsed.data.session);
      setPwdCurrent('');
      setPwdNew('');
      setPwdConfirm('');
      notifySaved(
        'Votre mot de passe personnel a été enregistré. Accès activé.'
      );
      void loadAdminData(token);
    } catch {
      applyLocalPasswordChange();
    } finally {
      setIsChangingStaffPwd(false);
    }
  };

  const handleLogout = async () => {
    if (token && token !== 'local-admin-session') {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // ignore
      }
    }
    updateAdminToken(null);
    updateAdminSession(null);
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setIsSavingSettings(true);
    try {
      const saved = await saveAdminSettings(settingsDraft, token);
      setSettingsDraft(saved);
      applyBrandingTheme(saved.branding);
      onSettingsUpdated(saved);
      notifySaved('Paramètres enregistrés et synchronisés avec Supabase.');
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la sauvegarde des paramètres.'
      );
    } finally {
      setIsSavingSettings(false);
    }
  };

  const refreshMediaLibrary = async () => {
    if (!token) return;
    const files = await fetchHostedMediaList(token);
    setHostedMedia(files);
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setIsUploadingLogo(true);
    setLogoUploadProgress(5);
    try {
      const uploaded = await uploadAdminMediaFile(file, token, {
        optimizeImageFallback: true,
        onProgress: (p) => setLogoUploadProgress(p),
      });
      setSettingsDraft((prev) => ({
        ...prev,
        branding: {
          ...prev.branding,
          logoUrl: uploaded.url,
          logoAlt: prev.branding.logoAlt || prev.legal.companyName,
        },
      }));
      if (uploaded.provider === 'cloudinary') {
        notifySaved(
          'Logo optimisé sur Cloudinary (WebP/AVIF) ! Cliquez sur "Enregistrer" pour le sauvegarder dans Supabase.'
        );
      } else if (uploaded.hosted) {
        await refreshMediaLibrary();
        notifySaved(
          'Logo hébergé automatiquement (/uploads) ! Cliquez sur "Enregistrer" pour le publier.'
        );
      } else {
        notifySaved(
          'Logo importé ! Cliquez sur "Enregistrer" pour le publier sur la boutique.'
        );
      }
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : 'Impossible de téléverser le fichier logo.'
      );
    } finally {
      setIsUploadingLogo(false);
      window.setTimeout(() => setLogoUploadProgress(null), 900);
      e.target.value = '';
    }
  };

  const handleHeroSlideUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !token) return;
    const fileList = Array.from(files).slice(0, 8);
    setIsUploadingHeroSlide(true);
    setHeroSlideUploadProgress(5);
    try {
      const addedSlides: HeroSlide[] = [];
      let cloudinaryCount = 0;
      for (let i = 0; i < fileList.length; i += 1) {
        const file = fileList[i];
        const res = await uploadAdminMediaFile(file, token, {
          optimizeImageFallback: true,
          onProgress: (filePct) => {
            const overall = Math.round(
              ((i + filePct / 100) / fileList.length) * 100
            );
            setHeroSlideUploadProgress(overall);
          },
        });
        if (res.provider === 'cloudinary') cloudinaryCount += 1;
        addedSlides.push({
          id: `slide-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
          url: res.url,
          caption: file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
        });
      }
      setSettingsDraft((prev) => ({
        ...prev,
        branding: {
          ...prev.branding,
          heroMedia: {
            ...prev.branding.heroMedia,
            mode: 'carousel',
            slides: [...prev.branding.heroMedia.slides, ...addedSlides],
          },
        },
      }));
      await refreshMediaLibrary();
      notifySaved(
        cloudinaryCount > 0
          ? `${addedSlides.length} bannière(s) optimisée(s) sur Cloudinary (f_auto,q_auto). Cliquez sur "Enregistrer" pour sauvegarder dans Supabase.`
          : `${addedSlides.length} photo(s) ajoutée(s) au carrousel. Cliquez sur "Enregistrer".`
      );
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’hébergement des bannières du carrousel.'
      );
    } finally {
      setIsUploadingHeroSlide(false);
      window.setTimeout(() => setHeroSlideUploadProgress(null), 900);
      e.target.value = '';
    }
  };

  const handleReplaceSingleSlideUpload = async (
    slideIndex: number,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setIsUploadingHeroSlide(true);
    setHeroSlideUploadProgress(5);
    try {
      const res = await uploadAdminMediaFile(file, token, {
        optimizeImageFallback: true,
        onProgress: (pct) => setHeroSlideUploadProgress(pct),
      });
      setSettingsDraft((prev) => ({
        ...prev,
        branding: {
          ...prev.branding,
          heroMedia: {
            ...prev.branding.heroMedia,
            slides: prev.branding.heroMedia.slides.map((s, i) =>
              i === slideIndex ? { ...s, url: res.url } : s
            ),
          },
        },
      }));
      if (res.provider !== 'cloudinary') {
        await refreshMediaLibrary();
      }
      notifySaved(
        res.provider === 'cloudinary'
          ? 'Bannière remplacée et optimisée sur Cloudinary ! Cliquez sur "Enregistrer".'
          : 'Bannière remplacée ! Cliquez sur "Enregistrer".'
      );
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : 'Erreur lors du remplacement de la bannière.'
      );
    } finally {
      setIsUploadingHeroSlide(false);
      window.setTimeout(() => setHeroSlideUploadProgress(null), 900);
      e.target.value = '';
    }
  };

  const handleHeroVideoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setIsUploadingHeroVideo(true);
    setHeroVideoUploadProgress(5);
    try {
      const uploaded = await uploadAdminMediaFile(file, token, {
        optimizeImageFallback: false,
        onProgress: (pct) => setHeroVideoUploadProgress(pct),
      });
      setSettingsDraft((prev) => ({
        ...prev,
        branding: {
          ...prev.branding,
          heroMedia: {
            ...prev.branding.heroMedia,
            mode: 'video',
            videoUrl: uploaded.url,
          },
        },
      }));
      if (uploaded.provider !== 'cloudinary') {
        await refreshMediaLibrary();
      }
      notifySaved(
        uploaded.provider === 'cloudinary'
          ? 'Vidéo Hero importée sur Cloudinary ! Cliquez sur "Enregistrer" pour publier dans Supabase.'
          : 'Vidéo hébergée (/uploads) et activée ! Cliquez sur "Enregistrer".'
      );
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’envoi de la vidéo.'
      );
    } finally {
      setIsUploadingHeroVideo(false);
      window.setTimeout(() => setHeroVideoUploadProgress(null), 900);
      e.target.value = '';
    }
  };

  const handleHeroPosterUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setIsUploadingHeroPoster(true);
    setHeroPosterUploadProgress(5);
    try {
      const uploaded = await uploadAdminMediaFile(file, token, {
        optimizeImageFallback: true,
        onProgress: (pct) => setHeroPosterUploadProgress(pct),
      });
      setSettingsDraft((prev) => ({
        ...prev,
        branding: {
          ...prev.branding,
          heroMedia: {
            ...prev.branding.heroMedia,
            videoPosterUrl: uploaded.url,
          },
        },
      }));
      if (uploaded.provider !== 'cloudinary') {
        await refreshMediaLibrary();
      }
      notifySaved(
        uploaded.provider === 'cloudinary'
          ? 'Miniature vidéo optimisée sur Cloudinary (WebP/AVIF) !'
          : 'Image de couverture vidéo hébergée !'
      );
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’import de la miniature vidéo.'
      );
    } finally {
      setIsUploadingHeroPoster(false);
      window.setTimeout(() => setHeroPosterUploadProgress(null), 900);
      e.target.value = '';
    }
  };

  const handleDeleteHostedFile = async (filename: string) => {
    if (!token) return;
    const ok = await deleteHostedMediaFile(filename, token);
    if (ok) {
      setHostedMedia((prev) => prev.filter((f) => f.filename !== filename));
      notifySaved(`Fichier "${filename}" supprimé de l’hébergement.`);
    } else {
      notifyError('Impossible de supprimer ce fichier.');
    }
  };

  const handlePublishXpAkontcheProduct = async (createdProduct: Product) => {
    if (!token || token === 'local-admin-session') {
      notifyError(
        'Session serveur administrateur requise pour publier un produit dans Supabase.'
      );
      return;
    }

    try {
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(createdProduct),
      });
      const parsed = await safeParseJson<{ products: Product[]; error?: string }>(res);
      if (parsed.ok && parsed.data?.products) {
        setProducts(parsed.data.products);
        onProductsUpdated(parsed.data.products);
        saveLocalProductsSnapshot(parsed.data.products);
        void syncProductToSupabase(createdProduct);
        setShowAddForm(false);
        notifySaved(
          `Produit "${createdProduct.name.fr}" publié via XP AKONTCHE et enregistré dans Supabase.`
        );
        return;
      }
      notifyError(
        parsed.error ||
          'Impossible d’enregistrer le produit dans Supabase (serveur requis).'
      );
    } catch {
      notifyError(
        'Erreur réseau lors de la publication vers Supabase. Aucune donnée locale temporaire enregistrée.'
      );
    }
  };

  const handleDuplicateProduct = async (source: Product) => {
    if (!token || token === 'local-admin-session') {
      notifyError(
        'Session serveur administrateur requise pour dupliquer un produit dans Supabase.'
      );
      return;
    }
    const cloned: Product = {
      ...structuredClone(source),
      id: `coval-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      sku: `${source.sku}-COPY-${Math.floor(10 + Math.random() * 89)}`,
      name: {
        fr: `${source.name.fr} (Copie)`,
        de: `${source.name.de} (Kopie)`,
        en: `${source.name.en} (Copy)`,
      },
    };

    try {
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(cloned),
      });
      const parsed = await safeParseJson<{ products: Product[]; error?: string }>(res);
      if (parsed.ok && parsed.data?.products) {
        setProducts(parsed.data.products);
        onProductsUpdated(parsed.data.products);
        saveLocalProductsSnapshot(parsed.data.products);
        notifySaved(`Modèle "${source.name.fr}" dupliqué et enregistré dans Supabase.`);
        return;
      }
      notifyError(
        parsed.error || 'Impossible de dupliquer ce modèle dans Supabase.'
      );
    } catch {
      notifyError('Erreur réseau lors de la duplication vers Supabase.');
    }
  };

  const handleSaveProduct = async (productId: string) => {
    if (!token || token === 'local-admin-session') {
      notifyError(
        'Session serveur administrateur requise pour modifier un produit dans Supabase.'
      );
      return;
    }
    const draft = productDrafts[productId];
    if (!draft) return;

    try {
      const res = await fetch(
        `/api/admin/products/${encodeURIComponent(productId)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            nameFr: draft.nameFr,
            sku: draft.sku,
            brand: draft.brand,
            subCategory: draft.subCategory,
            category: draft.category,
            extraCategories: draft.extraCategories.filter(
              (c) => c !== draft.category
            ),
            priceEur: Number(draft.priceEur),
            originalPriceEur:
              Number(draft.originalPriceEur) > 0
                ? Math.round(Number(draft.originalPriceEur))
                : null,
            weightKg: Number(draft.weightKg),
            isBulky: Boolean(draft.isBulky),
            stockCount: Number(draft.stockCount),
            reserveStockCount: Number(draft.reserveStockCount ?? 10),
            inStock: draft.inStock,
            supplierId: draft.supplierId,
            modeExpedition: draft.modeExpedition,
            emailFabricant:
              draft.modeExpedition === 'dropshipping'
                ? draft.emailFabricant.trim()
                : null,
          }),
        }
      );
      const parsed = await safeParseJson<{
        product: Product;
        products: Product[];
        error?: string;
      }>(res);
      if (parsed.ok && parsed.data?.products && parsed.data?.product) {
        setProducts(parsed.data.products);
        onProductsUpdated(parsed.data.products);
        saveLocalProductsSnapshot(parsed.data.products);
        setSavedProductId(productId);
        notifySaved(`"${draft.nameFr}" mis à jour et enregistré dans Supabase.`);
        window.setTimeout(() => {
          setSavedProductId((curr) => (curr === productId ? null : curr));
        }, 1500);
        return;
      }
      notifyError(
        parsed.error ||
          'Impossible d’enregistrer les modifications du produit dans Supabase.'
      );
    } catch {
      notifyError('Erreur réseau lors de la sauvegarde du produit vers Supabase.');
    }
  };

  const handleToggleProductReserve = async (
    product: Product,
    nextReserve: boolean
  ) => {
    if (!token || token === 'local-admin-session') {
      notifyError(
        'Session serveur administrateur requise pour déplacer un article.'
      );
      return;
    }
    try {
      const res = await fetch(
        `/api/admin/products/${encodeURIComponent(product.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ isReserveCatalog: nextReserve }),
        }
      );
      const parsed = await safeParseJson<{
        product: Product;
        products: Product[];
        error?: string;
      }>(res);
      if (parsed.ok && parsed.data?.products) {
        setProducts(parsed.data.products);
        onProductsUpdated(parsed.data.products);
        saveLocalProductsSnapshot(parsed.data.products);
        notifySaved(
          nextReserve
            ? `"${product.name.fr}" déplacé dans les articles en réserve.`
            : `"${product.name.fr}" publié en vitrine.`
        );
        return;
      }
      notifyError(parsed.error || 'Impossible de mettre à jour le statut réserve.');
    } catch {
      notifyError('Erreur réseau lors de la mise à jour du statut réserve.');
    }
  };

  const handleToggleProductFlagship = async (
    product: Product,
    nextFlagship: boolean
  ) => {
    if (!token || token === 'local-admin-session') {
      notifyError(
        'Session serveur administrateur requise pour modifier les produits phares.'
      );
      return;
    }
    try {
      const res = await fetch(
        `/api/admin/products/${encodeURIComponent(product.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ isFlagship: nextFlagship }),
        }
      );
      const parsed = await safeParseJson<{
        product: Product;
        products: Product[];
        error?: string;
      }>(res);
      if (parsed.ok && parsed.data?.products) {
        setProducts(parsed.data.products);
        onProductsUpdated(parsed.data.products);
        saveLocalProductsSnapshot(parsed.data.products);
        notifySaved(
          nextFlagship
            ? `"${product.name.fr}" marqué comme produit phare.`
            : `"${product.name.fr}" retiré des produits phares.`
        );
        return;
      }
      notifyError(parsed.error || 'Impossible de mettre à jour le produit phare.');
    } catch {
      notifyError('Erreur réseau lors de la mise à jour du produit phare.');
    }
  };

  const handleBulkUpdateProducts = async (
    productIds: string[],
    patch: { isReserveCatalog?: boolean; isFlagship?: boolean }
  ) => {
    if (productIds.length === 0) return;
    if (!token || token === 'local-admin-session') {
      notifyError('Session serveur administrateur requise pour la mise à jour en lot.');
      return;
    }
    setIsBulkCatalogBusy(true);
    try {
      const res = await fetch('/api/admin/products/bulk-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ productIds, patch }),
      });
      const parsed = await safeParseJson<{
        updatedCount?: number;
        products?: Product[];
        error?: string;
      }>(res);
      if (parsed.ok && parsed.data?.products) {
        setProducts(parsed.data.products);
        onProductsUpdated(parsed.data.products);
        saveLocalProductsSnapshot(parsed.data.products);
        setSelectedCatalogIds([]);
        notifySaved(
          `${parsed.data.updatedCount ?? productIds.length} article(s) mis à jour en lot.`
        );
        return;
      }
      notifyError(parsed.error || 'Impossible d’effectuer la mise à jour en lot.');
    } catch {
      notifyError('Erreur réseau lors de la mise à jour en lot.');
    } finally {
      setIsBulkCatalogBusy(false);
    }
  };

  const handleEnforceShowcaseLimit = async (
    maxVisibleTotal: number,
    maxFlagship: number
  ) => {
    if (!token || token === 'local-admin-session') {
      notifyError('Session serveur administrateur requise pour enregistrer la limite vitrine.');
      return;
    }
    setIsBulkCatalogBusy(true);
    try {
      const res = await fetch('/api/admin/products/bulk-update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          enforceLimit: { maxVisibleTotal, maxFlagship },
        }),
      });
      const parsed = await safeParseJson<{
        visibleCount?: number;
        reserveCount?: number;
        catalogDisplay?: { maxFlagship: number; maxVisibleTotal: number };
        products?: Product[];
        settings?: StoreSettings;
        error?: string;
      }>(res);
      if (parsed.ok && parsed.data?.products) {
        setProducts(parsed.data.products);
        onProductsUpdated(parsed.data.products);
        saveLocalProductsSnapshot(parsed.data.products);
        if (parsed.data.settings) {
          const nextCfg = mergeSettings(parsed.data.settings);
          setSettingsDraft(nextCfg);
          onSettingsUpdated(nextCfg);
        } else if (parsed.data.catalogDisplay) {
          setSettingsDraft((prev) => ({
            ...prev,
            catalogDisplay: parsed.data!.catalogDisplay,
          }));
        }
        setCatalogLimitVisibleInput(maxVisibleTotal);
        setCatalogLimitFlagshipInput(maxFlagship);
        setSelectedCatalogIds([]);
        notifySaved(
          `Limite vitrine appliquée : ${parsed.data.visibleCount ?? maxVisibleTotal} en vitrine, ${
            parsed.data.reserveCount ?? 0
          } en réserve.`
        );
        return;
      }
      notifyError(parsed.error || 'Impossible d’appliquer la limite vitrine.');
    } catch {
      notifyError('Erreur réseau lors de l’application de la limite vitrine.');
    } finally {
      setIsBulkCatalogBusy(false);
    }
  };

  const openProductMediaEditor = (product: Product) => {
    const initialGallery =
      Array.isArray(product.gallery) && product.gallery.length > 0
        ? product.gallery.filter((u) => Boolean(u && u.trim()))
        : product.image
          ? [product.image]
          : [];
    setEditingMediaProductId(product.id);
    setEditingGallery(initialGallery);
    setEditingGalleryUrlInput('');
    setEditingVideoUrl(product.videoUrl || '');
    setProductPhotosProgress(null);
    setProductVideoProgress(null);
  };

  const handleExistingProductPhotosUpload = async (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !token) return;
    const selected = Array.from(files).slice(0, 12);
    setIsUploadingProductPhotos(true);
    setProductPhotosProgress(5);
    try {
      const addedImages: string[] = [];
      let assignedVideo = '';
      for (let i = 0; i < selected.length; i += 1) {
        const file = selected[i];
        const uploaded = await uploadAdminMediaFile(file, token, {
          optimizeImageFallback: true,
          onProgress: (filePct) => {
            const overall = Math.round(
              ((i + filePct / 100) / selected.length) * 100
            );
            setProductPhotosProgress(overall);
          },
        });
        if (uploaded.mediaType === 'video') {
          assignedVideo = uploaded.url;
        } else {
          addedImages.push(uploaded.url);
        }
      }
      if (addedImages.length > 0) {
        setEditingGallery((prev) => Array.from(new Set([...prev, ...addedImages])));
      }
      if (assignedVideo) {
        setEditingVideoUrl(assignedVideo);
      }
      notifySaved(
        assignedVideo && addedImages.length === 0
          ? 'Vidéo produit importée ! Cliquez sur "Enregistrer les médias" pour valider.'
          : `${addedImages.length} photo(s) ajoutée(s). Cliquez sur "Enregistrer les médias" pour sauvegarder dans Supabase.`
      );
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’envoi des médias produit.'
      );
    } finally {
      setIsUploadingProductPhotos(false);
      window.setTimeout(() => setProductPhotosProgress(null), 900);
      e.target.value = '';
    }
  };

  const handleExistingProductVideoUpload = async (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setIsUploadingProductVideo(true);
    setProductVideoProgress(5);
    try {
      const uploaded = await uploadAdminMediaFile(file, token, {
        optimizeImageFallback: false,
        onProgress: (pct) => setProductVideoProgress(pct),
      });
      setEditingVideoUrl(uploaded.url);
      notifySaved(
        uploaded.provider === 'cloudinary'
          ? 'Vidéo produit uploadée sur Cloudinary ! Cliquez sur "Enregistrer les médias".'
          : 'Vidéo produit hébergée ! Cliquez sur "Enregistrer les médias".'
      );
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’upload de la vidéo produit.'
      );
    } finally {
      setIsUploadingProductVideo(false);
      window.setTimeout(() => setProductVideoProgress(null), 900);
      e.target.value = '';
    }
  };

  const handleSaveProductMedia = async () => {
    if (!editingMediaProductId) return;
    if (!token || token === 'local-admin-session') {
      notifyError(
        'Session serveur administrateur requise pour enregistrer les médias dans Supabase.'
      );
      return;
    }

    const cleanGallery = editingGallery
      .map((u) => u.trim())
      .filter(Boolean);
    const rawPrimaryImage =
      cleanGallery[0] ||
      products.find((p) => p.id === editingMediaProductId)?.image ||
      '/placeholder-bike.jpg';
    const rawNormalizedGallery =
      cleanGallery.length > 0 ? cleanGallery : [rawPrimaryImage];
    const normalizedVideo = editingVideoUrl.trim();

    setIsSavingProductMedia(true);
    try {
      const migrated = await migrateProductMediaToCloud(
        {
          image: rawPrimaryImage,
          gallery: rawNormalizedGallery,
          videoUrl: normalizedVideo || undefined,
        },
        token
      );
      const finalGallery =
        migrated.gallery.length > 0 ? migrated.gallery : rawNormalizedGallery;
      const finalPrimary = migrated.image || finalGallery[0] || rawPrimaryImage;
      const finalVideo = migrated.videoUrl || normalizedVideo;

      const res = await fetch(
        `/api/admin/products/${encodeURIComponent(editingMediaProductId)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            image: finalPrimary,
            gallery: finalGallery,
            videoUrl: finalVideo || null,
          }),
        }
      );
      const parsed = await safeParseJson<{
        product: Product;
        products: Product[];
        error?: string;
      }>(res);
      if (parsed.ok && parsed.data?.products && parsed.data?.product) {
        setProducts(parsed.data.products);
        onProductsUpdated(parsed.data.products);
        saveLocalProductsSnapshot(parsed.data.products);
        setEditingMediaProductId(null);
        notifySaved(
          `Photos et vidéo produit hébergées (${migrated.migratedCount} migré(s)) et enregistrées dans Supabase !`
        );
        return;
      }
      notifyError(
        parsed.error ||
          'Impossible d’enregistrer les médias du produit dans Supabase.'
      );
    } catch {
      notifyError('Erreur lors de la sauvegarde des médias produit vers Supabase.');
    } finally {
      setIsSavingProductMedia(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!token || token === 'local-admin-session') {
      notifyError(
        'Session serveur administrateur requise pour supprimer un produit de Supabase.'
      );
      return;
    }
    if (products.length <= 1) {
      notifyError('Impossible de supprimer le dernier produit du catalogue.');
      return;
    }

    try {
      const res = await fetch(
        `/api/admin/products/${encodeURIComponent(product.id)}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      const parsed = await safeParseJson<{ products: Product[]; error?: string }>(res);
      if (parsed.ok && parsed.data?.products) {
        setProducts(parsed.data.products);
        onProductsUpdated(parsed.data.products);
        saveLocalProductsSnapshot(parsed.data.products);
        notifySaved(`Produit "${product.name.fr}" supprimé de Supabase.`);
        return;
      }
      notifyError(
        parsed.error || 'Impossible de supprimer ce produit dans Supabase.'
      );
    } catch {
      notifyError('Erreur réseau lors de la suppression du produit dans Supabase.');
    }
  };

  const handleResetCatalog = async () => {
    if (!token || token === 'local-admin-session') {
      notifyError(
        'Session serveur administrateur requise pour réinitialiser le catalogue.'
      );
      return;
    }
    try {
      const res = await fetch('/api/admin/products/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const parsed = await safeParseJson<{ products: Product[]; error?: string }>(res);
      if (parsed.ok && parsed.data?.products) {
        setProducts(parsed.data.products);
        onProductsUpdated(parsed.data.products);
        saveLocalProductsSnapshot(parsed.data.products);
        notifySaved('Catalogue démonstration réinitialisé et enregistré.');
        return;
      }
      notifyError(
        parsed.error || 'Impossible de réinitialiser le catalogue serveur.'
      );
    } catch {
      notifyError('Erreur réseau lors de la réinitialisation du catalogue.');
    }
  };

  const handleAddSupplier = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSupplier.name.trim() || !newSupplier.email.trim()) return;
    if (!token || token === 'local-admin-session') {
      notifyError('Session serveur requise pour enregistrer dans Supabase.');
      return;
    }
    const created: SupplierPartner = {
      id: `sup-${Date.now()}`,
      name: newSupplier.name.trim(),
      email: newSupplier.email.trim(),
      phone: newSupplier.phone.trim() || '+33 4 00 00 00 00',
      city: newSupplier.city.trim() || 'France',
      specialty: newSupplier.specialty.trim() || 'Mobilité électrique',
      leadTimeDays: Math.max(1, Number(newSupplier.leadTimeDays) || 3),
      active: true,
    };
    const updatedSettings: StoreSettings = {
      ...settingsDraft,
      suppliers: [created, ...settingsDraft.suppliers],
    };
    try {
      const saved = await saveAdminSettings(updatedSettings, token);
      setSettingsDraft(saved);
      onSettingsUpdated(saved);
      setNewSupplier({
        name: '',
        email: '',
        phone: '',
        city: '',
        specialty: 'Vélos & Accessoires',
        leadTimeDays: 3,
      });
      notifySaved(`Partenaire "${created.name}" ajouté et enregistré dans Supabase.`);
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la sauvegarde du partenaire dans Supabase.'
      );
    }
  };

  const handleToggleSupplierActive = async (supplierId: string) => {
    if (!token || token === 'local-admin-session') {
      notifyError('Session serveur requise pour modifier un partenaire.');
      return;
    }
    const updatedSettings: StoreSettings = {
      ...settingsDraft,
      suppliers: settingsDraft.suppliers.map((s) =>
        s.id === supplierId ? { ...s, active: !s.active } : s
      ),
    };
    try {
      const saved = await saveAdminSettings(updatedSettings, token);
      setSettingsDraft(saved);
      onSettingsUpdated(saved);
      notifySaved('Statut partenaire enregistré dans Supabase.');
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : 'Impossible de mettre à jour le statut du partenaire.'
      );
    }
  };

  const handleDeleteSupplier = async (supplierId: string) => {
    if (!token || token === 'local-admin-session') {
      notifyError('Session serveur requise pour supprimer un partenaire.');
      return;
    }
    if (settingsDraft.suppliers.length <= 1) {
      notifyError('Au moins un partenaire fournisseur actif est requis.');
      return;
    }
    const updatedSettings: StoreSettings = {
      ...settingsDraft,
      suppliers: settingsDraft.suppliers.filter((s) => s.id !== supplierId),
    };
    try {
      const saved = await saveAdminSettings(updatedSettings, token);
      setSettingsDraft(saved);
      onSettingsUpdated(saved);
      notifySaved('Partenaire supprimé et synchronisé dans Supabase.');
    } catch (err) {
      notifyError(
        err instanceof Error
          ? err.message
          : 'Impossible de supprimer ce partenaire sur le serveur.'
      );
    }
  };

  const handleUpdateOrderStatus = async (
    orderNumber: string,
    patch: {
      paymentStatus?: OrderPaymentStatus;
      fulfillmentStatus?: OrderFulfillmentStatus;
    }
  ) => {
    if (!token || token === 'local-admin-session') {
      notifyError(
        'Session serveur requise pour modifier le statut d’une commande dans Supabase.'
      );
      return;
    }

    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(orderNumber)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(patch),
        }
      );
      const parsed = await safeParseJson<{ order: OrderRecord; error?: string }>(res);
      if (parsed.ok && parsed.data?.order) {
        setOrders((prev) =>
          prev.map((o) => (o.orderNumber === orderNumber ? parsed.data!.order : o))
        );
        notifySaved(`Commande ${orderNumber} mise à jour et synchronisée dans Supabase.`);
      } else {
        notifyError(
          parsed.error ||
            'Impossible de modifier le statut de la commande dans Supabase.'
        );
      }
    } catch {
      notifyError(
        'Erreur réseau lors de la mise à jour de la commande dans Supabase.'
      );
    }
  };

  const toggleSecret = (key: string) =>
    setShowSecrets((prev) => ({ ...prev, [key]: !prev[key] }));

  const totalRevenueEur = orders.reduce((s, o) => s + o.grandTotalEur, 0);
  const totalCollectedEur = orders.reduce((s, o) => s + o.paidNowEur, 0);
  const totalPendingBalanceEur = orders.reduce(
    (s, o) => s + o.balanceOnDeliveryEur,
    0
  );
  const preorderCount = products.filter((p) => !p.inStock).length;

  return (
    <AdminTaskProvider>
    <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex flex-col overflow-x-clip">
      {/* Top Bar */}
      <header className="bg-[#1E293B] text-white border-b border-slate-700 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#10B981] text-[#1E293B] flex items-center justify-center font-extrabold text-sm shrink-0">
              CE
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold leading-tight break-words">
                Espace Administrateur · {settingsDraft.legal.companyName}
              </h1>
              <p className="text-[11px] text-slate-300 truncate">
                {session
                  ? `${session.displayName} (${
                      session.role === 'root' ? 'Admin Principal' : 'Staff RBAC'
                    })`
                  : 'Configuration & Paramètres · Catalogue · Commandes'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isLoadingAdminData && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-slate-800/80 text-emerald-300 border border-slate-700">
                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                Synchronisation…
              </span>
            )}
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span>Retour à la boutique</span>
            </button>
            {token && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-800/60 transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Déconnexion</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {!token ? (
          <div className="max-w-md mx-auto mt-10 bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-9 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#059669] flex items-center justify-center mx-auto border border-emerald-200">
                <Lock className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-bold text-[#1E293B]">
                Accès Back-Office Direction &amp; Staff
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Admin Principal : saisissez votre mot de passe directeur.
                Collaborateur Staff : saisissez votre identifiant et mot de
                passe.
              </p>
            </div>

            {authError && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="break-words">{authError}</span>
              </div>
            )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-page-identifier"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Identifiant Staff / Email (laisser vide pour Direction)
                  </label>
                  <div className="relative">
                    <input
                      id="admin-page-identifier"
                      name="staff_identifier_optional"
                      type="text"
                      autoComplete="off"
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder="Laisser vide pour Direction ou e-mail admin..."
                      className="w-full px-3.5 py-2.5 pr-16 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                    {loginIdentifier && (
                      <button
                        type="button"
                        onClick={() => setLoginIdentifier('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-500 hover:text-slate-800 px-1.5 py-0.5 rounded bg-slate-100 cursor-pointer"
                      >
                        Effacer
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-page-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Mot de passe
                  </label>
                  <div className="relative">
                    <input
                      id="admin-page-password"
                      name="admin_password"
                      type={showLoginPwd ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      autoFocus
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Saisissez le mot de passe d’accès"
                      className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowLoginPwd((v) => !v)}
                      aria-label="Afficher ou masquer le mot de passe"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showLoginPwd ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-2.5 bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {isLoggingIn
                    ? 'Vérification...'
                    : 'Accéder au tableau de bord'}
                </button>
              </form>
          </div>
        ) : session?.mustChangePassword ? (
          <div className="max-w-md mx-auto mt-10 bg-white border border-amber-300 rounded-2xl shadow-sm p-6 sm:p-8 space-y-5">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mx-auto border border-amber-200">
                <KeyRound className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-[#1E293B]">
                Première connexion · Changement de mot de passe requis
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Bonjour <strong>{session.displayName}</strong>. Vous devez
                remplacer votre mot de passe temporaire par un mot de passe
                personnel (minimum 8 caractères) avant d’accéder au back-office.
              </p>
            </div>

            {pwdChangeError && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{pwdChangeError}</span>
              </div>
            )}

            <form onSubmit={handleChangeStaffPassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mot de passe temporaire actuel
                </label>
                <input
                  type="password"
                  required
                  value={pwdCurrent}
                  onChange={(e) => setPwdCurrent(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nouveau mot de passe personnel (min. 8 car.)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={pwdNew}
                  onChange={(e) => setPwdNew(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirmer le nouveau mot de passe
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={pwdConfirm}
                  onChange={(e) => setPwdConfirm(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={isChangingStaffPwd}
                className="w-full py-2.5 bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                {isChangingStaffPwd
                  ? 'Enregistrement...'
                  : 'Définir mon mot de passe et continuer'}
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Feedback Notifications */}
            {saveToast && (
              <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#047857]">
                <Check className="w-4 h-4 shrink-0" />
                <span>{saveToast}</span>
              </div>
            )}
            {errorToast && (
              <div className="flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-800">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorToast}</span>
              </div>
            )}

            {/* Persistent Admin Push Alerts (Stock en Réserve == 0) */}
            {stockAlerts.some((a) => !a.acknowledged) && (
              <div className="rounded-xl border-2 border-rose-300 bg-rose-50 p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-rose-900">
                    <BellRing className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>
                      Alertes Réapprovisionnement Fournisseur (Stock en Réserve épuisé)
                    </span>
                  </div>
                  {stockAlerts.filter((a) => !a.acknowledged).length > 1 && (
                    <button
                      type="button"
                      onClick={() => void handleAckAllStockAlerts()}
                      className="px-3 py-1 rounded-lg bg-white border border-rose-300 text-rose-800 text-[11px] font-bold hover:bg-rose-100 cursor-pointer"
                    >
                      Tout marquer comme traité
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  {stockAlerts
                    .filter((a) => !a.acknowledged)
                    .map((alert) => (
                      <div
                        key={alert.id}
                        className="flex flex-wrap items-center justify-between gap-3 bg-white border border-rose-200 rounded-lg p-3 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-bold text-rose-900">
                            {alert.productName} ({alert.sku}) · Commande{' '}
                            <span className="font-mono">{alert.orderNumber}</span>
                          </div>
                          <p className="text-rose-800 font-medium">
                            {alert.message}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleAckStockAlert(alert.id)}
                          className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          Marquer comme traité
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Grouped RBAC-Aware Executive Navigation */}
            <nav
              aria-label="Sections d’administration"
              className="bg-white p-3 rounded-2xl border border-slate-200 shadow-xs space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                {/* Pilotage */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1.5">
                    Pilotage
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('overview')}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      activeTab === 'overview'
                        ? 'bg-[#003314] text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                    <span>Vue d’ensemble</span>
                  </button>
                </div>

                {/* Catalogue & Sourcing */}
                {(!hideCatalog ||
                  can('viewOrders') ||
                  can('editCatalog') ||
                  can('manageXpAkontche')) && (
                  <div className="flex flex-wrap items-center gap-1.5 border-l border-slate-200 pl-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                      Catalogue
                    </span>
                    {(!hideCatalog || can('viewOrders')) && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('catalog_orders')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'catalog_orders'
                            ? 'bg-[#1E293B] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Package className="w-3.5 h-3.5 shrink-0" />
                        <span>Catalogue &amp; Commandes</span>
                        {!hideCatalog && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 tabular-nums font-bold">
                            {products.length}
                          </span>
                        )}
                      </button>
                    )}
                    {(can('editCatalog') || can('manageXpAkontche')) && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('catalog_import')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'catalog_import'
                            ? 'bg-[#059669] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <DownloadCloud className="w-3.5 h-3.5 shrink-0" />
                        <span>Importation</span>
                      </button>
                    )}
                    {can('manageXpAkontche') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('ai_sourcing')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'ai_sourcing'
                            ? 'bg-[#059669] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Globe className="w-3.5 h-3.5 shrink-0" />
                        <span>Sourcing IA</span>
                      </button>
                    )}
                    {can('editCatalog') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('cleanup')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'cleanup'
                            ? 'bg-red-600 text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Eraser className="w-3.5 h-3.5 shrink-0" />
                        <span>Nettoyage</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Marketing & Studio */}
                {(can('manageBranding') ||
                  can('manageSettings') ||
                  can('editCatalog') ||
                  can('manageCommunications')) && (
                  <div className="flex flex-wrap items-center gap-1.5 border-l border-slate-200 pl-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                      Marketing
                    </span>
                    {(can('manageBranding') || can('manageSettings') || can('editCatalog')) && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('campaigns')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'campaigns'
                            ? 'bg-[#059669] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Tag className="w-3.5 h-3.5 shrink-0" />
                        <span>Campagnes</span>
                      </button>
                    )}
                    {(can('manageBranding') || can('manageSettings')) && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('home_layout')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'home_layout'
                            ? 'bg-[#059669] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <LayoutTemplate className="w-3.5 h-3.5 shrink-0" />
                        <span>Accueil</span>
                      </button>
                    )}
                    {can('manageBranding') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('studio')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'studio'
                            ? 'bg-[#1E293B] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Sliders className="w-3.5 h-3.5 shrink-0" />
                        <span>Style &amp; Factures</span>
                      </button>
                    )}
                    {(can('manageBranding') || can('manageSettings') || can('editCatalog')) && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('video_flow')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'video_flow'
                            ? 'bg-[#059669] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Film className="w-3.5 h-3.5 shrink-0" />
                        <span>Studio Vidéo</span>
                      </button>
                    )}
                    {can('manageCommunications') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('comms')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'comms'
                            ? 'bg-[#1E293B] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Mail className="w-3.5 h-3.5 shrink-0" />
                        <span>Emails</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Paiements & Logistique */}
                {(can('managePayments') || can('manageSettings')) && (
                  <div className="flex flex-wrap items-center gap-1.5 border-l border-slate-200 pl-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                      Finance
                    </span>
                    {can('managePayments') && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setPaymentHubSection('gateways');
                            setActiveTab('payment_hub');
                          }}
                          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            activeTab === 'payment_hub'
                              ? 'bg-[#059669] text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <Wallet className="w-3.5 h-3.5 shrink-0" />
                          <span>Hub Paiements (11)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('payments')}
                          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            activeTab === 'payments'
                              ? 'bg-[#1E293B] text-white'
                              : 'text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          <CreditCard className="w-3.5 h-3.5 shrink-0" />
                          <span>Clés Passerelles</span>
                        </button>
                      </>
                    )}
                    {can('manageSettings') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('logistics')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'logistics'
                            ? 'bg-[#1E293B] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Truck className="w-3.5 h-3.5 shrink-0" />
                        <span>Livraison &amp; Taxes</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Équipe & Légal */}
                {(can('manageSettings') || isRoot) && (
                  <div className="flex flex-wrap items-center gap-1.5 border-l border-slate-200 pl-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1">
                      Gouvernance
                    </span>
                    {can('manageSettings') && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('legal')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'legal'
                            ? 'bg-[#1E293B] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Building2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Identité &amp; Thème</span>
                      </button>
                    )}
                    {isRoot && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('staff')}
                        className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          activeTab === 'staff'
                            ? 'bg-[#1E293B] text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <UserCog className="w-3.5 h-3.5 shrink-0" />
                        <span>Équipe (RBAC)</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </nav>

            {/* TAB 0: VUE D'ENSEMBLE EXÉCUTIVE */}
            {activeTab === 'overview' && (
              <AdminOverviewDashboard
                token={token || ''}
                products={products}
                stockAlerts={stockAlerts}
                isRoot={isRoot}
                hideRevenue={hideRevenue}
                hideCatalog={hideCatalog}
                can={(perm) => can(perm as keyof StaffPermissions)}
                onNavigateTab={(nextTab) => setActiveTab(nextTab)}
              />
            )}

            {/* TAB 1: IDENTITÉ LÉGALE & CONTACT */}
            {activeTab === 'legal' && (
              <form
                onSubmit={handleSaveSettings}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#1E293B]">
                      Identité Légale, Coordonnées &amp; Textes Juridiques
                    </h2>
                    <p className="text-xs text-slate-500">
                      Ces informations alimentent automatiquement vos factures PDF
                      françaises, le pied de page, le bouton WhatsApp et les
                      modales légales.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingSettings}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {isSavingSettings ? 'Enregistrement...' : 'Enregistrer'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Raison sociale / Marque
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.legal.companyName}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          legal: { ...prev.legal, companyName: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Forme juridique (SAS, SARL...)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.legal.legalForm}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          legal: { ...prev.legal, legalForm: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Capital social
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.legal.capital}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          legal: { ...prev.legal, capital: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Numéro SIRET
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.legal.siret}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          legal: { ...prev.legal, siret: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Immatriculation RCS
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.legal.rcs}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          legal: { ...prev.legal, rcs: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      TVA Intracommunautaire
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.legal.vatNumber}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          legal: { ...prev.legal, vatNumber: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div className="md:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Adresse du siège social en France
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.legal.hqAddress}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          legal: { ...prev.legal, hqAddress: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email service client
                    </label>
                    <input
                      type="email"
                      value={settingsDraft.legal.email}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          legal: { ...prev.legal, email: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Téléphone France
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.legal.phone}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          legal: { ...prev.legal, phone: e.target.value },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Numéro WhatsApp Business (alertes &amp; SAV)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.legal.whatsappNumber}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          legal: {
                            ...prev.legal,
                            whatsappNumber: e.target.value,
                          },
                        }))
                      }
                      placeholder="+33612345678"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                  <div className="md:col-span-2 lg:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      E-mails administrateurs autorisés via Espace Client (séparés par des virgules)
                    </label>
                    <input
                      type="text"
                      value={(settingsDraft.legal.adminEmails || []).join(', ')}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          legal: {
                            ...prev.legal,
                            adminEmails: e.target.value
                              .split(',')
                              .map((s) => s.trim().toLowerCase())
                              .filter(Boolean),
                          },
                        }))
                      }
                      placeholder="admin@libertysport.fr, directeur@exemple.com"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                    />
                  </div>
                </div>

                {/* Logo & Theme Customization */}
                <div className="border-t border-slate-200 pt-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
                        <Palette className="w-4 h-4 text-[#059669]" />
                        <span>Logo du site, Couleurs &amp; Thème Visuel</span>
                      </h3>
                      <p className="text-xs text-slate-500">
                        Importez votre logo (PNG/JPG/SVG) et personnalisez la
                        palette du site. Cliquez sur « Enregistrer » pour
                        appliquer immédiatement sur la boutique.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const def = THEME_PRESETS[0];
                        setSettingsDraft((prev) => ({
                          ...prev,
                          branding: {
                            ...prev.branding,
                            logoUrl: '',
                            themePreset: def.id,
                            primaryColor: def.primaryColor,
                            accentColor: def.accentColor,
                            highlightColor: def.highlightColor,
                            surfaceColor: def.surfaceColor,
                          },
                        }));
                      }}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer"
                    >
                      Réinitialiser logo &amp; couleurs
                    </button>
                  </div>

                  {/* Logo Editor */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
                    <div className="lg:col-span-7 space-y-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
                          {isUploadingLogo ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
                          ) : (
                            <Upload className="w-3.5 h-3.5 text-[#10B981]" />
                          )}
                          <span>
                            {isUploadingLogo
                              ? 'Envoi du logo...'
                              : 'Importer un logo (PC / Mobile)'}
                          </span>
                          <input
                            type="file"
                            accept="image/*,video/*"
                            disabled={isUploadingLogo}
                            onChange={handleLogoUpload}
                            className="sr-only"
                          />
                        </label>
                        {settingsDraft.branding.logoUrl && (
                          <button
                            type="button"
                            onClick={() =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                branding: { ...prev.branding, logoUrl: '' },
                              }))
                            }
                            className="px-3 py-2 rounded-lg border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                          >
                            Supprimer le logo
                          </button>
                        )}
                      </div>
                      <MediaUploadProgress
                        percent={logoUploadProgress}
                        label="Envoi & optimisation du logo..."
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Ou URL du logo (/uploads/... ou https://...)
                          </label>
                          <input
                            type="text"
                            value={settingsDraft.branding.logoUrl}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                branding: {
                                  ...prev.branding,
                                  logoUrl: e.target.value,
                                },
                              }))
                            }
                            placeholder="/uploads/mon-logo.png ou https://..."
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Texte alternatif (SEO / Accessibilité)
                          </label>
                          <input
                            type="text"
                            value={settingsDraft.branding.logoAlt}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                branding: {
                                  ...prev.branding,
                                  logoAlt: e.target.value,
                                },
                              }))
                            }
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                      </div>

                      {/* Adjustable Logo Height Slider */}
                      <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor="logo-height-slider"
                            className="font-semibold text-slate-700"
                          >
                            Taille du logo (hauteur en-tête &amp; pied de page)
                          </label>
                          <span className="font-mono font-bold text-[#1E293B]">
                            {settingsDraft.branding.logoHeightPx} px
                          </span>
                        </div>
                        <input
                          id="logo-height-slider"
                          type="range"
                          min={24}
                          max={96}
                          step={2}
                          value={settingsDraft.branding.logoHeightPx}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              branding: {
                                ...prev.branding,
                                logoHeightPx: Number(e.target.value),
                              },
                            }))
                          }
                          className="w-full accent-[#059669] cursor-pointer"
                        />
                        <div className="flex justify-between text-[10px] font-mono text-slate-400">
                          <span>24 px (Discret)</span>
                          <span>48 px (Standard)</span>
                          <span>96 px (Grand)</span>
                        </div>
                      </div>
                    </div>

                    {/* Live Header Preview */}
                    <div className="lg:col-span-5 flex flex-col justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Aperçu en-tête boutique
                      </span>
                      <div
                        className="rounded-xl p-4 flex items-center justify-between gap-3 border border-slate-300"
                        style={{
                          backgroundColor: settingsDraft.branding.primaryColor,
                        }}
                      >
                        <div className="flex items-center gap-2.5 text-white font-bold text-sm">
                          {settingsDraft.branding.logoUrl ? (
                            <img
                              src={settingsDraft.branding.logoUrl}
                              alt={settingsDraft.branding.logoAlt}
                              style={{
                                height: `${Math.min(
                                  96,
                                  Math.max(
                                    24,
                                    settingsDraft.branding.logoHeightPx || 40
                                  )
                                )}px`,
                              }}
                              className="max-w-[180px] w-auto object-contain rounded bg-white/95 px-1.5 py-0.5"
                            />
                          ) : (
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{
                                backgroundColor:
                                  settingsDraft.branding.highlightColor,
                              }}
                            />
                          )}
                          <span>{settingsDraft.legal.companyName}</span>
                        </div>
                        <span
                          className="px-3 py-1.5 rounded-lg text-white text-xs font-semibold shrink-0"
                          style={{
                            backgroundColor:
                              settingsDraft.branding.accentColor,
                          }}
                        >
                          Panier (2)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Theme Presets */}
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700">
                      Thèmes prédéfinis
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      {THEME_PRESETS.map((preset) => {
                        const selected =
                          settingsDraft.branding.themePreset === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                branding: {
                                  ...prev.branding,
                                  themePreset: preset.id,
                                  primaryColor: preset.primaryColor,
                                  accentColor: preset.accentColor,
                                  highlightColor: preset.highlightColor,
                                  surfaceColor: preset.surfaceColor,
                                },
                              }))
                            }
                            className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                              selected
                                ? 'border-[#059669] bg-emerald-50/60 ring-1 ring-[#059669]'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 mb-2">
                              <span
                                className="w-5 h-5 rounded border border-slate-300"
                                style={{ backgroundColor: preset.primaryColor }}
                              />
                              <span
                                className="w-5 h-5 rounded border border-slate-300"
                                style={{ backgroundColor: preset.accentColor }}
                              />
                              <span
                                className="w-5 h-5 rounded border border-slate-300"
                                style={{
                                  backgroundColor: preset.highlightColor,
                                }}
                              />
                              <span
                                className="w-5 h-5 rounded border border-slate-300"
                                style={{ backgroundColor: preset.surfaceColor }}
                              />
                            </div>
                            <div className="text-xs font-bold text-[#1E293B]">
                              {preset.label}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                              {preset.description}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Hex Color Pickers */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {(
                      [
                        ['primaryColor', 'Couleur principale (Header/Titres)'],
                        ['accentColor', 'Couleur boutons & CTA'],
                        ['highlightColor', 'Couleur d’accentuation'],
                        ['surfaceColor', 'Fond de page boutique'],
                      ] as const
                    ).map(([field, label]) => (
                      <div key={field}>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {label}
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={settingsDraft.branding[field]}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                branding: {
                                  ...prev.branding,
                                  themePreset: 'custom',
                                  [field]: e.target.value,
                                },
                              }))
                            }
                            className="w-10 h-9 p-0.5 border border-slate-300 rounded cursor-pointer bg-white shrink-0"
                          />
                          <input
                            type="text"
                            value={settingsDraft.branding[field]}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                branding: {
                                  ...prev.branding,
                                  themePreset: 'custom',
                                  [field]: e.target.value,
                                },
                              }))
                            }
                            className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Hero Media Editor (Sliding Carousel or Hosted Video) + Free Media Hosting */}
                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
                        <Film className="w-4 h-4 text-[#059669]" />
                        <span>
                          Visuel d’accueil sous l’en-tête (Photos défilantes ou Vidéo)
                        </span>
                      </h3>
                      <p className="text-xs text-slate-500">
                        Choisissez entre un carrousel de photos défilantes ou une vidéo.
                        Tous les fichiers importés sont hébergés gratuitement et
                        automatiquement sur votre espace serveur (/uploads).
                      </p>
                    </div>

                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            branding: {
                              ...prev.branding,
                              heroMedia: {
                                ...prev.branding.heroMedia,
                                mode: 'carousel',
                              },
                            },
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                          settingsDraft.branding.heroMedia.mode === 'carousel'
                            ? 'bg-[#1E293B] text-white'
                            : 'text-slate-600 hover:text-[#1E293B]'
                        }`}
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Carrousel photos</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            branding: {
                              ...prev.branding,
                              heroMedia: {
                                ...prev.branding.heroMedia,
                                mode: 'video',
                              },
                            },
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                          settingsDraft.branding.heroMedia.mode === 'video'
                            ? 'bg-[#1E293B] text-white'
                            : 'text-slate-600 hover:text-[#1E293B]'
                        }`}
                      >
                        <Film className="w-3.5 h-3.5" />
                        <span>Vidéo d’accueil</span>
                      </button>
                    </div>
                  </div>

                  {settingsDraft.branding.heroMedia.mode === 'carousel' ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
                          {isUploadingHeroSlide ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
                          ) : (
                            <Upload className="w-3.5 h-3.5 text-[#10B981]" />
                          )}
                          <span>
                            {isUploadingHeroSlide
                              ? 'Envoi des bannières...'
                              : 'Importer des bannières (PC / Mobile)'}
                          </span>
                          <input
                            type="file"
                            accept="image/*,video/*"
                            multiple
                            disabled={isUploadingHeroSlide}
                            onChange={handleHeroSlideUpload}
                            className="sr-only"
                          />
                        </label>

                        <div className="flex items-center gap-2 text-xs">
                          <label
                            htmlFor="hero-autoplay-sec"
                            className="font-semibold text-slate-700"
                          >
                            Défilement (sec.) :
                          </label>
                          <input
                            id="hero-autoplay-sec"
                            type="number"
                            min={2}
                            max={30}
                            value={settingsDraft.branding.heroMedia.autoplaySeconds}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                branding: {
                                  ...prev.branding,
                                  heroMedia: {
                                    ...prev.branding.heroMedia,
                                    autoplaySeconds: Math.min(
                                      30,
                                      Math.max(2, Number(e.target.value) || 5)
                                    ),
                                  },
                                },
                              }))
                            }
                            className="w-16 px-2 py-1 border border-slate-300 rounded-md font-mono bg-white"
                          />
                        </div>
                      </div>

                      <MediaUploadProgress
                        percent={heroSlideUploadProgress}
                        label="Envoi des bannières vers Cloudinary..."
                      />

                      {/* Add slide by URL */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={heroSlideUrlInput}
                          onChange={(e) => setHeroSlideUrlInput(e.target.value)}
                          placeholder="Ou URL photo (/uploads/... ou https://...)"
                          className="sm:col-span-6 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                        <input
                          type="text"
                          value={heroSlideCaptionInput}
                          onChange={(e) => setHeroSlideCaptionInput(e.target.value)}
                          placeholder="Légende du slide (optionnelle)"
                          className="sm:col-span-4 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const url = heroSlideUrlInput.trim();
                            if (!url) return;
                            setSettingsDraft((prev) => ({
                              ...prev,
                              branding: {
                                ...prev.branding,
                                heroMedia: {
                                  ...prev.branding.heroMedia,
                                  slides: [
                                    ...prev.branding.heroMedia.slides,
                                    {
                                      id: `slide-${Date.now()}`,
                                      url,
                                      caption: heroSlideCaptionInput.trim(),
                                    },
                                  ],
                                },
                              },
                            }));
                            setHeroSlideUrlInput('');
                            setHeroSlideCaptionInput('');
                          }}
                          className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-[#1E293B] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Ajouter</span>
                        </button>
                      </div>

                      {/* Slides list */}
                      <div className="space-y-2">
                        {settingsDraft.branding.heroMedia.slides.map(
                          (slide, idx) => (
                            <div
                              key={`${slide.id}-${idx}`}
                              className="flex flex-wrap sm:flex-nowrap items-center gap-3 bg-white border border-slate-200 rounded-lg p-2.5"
                            >
                              <img
                                src={slide.url}
                                alt={slide.caption || `Slide ${idx + 1}`}
                                className="w-20 h-14 object-cover rounded border border-slate-200 shrink-0 bg-slate-100"
                              />
                              <div className="flex-1 min-w-0 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={slide.caption}
                                  placeholder="Légende affichée en bas de la photo"
                                  onChange={(e) =>
                                    setSettingsDraft((prev) => ({
                                      ...prev,
                                      branding: {
                                        ...prev.branding,
                                        heroMedia: {
                                          ...prev.branding.heroMedia,
                                          slides:
                                            prev.branding.heroMedia.slides.map(
                                              (s, i) =>
                                                i === idx
                                                  ? { ...s, caption: e.target.value }
                                                  : s
                                            ),
                                        },
                                      },
                                    }))
                                  }
                                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                                />
                                <input
                                  type="text"
                                  value={slide.url}
                                  onChange={(e) =>
                                    setSettingsDraft((prev) => ({
                                      ...prev,
                                      branding: {
                                        ...prev.branding,
                                        heroMedia: {
                                          ...prev.branding.heroMedia,
                                          slides:
                                            prev.branding.heroMedia.slides.map(
                                              (s, i) =>
                                                i === idx
                                                  ? { ...s, url: e.target.value }
                                                  : s
                                            ),
                                        },
                                      },
                                    }))
                                  }
                                  className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md text-slate-600"
                                />
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <label
                                  title="Remplacer cette bannière depuis votre appareil"
                                  className="p-1.5 rounded border border-emerald-200 bg-emerald-50 text-[#059669] hover:bg-emerald-100 cursor-pointer"
                                >
                                  <Upload className="w-3.5 h-3.5" />
                                  <input
                                    type="file"
                                    accept="image/*,video/*"
                                    disabled={isUploadingHeroSlide}
                                    onChange={(e) =>
                                      void handleReplaceSingleSlideUpload(idx, e)
                                    }
                                    className="sr-only"
                                  />
                                </label>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  aria-label="Monter la diapositive"
                                  onClick={() =>
                                    setSettingsDraft((prev) => {
                                      const arr = [
                                        ...prev.branding.heroMedia.slides,
                                      ];
                                      if (idx > 0) {
                                        [arr[idx - 1], arr[idx]] = [
                                          arr[idx],
                                          arr[idx - 1],
                                        ];
                                      }
                                      return {
                                        ...prev,
                                        branding: {
                                          ...prev.branding,
                                          heroMedia: {
                                            ...prev.branding.heroMedia,
                                            slides: arr,
                                          },
                                        },
                                      };
                                    })
                                  }
                                  className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    idx ===
                                    settingsDraft.branding.heroMedia.slides
                                      .length -
                                      1
                                  }
                                  aria-label="Descendre la diapositive"
                                  onClick={() =>
                                    setSettingsDraft((prev) => {
                                      const arr = [
                                        ...prev.branding.heroMedia.slides,
                                      ];
                                      if (idx < arr.length - 1) {
                                        [arr[idx + 1], arr[idx]] = [
                                          arr[idx],
                                          arr[idx + 1],
                                        ];
                                      }
                                      return {
                                        ...prev,
                                        branding: {
                                          ...prev.branding,
                                          heroMedia: {
                                            ...prev.branding.heroMedia,
                                            slides: arr,
                                          },
                                        },
                                      };
                                    })
                                  }
                                  className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    settingsDraft.branding.heroMedia.slides
                                      .length <= 1
                                  }
                                  aria-label="Supprimer la diapositive"
                                  onClick={() =>
                                    setSettingsDraft((prev) => ({
                                      ...prev,
                                      branding: {
                                        ...prev.branding,
                                        heroMedia: {
                                          ...prev.branding.heroMedia,
                                          slides:
                                            prev.branding.heroMedia.slides.filter(
                                              (_, i) => i !== idx
                                            ),
                                        },
                                      },
                                    }))
                                  }
                                  className="p-1.5 rounded border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
                          {isUploadingHeroVideo ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
                          ) : (
                            <Upload className="w-3.5 h-3.5 text-[#10B981]" />
                          )}
                          <span>
                            {isUploadingHeroVideo
                              ? 'Envoi de la vidéo...'
                              : 'Importer une vidéo (PC / Téléphone · max 100 Mo)'}
                          </span>
                          <input
                            type="file"
                            accept="image/*,video/*"
                            disabled={isUploadingHeroVideo}
                            onChange={handleHeroVideoUpload}
                            className="sr-only"
                          />
                        </label>

                        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-[#1E293B] cursor-pointer">
                          {isUploadingHeroPoster ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ImageIcon className="w-3.5 h-3.5" />
                          )}
                          <span>Image de couverture (poster)</span>
                          <input
                            type="file"
                            accept="image/*,video/*"
                            disabled={isUploadingHeroPoster}
                            onChange={handleHeroPosterUpload}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      <MediaUploadProgress
                        percent={heroVideoUploadProgress}
                        label="Envoi de la vidéo d’accueil..."
                      />
                      <MediaUploadProgress
                        percent={heroPosterUploadProgress}
                        label="Envoi de l’image de couverture..."
                      />

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            URL Cloudinary générée ou lien YouTube manuel (optionnel)
                          </label>
                          <input
                            type="text"
                            value={settingsDraft.branding.heroMedia.videoUrl}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                branding: {
                                  ...prev.branding,
                                  heroMedia: {
                                    ...prev.branding.heroMedia,
                                    videoUrl: e.target.value,
                                  },
                                },
                              }))
                            }
                            placeholder="https://res.cloudinary.com/... ou https://www.youtube.com/watch?v=..."
                            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            URL image de couverture (poster)
                          </label>
                          <input
                            type="text"
                            value={settingsDraft.branding.heroMedia.videoPosterUrl}
                            onChange={(e) =>
                              setSettingsDraft((prev) => ({
                                ...prev,
                                branding: {
                                  ...prev.branding,
                                  heroMedia: {
                                    ...prev.branding.heroMedia,
                                    videoPosterUrl: e.target.value,
                                  },
                                },
                              }))
                            }
                            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-start gap-4">
                        {(() => {
                          const parsedHeroVideo = parseSafeVideoSource(
                            settingsDraft.branding.heroMedia.videoUrl
                          );
                          if (!parsedHeroVideo) return null;
                          return parsedHeroVideo.kind === 'youtube' ? (
                            <div className="rounded-lg overflow-hidden border border-slate-300 bg-black w-full max-w-md aspect-video">
                              <iframe
                                src={parsedHeroVideo.src}
                                title="Aperçu vidéo d’accueil YouTube"
                                className="w-full h-full border-0"
                                allow="autoplay; encrypted-media; picture-in-picture"
                                allowFullScreen
                              />
                            </div>
                          ) : (
                            <div className="rounded-lg overflow-hidden border border-slate-300 bg-black w-full max-w-md">
                              <video
                                src={parsedHeroVideo.src}
                                poster={settingsDraft.branding.heroMedia.videoPosterUrl}
                                muted
                                loop
                                controls
                                playsInline
                                className="w-full max-h-56 object-cover"
                              />
                            </div>
                          );
                        })()}

                        {(settingsDraft.branding.heroMedia.videoPosterUrl || '').trim() && (
                          <div className="space-y-1">
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Aperçu miniature poster
                            </span>
                            <img
                              src={settingsDraft.branding.heroMedia.videoPosterUrl}
                              alt="Miniature vidéo d’accueil"
                              className="w-36 h-24 object-cover rounded-lg border border-slate-300 bg-white"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Built-in Free Media Hosting Library */}
                  <div className="border border-slate-200 rounded-xl bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setShowHostedLibrary((v) => !v);
                        void refreshMediaLibrary();
                      }}
                      className="w-full px-4 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between text-xs font-semibold text-[#1E293B] cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <FolderOpen className="w-4 h-4 text-[#059669]" />
                        <span>
                          Médiathèque hébergée gratuitement (/uploads) ·{' '}
                          {hostedMedia.length} fichier(s)
                        </span>
                      </span>
                      <span className="text-slate-500">
                        {showHostedLibrary ? 'Masquer' : 'Afficher'}
                      </span>
                    </button>

                    {showHostedLibrary && (
                      <div className="p-4 border-t border-slate-200">
                        {hostedMedia.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            Aucun fichier hébergé pour le moment. Importez un logo,
                            une photo ou une vidéo pour l’héberger automatiquement.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {hostedMedia.map((item) => (
                              <div
                                key={item.filename}
                                className="border border-slate-200 rounded-lg p-2.5 flex items-center gap-2.5 bg-slate-50"
                              >
                                {item.mediaType === 'video' ? (
                                  <div className="w-12 h-10 rounded bg-slate-900 text-white flex items-center justify-center shrink-0">
                                    <Film className="w-4 h-4 text-[#10B981]" />
                                  </div>
                                ) : (
                                  <img
                                    src={item.url}
                                    alt={item.filename}
                                    className="w-12 h-10 object-cover rounded border border-slate-200 shrink-0 bg-white"
                                  />
                                )}
                                <div className="flex-1 min-w-0">
                                  <p className="text-[11px] font-mono font-semibold text-[#1E293B] truncate">
                                    {item.filename}
                                  </p>
                                  <p className="text-[10px] text-slate-500">
                                    {item.mediaType.toUpperCase()} ·{' '}
                                    {item.sizeBytes >= 1024 * 1024
                                      ? `${(item.sizeBytes / (1024 * 1024)).toFixed(1)} Mo`
                                      : `${Math.max(1, Math.round(item.sizeBytes / 1024))} Ko`}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  title="Supprimer ce média hébergé"
                                  onClick={() =>
                                    void handleDeleteHostedFile(item.filename)
                                  }
                                  className="p-1.5 rounded border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Social Links */}
                <div className="border-t border-slate-200 pt-5">
                  <h3 className="text-sm font-bold text-[#1E293B] mb-3">
                    Réseaux sociaux (Pied de page)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {(
                      [
                        ['facebook', 'Facebook'],
                        ['instagram', 'Instagram'],
                        ['linkedin', 'LinkedIn'],
                        ['youtube', 'YouTube'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {label}
                        </label>
                        <input
                          type="url"
                          value={settingsDraft.legal.socialLinks[key]}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              legal: {
                                ...prev.legal,
                                socialLinks: {
                                  ...prev.legal.socialLinks,
                                  [key]: e.target.value,
                                },
                              },
                            }))
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Editable Legal Texts */}
                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <h3 className="text-sm font-bold text-[#1E293B]">
                    Textes légaux éditables (Droit français &amp; européen)
                  </h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {(
                      [
                        ['mentions', 'Mentions légales'],
                        ['cgv', 'Conditions Générales de Vente (CGV)'],
                        ['returns', 'Politique de livraison & retour 14 jours'],
                        ['privacy', 'Politique de confidentialité (RGPD)'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key}>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {label}
                        </label>
                        <textarea
                          rows={4}
                          value={settingsDraft.legal.legalTexts[key]}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              legal: {
                                ...prev.legal,
                                legalTexts: {
                                  ...prev.legal.legalTexts,
                                  [key]: e.target.value,
                                },
                              },
                            }))
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg leading-relaxed"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </form>
            )}

            {/* STUDIO: STYLE & FACTURATION PDF */}
            {activeTab === 'studio' && can('manageBranding') && (
              <CustomizationStudioPanel
                token={token}
                settingsDraft={settingsDraft}
                setSettingsDraft={setSettingsDraft}
                isSavingSettings={isSavingSettings}
                isUploadingLogo={isUploadingLogo}
                logoUploadProgress={logoUploadProgress}
                onLogoUpload={handleLogoUpload}
                onSaveSettings={handleSaveSettings}
                onNotify={notifySaved}
                onError={notifyError}
              />
            )}

            {/* STAFF RBAC MANAGEMENT (ROOT ONLY) */}
            {activeTab === 'staff' && isRoot && (
              <StaffRbacPanel
                token={token}
                onNotify={notifySaved}
                onError={notifyError}
              />
            )}

            {/* COMMUNICATIONS WORKFLOW & EDITABLE TEMPLATES */}
            {activeTab === 'comms' && can('manageCommunications') && (
              <div className="space-y-8">
                <EmailTemplatesPanel
                  token={token}
                  settings={settingsDraft}
                  onNotify={notifySaved}
                  onError={notifyError}
                />
                <CommunicationsWorkflowPanel
                  token={token}
                  onNotify={notifySaved}
                  onError={notifyError}
                />
              </div>
            )}

            {/* TAB 2: PASSERELLES DE PAIEMENT (API KEYS) */}
            {activeTab === 'payments' && can('managePayments') && (
              <form
                onSubmit={handleSaveSettings}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#1E293B]">
                      Passerelles de Paiement &amp; Acompte de Réservation
                    </h2>
                    <p className="text-xs text-slate-500">
                      Configurez vos clés API Stripe, Mollie et PayPal Business
                      ainsi que le taux d’acompte. Les clés secrètes ne sont
                      jamais exposées au navigateur client.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="/api/guide-txt"
                      download="guide-supabase-boltnew-paiements.txt"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-[#1E293B] text-xs font-semibold rounded-lg border border-slate-300 transition-colors"
                    >
                      <FileDown className="w-4 h-4 text-[#059669] shrink-0" />
                      <span>Feuille de route (.txt)</span>
                    </a>
                    <button
                      type="submit"
                      disabled={isSavingSettings}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>
                        {isSavingSettings
                          ? 'Enregistrement...'
                          : 'Enregistrer les passerelles'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Shortcut to centralized 11-gateway hub */}
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 max-w-2xl">
                    <div className="text-xs font-bold text-emerald-950">
                      Vous cherchez PayGate.to, Virement SEPA/SWIFT, Crypto Direct (USDT/USDC/BTC/ETH) ou les adaptateurs PayMeGate, OxaPay, Plisio, NOWPayments &amp; BTCPay ?
                    </div>
                    <p className="text-[11px] text-emerald-900">
                      Les 11 passerelles multi-canaux (clés API chiffrées, test en direct, webhooks, réconciliation et crypto multi-réseaux) sont centralisées dans l’onglet <strong>Gestion des Paiements</strong>.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentHubSection('gateways');
                      setActiveTab('payment_hub');
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <Wallet className="w-4 h-4" />
                    <span>Ouvrir les 11 passerelles →</span>
                  </button>
                </div>

                {/* Deposit & Demo Mode Controls */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pourcentage d’acompte à la commande (%)
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={90}
                      value={settingsDraft.payments.depositPercent}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          payments: {
                            ...prev.payments,
                            depositPercent: Math.min(
                              90,
                              Math.max(10, Number(e.target.value) || 30)
                            ),
                          },
                        }))
                      }
                      className="w-32 px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono font-bold bg-white"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Par défaut 30 % en ligne +{' '}
                      {100 - settingsDraft.payments.depositPercent} % à la
                      livraison.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-4 bg-white border border-slate-200 rounded-lg p-3.5">
                    <div>
                      <div className="text-xs font-bold text-[#1E293B]">
                        Mode Démonstration / Test gratuit intégré
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Permet de valider le tunnel complet et les factures PDF
                        sans débiter de carte réelle.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      aria-label="Activer le mode démonstration"
                      checked={settingsDraft.payments.demoEnabled}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          payments: {
                            ...prev.payments,
                            demoEnabled: e.target.checked,
                          },
                        }))
                      }
                      className="w-5 h-5 accent-[#059669] cursor-pointer"
                    />
                  </div>
                </div>

                {/* 3 Gateway Cards */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {/* Stripe Card */}
                  <div className="border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#1E293B]">
                          1. Stripe
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Cartes, Apple Pay, Google Pay
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsDraft.payments.stripe.enabled}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              payments: {
                                ...prev.payments,
                                stripe: {
                                  ...prev.payments.stripe,
                                  enabled: e.target.checked,
                                },
                              },
                            }))
                          }
                          className="w-4 h-4 accent-[#059669]"
                        />
                        <span>Actif</span>
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Environnement
                      </label>
                      <select
                        value={settingsDraft.payments.stripe.mode}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            payments: {
                              ...prev.payments,
                              stripe: {
                                ...prev.payments.stripe,
                                mode: e.target.value as 'test' | 'live',
                              },
                            },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="test">Test (Sandbox)</option>
                        <option value="live">Production (Live)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Clé Publique (Publishable Key)
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.payments.stripe.publishableKey}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            payments: {
                              ...prev.payments,
                              stripe: {
                                ...prev.payments.stripe,
                                publishableKey: e.target.value,
                              },
                            },
                          }))
                        }
                        placeholder="pk_live_... ou pk_test_..."
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Clé Secrète (Secret Key)
                      </label>
                      <div className="relative">
                        <input
                          type={showSecrets.stripe ? 'text' : 'password'}
                          value={settingsDraft.payments.stripe.secretKey}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              payments: {
                                ...prev.payments,
                                stripe: {
                                  ...prev.payments.stripe,
                                  secretKey: e.target.value,
                                },
                              },
                            }))
                          }
                          placeholder="sk_live_... ou sk_test_..."
                          className="w-full px-3 py-2 pr-9 text-xs font-mono border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => toggleSecret('stripe')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showSecrets.stripe ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Mollie Card */}
                  <div className="border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#1E293B]">
                          2. Mollie Europe
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Cartes, Klarna, SOFORT, Giropay
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsDraft.payments.mollie.enabled}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              payments: {
                                ...prev.payments,
                                mollie: {
                                  ...prev.payments.mollie,
                                  enabled: e.target.checked,
                                },
                              },
                            }))
                          }
                          className="w-4 h-4 accent-[#059669]"
                        />
                        <span>Actif</span>
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Environnement
                      </label>
                      <select
                        value={settingsDraft.payments.mollie.mode}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            payments: {
                              ...prev.payments,
                              mollie: {
                                ...prev.payments.mollie,
                                mode: e.target.value as 'test' | 'live',
                              },
                            },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="test">Test (test_...)</option>
                        <option value="live">Production (live_...)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Clé API Mollie (API Key)
                      </label>
                      <div className="relative">
                        <input
                          type={showSecrets.mollie ? 'text' : 'password'}
                          value={settingsDraft.payments.mollie.apiKey}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              payments: {
                                ...prev.payments,
                                mollie: {
                                  ...prev.payments.mollie,
                                  apiKey: e.target.value,
                                },
                              },
                            }))
                          }
                          placeholder="live_... ou test_..."
                          className="w-full px-3 py-2 pr-9 text-xs font-mono border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => toggleSecret('mollie')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showSecrets.mollie ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* PayPal Business Card */}
                  <div className="border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#1E293B]">
                          3. PayPal Business
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          PayPal Express &amp; Paiement en 4×
                        </p>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsDraft.payments.paypal.enabled}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              payments: {
                                ...prev.payments,
                                paypal: {
                                  ...prev.payments.paypal,
                                  enabled: e.target.checked,
                                },
                              },
                            }))
                          }
                          className="w-4 h-4 accent-[#059669]"
                        />
                        <span>Actif</span>
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Environnement
                      </label>
                      <select
                        value={settingsDraft.payments.paypal.mode}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            payments: {
                              ...prev.payments,
                              paypal: {
                                ...prev.payments.paypal,
                                mode: e.target.value as 'sandbox' | 'live',
                              },
                            },
                          }))
                        }
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="sandbox">Sandbox</option>
                        <option value="live">Production (Live)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Client ID PayPal
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.payments.paypal.clientId}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            payments: {
                              ...prev.payments,
                              paypal: {
                                ...prev.payments.paypal,
                                clientId: e.target.value,
                              },
                            },
                          }))
                        }
                        placeholder="A..."
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Client Secret PayPal
                      </label>
                      <div className="relative">
                        <input
                          type={showSecrets.paypal ? 'text' : 'password'}
                          value={settingsDraft.payments.paypal.clientSecret}
                          onChange={(e) =>
                            setSettingsDraft((prev) => ({
                              ...prev,
                              payments: {
                                ...prev.payments,
                                paypal: {
                                  ...prev.payments.paypal,
                                  clientSecret: e.target.value,
                                },
                              },
                            }))
                          }
                          placeholder="E..."
                          className="w-full px-3 py-2 pr-9 text-xs font-mono border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => toggleSecret('paypal')}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          {showSecrets.paypal ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Resend Automated Emails & Make.com Webhook Config */}
                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
                        <Mail className="w-4 h-4 text-[#059669]" />
                        <span>
                          4. Messagerie Resend (Zoho Reply-To) &amp;
                          Automatisation Make.com
                        </span>
                      </h3>
                      <p className="text-xs text-slate-500">
                        Les clés API serveur (RESEND_API_KEY &amp;
                        MAKE_WEBHOOK_URL) sont sécurisées dans les variables
                        d&apos;environnement serveur. Expéditeur configuré :{' '}
                        <span className="font-mono font-semibold text-[#1E293B]">
                          commandes@libertysport-veloce.com
                        </span>
                        .
                      </p>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settingsDraft.emailjs.enabled}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            emailjs: {
                              ...prev.emailjs,
                              enabled: e.target.checked,
                            },
                          }))
                        }
                        className="w-4 h-4 accent-[#059669]"
                      />
                      <span>Actif</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
                    <div className="md:col-span-1">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Adresse Zoho (Réception Contact &amp; Reply-To)
                      </label>
                      <input
                        type="email"
                        value={
                          settingsDraft.emailjs.zohoReplyToEmail ||
                          settingsDraft.legal.email
                        }
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            emailjs: {
                              ...prev.emailjs,
                              zohoReplyToEmail: e.target.value,
                            },
                          }))
                        }
                        placeholder="contact@votre-zoho.com"
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                      />
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-500 uppercase">
                        Route Serveur Resend (/api/send-email)
                      </div>
                      <div className="text-xs font-bold text-[#1E293B]">
                        {notifServerStatus?.resendConfigured
                          ? 'RESEND_API_KEY active côté serveur'
                          : 'RESEND_API_KEY à renseigner dans .env'}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">
                        {notifServerStatus?.fromEmail ||
                          'LIBERTY SPORT <commandes@libertysport-veloce.com>'}
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1">
                      <div className="text-[11px] font-semibold text-slate-500 uppercase">
                        Webhook Logistique Make.com
                      </div>
                      <div className="text-xs font-bold text-[#1E293B]">
                        {notifServerStatus?.makeWebhookConfigured
                          ? 'MAKE_WEBHOOK_URL connectée'
                          : 'MAKE_WEBHOOK_URL à renseigner dans .env'}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Déclenché automatiquement dès chaque commande enregistrée
                        dans Supabase.
                      </div>
                    </div>
                  </div>
                </div>

                {/* 5. Trackers blocked by CMP (Google Analytics & Meta Pixel) */}
                <div className="border-t border-slate-200 pt-5 space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#059669]" />
                      <span>
                        5. Traceurs Analytiques &amp; Publicitaires (Bloqués par
                        la bannière CMP jusqu’au consentement)
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      Conformité CNIL / RGPD : Google Analytics et le Pixel Meta
                      / Facebook restent strictement bloqués tant que le
                      visiteur n’a pas cliqué sur « Tout accepter » ou activé
                      ces catégories.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Google Analytics 4 — Measurement ID
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.tracking.gaMeasurementId}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            tracking: {
                              ...prev.tracking,
                              gaMeasurementId: e.target.value,
                            },
                          }))
                        }
                        placeholder="G-XXXXXXXXXX"
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Meta / Facebook Pixel ID
                      </label>
                      <input
                        type="text"
                        value={settingsDraft.tracking.fbPixelId}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            tracking: {
                              ...prev.tracking,
                              fbPixelId: e.target.value,
                            },
                          }))
                        }
                        placeholder="123456789012345"
                        className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                      />
                    </div>
                  </div>
                </div>
              </form>
            )}

            {/* TAB 3: LIVRAISON & TAXES */}
            {activeTab === 'logistics' && (
              <form
                onSubmit={handleSaveSettings}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-[#1E293B]">
                      Logistique depuis la France, Grille de Poids &amp; TVA
                    </h2>
                    <p className="text-xs text-slate-500">
                      Ajustez les taux de TVA UE / Export, le seuil de franco
                      de port, l’adresse du point de collecte et les tarifs par
                      tranche de poids.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingSettings}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>
                      {isSavingSettings
                        ? 'Enregistrement...'
                        : 'Enregistrer la logistique'}
                    </span>
                  </button>
                </div>

                {/* Pickup & Taxes & Free Shipping Threshold */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="md:col-span-2 lg:col-span-4">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Adresse du point de collecte gratuit en France (0 €)
                    </label>
                    <input
                      type="text"
                      value={settingsDraft.logistics.pickupAddress}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          logistics: {
                            ...prev.logistics,
                            pickupAddress: e.target.value,
                          },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      TVA France &amp; UE (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={settingsDraft.logistics.vatRateEu}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          logistics: {
                            ...prev.logistics,
                            vatRateEu: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      TVA Hors UE / Export (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={settingsDraft.logistics.vatRateNonEu}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          logistics: {
                            ...prev.logistics,
                            vatRateNonEu: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Livraison offerte dès (€ TTC)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={settingsDraft.logistics.freeShippingThresholdEur}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          logistics: {
                            ...prev.logistics,
                            freeShippingThresholdEur: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Supplément colis volumineux (€)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={settingsDraft.logistics.bulkySurchargeEur ?? 0}
                      onChange={(e) =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          logistics: {
                            ...prev.logistics,
                            bulkySurchargeEur: Math.max(0, Number(e.target.value) || 0),
                          },
                        }))
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {/* Local Courier Rates */}
                {(() => {
                  const hqCity = extractCityFromAddress(
                    settingsDraft.legal.hqAddress
                  );
                  const hqPostal = extractPostalCodeFromAddress(
                    settingsDraft.legal.hqAddress
                  );
                  const hqPrefix3 = hqPostal.slice(0, 3);
                  const hqDept = hqPostal.slice(0, 2);
                  return (
                    <div className="border-t border-slate-200 pt-5">
                      <h3 className="text-sm font-bold text-[#1E293B] mb-3">
                        Tarifs coursier local depuis {hqCity} par zone postale (€)
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {(
                          [
                            [
                              'metroLyon',
                              `Agglomération ${hqCity} (${hqPrefix3}00–${hqPrefix3}99)`,
                            ],
                            ['rhone', `Département (${hqDept})`],
                            ['rhoneAlpes', 'Départements limitrophes'],
                          ] as const
                        ).map(([key, label]) => (
                          <div key={key}>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              {label}
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={settingsDraft.logistics.courierRates[key]}
                              onChange={(e) =>
                                setSettingsDraft((prev) => ({
                                  ...prev,
                                  logistics: {
                                    ...prev.logistics,
                                    courierRates: {
                                      ...prev.logistics.courierRates,
                                      [key]: Number(e.target.value),
                                    },
                                  },
                                }))
                              }
                              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* 4x3 Weight Tiers Matrix */}
                <div className="border-t border-slate-200 pt-5">
                  <h3 className="text-sm font-bold text-[#1E293B] mb-3">
                    Grille d’expédition nationale &amp; internationale par poids
                    (€)
                  </h3>
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                          <th className="py-3 px-4 font-semibold">Zone</th>
                          <th className="py-3 px-4 font-semibold">
                            Colis léger (&lt; 30 kg)
                          </th>
                          <th className="py-3 px-4 font-semibold">
                            Colis moyen (30 – 60 kg)
                          </th>
                          <th className="py-3 px-4 font-semibold">
                            Palette / Véhicule (&gt; 60 kg)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {(
                          [
                            ['FR', 'France métropolitaine'],
                            ['DE', 'Allemagne'],
                            ['EU', 'Reste de l’Union Européenne'],
                            ['WORLD', 'International Hors UE (Suisse, UK, USA...)'],
                          ] as const
                        ).map(([zone, zoneLabel]) => (
                          <tr key={zone}>
                            <td className="py-3 px-4 font-semibold text-[#1E293B]">
                              {zoneLabel}
                            </td>
                            {(
                              [
                                'under30',
                                'between30And60',
                                'over60',
                              ] as const
                            ).map((tier) => (
                              <td key={tier} className="py-3 px-4">
                                <input
                                  type="number"
                                  min={0}
                                  value={
                                    settingsDraft.logistics.weightTiers[zone][
                                      tier
                                    ]
                                  }
                                  onChange={(e) =>
                                    setSettingsDraft((prev) => ({
                                      ...prev,
                                      logistics: {
                                        ...prev.logistics,
                                        weightTiers: {
                                          ...prev.logistics.weightTiers,
                                          [zone]: {
                                            ...prev.logistics.weightTiers[zone],
                                            [tier]: Number(e.target.value),
                                          },
                                        },
                                      },
                                    }))
                                  }
                                  className="w-28 px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
                                />
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </form>
            )}

            {/* TAB 4: CATALOGUE & COMMANDES */}
            {activeTab === 'catalog_orders' && (
              <div className="space-y-5">
                {/* KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <div className="text-xs text-slate-500">
                      Volume commandes TTC
                    </div>
                    <div className="text-xl font-bold text-[#1E293B] font-mono tabular-nums mt-1">
                      {hideRevenue ? 'Masqué (RBAC)' : `${totalRevenueEur.toFixed(0)} €`}
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <div className="text-xs text-slate-500">Encaissé en ligne</div>
                    <div className="text-xl font-bold text-[#059669] font-mono tabular-nums mt-1">
                      {hideRevenue ? 'Masqué (RBAC)' : `${totalCollectedEur.toFixed(0)} €`}
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <div className="text-xs text-slate-500">
                      Soldes à régler à la livraison
                    </div>
                    <div className="text-xl font-bold text-amber-700 font-mono tabular-nums mt-1">
                      {hideRevenue
                        ? 'Masqué (RBAC)'
                        : `${totalPendingBalanceEur.toFixed(0)} €`}
                    </div>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-xl p-4">
                    <div className="text-xs text-slate-500">
                      Produits en précommande
                    </div>
                    <div className="text-xl font-bold text-[#1E293B] font-mono tabular-nums mt-1">
                      {hideCatalog
                        ? 'Masqué (RBAC)'
                        : `${preorderCount} / ${products.length}`}
                    </div>
                  </div>
                </div>

                {/* Sub-Tab Controls */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                    <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full">
                      {!hideCatalog && (
                        <button
                          type="button"
                          onClick={() => setCatalogOrdersSubTab('catalog')}
                          className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                            catalogOrdersSubTab === 'catalog'
                              ? 'bg-white text-[#1E293B] shadow-xs'
                              : 'text-slate-600 hover:text-[#1E293B]'
                          }`}
                        >
                          <Package className="w-4 h-4" />
                          <span>Catalogue ({products.length})</span>
                        </button>
                      )}
                      {!hideCatalog && (
                        <button
                          type="button"
                          onClick={() => setCatalogOrdersSubTab('reserve')}
                          className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                            catalogOrdersSubTab === 'reserve'
                              ? 'bg-white text-[#1E293B] shadow-xs'
                              : 'text-slate-600 hover:text-[#1E293B]'
                          }`}
                        >
                          <Archive className="w-4 h-4" />
                          <span>
                            Articles en réserve (
                            {products.filter((p) => Boolean(p.isReserveCatalog)).length}
                            )
                          </span>
                        </button>
                      )}
                      {(can('manageSettings') || can('editCatalog')) && (
                        <button
                          type="button"
                          onClick={() => setCatalogOrdersSubTab('suppliers')}
                          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                            catalogOrdersSubTab === 'suppliers'
                              ? 'bg-white text-[#1E293B] shadow-xs'
                              : 'text-slate-600 hover:text-[#1E293B]'
                          }`}
                        >
                          <Users className="w-4 h-4" />
                          <span>
                            Partenaires / Fournisseurs (
                            {settingsDraft.suppliers.length})
                          </span>
                        </button>
                      )}
                      {can('viewOrders') && (
                        <button
                          type="button"
                          onClick={() => setCatalogOrdersSubTab('orders')}
                          className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                            catalogOrdersSubTab === 'orders'
                              ? 'bg-white text-[#1E293B] shadow-xs'
                              : 'text-slate-600 hover:text-[#1E293B]'
                          }`}
                        >
                          <ShoppingCart className="w-4 h-4" />
                          <span>Commandes &amp; Factures ({orders.length})</span>
                        </button>
                      )}
                    </div>

                    {catalogOrdersSubTab === 'catalog' && !hideCatalog && (
                      <div className="flex flex-wrap items-center gap-2">
                        {can('editCatalog') && (
                          <button
                            type="button"
                            onClick={handleResetCatalog}
                            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Réinitialiser démo</span>
                          </button>
                        )}
                        {can('manageXpAkontche') && (
                          <button
                            type="button"
                            onClick={() => setShowAddForm((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            <Sparkles className="w-4 h-4" />
                            <span>Ajouter / Importer (XP AKONTCHE)</span>
                          </button>
                        )}
                      </div>
                    )}

                    {catalogOrdersSubTab === 'orders' &&
                      can('viewOrders') &&
                      !hideRevenue && (
                        <button
                          type="button"
                          onClick={() => exportOrdersToExcelCsv(orders)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                        >
                          <FileSpreadsheet className="w-4 h-4" />
                          <span>Exporter CSV / Excel</span>
                        </button>
                      )}
                  </div>

                  {/* CATALOGUE SUB-VIEW */}
                  {catalogOrdersSubTab === 'catalog' && !hideCatalog && (
                    <div className="space-y-5">
                      {showAddForm && can('manageXpAkontche') && (
                        <XpAkontcheModule
                          token={token}
                          suppliers={settingsDraft.suppliers}
                          imagePresets={IMAGE_PRESETS}
                          canEditCatalog={can('editCatalog')}
                          onPublishProduct={handlePublishXpAkontcheProduct}
                          onCatalogImported={(nextProducts) => {
                            setProducts(nextProducts);
                            setProductDrafts(buildDraftsMap(nextProducts));
                            onProductsUpdated(nextProducts);
                            saveLocalProductsSnapshot(nextProducts);
                          }}
                          onCancel={() => setShowAddForm(false)}
                        />
                      )}

                      <BulkPricingPanel
                        token={token}
                        canEditCatalog={can('editCatalog')}
                        onProductsUpdated={(nextProducts) => {
                          setProducts(nextProducts);
                          setProductDrafts(buildDraftsMap(nextProducts));
                          onProductsUpdated(nextProducts);
                          saveLocalProductsSnapshot(nextProducts);
                        }}
                      />

                      <datalist id="admin-subcategories-list">
                        {EDITORIAL_TAXONOMY.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label.fr}
                          </option>
                        ))}
                      </datalist>

                      {/* Smart Organization & Filter Bar + Showcase Limit + Batch Actions */}
                      {(() => {
                        const visibleByCat: Record<string, number> = {};
                        for (const c of PARENT_CATEGORY_ORDER) visibleByCat[c] = 0;
                        for (const p of products) {
                          if (!p.isReserveCatalog) {
                            visibleByCat[p.category] = (visibleByCat[p.category] || 0) + 1;
                          }
                        }
                        const statusCounts = {
                          all: products.length,
                          visible: products.filter((p) => !p.isReserveCatalog).length,
                          reserve: products.filter((p) => Boolean(p.isReserveCatalog)).length,
                          flagship: products.filter((p) => Boolean(p.isFlagship)).length,
                          low_stock: products.filter(
                            (p) => p.stockCount > 0 && p.stockCount <= 3
                          ).length,
                          out_of_stock: products.filter(
                            (p) => !p.inStock || p.stockCount === 0
                          ).length,
                        };

                        const q = adminCatalogSearch.trim().toLowerCase();
                        let filteredCatalogList = products.filter((p) => {
                          if (
                            adminCatalogCategory !== 'all' &&
                            p.category !== adminCatalogCategory
                          ) {
                            return false;
                          }
                          if (adminCatalogStatus === 'visible' && p.isReserveCatalog) {
                            return false;
                          }
                          if (adminCatalogStatus === 'reserve' && !p.isReserveCatalog) {
                            return false;
                          }
                          if (adminCatalogStatus === 'flagship' && !p.isFlagship) {
                            return false;
                          }
                          if (
                            adminCatalogStatus === 'low_stock' &&
                            !(p.stockCount > 0 && p.stockCount <= 3)
                          ) {
                            return false;
                          }
                          if (
                            adminCatalogStatus === 'out_of_stock' &&
                            p.inStock &&
                            p.stockCount > 0
                          ) {
                            return false;
                          }
                          if (!q) return true;
                          return (
                            p.name.fr.toLowerCase().includes(q) ||
                            p.sku.toLowerCase().includes(q) ||
                            (p.brand || '').toLowerCase().includes(q) ||
                            (p.subCategory || '').toLowerCase().includes(q)
                          );
                        });
                        if (adminCatalogSort === 'price_asc') {
                          filteredCatalogList = [...filteredCatalogList].sort(
                            (a, b) => a.priceEur - b.priceEur
                          );
                        } else if (adminCatalogSort === 'price_desc') {
                          filteredCatalogList = [...filteredCatalogList].sort(
                            (a, b) => b.priceEur - a.priceEur
                          );
                        } else if (adminCatalogSort === 'stock_asc') {
                          filteredCatalogList = [...filteredCatalogList].sort(
                            (a, b) => a.stockCount - b.stockCount
                          );
                        } else if (adminCatalogSort === 'media_desc') {
                          filteredCatalogList = [...filteredCatalogList].sort(
                            (a, b) => countProductMedia(b) - countProductMedia(a)
                          );
                        } else if (adminCatalogSort === 'name_asc') {
                          filteredCatalogList = [...filteredCatalogList].sort((a, b) =>
                            a.name.fr.localeCompare(b.name.fr, 'fr')
                          );
                        }

                        const totalPages = Math.max(
                          1,
                          Math.ceil(filteredCatalogList.length / adminCatalogPageSize)
                        );
                        const safeCatalogPage = Math.min(adminCatalogPage, totalPages);
                        const paginatedCatalogList = filteredCatalogList.slice(
                          (safeCatalogPage - 1) * adminCatalogPageSize,
                          safeCatalogPage * adminCatalogPageSize
                        );
                        const selectedSet = new Set(selectedCatalogIds);
                        const allPageChecked =
                          paginatedCatalogList.length > 0 &&
                          paginatedCatalogList.every((p) => selectedSet.has(p.id));

                        return (
                          <div className="space-y-3">
                            {/* Compact Showcase Limit Control */}
                            {can('editCatalog') && (
                              <div className="flex flex-wrap items-end justify-between gap-3 bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-3">
                                <div className="flex flex-wrap items-end gap-3">
                                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 pb-1.5">
                                    <Sliders className="w-4 h-4 text-[#059669]" />
                                    <span>Limite Vitrine :</span>
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-semibold text-emerald-900 mb-0.5">
                                      Max visibles en vitrine
                                    </label>
                                    <input
                                      type="number"
                                      min={5}
                                      max={500}
                                      value={catalogLimitVisibleInput}
                                      onChange={(e) =>
                                        setCatalogLimitVisibleInput(Number(e.target.value) || 30)
                                      }
                                      className="w-24 px-2.5 py-1 text-xs bg-white border border-emerald-300 rounded-lg font-semibold tabular-nums"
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
                                      value={catalogLimitFlagshipInput}
                                      onChange={(e) =>
                                        setCatalogLimitFlagshipInput(Number(e.target.value) || 12)
                                      }
                                      className="w-20 px-2.5 py-1 text-xs bg-white border border-emerald-300 rounded-lg font-semibold tabular-nums"
                                    />
                                  </div>
                                  <span className="text-[11px] text-emerald-800 pb-1.5">
                                    Actuel : <strong>{statusCounts.visible}</strong> vitrine ·{' '}
                                    <strong>{statusCounts.reserve}</strong> réserve
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  disabled={isBulkCatalogBusy}
                                  onClick={() =>
                                    void handleEnforceShowcaseLimit(
                                      Math.max(5, Math.min(500, Math.round(catalogLimitVisibleInput) || 60)),
                                      Math.max(5, Math.min(20, Math.round(catalogLimitFlagshipInput) || 12))
                                    )
                                  }
                                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                                >
                                  {isBulkCatalogBusy ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Sliders className="w-3.5 h-3.5" />
                                  )}
                                  <span>Appliquer (surplus → réserve)</span>
                                </button>
                              </div>
                            )}

                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="font-semibold text-slate-600 mr-1">
                                  Vitrine par catégorie :
                                </span>
                                {PARENT_CATEGORY_ORDER.map((cat) => {
                                  const cnt = visibleByCat[cat] || 0;
                                  const isActive = adminCatalogCategory === cat;
                                  return (
                                    <button
                                      key={cat}
                                      type="button"
                                      onClick={() => {
                                        setAdminCatalogCategory(isActive ? 'all' : cat);
                                        setAdminCatalogPage(1);
                                      }}
                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold border cursor-pointer transition-colors tabular-nums ${
                                        isActive
                                          ? 'bg-[#0F172A] text-white border-[#0F172A]'
                                          : cnt >= 4
                                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                            : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                                      }`}
                                    >
                                      <span>{getParentCategoryLabel(cat, 'fr')}</span>
                                      <span className="font-bold">{cnt}</span>
                                    </button>
                                  );
                                })}
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
                                <div className="md:col-span-5 relative">
                                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                  <input
                                    type="search"
                                    value={adminCatalogSearch}
                                    onChange={(e) => {
                                      setAdminCatalogSearch(e.target.value);
                                      setAdminCatalogPage(1);
                                    }}
                                    placeholder="Rechercher produit, SKU, marque, sous-catégorie…"
                                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                                  />
                                </div>
                                <div className="md:col-span-3">
                                  <select
                                    value={adminCatalogCategory}
                                    onChange={(e) => {
                                      setAdminCatalogCategory(
                                        e.target.value as 'all' | ProductCategory
                                      );
                                      setAdminCatalogPage(1);
                                    }}
                                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                                  >
                                    <option value="all">
                                      Toutes catégories ({products.length})
                                    </option>
                                    {PARENT_CATEGORY_ORDER.map((cat) => (
                                      <option key={cat} value={cat}>
                                        {getParentCategoryLabel(cat, 'fr')} (
                                        {products.filter((p) => p.category === cat).length}
                                        )
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="md:col-span-2">
                                  <select
                                    value={adminCatalogSort}
                                    onChange={(e) =>
                                      setAdminCatalogSort(
                                        e.target.value as typeof adminCatalogSort
                                      )
                                    }
                                    className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                                  >
                                    <option value="default">Tri : défaut</option>
                                    <option value="media_desc">Tri : + de médias</option>
                                    <option value="price_asc">Tri : prix ↑</option>
                                    <option value="price_desc">Tri : prix ↓</option>
                                    <option value="stock_asc">Tri : stock ↑</option>
                                    <option value="name_asc">Tri : nom A→Z</option>
                                  </select>
                                </div>
                                <div className="md:col-span-2">
                                  <select
                                    value={adminCatalogPageSize}
                                    onChange={(e) => {
                                      setAdminCatalogPageSize(Number(e.target.value));
                                      setAdminCatalogPage(1);
                                    }}
                                    className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                                  >
                                    <option value={15}>15 / page</option>
                                    <option value={25}>25 / page</option>
                                    <option value={50}>50 / page</option>
                                  </select>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                {(
                                  [
                                    ['all', `Tous (${statusCounts.all})`],
                                    ['visible', `Vitrine (${statusCounts.visible})`],
                                    ['reserve', `Réserve (${statusCounts.reserve})`],
                                    ['flagship', `Phares (${statusCounts.flagship})`],
                                    ['low_stock', `Stock faible (${statusCounts.low_stock})`],
                                    ['out_of_stock', `Rupture (${statusCounts.out_of_stock})`],
                                  ] as const
                                ).map(([val, label]) => (
                                  <button
                                    key={val}
                                    type="button"
                                    onClick={() => {
                                      setAdminCatalogStatus(val);
                                      setAdminCatalogPage(1);
                                    }}
                                    className={`px-2.5 py-1 rounded-md font-semibold border cursor-pointer transition-colors ${
                                      adminCatalogStatus === val
                                        ? 'bg-[#059669] text-white border-[#059669]'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                                    }`}
                                  >
                                    {label}
                                  </button>
                                ))}
                                {(adminCatalogSearch ||
                                  adminCatalogCategory !== 'all' ||
                                  adminCatalogStatus !== 'all' ||
                                  adminCatalogSort !== 'default') && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setAdminCatalogSearch('');
                                      setAdminCatalogCategory('all');
                                      setAdminCatalogStatus('all');
                                      setAdminCatalogSort('default');
                                      setAdminCatalogPage(1);
                                    }}
                                    className="px-2.5 py-1 rounded-md font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                                  >
                                    Réinitialiser
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Multi-select Batch Action Bar */}
                            {can('editCatalog') && filteredCatalogList.length > 0 && (
                              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-white rounded-xl px-3.5 py-2.5 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold tabular-nums">
                                    {selectedCatalogIds.length} coché(s)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedCatalogIds(
                                        filteredCatalogList.map((p) => p.id)
                                      )
                                    }
                                    className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
                                  >
                                    Tout cocher ({filteredCatalogList.length})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const picks = detectRecommendedFlagships(
                                        products,
                                        catalogLimitFlagshipInput
                                      );
                                      setSelectedCatalogIds(picks.map((p) => p.id));
                                      notifySaved(
                                        `${picks.length} article(s) phare(s) détecté(s) et coché(s) automatiquement !`
                                      );
                                    }}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold cursor-pointer"
                                  >
                                    <Sparkles className="w-3 h-3" />
                                    <span>Détection auto phares</span>
                                  </button>
                                  {selectedCatalogIds.length > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedCatalogIds([])}
                                      className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer"
                                    >
                                      Désélectionner
                                    </button>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isBulkCatalogBusy || selectedCatalogIds.length === 0}
                                    onClick={() =>
                                      void handleBulkUpdateProducts(selectedCatalogIds, {
                                        isReserveCatalog: false,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-bold cursor-pointer disabled:opacity-40"
                                  >
                                    → Vitrine
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBulkCatalogBusy || selectedCatalogIds.length === 0}
                                    onClick={() =>
                                      void handleBulkUpdateProducts(selectedCatalogIds, {
                                        isReserveCatalog: true,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-[11px] font-bold cursor-pointer disabled:opacity-40"
                                  >
                                    → Réserve
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBulkCatalogBusy || selectedCatalogIds.length === 0}
                                    onClick={() =>
                                      void handleBulkUpdateProducts(selectedCatalogIds, {
                                        isReserveCatalog: false,
                                        isFlagship: true,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold cursor-pointer disabled:opacity-40"
                                  >
                                    Vitrine + Phare
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBulkCatalogBusy || selectedCatalogIds.length === 0}
                                    onClick={() =>
                                      void handleBulkUpdateProducts(selectedCatalogIds, {
                                        isFlagship: false,
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-40"
                                  >
                                    Retirer phare
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Top Pagination Summary */}
                            {totalPages > 1 && (
                              <div className="flex items-center justify-between text-xs text-slate-600 px-1">
                                <span>
                                  Affichage page <strong>{safeCatalogPage}</strong> / {totalPages} ({filteredCatalogList.length} articles filtrés)
                                </span>
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={safeCatalogPage <= 1}
                                    onClick={() =>
                                      setAdminCatalogPage((p) => Math.max(1, p - 1))
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                                  >
                                    <ChevronLeft className="w-3.5 h-3.5" />
                                    <span>Préc.</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={safeCatalogPage >= totalPages}
                                    onClick={() =>
                                      setAdminCatalogPage((p) => Math.min(totalPages, p + 1))
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                                  >
                                    <span>Suiv.</span>
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}

                            <div className="overflow-x-auto border border-slate-200 rounded-xl">
                              <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                                    {can('editCatalog') && (
                                      <th className="py-2.5 px-3 w-8">
                                        <input
                                          type="checkbox"
                                          checked={allPageChecked}
                                          aria-label="Tout sélectionner sur la page"
                                          onChange={() => {
                                            if (allPageChecked) {
                                              const pageSet = new Set(
                                                paginatedCatalogList.map((p) => p.id)
                                              );
                                              setSelectedCatalogIds((prev) =>
                                                prev.filter((id) => !pageSet.has(id))
                                              );
                                            } else {
                                              setSelectedCatalogIds((prev) =>
                                                Array.from(
                                                  new Set([
                                                    ...prev,
                                                    ...paginatedCatalogList.map((p) => p.id),
                                                  ])
                                                )
                                              );
                                            }
                                          }}
                                          className="accent-[#059669] w-3.5 h-3.5"
                                        />
                                      </th>
                                    )}
                                    <th className="py-2.5 px-3 font-semibold">
                                      Produit &amp; SKU
                                    </th>
                                    <th className="py-2.5 px-3 font-semibold">
                                      Catégorie &amp; Fournisseur
                                    </th>
                                    <th className="py-2.5 px-3 font-semibold">
                                      Prix TTC (€)
                                    </th>
                                    <th className="py-2.5 px-3 font-semibold">
                                      Poids (kg)
                                    </th>
                                    <th className="py-2.5 px-3 font-semibold">
                                      Stock Visible
                                    </th>
                                    <th className="py-2.5 px-3 font-semibold">
                                      Stock Réserve
                                    </th>
                                    <th className="py-2.5 px-3 font-semibold">
                                      Disponibilité
                                    </th>
                                    <th className="py-2.5 px-3 font-semibold text-right">
                                      Actions
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                  {paginatedCatalogList.map((product) => {
                                    const draft: ProductDraft = productDrafts[product.id] || {
                                      nameFr: product.name.fr,
                                      sku: product.sku,
                                      brand: product.brand || '',
                                subCategory: product.subCategory || '',
                                category: product.category,
                                extraCategories: Array.isArray(product.extraCategories)
                                  ? product.extraCategories
                                  : [],
                                priceEur: product.priceEur,
                                originalPriceEur: Number(product.originalPriceEur || 0),
                                weightKg: product.weightKg,
                                isBulky: Boolean(product.isBulky),
                                stockCount: product.stockCount,
                                reserveStockCount:
                                  typeof product.reserveStockCount === 'number'
                                    ? product.reserveStockCount
                                    : 10,
                                inStock: product.inStock,
                                supplierId: resolveProductSupplierId(product),
                                modeExpedition:
                                  product.modeExpedition === 'dropshipping' ||
                                  product.isDropship
                                    ? 'dropshipping'
                                    : 'stock_propre',
                                emailFabricant: product.emailFabricant || '',
                              };
                              const isSaved = savedProductId === product.id;

                              return (
                                <tr
                                  key={product.id}
                                  className={`hover:bg-slate-50/70 ${selectedSet.has(product.id) ? 'bg-emerald-50/40' : ''}`}
                                >
                                  {can('editCatalog') && (
                                    <td className="py-2.5 px-3">
                                      <input
                                        type="checkbox"
                                        checked={selectedSet.has(product.id)}
                                        aria-label={`Sélectionner ${product.name.fr}`}
                                        onChange={() =>
                                          setSelectedCatalogIds((prev) =>
                                            prev.includes(product.id)
                                              ? prev.filter((id) => id !== product.id)
                                              : [...prev, product.id]
                                          )
                                        }
                                        className="accent-[#059669] w-3.5 h-3.5"
                                      />
                                    </td>
                                  )}
                                  <td className="py-2.5 px-3 min-w-[220px]">
                                    <input
                                      type="text"
                                      aria-label={`Nom ${product.sku}`}
                                      value={draft.nameFr}
                                      onChange={(e) =>
                                        setProductDrafts((prev) => ({
                                          ...prev,
                                          [product.id]: {
                                            ...draft,
                                            nameFr: e.target.value,
                                          },
                                        }))
                                      }
                                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg font-semibold text-[#1E293B] mb-1"
                                    />
                                    <div className="grid grid-cols-2 gap-1 mb-1">
                                      <input
                                        type="text"
                                        aria-label={`Marque ${product.sku}`}
                                        value={draft.brand}
                                        onChange={(e) =>
                                          setProductDrafts((prev) => ({
                                            ...prev,
                                            [product.id]: {
                                              ...draft,
                                              brand: e.target.value,
                                            },
                                          }))
                                        }
                                        placeholder="Marque"
                                        className="px-2 py-1 border border-slate-200 rounded text-[11px]"
                                      />
                                      <input
                                        type="text"
                                        list="admin-subcategories-list"
                                        aria-label={`Sous-catégorie ${product.sku}`}
                                        value={draft.subCategory}
                                        onChange={(e) =>
                                          setProductDrafts((prev) => ({
                                            ...prev,
                                            [product.id]: {
                                              ...draft,
                                              subCategory: e.target.value,
                                            },
                                          }))
                                        }
                                        placeholder="Sous-catégorie"
                                        className="px-2 py-1 border border-slate-200 rounded text-[11px]"
                                      />
                                    </div>
                                    <div className="font-mono text-[11px] text-slate-500">
                                      {draft.sku}
                                    </div>
                                  </td>
                                  <td className="py-3 px-3.5 space-y-1.5 min-w-[210px]">
                                    <select
                                      aria-label={`Catégorie éditoriale ${product.sku}`}
                                      value={resolveProductEditorialCategory({
                                        ...product,
                                        category: draft.category,
                                        subCategory: draft.subCategory,
                                      })}
                                      onChange={(e) => {
                                        const nextId = e.target.value as EditorialCategoryId;
                                        setProductDrafts((prev) => ({
                                          ...prev,
                                          [product.id]: {
                                            ...draft,
                                            category: getParentCategoryForEditorial(nextId),
                                            subCategory: nextId,
                                          },
                                        }));
                                      }}
                                      className="w-full px-2 py-1.5 border border-[#2563EB]/40 rounded-lg bg-blue-50/40 text-xs font-medium text-[#0F172A]"
                                    >
                                      {EDITORIAL_TAXONOMY.map((cat) => (
                                        <option key={cat.id} value={cat.id}>
                                          {cat.label.fr}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      aria-label={`Catégorie ${product.sku}`}
                                      value={draft.category}
                                      onChange={(e) =>
                                        setProductDrafts((prev) => ({
                                          ...prev,
                                          [product.id]: {
                                            ...draft,
                                            category: e.target
                                              .value as ProductCategory,
                                          },
                                        }))
                                      }
                                      className="w-full px-2 py-1 border border-slate-200 rounded-lg bg-white text-[11px] text-slate-600"
                                    >
                                      <option value="ebikes">
                                        Vélos Électriques (VAE)
                                      </option>
                                      <option value="quadricycles">
                                        Voitures Sans Permis (L6e)
                                      </option>
                                      <option value="electric_scooters">
                                        Scooters Électriques (50cc / 125cc)
                                      </option>
                                      <option value="scooters">
                                        Trottinettes Électriques
                                      </option>
                                      <option value="evolutive">
                                        Engins Évolutifs (4/6-en-1)
                                      </option>
                                      <option value="accessories">
                                        Accessoires &amp; Pièces
                                      </option>
                                    </select>
                                    <select
                                      aria-label={`Fournisseur ${product.sku}`}
                                      value={draft.supplierId}
                                      onChange={(e) =>
                                        setProductDrafts((prev) => ({
                                          ...prev,
                                          [product.id]: {
                                            ...draft,
                                            supplierId: e.target.value,
                                          },
                                        }))
                                      }
                                      className="w-full px-2 py-1 border border-slate-200 rounded-lg bg-slate-50 text-[11px] text-slate-700"
                                    >
                                      {settingsDraft.suppliers.map((sup) => (
                                        <option key={sup.id} value={sup.id}>
                                          {sup.name}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      aria-label={`Mode d'expédition ${product.sku}`}
                                      value={draft.modeExpedition}
                                      onChange={(e) =>
                                        setProductDrafts((prev) => ({
                                          ...prev,
                                          [product.id]: {
                                            ...draft,
                                            modeExpedition: e.target
                                              .value as ExpeditionMode,
                                          },
                                        }))
                                      }
                                      className="w-full px-2 py-1 border border-slate-300 rounded-lg bg-white text-[11px] font-semibold text-[#1E293B]"
                                    >
                                      <option value="stock_propre">
                                        Mode : stock_propre
                                      </option>
                                      <option value="dropshipping">
                                        Mode : dropshipping
                                      </option>
                                    </select>
                                    {draft.modeExpedition === 'dropshipping' && (
                                      <input
                                        type="email"
                                        aria-label={`E-mail du fabricant ${product.sku}`}
                                        value={draft.emailFabricant}
                                        onChange={(e) =>
                                          setProductDrafts((prev) => ({
                                            ...prev,
                                            [product.id]: {
                                              ...draft,
                                              emailFabricant: e.target.value,
                                            },
                                          }))
                                        }
                                        placeholder="E-mail du fabricant *"
                                        className="w-full px-2 py-1 border border-emerald-300 rounded-lg bg-emerald-50/50 text-[11px] font-mono text-[#1E293B]"
                                      />
                                    )}
                                    <div className="flex flex-wrap gap-1 pt-0.5">
                                      {(
                                        [
                                          ['ebikes', 'VAE'],
                                          ['quadricycles', 'VSP'],
                                          ['electric_scooters', 'Scoot. Élec.'],
                                          ['scooters', 'Trott.'],
                                          ['evolutive', 'Évol.'],
                                          ['accessories', 'Acc.'],
                                        ] as Array<[ProductCategory, string]>
                                      )
                                        .filter(([catKey]) => catKey !== draft.category)
                                        .map(([catKey, catLbl]) => {
                                          const checked = draft.extraCategories.includes(catKey);
                                          return (
                                            <label
                                              key={catKey}
                                              className="inline-flex items-center gap-1 text-[10px] text-slate-600 cursor-pointer"
                                            >
                                              <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() =>
                                                  setProductDrafts((prev) => {
                                                    const curr = draft.extraCategories;
                                                    const next = curr.includes(catKey)
                                                      ? curr.filter((x) => x !== catKey)
                                                      : [...curr, catKey];
                                                    return {
                                                      ...prev,
                                                      [product.id]: {
                                                        ...draft,
                                                        extraCategories: next,
                                                      },
                                                    };
                                                  })
                                                }
                                                className="accent-[#059669]"
                                              />
                                              <span>+{catLbl}</span>
                                            </label>
                                          );
                                        })}
                                    </div>
                                  </td>
                                  <td className="py-3 px-3.5 space-y-1">
                                    <input
                                      type="number"
                                      min={0}
                                      aria-label={`Prix ${product.sku}`}
                                      value={draft.priceEur}
                                      onChange={(e) =>
                                        setProductDrafts((prev) => ({
                                          ...prev,
                                          [product.id]: {
                                            ...draft,
                                            priceEur: Number(e.target.value),
                                          },
                                        }))
                                      }
                                      className="w-24 px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
                                    />
                                    <input
                                      type="number"
                                      min={0}
                                      aria-label={`Prix barré ${product.sku}`}
                                      value={draft.originalPriceEur || ''}
                                      placeholder="Barré €"
                                      onChange={(e) =>
                                        setProductDrafts((prev) => ({
                                          ...prev,
                                          [product.id]: {
                                            ...draft,
                                            originalPriceEur: Number(e.target.value) || 0,
                                          },
                                        }))
                                      }
                                      className="w-24 px-2 py-1 border border-slate-200 rounded font-mono text-[11px] text-slate-500 tabular-nums"
                                    />
                                  </td>
                                  <td className="py-3 px-3.5 space-y-1">
                                    <input
                                      type="number"
                                      min={0.1}
                                      step={0.1}
                                      aria-label={`Poids ${product.sku}`}
                                      value={draft.weightKg}
                                      onChange={(e) =>
                                        setProductDrafts((prev) => ({
                                          ...prev,
                                          [product.id]: {
                                            ...draft,
                                            weightKg: Number(e.target.value),
                                          },
                                        }))
                                      }
                                      className="w-20 px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
                                    />
                                    <label className="flex items-center gap-1 text-[10px] text-slate-600 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={draft.isBulky}
                                        onChange={(e) =>
                                          setProductDrafts((prev) => ({
                                            ...prev,
                                            [product.id]: {
                                              ...draft,
                                              isBulky: e.target.checked,
                                            },
                                          }))
                                        }
                                        className="accent-[#059669]"
                                      />
                                      <span>Encombrant</span>
                                    </label>
                                  </td>
                                  <td className="py-3 px-3.5">
                                    <input
                                      type="number"
                                      min={0}
                                      aria-label={`Stock Visible ${product.sku}`}
                                      value={draft.stockCount}
                                      onChange={(e) => {
                                        const qty = Number(e.target.value);
                                        setProductDrafts((prev) => ({
                                          ...prev,
                                          [product.id]: {
                                            ...draft,
                                            stockCount: qty,
                                            inStock: qty > 0,
                                          },
                                        }));
                                      }}
                                      className="w-20 px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono tabular-nums"
                                    />
                                  </td>
                                  <td className="py-3 px-3.5">
                                    <input
                                      type="number"
                                      min={0}
                                      aria-label={`Stock Réserve ${product.sku}`}
                                      value={draft.reserveStockCount}
                                      onChange={(e) => {
                                        const rQty = Math.max(
                                          0,
                                          Number(e.target.value)
                                        );
                                        setProductDrafts((prev) => ({
                                          ...prev,
                                          [product.id]: {
                                            ...draft,
                                            reserveStockCount: rQty,
                                          },
                                        }));
                                      }}
                                      className={`w-20 px-2.5 py-1.5 border rounded-lg font-mono tabular-nums ${
                                        draft.reserveStockCount === 0
                                          ? 'border-rose-400 bg-rose-50 text-rose-800 font-bold'
                                          : 'border-slate-300 bg-white'
                                      }`}
                                    />
                                  </td>
                                  <td className="py-3 px-3.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setProductDrafts((prev) => ({
                                          ...prev,
                                          [product.id]: {
                                            ...draft,
                                            inStock: !draft.inStock,
                                            stockCount: !draft.inStock
                                              ? Math.max(draft.stockCount, 5)
                                              : 0,
                                          },
                                        }))
                                      }
                                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                                        draft.inStock
                                          ? 'bg-emerald-50 border-emerald-200 text-[#059669]'
                                          : 'bg-amber-50 border-amber-200 text-amber-800'
                                      }`}
                                    >
                                      {draft.inStock
                                        ? 'En stock - Expédition rapide'
                                        : 'Disponible sur réservation / précommande'}
                                    </button>
                                  </td>
                                  <td className="py-3 px-3.5 text-right whitespace-nowrap">
                                    {can('editCatalog') ? (
                                      <div className="inline-flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          title={
                                            product.isReserveCatalog
                                              ? 'Publier en vitrine'
                                              : 'Déplacer en réserve'
                                          }
                                          onClick={() =>
                                            void handleToggleProductReserve(
                                              product,
                                              !product.isReserveCatalog
                                            )
                                          }
                                          className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                                            product.isReserveCatalog
                                              ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                                          }`}
                                        >
                                          <Archive className="w-3.5 h-3.5" />
                                          <span>
                                            {product.isReserveCatalog
                                              ? 'Réserve'
                                              : 'Vitrine'}
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          title={
                                            product.isFlagship
                                              ? 'Retirer des phares'
                                              : 'Marquer en produit phare'
                                          }
                                          onClick={() =>
                                            void handleToggleProductFlagship(
                                              product,
                                              !product.isFlagship
                                            )
                                          }
                                          className={`p-1.5 rounded-lg border cursor-pointer ${
                                            product.isFlagship
                                              ? 'bg-amber-50 border-amber-300 text-amber-600'
                                              : 'bg-white border-slate-200 text-slate-400 hover:text-amber-500'
                                          }`}
                                        >
                                          <Star
                                            className={`w-3.5 h-3.5 ${
                                              product.isFlagship
                                                ? 'fill-amber-400'
                                                : ''
                                            }`}
                                          />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleSaveProduct(product.id)
                                          }
                                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-white transition-colors cursor-pointer ${
                                            isSaved
                                              ? 'bg-[#059669]'
                                              : 'bg-[#1E293B] hover:bg-slate-800'
                                          }`}
                                        >
                                          {isSaved && (
                                            <Check className="w-3.5 h-3.5" />
                                          )}
                                          <span>
                                            {isSaved
                                              ? 'Enregistré'
                                              : 'Enregistrer'}
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          title="Modifier photos et vidéo du produit"
                                          onClick={() =>
                                            openProductMediaEditor(product)
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#059669] text-xs font-semibold cursor-pointer"
                                        >
                                          <ImagePlus className="w-3.5 h-3.5" />
                                          <span>
                                            Médias (
                                            {product.gallery?.length || 1}
                                            {product.videoUrl ? ' + Vidéo' : ''}
                                            )
                                          </span>
                                        </button>
                                        <button
                                          type="button"
                                          title="Dupliquer ce modèle"
                                          onClick={() =>
                                            handleDuplicateProduct(product)
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                                        >
                                          <Copy className="w-3.5 h-3.5" />
                                          <span>Dupliquer</span>
                                        </button>
                                        <button
                                          type="button"
                                          title="Supprimer ce produit"
                                          onClick={() =>
                                            handleDeleteProduct(product)
                                          }
                                          className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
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

                      {totalPages > 1 && (
                        <div className="flex items-center justify-between text-xs text-slate-600 px-1 pt-1">
                          <span>
                            Page <strong>{safeCatalogPage}</strong> / {totalPages} ({filteredCatalogList.length} articles)
                          </span>
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={safeCatalogPage <= 1}
                              onClick={() =>
                                setAdminCatalogPage((p) => Math.max(1, p - 1))
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                            >
                              <ChevronLeft className="w-3.5 h-3.5" />
                              <span>Préc.</span>
                            </button>
                            <button
                              type="button"
                              disabled={safeCatalogPage >= totalPages}
                              onClick={() =>
                                setAdminCatalogPage((p) => Math.min(totalPages, p + 1))
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                            >
                              <span>Suiv.</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                      {/* Product Media Editor Modal (Photos & Video Upload + YouTube fallback) */}
                      {editingMediaProductId && (() => {
                        const targetProduct = products.find(
                          (p) => p.id === editingMediaProductId
                        );
                        if (!targetProduct) return null;
                        const parsedProductVideo =
                          parseSafeVideoSource(editingVideoUrl);
                        return (
                          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                            <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl w-full max-w-3xl p-5 sm:p-6 space-y-5 my-6">
                              <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
                                <div>
                                  <h3 className="text-base font-bold text-[#1E293B]">
                                    Médias produit : {targetProduct.name.fr}
                                  </h3>
                                  <p className="text-xs text-slate-500 font-mono">
                                    SKU : {targetProduct.sku} · Upload direct
                                    PC / Mobile &amp; optimisation WebP/AVIF
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setEditingMediaProductId(null)}
                                  className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>

                              {/* Product Photos Section */}
                              <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-[#1E293B]">
                                    Photos du produit ({editingGallery.length})
                                  </span>
                                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
                                    {isUploadingProductPhotos ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
                                    ) : (
                                      <Upload className="w-3.5 h-3.5 text-[#10B981]" />
                                    )}
                                    <span>
                                      {isUploadingProductPhotos
                                        ? 'Envoi en cours...'
                                        : 'Importer des photos (PC / Mobile)'}
                                    </span>
                                    <input
                                      type="file"
                                      accept="image/*,video/*"
                                      multiple
                                      disabled={isUploadingProductPhotos}
                                      onChange={handleExistingProductPhotosUpload}
                                      className="sr-only"
                                    />
                                  </label>
                                </div>

                                <MediaUploadProgress
                                  percent={productPhotosProgress}
                                  label="Envoi & optimisation des photos..."
                                />

                                <div className="flex gap-2">
                                  <input
                                    type="url"
                                    value={editingGalleryUrlInput}
                                    onChange={(e) =>
                                      setEditingGalleryUrlInput(e.target.value)
                                    }
                                    placeholder="Ou coller une URL image (https://...)"
                                    className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const trimmed =
                                        editingGalleryUrlInput.trim();
                                      if (!trimmed) return;
                                      setEditingGallery((prev) =>
                                        Array.from(new Set([...prev, trimmed]))
                                      );
                                      setEditingGalleryUrlInput('');
                                    }}
                                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-[#1E293B] cursor-pointer"
                                  >
                                    + Ajouter URL
                                  </button>
                                </div>

                                {editingGallery.length > 0 && (
                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                                    {editingGallery.map((url, idx) => (
                                      <div
                                        key={`${url}-${idx}`}
                                        className={`relative rounded-xl overflow-hidden border bg-white ${
                                          idx === 0
                                            ? 'border-[#059669] ring-2 ring-[#059669]/25'
                                            : 'border-slate-200'
                                        }`}
                                      >
                                        <img
                                          src={url}
                                          alt={`Photo ${idx + 1}`}
                                          className="w-full h-24 object-cover bg-slate-100"
                                        />
                                        <div className="p-1.5 flex items-center justify-between gap-1 bg-white border-t border-slate-100">
                                          {idx === 0 ? (
                                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#059669]">
                                              <Star className="w-3 h-3 fill-current" />
                                              Principale
                                            </span>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setEditingGallery((prev) => [
                                                  url,
                                                  ...prev.filter(
                                                    (_, i) => i !== idx
                                                  ),
                                                ])
                                              }
                                              className="text-[10px] font-semibold text-slate-600 hover:text-[#059669] cursor-pointer"
                                            >
                                              Mettre en 1ère
                                            </button>
                                          )}
                                          <button
                                            type="button"
                                            disabled={editingGallery.length <= 1}
                                            onClick={() =>
                                              setEditingGallery((prev) =>
                                                prev.filter((_, i) => i !== idx)
                                              )
                                            }
                                            className="p-1 text-rose-600 hover:bg-rose-50 rounded disabled:opacity-30 cursor-pointer"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Product Video Section */}
                              <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-[#1E293B] inline-flex items-center gap-1.5">
                                    <Video className="w-3.5 h-3.5 text-[#059669]" />
                                    Vidéo du produit (optionnelle)
                                  </span>
                                  <div className="flex items-center gap-2">
                                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
                                      {isUploadingProductVideo ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
                                      ) : (
                                        <Upload className="w-3.5 h-3.5 text-[#10B981]" />
                                      )}
                                      <span>
                                        {isUploadingProductVideo
                                          ? 'Envoi vidéo...'
                                          : 'Importer une vidéo (PC / Mobile)'}
                                      </span>
                                      <input
                                        type="file"
                                        accept="image/*,video/*"
                                        disabled={isUploadingProductVideo}
                                        onChange={
                                          handleExistingProductVideoUpload
                                        }
                                        className="sr-only"
                                      />
                                    </label>
                                    {editingVideoUrl && (
                                      <button
                                        type="button"
                                        onClick={() => setEditingVideoUrl('')}
                                        className="px-2.5 py-2 rounded-lg border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                                      >
                                        Retirer
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <MediaUploadProgress
                                  percent={productVideoProgress}
                                  label="Envoi de la vidéo produit..."
                                />

                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                    Ou coller manuellement un lien YouTube (champ
                                    secondaire)
                                  </label>
                                  <input
                                    type="url"
                                    value={editingVideoUrl}
                                    onChange={(e) =>
                                      setEditingVideoUrl(e.target.value)
                                    }
                                    placeholder="https://www.youtube.com/watch?v=... ou URL Cloudinary MP4"
                                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                                  />
                                </div>

                                {parsedProductVideo && (
                                  <div className="rounded-lg overflow-hidden border border-slate-300 bg-black max-w-md">
                                    {parsedProductVideo.kind === 'youtube' ? (
                                      <div className="aspect-video w-full">
                                        <iframe
                                          src={parsedProductVideo.src}
                                          title="Aperçu vidéo produit YouTube"
                                          className="w-full h-full border-0"
                                          allow="autoplay; encrypted-media; picture-in-picture"
                                          allowFullScreen
                                        />
                                      </div>
                                    ) : (
                                      <video
                                        src={parsedProductVideo.src}
                                        controls
                                        muted
                                        playsInline
                                        className="w-full max-h-48 object-cover"
                                      />
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                                <button
                                  type="button"
                                  onClick={() => setEditingMediaProductId(null)}
                                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                                >
                                  Annuler
                                </button>
                                <button
                                  type="button"
                                  disabled={
                                    isSavingProductMedia ||
                                    isUploadingProductPhotos ||
                                    isUploadingProductVideo
                                  }
                                  onClick={() => void handleSaveProductMedia()}
                                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                                >
                                  {isSavingProductMedia ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Save className="w-3.5 h-3.5" />
                                  )}
                                  <span>
                                    Enregistrer les médias (Supabase &amp;
                                    Boutique)
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* ARTICLES EN RÉSERVE SUB-VIEW */}
                  {catalogOrdersSubTab === 'reserve' && !hideCatalog && (
                    <CatalogReservePanel
                      products={products}
                      canEditCatalog={can('editCatalog')}
                      catalogDisplay={settingsDraft.catalogDisplay}
                      onToggleReserve={(product, nextReserve) =>
                        void handleToggleProductReserve(product, nextReserve)
                      }
                      onToggleFlagship={(product, nextFlagship) =>
                        void handleToggleProductFlagship(product, nextFlagship)
                      }
                      onBulkUpdate={handleBulkUpdateProducts}
                      onEnforceShowcaseLimit={handleEnforceShowcaseLimit}
                      onSwitchToMainCatalog={() => setCatalogOrdersSubTab('catalog')}
                    />
                  )}

                  {/* SUPPLIERS / PARTNERS SUB-VIEW */}
                  {catalogOrdersSubTab === 'suppliers' && (
                    <div className="space-y-5">
                      <form
                        onSubmit={handleAddSupplier}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4"
                      >
                        <div className="text-sm font-bold text-[#1E293B]">
                          Ajouter un partenaire / fournisseur local (synchronisé
                          serveur &amp; Supabase)
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                          <div className="lg:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Nom du partenaire / atelier *
                            </label>
                            <input
                              type="text"
                              required
                              value={newSupplier.name}
                              onChange={(e) =>
                                setNewSupplier((s) => ({
                                  ...s,
                                  name: e.target.value,
                                }))
                              }
                              placeholder="Ex : Atelier Alpes Électrique"
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              E-mail logistique / fabricant *
                            </label>
                            <input
                              type="email"
                              required
                              value={newSupplier.email}
                              onChange={(e) =>
                                setNewSupplier((s) => ({
                                  ...s,
                                  email: e.target.value,
                                }))
                              }
                              placeholder="commandes@partenaire.fr"
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Ville / Zone
                            </label>
                            <input
                              type="text"
                              value={newSupplier.city}
                              onChange={(e) =>
                                setNewSupplier((s) => ({
                                  ...s,
                                  city: e.target.value,
                                }))
                              }
                              placeholder="Grenoble (38)"
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                              Spécialité
                            </label>
                            <input
                              type="text"
                              value={newSupplier.specialty}
                              onChange={(e) =>
                                setNewSupplier((s) => ({
                                  ...s,
                                  specialty: e.target.value,
                                }))
                              }
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                            />
                          </div>
                          <div className="flex items-end">
                            <button
                              type="submit"
                              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold cursor-pointer"
                            >
                              <Plus className="w-4 h-4" />
                              <span>Ajouter</span>
                            </button>
                          </div>
                        </div>
                      </form>

                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                              <th className="py-3 px-3.5 font-semibold">
                                Partenaire / Atelier
                              </th>
                              <th className="py-3 px-3.5 font-semibold">
                                E-mail &amp; Téléphone
                              </th>
                              <th className="py-3 px-3.5 font-semibold">
                                Spécialité &amp; Délai
                              </th>
                              <th className="py-3 px-3.5 font-semibold">
                                Statut
                              </th>
                              <th className="py-3 px-3.5 font-semibold text-right">
                                Actions
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {settingsDraft.suppliers.map((sup) => (
                              <tr key={sup.id} className="hover:bg-slate-50/70">
                                <td className="py-3 px-3.5">
                                  <div className="font-semibold text-[#1E293B]">
                                    {sup.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {sup.city}
                                  </div>
                                </td>
                                <td className="py-3 px-3.5">
                                  <div className="font-mono text-[#1E293B]">
                                    {sup.email}
                                  </div>
                                  <div className="text-[11px] text-slate-500 font-mono">
                                    {sup.phone}
                                  </div>
                                </td>
                                <td className="py-3 px-3.5">
                                  <div className="text-slate-800">
                                    {sup.specialty}
                                  </div>
                                  <div className="text-[11px] text-slate-500 font-mono">
                                    Délai moyen : {sup.leadTimeDays} j.
                                  </div>
                                </td>
                                <td className="py-3 px-3.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleSupplierActive(sup.id)
                                    }
                                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                                      sup.active
                                        ? 'bg-emerald-50 border-emerald-200 text-[#059669]'
                                        : 'bg-slate-100 border-slate-300 text-slate-600'
                                    }`}
                                  >
                                    {sup.active ? 'Actif' : 'En pause'}
                                  </button>
                                </td>
                                <td className="py-3 px-3.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSupplier(sup.id)}
                                    title="Supprimer ce partenaire"
                                    className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* COMMANDES & FACTURES SUB-VIEW */}
                  {catalogOrdersSubTab === 'orders' && (
                    <div className="space-y-6">
                      <div className="overflow-x-auto border border-slate-200 rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                              <th className="py-3 px-3.5 font-semibold">
                                Commande
                              </th>
                              <th className="py-3 px-3.5 font-semibold">
                                Client &amp; Pays
                              </th>
                              <th className="py-3 px-3.5 font-semibold">
                                Total / TVA
                              </th>
                              <th className="py-3 px-3.5 font-semibold">
                                Statut paiement
                              </th>
                              <th className="py-3 px-3.5 font-semibold">
                                Suivi expédition
                              </th>
                              <th className="py-3 px-3.5 font-semibold text-right">
                                Facture PDF
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {orders.map((order) => (
                              <tr
                                key={order.orderNumber}
                                className="hover:bg-slate-50/70"
                              >
                                <td className="py-3.5 px-3.5 align-top">
                                  <div className="font-mono font-bold text-[#1E293B]">
                                    {order.orderNumber}
                                  </div>
                                  <div className="text-[11px] text-slate-500 font-mono">
                                    {order.createdAt.slice(0, 10)}
                                  </div>
                                  <div className="text-[11px] text-slate-500 mt-0.5">
                                    {order.provider}
                                  </div>
                                </td>
                                <td className="py-3.5 px-3.5 align-top">
                                  <div className="font-semibold text-[#1E293B]">
                                    {order.customer.fullName}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {order.customer.postalCode}{' '}
                                    {order.customer.city} ·{' '}
                                    {order.customer.countryLabel}
                                  </div>
                                  <div className="text-[11px] text-slate-600 mt-1">
                                    {order.items
                                      .map((i) => `${i.quantity}× ${i.sku}`)
                                      .join(', ')}
                                  </div>
                                </td>
                                <td className="py-3.5 px-3.5 align-top font-mono tabular-nums">
                                  {hideRevenue ? (
                                    <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-500 text-[11px] font-semibold">
                                      Masqué (RBAC)
                                    </span>
                                  ) : (
                                    <>
                                      <div className="font-bold text-[#1E293B]">
                                        {order.grandTotalEur.toFixed(2)} €
                                      </div>
                                      <div className="text-[11px] text-slate-500">
                                        TVA {Math.round(order.vatRate * 100)} % (
                                        {order.vatAmountEur.toFixed(2)} €)
                                      </div>
                                      {order.balanceOnDeliveryEur > 0 && (
                                        <div className="text-[11px] font-semibold text-amber-700 mt-0.5">
                                          Solde dû :{' '}
                                          {order.balanceOnDeliveryEur.toFixed(2)} €
                                        </div>
                                      )}
                                    </>
                                  )}
                                </td>
                                <td className="py-3.5 px-3.5 align-top">
                                  <select
                                    aria-label={`Statut paiement ${order.orderNumber}`}
                                    disabled={!can('editOrders')}
                                    value={order.paymentStatus}
                                    onChange={(e) =>
                                      handleUpdateOrderStatus(
                                        order.orderNumber,
                                        {
                                          paymentStatus: e.target
                                            .value as OrderPaymentStatus,
                                        }
                                      )
                                    }
                                    className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-60 cursor-pointer ${
                                      order.paymentStatus ===
                                      'Payé intégralement'
                                        ? 'bg-emerald-50 border-emerald-200 text-[#059669]'
                                        : order.paymentStatus === 'Acompte payé'
                                        ? 'bg-sky-50 border-sky-200 text-sky-700'
                                        : 'bg-amber-50 border-amber-200 text-amber-800'
                                    }`}
                                  >
                                    <option value="En attente de virement bancaire">
                                      En attente de virement bancaire
                                    </option>
                                    <option value="En attente de règlement">
                                      En attente de règlement
                                    </option>
                                    <option value="En attente de virement">
                                      En attente de virement
                                    </option>
                                    <option value="Acompte payé">
                                      Acompte payé
                                    </option>
                                    <option value="Payé intégralement">
                                      Payé intégralement
                                    </option>
                                  </select>
                                </td>
                                <td className="py-3.5 px-3.5 align-top">
                                  <select
                                    aria-label={`Statut livraison ${order.orderNumber}`}
                                    disabled={!can('editOrders')}
                                    value={order.fulfillmentStatus}
                                    onChange={(e) =>
                                      handleUpdateOrderStatus(
                                        order.orderNumber,
                                        {
                                          fulfillmentStatus: e.target
                                            .value as OrderFulfillmentStatus,
                                        }
                                      )
                                    }
                                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 disabled:opacity-60 cursor-pointer"
                                  >
                                    <option value="En préparation">
                                      En préparation
                                    </option>
                                    <option value="Sur réservation (15 j.)">
                                      Sur réservation (15 j.)
                                    </option>
                                    <option value="Expédiée">Expédiée</option>
                                    <option value="Livrée">Livrée</option>
                                  </select>
                                </td>
                                <td className="py-3.5 px-3.5 align-top text-right">
                                  {hideRevenue ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void downloadPickingSlipPdf(
                                          order,
                                          settingsDraft
                                        )
                                      }
                                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                                    >
                                      <FileDown className="w-3.5 h-3.5" />
                                      <span>Bon prépa PDF</span>
                                    </button>
                                  ) : (
                                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void downloadFrenchInvoicePdf(
                                            order,
                                            settingsDraft
                                          )
                                        }
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                                      >
                                        <FileDown className="w-3.5 h-3.5" />
                                        <span>Facture PDF</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          void downloadPickingSlipPdf(
                                            order,
                                            settingsDraft
                                          )
                                        }
                                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-[#1E293B] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                                      >
                                        <FileDown className="w-3.5 h-3.5 text-[#059669]" />
                                        <span>Bon prépa</span>
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Resend Dispatched Emails History */}
                      {emailLogs.length > 0 && (
                        <div className="border-t border-slate-200 pt-5 space-y-3">
                          <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
                            <Mail className="w-4 h-4 text-[#059669]" />
                            <span>
                              Journal des e-mails Resend ({emailLogs.length})
                            </span>
                          </h3>
                          <div className="space-y-2">
                            {emailLogs.slice(0, 10).map((log) => {
                              const open = previewEmailLogId === log.id;
                              return (
                                <div
                                  key={log.id}
                                  className="border border-slate-200 rounded-lg bg-slate-50 p-3 text-xs"
                                >
                                  <div className="flex items-center justify-between gap-3">
                                    <div className="min-w-0">
                                      <span className="font-semibold text-[#1E293B]">
                                        {log.recipientType === 'customer'
                                          ? 'Client'
                                          : log.recipientType === 'contact'
                                          ? 'Contact (Zoho)'
                                          : 'Fournisseur'}{' '}
                                        · {log.recipientName}
                                      </span>{' '}
                                      <span className="text-slate-500">
                                        ({log.recipientEmail})
                                      </span>
                                      <div className="text-[11px] text-slate-600 truncate">
                                        {log.subject} ·{' '}
                                        <span className="font-mono">
                                          {log.sentAt.slice(0, 16)}
                                        </span>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewEmailLogId(open ? null : log.id)
                                      }
                                      className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-semibold cursor-pointer shrink-0"
                                    >
                                      {open ? 'Fermer' : 'Aperçu HTML'}
                                    </button>
                                  </div>
                                  {open && (
                                    <iframe
                                      srcDoc={log.htmlPreview}
                                      sandbox=""
                                      title={log.subject}
                                      className="mt-3 w-full h-72 bg-white border border-slate-200 rounded-lg"
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 5: GESTION DES PAIEMENTS (MULTI-PASSERELLES) */}
            {activeTab === 'payment_hub' && token && can('managePayments') && (
              <PaymentManagementModule
                adminToken={token}
                initialSection={paymentHubSection}
                onNotify={notifySaved}
                onError={notifyError}
              />
            )}

            {/* TAB 6: IMPORTATION CATALOGUE EXTERNE */}
            {activeTab === 'catalog_import' &&
              token &&
              (can('editCatalog') || can('manageXpAkontche')) && (
                <CatalogImporterPanel
                  adminToken={token}
                  companyName={settingsDraft.legal.companyName}
                  existingProducts={products}
                  catalogDisplay={settingsDraft.catalogDisplay}
                  onProductImported={(updatedProducts) => {
                    setProducts(updatedProducts);
                    onProductsUpdated(updatedProducts);
                    saveLocalProductsSnapshot(updatedProducts);
                  }}
                  onNotify={notifySaved}
                  onError={notifyError}
                />
              )}

            {/* TAB 6B: CAMPAGNES SAISONNIÈRES & PROMOS */}
            {activeTab === 'campaigns' &&
              token &&
              (can('manageBranding') ||
                can('manageSettings') ||
                can('editCatalog')) && (
                <CampaignsManagerPanel
                  token={token}
                  products={products}
                  companyName={settingsDraft.legal.companyName}
                  onNotify={notifySaved}
                  onError={notifyError}
                />
              )}

            {/* TAB 6C: MISE EN PAGE ACCUEIL */}
            {activeTab === 'home_layout' &&
              token &&
              (can('manageBranding') || can('manageSettings')) && (
                <HomeLayoutManagerPanel
                  token={token}
                  settings={settingsDraft}
                  onSettingsUpdated={(nextSettings) => {
                    const merged = mergeSettings(nextSettings);
                    setSettingsDraft(merged);
                    onSettingsUpdated(merged);
                  }}
                  onNotify={notifySaved}
                  onError={notifyError}
                />
              )}

            {/* TAB 6D: NETTOYAGE CATALOGUE & MÉDIAS */}
            {activeTab === 'cleanup' && token && can('editCatalog') && (
              <CatalogCleanupPanel
                token={token}
                products={products}
                onProductsUpdated={(updatedProducts) => {
                  setProducts(updatedProducts);
                  onProductsUpdated(updatedProducts);
                  saveLocalProductsSnapshot(updatedProducts);
                }}
                onNotify={notifySaved}
                onError={notifyError}
              />
            )}

            {/* TAB 6E: STUDIO VIDÉO & SCRIPTS PUBLICITAIRES */}
            {activeTab === 'video_flow' &&
              token &&
              (can('manageBranding') ||
                can('manageSettings') ||
                can('editCatalog')) && (
                <VideoFlowStudioPanel
                  token={token}
                  products={products}
                  companyName={settingsDraft.legal.companyName}
                  settings={settingsDraft}
                  onProductVideoAttached={(updatedProducts) => {
                    setProducts(updatedProducts);
                    onProductsUpdated(updatedProducts);
                    saveLocalProductsSnapshot(updatedProducts);
                  }}
                  onHeroVideoAttached={(updatedSettings) => {
                    const merged = mergeSettings(updatedSettings);
                    setSettingsDraft(merged);
                    onSettingsUpdated(merged);
                  }}
                  onNotify={notifySaved}
                  onError={notifyError}
                />
              )}

            {/* TAB 7: MODULE IA DE SOURCING & VEILLE INTERNATIONALE */}
            {activeTab === 'ai_sourcing' && token && can('manageXpAkontche') && (
              <AiSourcingPanel
                adminToken={token}
                companyName={settingsDraft.legal.companyName}
                existingProducts={products}
                onProductImported={(updatedProducts) => {
                  setProducts(updatedProducts);
                  onProductsUpdated(updatedProducts);
                  saveLocalProductsSnapshot(updatedProducts);
                }}
                onNotify={notifySaved}
                onError={notifyError}
              />
            )}
          </div>
        )}
      </main>
      <AdminTaskBar />
    </div>
    </AdminTaskProvider>
  );
}
