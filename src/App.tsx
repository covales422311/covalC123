import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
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
import { supabase } from './lib/supabase';
import {
  clearLegacyStoreLocalCache,
  fetchCatalogProducts,
  fetchStoreSettings,
  submitProductReview,
} from './services/storeRepository';
import { verifyOrderPaymentStatus } from './services/paymentHubService';
import { TRANSLATIONS } from './i18n/translations';
import { Header } from './components/Header';
import { AuthModal, type InstantCustomer } from './components/AuthModal';
import { HeroSection } from './components/HeroSection';
import { CategoriesSection } from './components/CategoriesSection';
import {
  AvailabilityFilter,
  BudgetFilter,
  CatalogSection,
  HomologationFilter,
  PowerFilter,
  RangeFilter,
  SpeedFilter,
} from './components/CatalogSection';
import { WhyChooseSection } from './components/WhyChooseSection';
import { SeasonalCampaignBanner } from './components/SeasonalCampaignBanner';
import { AddToCartConfirmModal } from './components/AddToCartConfirmModal';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { AdminPage } from './components/AdminPage';
import { LegalDocId, LegalPagesModal } from './components/LegalPagesModal';
import { Footer, InfoModal, InfoModalType } from './components/Footer';
import { CookieConsentBanner } from './components/CookieConsentBanner';
import { applyBrandingTheme } from './utils/theme';
import { normalizeHomeLayoutSettings } from './utils/homeLayout';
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
} from './services/consentService';

