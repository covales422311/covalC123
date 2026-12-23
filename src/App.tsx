import { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense } from 'react';
import type { User } from '@supabase/supabase-js';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type {
  AdminSessionInfo,
  CartItem,
  Currency,
  CustomerReview,
  Language,
  Product,
  ProductCategory,
  SeasonalCampaign,
  SortOption,
  StoreSettings,
} from './types/store';
import { PRODUCTS } from './data/products';
import { DEFAULT_STORE_SETTINGS } from './data/defaultSettings';
import {
  getParentCategoryForEditorial,
  isEditorialCategoryId,
  isLegacyProductCategory,
  partitionCatalogForStorefront,
  productMatchesCatalogSelection,
  type CatalogCategorySelection,
} from './data/taxonomy';
import { supabase } from './lib/supabase';
import {
  clearLegacyStoreLocalCache,
  emitStoreRefresh,
  fetchCatalogProducts,
  fetchStoreSettings,
  submitProductReview,
  subscribeStoreRefresh,
} from './services/storeRepository';
import { verifyOrderPaymentStatus } from './services/paymentHubService';
import { TRANSLATIONS } from './i18n/translations';
import { Header } from './components/Header';
import type { InstantCustomer } from './components/AuthModal';
import { HomeView } from './components/HomeView';
import {
  CatalogView,
  type CatalogAvailabilityFilter,
  type CatalogHomologationFilter,
} from './components/CatalogView';
import { AddToCartConfirmModal } from './components/AddToCartConfirmModal';
import type { LegalDocId } from './components/LegalPagesModal';
import { Footer, InfoModal, InfoModalType } from './components/Footer';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { OfflineIndicator } from './components/OfflineIndicator';