const CART_STORAGE_KEY = 'coval_elec_center_cart_v2';
const CUSTOMER_SESSION_KEY = 'liberty_customer_session_v1';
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
  const [selectedCategory, setSelectedCategory] = useState<
    ProductCategory | 'all'
  >('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [availabilityFilter, setAvailabilityFilter] =
    useState<AvailabilityFilter>('all');
  const [budgetFilter, setBudgetFilter] = useState<BudgetFilter>('all');
  const [maxPriceEur, setMaxPriceEur] = useState<number>(12000);
  const [rangeFilter, setRangeFilter] = useState<RangeFilter>('all');
  const [powerFilter, setPowerFilter] = useState<PowerFilter>('all');
  const [homologationFilter, setHomologationFilter] =
    useState<HomologationFilter>('all');
  const [subCategoryFilter, setSubCategoryFilter] = useState<string>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [speedFilter, setSpeedFilter] = useState<SpeedFilter>('all');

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
  const prevCatalogCeilingRef = useRef<number>(12000);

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
      curr >= prevCatalogCeilingRef.current ? catalogMaxPriceEur : curr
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
  }, [cookieConsent, settings.tracking]);

  const cityLabel = useMemo(
    () => extractCityFromAddress(settings.legal.hqAddress),
    [settings.legal.hqAddress]
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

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
    const garageModelLower = selectedGarageModel.trim().toLowerCase();
    const list = products.filter((product) => {
      if (
        selectedCategory !== 'all' &&
        product.category !== selectedCategory &&
        !(product.extraCategories || []).includes(selectedCategory)
      ) {
        return false;
      }
      if (subCategoryFilter !== 'all') {
        const corpus = `${product.subCategory || ''} ${product.name.fr} ${product.subtitle.fr} ${product.homologation.fr}`.toLowerCase();
        const subLower = subCategoryFilter.toLowerCase();
        if (subLower === 'vsp') {
          if (product.category !== 'quadricycles' && !corpus.includes('l6e') && !corpus.includes('vsp')) {
            return false;
          }
        } else if (subLower.includes('50cc')) {
          if (
            product.subCategory?.toLowerCase() !== subLower &&
            !corpus.includes('50cc') &&
            !corpus.includes('50 cc') &&
            !corpus.includes('l1e')
          ) {
            return false;
          }
        } else if (subLower.includes('125cc')) {
          if (
            product.subCategory?.toLowerCase() !== subLower &&
            !corpus.includes('125cc') &&
            !corpus.includes('125 cc') &&
            !corpus.includes('l3e') &&
            !corpus.includes('maxi')
          ) {
            return false;
          }
        } else if (subLower.includes('accessoires & batteries scooters')) {
          if (
            product.subCategory?.toLowerCase() !== subLower &&
            !(
              (product.category === 'electric_scooters' || product.category === 'accessories') &&
              (corpus.includes('batterie') || corpus.includes('accessoire') || corpus.includes('chargeur'))
            )
          ) {
            return false;
          }
        } else if (!corpus.includes(subLower)) {
          return false;
        }
      }
      if (brandFilter !== 'all' && (product.brand || '').trim() !== brandFilter) {
        return false;
      }
      if (speedFilter !== 'all') {
        const spd = parseRangeKm(product.highlights.maxSpeed.fr);
        if (speedFilter === '25' && spd > 25) return false;
        if (speedFilter === '45' && spd < 45) return false;
      }
      if (garageModelLower) {
        if (product.category !== 'accessories') {
          if (!product.name.fr.toLowerCase().includes(garageModelLower)) {
            return false;
          }
        } else {
          const tags = (product.compatibiliteTags || []).map((t) => t.toLowerCase());
          const matchesGarage = tags.some(
            (tag) =>
              tag.includes('universel') ||
              tag.includes(garageModelLower) ||
              garageModelLower.includes(tag)
          );
          if (!matchesGarage) {
            return false;
          }
        }
      }
      if (availabilityFilter === 'in_stock' && !product.inStock) {
        return false;
      }
      if (availabilityFilter === 'preorder' && product.inStock) {
        return false;
      }
      if (budgetFilter === 'under_600' && product.priceEur > 600) {
        return false;
      }
      if (budgetFilter === 'under_3000' && product.priceEur > 3000) {
        return false;
      }
      if (budgetFilter === 'under_11000' && product.priceEur > 11000) {
        return false;
      }
      if (product.priceEur > maxPriceEur) {
        return false;
      }
      if (rangeFilter !== 'all') {
        const minKm = Number(rangeFilter);
        const productKm = parseRangeKm(product.highlights.range.fr);
        if (productKm < minKm) {
          return false;
        }
      }
      if (powerFilter !== 'all') {
        const watts = parsePowerWatts(product.highlights.power.fr);
        if (powerFilter === '250w' && (watts <= 0 || watts > 250)) {
          return false;
        }
        if (powerFilter === '4000w_plus' && watts < 4000) {
          return false;
        }
      }
      if (homologationFilter === 'en15194') {
        if (!product.homologation.fr.toLowerCase().includes('15194')) {
          return false;
        }
      }
      if (homologationFilter === 'l1e_l3e') {
        const homLower = product.homologation.fr.toLowerCase();
        if (
          !homLower.includes('l1e') &&
          !homLower.includes('l3e') &&
          product.category !== 'electric_scooters'
        ) {
          return false;
        }
      }
      if (homologationFilter === 'l6e') {
        if (!product.homologation.fr.toLowerCase().includes('l6e')) {
          return false;
        }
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
    products,
    selectedCategory,
    subCategoryFilter,
    brandFilter,
    speedFilter,
    selectedGarageModel,
    availabilityFilter,
    budgetFilter,
    maxPriceEur,
    rangeFilter,
    powerFilter,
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
    cat: ProductCategory | 'all' | 'bestsellers'
  ) => {
    setSubCategoryFilter('all');
    if (cat === 'bestsellers') {
      setSelectedCategory('all');
      setSearchScope('all');
      setSortBy('rating-desc');
    } else {
      setSelectedCategory(cat);
      setSearchScope(cat);
    }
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
    setSubCategoryFilter('all');
    setBrandFilter('all');
    setSpeedFilter('all');
    setSelectedGarageModel('');
    setAvailabilityFilter('all');
    setBudgetFilter('all');
    setMaxPriceEur(catalogMaxPriceEur);
    setRangeFilter('all');
    setPowerFilter('all');
    setHomologationFilter('all');
    setSortBy('featured');
  };

  if (route === 'admin') {
    return (
      <AdminPage
        products={products}
        settings={settings}
        initialToken={adminToken}
        initialSession={adminSession}
        onTokenChange={setAdminToken}
        onSessionChange={setAdminSession}
        onBackToStore={() => navigateTo('store')}
        onProductsUpdated={(updated) => setProducts(updated)}
        onSettingsUpdated={(updated) => setSettings(updated)}
      />
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col overflow-x-clip text-[var(--brand-primary,#1E293B)]"
      style={{ backgroundColor: 'var(--brand-surface, #FFFFFF)' }}
    >
      <Header
        language={language}
        onLanguageChange={handleLanguageChange}
        currency={currency}
        onCurrencyChange={handleCurrencyChange}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        searchScope={searchScope}
        onSearchScopeChange={handleSearchScopeChange}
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
        products={products}
        t={t}
      />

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
                      `Paiement en attente de confirmation serveur (${paymentReturnNotice.orderNumber}).`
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

        {normalizeHomeLayoutSettings(settings.homeLayout).sections.map((sec) => {
          if (!sec.visible) return null;
          if (sec.id === 'hero') {
            return (
              <HeroSection
                key="hero"
                t={t}
                companyName={settings.legal.companyName}
                cityLabel={cityLabel}
                heroMedia={settings.branding.heroMedia}
                layoutConfig={sec}
                onExploreCatalog={scrollToCatalog}
                onExploreQuadricycles={() => handleSelectCategory('quadricycles')}
                onQuickCategory={(cat) => handleSelectCategory(cat)}
              />
            );
          }
          if (sec.id === 'campaign_banner') {
            return (
              <SeasonalCampaignBanner
                key="campaign_banner"
                displayMode="banner_only"
                layoutConfig={sec}
                campaigns={campaigns}
                products={products}
                language={language}
                currency={currency}
                appliedPromoCode={appliedPromoCode}
                onApplyPromoCode={handleApplyPromoCode}
                onSelectProduct={(product) =>
                  setActiveSelection({ productId: product.id })
                }
                onAddToCart={handleAddToCartWithConfirm}
              />
            );
          }
          if (sec.id === 'promo_carousel') {
            return (
              <SeasonalCampaignBanner
                key="promo_carousel"
                displayMode="carousel_only"
                layoutConfig={sec}
                campaigns={campaigns}
                products={products}
                language={language}
                currency={currency}
                appliedPromoCode={appliedPromoCode}
                onApplyPromoCode={handleApplyPromoCode}
                onSelectProduct={(product) =>
                  setActiveSelection({ productId: product.id })
                }
                onAddToCart={handleAddToCartWithConfirm}
              />
            );
          }
          return (
            <CategoriesSection
              key="universes_spotlight"
              t={t}
              language={language}
              currency={currency}
              products={products}
              counts={categoryCounts}
              layoutConfig={sec}
              onSelectCategory={handleSelectCategory}
              onSelectProduct={(product) =>
                setActiveSelection({ productId: product.id })
              }
              onAddToCart={handleAddToCartWithConfirm}
            />
          );
        })}

        <CatalogSection
          products={filteredProducts}
          allProducts={products}
          language={language}
          currency={currency}
          selectedCategory={selectedCategory}
          onSelectCategory={handleSelectCategory}
          sortBy={sortBy}
          onSortChange={setSortBy}
          availabilityFilter={availabilityFilter}
          onAvailabilityChange={setAvailabilityFilter}
          budgetFilter={budgetFilter}
          onBudgetChange={setBudgetFilter}
          maxPriceEur={maxPriceEur}
          catalogMaxPriceEur={catalogMaxPriceEur}
          onMaxPriceChange={setMaxPriceEur}
          rangeFilter={rangeFilter}
          onRangeChange={setRangeFilter}
          powerFilter={powerFilter}
          onPowerChange={setPowerFilter}
          homologationFilter={homologationFilter}
          onHomologationChange={setHomologationFilter}
          subCategoryFilter={subCategoryFilter}
          onSubCategoryChange={setSubCategoryFilter}
          brandFilter={brandFilter}
          onBrandChange={setBrandFilter}
          availableBrands={availableBrands}
          speedFilter={speedFilter}
          onSpeedChange={setSpeedFilter}
          searchQuery={searchQuery}
          garageModels={garageModels}
          selectedGarageModel={selectedGarageModel}
          onSelectGarageModel={setSelectedGarageModel}
          onResetFilters={handleResetFilters}
          onSelectProduct={(product, colorId, batteryId) =>
            setActiveSelection({
              productId: product.id,
              colorId,
              batteryId,
            })
          }
          onAddToCart={handleAddToCartWithConfirm}
          t={t}
        />

        <WhyChooseSection t={t} />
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
        settings={settings}
        t={t}
      />

      <ProductDetailModal
        product={activeProduct}
        initialColorId={activeSelection?.colorId}
        initialBatteryId={activeSelection?.batteryId}
        language={language}
        currency={currency}
        companyName={settings.legal.companyName}
        settings={settings}
        t={t}
        onClose={() => setActiveSelection(null)}
        onAddToCart={(product, colorId, batteryId, qty) => {
          setActiveSelection(null);
          handleAddToCartWithConfirm(product, colorId, batteryId, qty);
        }}
        onBuyNow={handleBuyNow}
        onAddReview={handleAddReview}
      />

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

      <LegalPagesModal
        activeDoc={activeLegalDoc}
        onSelectDoc={setActiveLegalDoc}
        onClose={() => setActiveLegalDoc(null)}
        onOpenCookieSettings={() => setIsCookieBannerOpen(true)}
        language={language}
        settings={settings}
      />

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
    </div>
  );
}