const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const ProductModal = lazy(() =>
  import('./components/ProductModal').then((m) => ({ default: m.ProductModal }))
);
const CartDrawer = lazy(() =>
  import('./components/CartDrawer').then((m) => ({ default: m.CartDrawer }))
);
const CheckoutModal = lazy(() =>
  import('./components/CheckoutModal').then((m) => ({ default: m.CheckoutModal }))
);
const AdminPage = lazy(() =>
  import('./components/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const LegalPagesModal = lazy(() =>
  import('./components/LegalPagesModal').then((m) => ({
    default: m.LegalPagesModal,
  }))
);
const CompareView = lazy(() =>
  import('./components/CompareView').then((m) => ({ default: m.CompareView }))
);
const ComplianceView = lazy(() =>
  import('./components/ComplianceView').then((m) => ({
    default: m.ComplianceView,
  }))
);
const GarageView = lazy(() =>
  import('./components/GarageView').then((m) => ({ default: m.GarageView }))
);
import { applyBrandingTheme } from './utils/theme';
import { syncHreflangLinks } from './utils/seoJsonLd';
import {
  getLocalCustomerPortal,
  safeParseJson,
} from './services/localAdminFallback';
import {
  extractCityFromAddress,
  resolveStoreTranslations,
} from './utils/storeText';
import {
  detectVisitorLocale,
  saveManualCurrencyChoice,
  saveManualLanguageChoice,
} from './utils/geoLocale';
import {
  ConsentPreferences,
  applyTrackerBlockingAndActivation,
  getStoredConsent,
  trackEcommerceEvent,
  trackPageView,
} from './services/consentService';

const CART_STORAGE_KEY = 'coval_elec_center_cart_v2';
const WISHLIST_STORAGE_KEY = 'liberty_favorites_v1';
const CUSTOMER_SESSION_KEY = 'liberty_customer_session_v1';
const THEME_STORAGE_KEY = 'liberty_theme_v1';
const SECRET_ADMIN_PATH = '/backoffice-directeur';
const STANDARD_ADMIN_PATH = '/admin';

function isAdminPath(pathname: string): boolean {
  return (
    pathname.startsWith(SECRET_ADMIN_PATH) ||
    pathname === STANDARD_ADMIN_PATH ||
    pathname.startsWith(`${STANDARD_ADMIN_PATH}/`)
  );
}

function parseRangeKm(rangeText: string): number {
  const match = rangeText.match(/\d+/);
  return match ? Number(match[0]) : 0;
}

function parsePowerWatts(powerText: string): number {
  const kwMatch = powerText.match(/([\d.,]+)\s*kW/i);
  if (kwMatch) {
    return Number(kwMatch[1].replace(',', '.')) * 1000;
  }
  const wMatch = powerText.match(/([\d.,]+)\s*W/i);
  if (wMatch) {
    return Number(wMatch[1].replace(',', '.'));
  }
  return 0;
}

export default function App() {
  const [route, setRoute] = useState<'store' | 'admin'>(() =>
    isAdminPath(window.location.pathname) ? 'admin' : 'store'
  );
  const [language, setLanguage] = useState<Language>('fr');
  const [currency, setCurrency] = useState<Currency>('EUR');
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [settings, setSettings] = useState<StoreSettings>(
    DEFAULT_STORE_SETTINGS
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<ProductCategory | 'all'>('all');
  const [selectedCategory, setSelectedCategory] =
    useState<CatalogCategorySelection>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [availabilityFilter, setAvailabilityFilter] =
    useState<CatalogAvailabilityFilter>('all');
  const [minRangeKm, setMinRangeKm] = useState<number>(0);
  const [maxPriceEur, setMaxPriceEur] = useState<number>(12000);
  const [homologationFilter, setHomologationFilter] =
    useState<CatalogHomologationFilter>('all');

  const [activeSelection, setActiveSelection] = useState<{
    productId: string;
    colorId?: string;
    batteryId?: string;
  } | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [pendingCheckoutItems, setPendingCheckoutItems] = useState<
    CartItem[] | null
  >(null);
  const [lastAddedConfirm, setLastAddedConfirm] = useState<{
    product: Product;
    colorId: string;
    batteryId: string;
    quantity: number;
  } | null>(null);
  const [campaigns, setCampaigns] = useState<SeasonalCampaign[]>([]);
  const [appliedPromoCode, setAppliedPromoCode] = useState('');
  const [promoDiscountPercent, setPromoDiscountPercent] = useState(0);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSessionInfo | null>(null);
  const [garageModels, setGarageModels] = useState<string[]>([]);
  const [selectedGarageModel, setSelectedGarageModel] = useState<string>('');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [instantCustomer, setInstantCustomer] = useState<InstantCustomer | null>(
    () => {
      try {
        const raw = window.localStorage.getItem(CUSTOMER_SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as InstantCustomer;
        return parsed?.email ? parsed : null;
      } catch {
        return null;
      }
    }
  );
  const [activeInfo, setActiveInfo] = useState<InfoModalType>(null);
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocId | null>(null);
  const [cookieConsent, setCookieConsent] = useState<ConsentPreferences | null>(
    () => getStoredConsent()
  );
  const [isCookieBannerOpen, setIsCookieBannerOpen] = useState<boolean>(
    () => getStoredConsent() === null
  );
  const [paymentReturnNotice, setPaymentReturnNotice] = useState<{
    status: 'paid' | 'pending' | 'cancelled';
    orderNumber: string;
    message?: string;
  } | null>(null);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === 'string')
        : [];
    } catch {
      return [];
    }
  });
  const [outletOnly, setOutletOnly] = useState(false);
  const [contactModalState, setContactModalState] = useState<{
    open: boolean;
    subject: string;
  }>({ open: false, subject: '' });
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [isComplianceOpen, setIsComplianceOpen] = useState(false);
  const [isGarageOpen, setIsGarageOpen] = useState(false);
  const urlInitializedRef = useRef(false);
  const prevCatalogCeilingRef = useRef<number>(12000);
  const userMaxPriceFilterRef = useRef<boolean>(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          productId: string;
          colorId: string;
          batteryId: string;
          quantity: number;
        }[];
        return parsed
          .map((entry) => {
            const product = PRODUCTS.find((p) => p.id === entry.productId);
            if (!product) return null;
            return {
              product,
              colorId: entry.colorId || product.colorOptions[0]?.id || '',
              batteryId:
                entry.batteryId || product.batteryOptions[0]?.id || '',
              quantity: Math.max(1, entry.quantity),
            };
          })
          .filter((item): item is CartItem => item !== null);
      }
    } catch {
      // Fallback to empty cart if storage unavailable
    }
    return [];
  });

  const navigateTo = useCallback((target: 'store' | 'admin') => {
    const nextPath = target === 'admin' ? SECRET_ADMIN_PATH : '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setRoute(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(isAdminPath(window.location.pathname) ? 'admin' : 'store');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshStoreData = useCallback(async () => {
    clearLegacyStoreLocalCache();
    try {
      const [loadedProducts, loadedSettings, loadedCampaigns] =
        await Promise.all([
          fetchCatalogProducts(),
          fetchStoreSettings(),
          fetch('/api/campaigns')
            .then((r) => safeParseJson<{ campaigns?: SeasonalCampaign[] }>(r))
            .then((p) => (Array.isArray(p.data?.campaigns) ? p.data.campaigns : []))
            .catch(() => [] as SeasonalCampaign[]),
        ]);
      applyBrandingTheme(loadedSettings.branding);
      if (loadedProducts.length > 0) {
        setProducts(loadedProducts);
      }
      setSettings(loadedSettings);
      setCampaigns(loadedCampaigns);
    } catch {
      // Conserve le thème vert et les valeurs par défaut déjà affichées
    }
  }, []);

  useEffect(() => {
    void refreshStoreData();
  }, [refreshStoreData]);

  // Global cross-module refresh listener (imports, reclassifications, cleanups, bulk pricing, campaigns)
  useEffect(() => {
    return subscribeStoreRefresh((detail) => {
      if (detail.reason === 'campaigns_update') {
        void fetch('/api/campaigns')
          .then((r) => safeParseJson<{ campaigns?: SeasonalCampaign[] }>(r))
          .then((p) => {
            if (Array.isArray(p.data?.campaigns)) {
              setCampaigns(p.data.campaigns);
            }
          })
          .catch(() => undefined);
        return;
      }
      if (Array.isArray(detail.products) && detail.products.length > 0) {
        setProducts(detail.products);
      } else {
        void refreshStoreData();
      }
    });
  }, [refreshStoreData]);

  const catalogMaxPriceEur = useMemo(
    () =>
      Math.max(
        12000,
        ...products.map((p) => Math.ceil((Number(p.priceEur) || 0) / 100) * 100)
      ),
    [products]
  );

  // Keep maxPriceEur ceiling synchronized if catalog adds higher-priced vehicles
  useEffect(() => {
    setMaxPriceEur((curr) =>
      !userMaxPriceFilterRef.current || curr >= prevCatalogCeilingRef.current
        ? catalogMaxPriceEur
        : curr
    );
    prevCatalogCeilingRef.current = catalogMaxPriceEur;
  }, [catalogMaxPriceEur]);

  // Reconcile localStorage cart items with live catalog prices/stock/images
  useEffect(() => {
    if (products.length === 0) return;
    setCart((prev) => {
      let changed = false;
      const next = prev
        .map((item) => {
          const live = products.find((p) => p.id === item.product.id);
          if (!live) return item;
          if (live !== item.product) {
            changed = true;
            return { ...item, product: live };
          }
          return item;
        });
      return changed ? next : prev;
    });
  }, [products]);

  // Handle return redirect from payment gateways (?order=...&status=paid|cancelled) with authoritative server verification
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get('status');
    const orderNumber = params.get('order') || '';
    if (status === 'paid' || status === 'cancelled') {
      if (status === 'cancelled') {
        setPaymentReturnNotice({ status: 'cancelled', orderNumber });
      } else if (orderNumber) {
        void verifyOrderPaymentStatus(orderNumber)
          .then((verification) => {
            if (!verification.found || verification.verifiedPaid) {
              setPaymentReturnNotice({
                status: 'paid',
                orderNumber,
                message: verification.found ? verification.message : undefined,
              });
              setCart([]);
              void refreshStoreData();
            } else {
              setPaymentReturnNotice({
                status: 'pending',
                orderNumber,
                message: verification.message,
              });
            }
          })
          .catch(() => {
            setPaymentReturnNotice({ status: 'pending', orderNumber });
          });
      } else {
        setPaymentReturnNotice({ status: 'paid', orderNumber });
        setCart([]);
        void refreshStoreData();
      }
      params.delete('status');
      params.delete('order');
      const cleanedSearch = params.toString();
      const nextUrl = `${window.location.pathname}${
        cleanedSearch ? `?${cleanedSearch}` : ''
      }${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [refreshStoreData]);

  // Synchronize customer Auth session across storefront
  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setAuthUser(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ?? null);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleInstantLogin = useCallback((customer: InstantCustomer) => {
    setInstantCustomer(customer);
    try {
      window.localStorage.setItem(
        CUSTOMER_SESSION_KEY,
        JSON.stringify(customer)
      );
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleInstantLogout = useCallback(() => {
    setInstantCustomer(null);
    try {
      window.localStorage.removeItem(CUSTOMER_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
  }, []);

  const activeCustomerEmail = authUser?.email || instantCustomer?.email || null;
  const activeCustomerName =
    (typeof authUser?.user_metadata?.full_name === 'string' &&
      authUser.user_metadata.full_name) ||
    instantCustomer?.fullName ||
    null;

  useEffect(() => {
    if (!activeCustomerEmail) {
      setGarageModels([]);
      setSelectedGarageModel('');
      return;
    }
    let cancelled = false;
    fetch(
      `/api/customer/overview?email=${encodeURIComponent(
        activeCustomerEmail
      )}&fullName=${encodeURIComponent(activeCustomerName || '')}`
    )
      .then((res) => safeParseJson<{ portal?: { garageModels?: string[] } }>(res))
      .then((parsed) => {
        if (cancelled) return;
        if (parsed.ok && Array.isArray(parsed.data?.portal?.garageModels)) {
          setGarageModels(parsed.data.portal.garageModels);
        } else {
          const localPortal = getLocalCustomerPortal(
            activeCustomerEmail,
            activeCustomerName || ''
          );
          setGarageModels(localPortal.garageModels || []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          const localPortal = getLocalCustomerPortal(
            activeCustomerEmail,
            activeCustomerName || ''
          );
          setGarageModels(localPortal.garageModels || []);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeCustomerEmail, activeCustomerName]);

  // Automatic country-based language & currency detection
  useEffect(() => {
    let cancelled = false;
    void detectVisitorLocale().then((detected) => {
      if (cancelled) return;
      setLanguage(detected.language);
      setCurrency(detected.currency);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const brandingSignature = `${settings.branding.logoUrl}|${settings.branding.primaryColor}|${settings.branding.accentColor}|${settings.branding.highlightColor}|${settings.branding.surfaceColor}|${settings.branding.headingFont || ''}|${settings.branding.bodyFont || ''}`;

  // Apply dynamic branding colors, theme, and favicon whenever settings update
  useEffect(() => {
    applyBrandingTheme(settings.branding);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brandingSignature]);

  // Strictly block GA4 & Facebook Pixel until explicit user consent
  useEffect(() => {
    applyTrackerBlockingAndActivation(cookieConsent, settings.tracking);
    if (cookieConsent?.analytics || cookieConsent?.marketing) {
      trackPageView(`${window.location.pathname}${window.location.search}`);
    }
  }, [cookieConsent, settings.tracking, route]);

  const cityLabel = useMemo(
    () => extractCityFromAddress(settings.legal.hqAddress),
    [settings.legal.hqAddress]
  );

  useEffect(() => {
    syncHreflangLinks(language);
  }, [language]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDarkMode);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDarkMode ? 'dark' : 'light');
    } catch {
      // ignore storage failures
    }
  }, [isDarkMode]);

  // Read initial URL-synced catalog filters and views (?cat, ?q, ?hom, ?stock, ?max, ?compat, ?sku, ?view, ?lang)
  useEffect(() => {
    if (urlInitializedRef.current || route !== 'store') return;
    urlInitializedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get('lang');
    if (urlLang === 'fr' || urlLang === 'de' || urlLang === 'en') {
      setLanguage(urlLang);
      saveManualLanguageChoice(urlLang);
    }
    const cat = params.get('cat');
    if (cat && (isEditorialCategoryId(cat) || isLegacyProductCategory(cat))) {
      setSelectedCategory(cat);
      setSearchScope(
        isEditorialCategoryId(cat) ? getParentCategoryForEditorial(cat) : cat
      );
    }
    const q = params.get('q');
    if (q) setSearchQuery(q);
    const hom = params.get('hom');
    if (
      hom === 'en15194' ||
      hom === 'l1e' ||
      hom === 'l3e' ||
      hom === 'l1e_l3e' ||
      hom === 'l6e' ||
      hom === 'l7e'
    ) {
      setHomologationFilter(hom);
    }
    const stock = params.get('stock');
    if (stock === 'in_stock' || stock === 'preorder') {
      setAvailabilityFilter(stock);
    }
    const rangeParam = Number(params.get('range'));
    if (Number.isFinite(rangeParam) && rangeParam > 0) {
      setMinRangeKm(rangeParam);
    }
    const maxParam = Number(params.get('max'));
    if (Number.isFinite(maxParam) && maxParam > 0 && maxParam !== 12000) {
      userMaxPriceFilterRef.current = true;
      setMaxPriceEur(maxParam);
    }
    const compat = params.get('compat');
    if (compat) setSelectedGarageModel(compat);
    const view = params.get('view');
    if (view === 'compare') setIsCompareOpen(true);
    if (view === 'compliance') setIsComplianceOpen(true);
    if (view === 'garage') setIsGarageOpen(true);
  }, [route]);

  // Deep-link ?sku=... once live products are loaded
  useEffect(() => {
    if (route !== 'store' || products.length === 0) return;
    const sku = new URLSearchParams(window.location.search).get('sku');
    if (!sku) return;
    const match = products.find(
      (p) => p.sku.toLowerCase() === sku.trim().toLowerCase()
    );
    if (match) {
      setActiveSelection({ productId: match.id });
    }
  }, [route, products]);

  // Push active faceted filters to URL search params (without polluting admin route)
  useEffect(() => {
    if (route !== 'store' || !urlInitializedRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const syncParam = (key: string, value: string | null) => {
      if (value && value !== 'all') params.set(key, value);
      else params.delete(key);
    };
    syncParam('cat', selectedCategory);
    syncParam('q', searchQuery.trim() || null);
    syncParam('hom', homologationFilter);
    syncParam('stock', availabilityFilter);
    syncParam('compat', selectedGarageModel || null);
    if (minRangeKm > 0) params.set('range', String(minRangeKm));
    else params.delete('range');
    if (
      userMaxPriceFilterRef.current &&
      maxPriceEur > 0 &&
      maxPriceEur < catalogMaxPriceEur
    ) {
      params.set('max', String(maxPriceEur));
    } else {
      params.delete('max');
    }
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
    if (nextUrl !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState({}, '', nextUrl);
    }
  }, [
    route,
    selectedCategory,
    searchQuery,
    homologationFilter,
    availabilityFilter,
    selectedGarageModel,
    minRangeKm,
    maxPriceEur,
    catalogMaxPriceEur,
  ]);

  useEffect(() => {
    document.title = `${settings.legal.companyName} — Vélos Électriques & Quadricycles Légers | ${cityLabel}`;
  }, [settings.legal.companyName, cityLabel]);

  const handleLanguageChange = useCallback((lang: Language) => {
    setLanguage(lang);
    saveManualLanguageChoice(lang);
  }, []);

  const handleCurrencyChange = useCallback((curr: Currency) => {
    setCurrency(curr);
    saveManualCurrencyChoice(curr);
  }, []);

  useEffect(() => {
    try {
      const compact = cart.map((item) => ({
        productId: item.product.id,
        colorId: item.colorId,
        batteryId: item.batteryId,
        quantity: item.quantity,
      }));
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage write errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        WISHLIST_STORAGE_KEY,
        JSON.stringify(favoriteIds)
      );
    } catch {
      // Ignore storage write errors
    }
  }, [favoriteIds]);

  const toggleFavorite = useCallback((productId: string) => {
    setFavoriteIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [productId, ...prev]
    );
  }, []);

  const handleOpenContact = useCallback((prefillSubject = '') => {
    setContactModalState({ open: true, subject: prefillSubject });
  }, []);

  const handleGoHome = useCallback(() => {
    setSelectedCategory('all');
    setSearchScope('all');
    setSearchQuery('');
    setOutletOnly(false);
    setAvailabilityFilter('all');
    setHomologationFilter('all');
    setMinRangeKm(0);
    setSelectedGarageModel('');
    setSortBy('featured');
    if (route !== 'store') {
      navigateTo('store');
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [route, navigateTo]);

  // Enforce storefront visibility cap: 5-15 flagship, 25-30 total visible; excess stays safely in reserve
  const storefrontPartition = useMemo(
    () => partitionCatalogForStorefront(products, settings.catalogDisplay),
    [products, settings.catalogDisplay]
  );
  const storefrontProducts = storefrontPartition.visibleProducts;

  const t = useMemo(
    () => resolveStoreTranslations(TRANSLATIONS[language], settings),
    [language, settings]
  );

  const categoryCounts = useMemo<Record<ProductCategory, number>>(() => {
    const matchesCat = (p: Product, cat: ProductCategory) =>
      p.category === cat || (p.extraCategories || []).includes(cat);
    return {
      ebikes: products.filter((p) => matchesCat(p, 'ebikes')).length,
      quadricycles: products.filter((p) => matchesCat(p, 'quadricycles')).length,
      scooters: products.filter((p) => matchesCat(p, 'scooters')).length,
      electric_scooters: products.filter((p) => matchesCat(p, 'electric_scooters')).length,
      evolutive: products.filter((p) => matchesCat(p, 'evolutive')).length,
      accessories: products.filter((p) => matchesCat(p, 'accessories')).length,
    };
  }, [products]);

  const availableBrands = useMemo(
    () =>
      Array.from(
        new Set(
          products
            .map((p) => (p.brand || '').trim())
            .filter(Boolean)
        )
      ).sort(),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const garageLower = selectedGarageModel.trim().toLowerCase();
    const list = storefrontProducts.filter((product) => {
      if (
        outletOnly &&
        !(
          typeof product.originalPriceEur === 'number' &&
          product.originalPriceEur > product.priceEur
        )
      ) {
        return false;
      }
      if (!productMatchesCatalogSelection(product, selectedCategory)) {
        return false;
      }
      if (garageLower) {
        const refVehicle = products.find(
          (v) =>
            v.sku.toLowerCase() === garageLower ||
            v.name.fr.toLowerCase() === garageLower
        );
        if (product.sku.toLowerCase() === garageLower) return true;
        if (product.category !== 'accessories') {
          if (!product.name.fr.toLowerCase().includes(garageLower)) {
            return false;
          }
        } else {
          const tags = (product.compatibiliteTags || []).map((t) =>
            t.toLowerCase()
          );
          const refName = refVehicle?.name.fr.toLowerCase() || garageLower;
          const matchesGarage = tags.some(
            (tag) =>
              tag.includes('universel') ||
              tag.includes(garageLower) ||
              refName.includes(tag) ||
              garageLower.includes(tag)
          );
          if (!matchesGarage && tags.length > 0) {
            return false;
          }
        }
      }
      if (availabilityFilter === 'in_stock' && !(product.inStock && product.stockCount > 0)) {
        return false;
      }
      if (availabilityFilter === 'preorder' && product.inStock && product.stockCount > 0) {
        return false;
      }
      if (product.priceEur > maxPriceEur) {
        return false;
      }
      if (minRangeKm > 0) {
        const productKm = parseRangeKm(product.highlights.range.fr);
        if (productKm < minRangeKm) {
          return false;
        }
      }
      const homLower = product.homologation.fr.toLowerCase();
      if (homologationFilter === 'en15194' && !homLower.includes('15194')) {
        return false;
      }
      if (
        homologationFilter === 'l1e' &&
        !homLower.includes('l1e') &&
        !homLower.includes('50cc') &&
        !homLower.includes('am')
      ) {
        return false;
      }
      if (
        homologationFilter === 'l3e' &&
        !homLower.includes('l3e') &&
        !homLower.includes('125') &&
        !homLower.includes('a1')
      ) {
        return false;
      }
      if (
        homologationFilter === 'l1e_l3e' &&
        !homLower.includes('l1e') &&
        !homLower.includes('l3e') &&
        product.category !== 'electric_scooters'
      ) {
        return false;
      }
      if (homologationFilter === 'l6e' && !homLower.includes('l6e')) {
        return false;
      }
      if (homologationFilter === 'l7e' && !homLower.includes('l7e')) {
        return false;
      }
      if (q) {
        const searchable = [
          product.name[language],
          product.subtitle[language],
          product.description[language],
          product.sku,
          product.ean || '',
          product.brand || '',
          product.subCategory || '',
          product.homologation[language],
          ...(product.compatibiliteTags || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(q)) {
          return false;
        }
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.priceEur - b.priceEur);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.priceEur - a.priceEur);
    }
    if (sortBy === 'rating-desc') {
      return [...list].sort((a, b) => b.rating - a.rating);
    }
    return list;
  }, [
    storefrontProducts,
    outletOnly,
    selectedCategory,
    selectedGarageModel,
    availabilityFilter,
    maxPriceEur,
    minRangeKm,
    homologationFilter,
    searchQuery,
    sortBy,
    language,
  ]);

  const activeProduct = useMemo(
    () =>
      activeSelection
        ? products.find((p) => p.id === activeSelection.productId) ?? null
        : null,
    [products, activeSelection]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const scrollToCatalog = () => {
    const el = document.getElementById('catalog');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectCategory = (
    cat: CatalogCategorySelection | 'bestsellers'
  ) => {
    setOutletOnly(false);
    if (cat === 'bestsellers') {
      setSelectedCategory('all');
      setSearchScope('all');
      setSortBy('rating-desc');
    } else {
      setSelectedCategory(cat);
      setSearchScope(
        cat === 'all'
          ? 'all'
          : isEditorialCategoryId(cat)
          ? getParentCategoryForEditorial(cat)
          : cat
      );
    }
    scrollToCatalog();
  };

  const handleSelectOutlet = () => {
    setSelectedCategory('all');
    setSearchScope('all');
    setOutletOnly(true);
    setSortBy('featured');
    scrollToCatalog();
  };

  const handleSearchScopeChange = (scope: ProductCategory | 'all') => {
    setSearchScope(scope);
    setSelectedCategory(scope);
  };

  const handleAddToCart = (
    product: Product,
    colorId: string,
    batteryId: string,
    quantity = 1
  ) => {
    const resolvedColor = colorId || product.colorOptions[0]?.id || '';
    const resolvedBattery = batteryId || product.batteryOptions[0]?.id || '';
    setCart((prev) => {
      const existing = prev.find(
        (item) =>
          item.product.id === product.id &&
          item.colorId === resolvedColor &&
          item.batteryId === resolvedBattery
      );
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id &&
          item.colorId === resolvedColor &&
          item.batteryId === resolvedBattery
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          product,
          colorId: resolvedColor,
          batteryId: resolvedBattery,
          quantity,
        },
      ];
    });
  };

  const handleAddToCartWithConfirm = (
    product: Product,
    colorId: string,
    batteryId: string,
    quantity = 1
  ) => {
    const resolvedColor = colorId || product.colorOptions[0]?.id || '';
    const resolvedBattery = batteryId || product.batteryOptions[0]?.id || '';
    handleAddToCart(product, resolvedColor, resolvedBattery, quantity);
    trackEcommerceEvent({
      event: 'add_to_cart',
      currency: 'EUR',
      value: product.priceEur * quantity,
      items: [
        {
          item_id: product.sku,
          item_name: product.name[language] || product.name.fr,
          item_category: product.category,
          price: product.priceEur,
          quantity,
        },
      ],
    });
    setLastAddedConfirm({
      product,
      colorId: resolvedColor,
      batteryId: resolvedBattery,
      quantity,
    });
  };

  const handleApplyPromoCode = useCallback(
    (code: string, discountPercent: number) => {
      setAppliedPromoCode(code.trim().toUpperCase());
      setPromoDiscountPercent(discountPercent);
    },
    []
  );

  const handleBuyNow = (
    product: Product,
    colorId: string,
    batteryId: string,
    quantity = 1
  ) => {
    handleAddToCart(product, colorId, batteryId, quantity);
    setActiveSelection(null);
    setPendingCheckoutItems(null);
    setIsCheckoutOpen(true);
  };

  const handleUpdateQuantity = (
    productId: string,
    colorId: string,
    batteryId: string,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId &&
          item.colorId === colorId &&
          item.batteryId === batteryId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (
    productId: string,
    colorId: string,
    batteryId: string
  ) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(
            item.product.id === productId &&
            item.colorId === colorId &&
            item.batteryId === batteryId
          )
      )
    );
  };

  const handleAddReview = (productId: string, newReview: CustomerReview) => {
    setProducts((prev) =>
      prev.map((product) => {
        if (product.id !== productId) return product;
        const updatedReviews = [newReview, ...product.reviews];
        const newCount = product.reviewCount + 1;
        const recalculatedRating = Number(
          (
            (product.rating * product.reviewCount + newReview.rating) /
            newCount
          ).toFixed(1)
        );
        return {
          ...product,
          reviews: updatedReviews,
          reviewCount: newCount,
          rating: recalculatedRating,
        };
      })
    );
    void submitProductReview(productId, newReview).then((persistedProduct) => {
      if (persistedProduct) {
        setProducts((prev) =>
          prev.map((p) => (p.id === persistedProduct.id ? persistedProduct : p))
        );
      }
    });
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSearchScope('all');
    setSelectedCategory('all');
    setOutletOnly(false);
    setSelectedGarageModel('');
    setAvailabilityFilter('all');
    setMinRangeKm(0);
    userMaxPriceFilterRef.current = false;
    setMaxPriceEur(catalogMaxPriceEur);
    setHomologationFilter('all');
    setSortBy('featured');
  };

  if (route === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[#FAFAF9] text-sm font-medium text-slate-600">
            Chargement de l’administration…
          </div>
        }
      >
        <AdminPage
          products={products}
          settings={settings}
          initialToken={adminToken}
          initialSession={adminSession}
          onTokenChange={setAdminToken}
          onSessionChange={setAdminSession}
          onBackToStore={() => navigateTo('store')}
          onProductsUpdated={(updated) => {
            setProducts(updated);
            const byId = new Map(updated.map((p) => [p.id, p]));
            setCart((prev) =>
              prev.map((item) => {
                const latest = byId.get(item.product.id);
                return latest ? { ...item, product: latest } : item;
              })
            );
            emitStoreRefresh('product_update', updated);
          }}
          onSettingsUpdated={(updated) => setSettings(updated)}
        />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-[#FAFAF9] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100">
      <Header
        language={language}
        onLanguageChange={handleLanguageChange}
        currency={currency}
        onCurrencyChange={handleCurrencyChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchScope={searchScope}
        onSearchScopeChange={handleSearchScopeChange}
        selectedCategory={selectedCategory}
        outletOnly={outletOnly}
        onSelectCategory={handleSelectCategory}
        onSelectOutlet={handleSelectOutlet}
        onOpenContact={handleOpenContact}
        onGoHome={handleGoHome}
        favoriteIds={favoriteIds}
        onToggleFavorite={toggleFavorite}
        cart={cart}
        cartCount={cartCount}
        onOpenCart={() => setIsCartOpen(true)}
        onProceedToCheckout={() => {
          setIsCartOpen(false);
          setIsCheckoutOpen(true);
        }}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onSelectProduct={(product) =>
          setActiveSelection({ productId: product.id })
        }
        onSubmitSearch={scrollToCatalog}
        authUserEmail={activeCustomerEmail}
        authDisplayName={activeCustomerName}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        companyName={settings.legal.companyName}
        branding={settings.branding}
        products={storefrontProducts}
        t={t}
        compareCount={compareIds.length}
        onOpenCompare={() => setIsCompareOpen(true)}
        onOpenGarage={() => setIsGarageOpen(true)}
        onOpenCompliance={() => setIsComplianceOpen(true)}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((d) => !d)}
      />

      <OfflineIndicator language={language} />

      <main className="flex-1 min-w-0">
        {paymentReturnNotice && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div
              role="status"
              className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium ${
                paymentReturnNotice.status === 'paid'
                  ? 'bg-emerald-50 border-emerald-200 text-[#065F46]'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {paymentReturnNotice.status === 'paid' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#059669]" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                )}
                <span>
                  {paymentReturnNotice.status === 'paid'
                    ? paymentReturnNotice.message ||
                      (language === 'de'
                        ? `Zahlung bestätigt${
                            paymentReturnNotice.orderNumber
                              ? ` (${paymentReturnNotice.orderNumber})`
                              : ''
                          }. Ihre Bestellung wird bearbeitet.`
                        : language === 'en'
                        ? `Payment confirmed${
                            paymentReturnNotice.orderNumber
                              ? ` (${paymentReturnNotice.orderNumber})`
                              : ''
                          }. Your order is now being prepared.`
                        : `Paiement confirmé${
                            paymentReturnNotice.orderNumber
                              ? ` (${paymentReturnNotice.orderNumber})`
                              : ''
                          }. Votre commande est en cours de préparation.`)
                    : paymentReturnNotice.status === 'pending'
                    ? paymentReturnNotice.message ||
                      `Paiement en cours de confirmation (${paymentReturnNotice.orderNumber}).`
                    : language === 'de'
                    ? 'Zahlung abgebrochen. Ihr Warenkorb bleibt gespeichert.'
                    : language === 'en'
                    ? 'Payment cancelled. Your cart has been preserved.'
                    : 'Paiement annulé. Votre panier a été conservé.'}
                </span>
              </div>
              <button
                type="button"
                aria-label={t.pdp.close}
                onClick={() => setPaymentReturnNotice(null)}
                className="p-1 rounded hover:bg-black/5 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <HomeView
          language={language}
          currency={currency}
          companyName={settings.legal.companyName}
          cityLabel={cityLabel}
          products={storefrontProducts}
          settings={settings}
          campaigns={campaigns}
          appliedPromoCode={appliedPromoCode}
          favoriteIds={favoriteIds}
          onToggleFavorite={toggleFavorite}
          onApplyPromoCode={handleApplyPromoCode}
          onExploreCatalog={(cat) => handleSelectCategory(cat ?? 'all')}
          onSelectOutlet={handleSelectOutlet}
          onOpenContact={handleOpenContact}
          onOpenLegal={setActiveLegalDoc}
          onOpenCompliance={() => setIsComplianceOpen(true)}
          onOpenGarage={() => setIsGarageOpen(true)}
          onOpenCompare={() => setIsCompareOpen(true)}
          onSelectProduct={(product) =>
            setActiveSelection({ productId: product.id })
          }
          onAddToCart={handleAddToCartWithConfirm}
        />

        <CatalogView
          products={filteredProducts}
          allProducts={storefrontProducts}
          language={language}
          currency={currency}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedCategory={selectedCategory}
          onSelectCategory={handleSelectCategory}
          homologationFilter={homologationFilter}
          onHomologationChange={setHomologationFilter}
          availabilityFilter={availabilityFilter}
          onAvailabilityChange={setAvailabilityFilter}
          minRangeKm={minRangeKm}
          onMinRangeChange={setMinRangeKm}
          maxPriceEur={maxPriceEur}
          catalogMaxPriceEur={catalogMaxPriceEur}
          onMaxPriceChange={(val) => {
            userMaxPriceFilterRef.current = val < catalogMaxPriceEur;
            setMaxPriceEur(val);
          }}
          sortBy={sortBy}
          onSortChange={setSortBy}
          selectedGarageModel={selectedGarageModel}
          onSelectGarageModel={setSelectedGarageModel}
          compareIds={compareIds}
          onToggleCompare={(product) => {
            setCompareIds((prev) => {
              if (prev.includes(product.id)) {
                return prev.filter((id) => id !== product.id);
              }
              if (prev.length >= 3) {
                return [...prev.slice(1), product.id];
              }
              return [...prev, product.id];
            });
          }}
          onResetFilters={handleResetFilters}
          onSelectProduct={(product) =>
            setActiveSelection({ productId: product.id })
          }
          onAddToCart={handleAddToCartWithConfirm}
        />
      </main>

      <Footer
        language={language}
        onLanguageChange={handleLanguageChange}
        currency={currency}
        onCurrencyChange={handleCurrencyChange}
        onSelectCategory={handleSelectCategory}
        onOpenInfo={setActiveInfo}
        onOpenLegal={setActiveLegalDoc}
        onOpenCookieSettings={() => setIsCookieBannerOpen(true)}
        contactOpen={contactModalState.open}
        contactPrefillSubject={contactModalState.subject}
        onCloseExternalContact={() =>
          setContactModalState({ open: false, subject: '' })
        }
        settings={settings}
        t={t}
      />

      {activeProduct && (
        <Suspense fallback={null}>
          <ProductModal
            product={activeProduct}
            initialColorId={activeSelection?.colorId}
            initialBatteryId={activeSelection?.batteryId}
            language={language}
            currency={currency}
            settings={settings}
            allProducts={storefrontProducts}
            isFavorite={favoriteIds.includes(activeProduct.id)}
            onToggleFavorite={toggleFavorite}
            onSelectProduct={(p) => setActiveSelection({ productId: p.id })}
            onClose={() => setActiveSelection(null)}
            onAddToCart={(product, colorId, batteryId, qty) => {
              setActiveSelection(null);
              handleAddToCartWithConfirm(product, colorId, batteryId, qty);
            }}
            onBuyNow={handleBuyNow}
            onAddReview={handleAddReview}
          />
        </Suspense>
      )}

      <AddToCartConfirmModal
        isOpen={Boolean(lastAddedConfirm)}
        product={lastAddedConfirm?.product ?? null}
        colorId={lastAddedConfirm?.colorId ?? ''}
        batteryId={lastAddedConfirm?.batteryId ?? ''}
        quantity={lastAddedConfirm?.quantity ?? 1}
        language={language}
        currency={currency}
        onClose={() => setLastAddedConfirm(null)}
        onViewCart={() => {
          setLastAddedConfirm(null);
          setIsCartOpen(true);
        }}
      />

      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer
            isOpen={isCartOpen}
            onClose={() => setIsCartOpen(false)}
            items={cart}
            allProducts={products}
            campaigns={campaigns}
            language={language}
            currency={currency}
            freeShippingThresholdEur={settings.logistics.freeShippingThresholdEur}
            bulkySurchargeEur={settings.logistics.bulkySurchargeEur}
            appliedPromoCode={appliedPromoCode}
            onApplyPromoCode={handleApplyPromoCode}
            t={t}
            onUpdateQuantity={handleUpdateQuantity}
            onRemoveItem={handleRemoveItem}
            onQuickAddProduct={(product) =>
              handleAddToCartWithConfirm(
                product,
                product.colorOptions[0]?.id ?? '',
                product.batteryOptions[0]?.id ?? '',
                1
              )
            }
            onProceedToCheckout={(selectedItems) => {
              setPendingCheckoutItems(selectedItems ?? null);
              setIsCartOpen(false);
              setIsCheckoutOpen(true);
            }}
          />
        </Suspense>
      )}

      {isCheckoutOpen && (
        <Suspense fallback={null}>
          <CheckoutModal
            isOpen={isCheckoutOpen}
            onClose={() => {
              setIsCheckoutOpen(false);
              setPendingCheckoutItems(null);
            }}
            items={
              pendingCheckoutItems && pendingCheckoutItems.length > 0
                ? pendingCheckoutItems
                : cart
            }
            allProducts={products}
            language={language}
            currency={currency}
            settings={settings}
            campaigns={campaigns}
            appliedPromoCode={appliedPromoCode}
            promoDiscountPercent={promoDiscountPercent}
            onApplyPromoCode={handleApplyPromoCode}
            onEditCart={() => {
              setIsCheckoutOpen(false);
              setIsCartOpen(true);
            }}
            authUserEmail={activeCustomerEmail ?? ''}
            authUserName={activeCustomerName ?? ''}
            onOrderSuccess={() => {
              setCart([]);
              setPendingCheckoutItems(null);
              setAppliedPromoCode('');
              setPromoDiscountPercent(0);
              void refreshStoreData();
            }}
          />
        </Suspense>
      )}

      {isAuthModalOpen && (
        <Suspense fallback={null}>
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => setIsAuthModalOpen(false)}
            user={authUser}
            instantCustomer={instantCustomer}
            onInstantLogin={handleInstantLogin}
            onInstantLogout={handleInstantLogout}
            onAdminLogin={(token, session) => {
              setAdminToken(token);
              if (session) setAdminSession(session);
              navigateTo('admin');
            }}
            onOpenAdminPortal={() => {
              setIsAuthModalOpen(false);
              navigateTo('admin');
            }}
            language={language}
            currency={currency}
            companyName={settings.legal.companyName}
            products={products}
            settings={settings}
            onGarageUpdated={setGarageModels}
            onFilterCatalogByGarage={(model) => {
              setSelectedCategory('accessories');
              setSelectedGarageModel(model);
              scrollToCatalog();
            }}
          />
        </Suspense>
      )}

      {activeLegalDoc && (
        <Suspense fallback={null}>
          <LegalPagesModal
            activeDoc={activeLegalDoc}
            onSelectDoc={setActiveLegalDoc}
            onClose={() => setActiveLegalDoc(null)}
            onOpenCookieSettings={() => setIsCookieBannerOpen(true)}
            language={language}
            settings={settings}
          />
        </Suspense>
      )}

      <InfoModal
        activeInfo={activeInfo}
        onClose={() => setActiveInfo(null)}
        t={t}
      />

      <CookieConsentBanner
        language={language}
        tracking={settings.tracking}
        isOpen={isCookieBannerOpen}
        currentConsent={cookieConsent}
        onConsentUpdated={(prefs) => setCookieConsent(prefs)}
        onClose={() => setIsCookieBannerOpen(false)}
        onOpenPrivacy={() => setActiveLegalDoc('privacy')}
      />

      {isCompareOpen && (
        <Suspense fallback={null}>
          <CompareView
            isOpen={isCompareOpen}
            onClose={() => setIsCompareOpen(false)}
            language={language}
            currency={currency}
            items={compareIds
              .map((id) => products.find((p) => p.id === id))
              .filter((p): p is Product => Boolean(p))}
            onRemove={(productId) =>
              setCompareIds((prev) => prev.filter((id) => id !== productId))
            }
            onAddToCart={(product) => {
              setIsCompareOpen(false);
              handleAddToCartWithConfirm(
                product,
                product.colorOptions[0]?.id ?? '',
                product.batteryOptions[0]?.id ?? '',
                1
              );
            }}
          />
        </Suspense>
      )}

      {isComplianceOpen && (
        <Suspense fallback={null}>
          <ComplianceView
            isOpen={isComplianceOpen}
            onClose={() => setIsComplianceOpen(false)}
            language={language}
            settings={settings}
            onOpenLegal={(doc) => {
              setIsComplianceOpen(false);
              setActiveLegalDoc(doc);
            }}
          />
        </Suspense>
      )}

      {isGarageOpen && (
        <Suspense fallback={null}>
          <GarageView
            isOpen={isGarageOpen}
            onClose={() => setIsGarageOpen(false)}
            language={language}
            customerEmail={activeCustomerEmail}
          />
        </Suspense>
      )}
    </div>
  );
}
