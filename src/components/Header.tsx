import { useState, useRef, useEffect } from 'react';
import {
  Bike,
  Search,
  ShoppingBag,
  X,
  Globe,
  Coins,
  User,
  Trash2,
  ChevronDown,
  ArrowRight,
  ArrowLeftRight,
  CarFront,
  ShieldCheck,
  Moon,
  Sun,
} from 'lucide-react';
import type {
  BrandingSettings,
  CartItem,
  Currency,
  Language,
  Product,
  ProductCategory,
} from '../types/store';
import type { TranslationDictionary } from '../i18n/translations';
import { V2_TRANSLATIONS } from '../i18n/v2Translations';
import {
  PARENT_CATEGORY_ORDER,
  getEditorialCategoryLabel,
  getParentCategoryLabel,
  groupProductsByTaxonomy,
  resolveProductEditorialCategory,
  sortProductsByTaxonomy,
} from '../data/taxonomy';
import { formatPrice } from '../utils/currency';
import { ProductImage } from './ProductImage';

interface HeaderProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  currency: Currency;
  onCurrencyChange: (curr: Currency) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchScope: ProductCategory | 'all';
  onSearchScopeChange: (scope: ProductCategory | 'all') => void;
  cart: CartItem[];
  cartCount: number;
  onOpenCart: () => void;
  onProceedToCheckout: () => void;
  onUpdateQuantity: (
    productId: string,
    colorId: string,
    batteryId: string,
    delta: number
  ) => void;
  onRemoveItem: (productId: string, colorId: string, batteryId: string) => void;
  onSelectProduct: (product: Product) => void;
  onSubmitSearch: () => void;
  authUserEmail?: string | null;
  authDisplayName?: string | null;
  onOpenAuth: () => void;
  companyName?: string;
  branding?: BrandingSettings;
  products: Product[];
  t: TranslationDictionary;
  compareCount?: number;
  onOpenCompare?: () => void;
  onOpenGarage?: () => void;
  onOpenCompliance?: () => void;
  isDarkMode?: boolean;
  onToggleDarkMode?: () => void;
}

export function Header({
  language,
  onLanguageChange,
  currency,
  onCurrencyChange,
  searchQuery,
  onSearchChange,
  searchScope,
  onSearchScopeChange,
  cart,
  cartCount,
  onOpenCart,
  onProceedToCheckout,
  onUpdateQuantity,
  onRemoveItem,
  onSelectProduct,
  onSubmitSearch,
  authUserEmail,
  authDisplayName,
  onOpenAuth,
  companyName = 'FREIHEITSSPORT /LIBERTY SPORT',
  branding,
  products,
  t,
  compareCount = 0,
  onOpenCompare,
  onOpenGarage,
  onOpenCompliance,
  isDarkMode = false,
  onToggleDarkMode,
}: HeaderProps) {
  const v2Nav = V2_TRANSLATIONS[language].nav;
  const logoHeightPx = Math.min(96, Math.max(24, branding?.logoHeightPx || 40));
  const [showDropdown, setShowDropdown] = useState(false);
  const [showCartPreview, setShowCartPreview] = useState(false);
  const searchWrapperRef = useRef<HTMLDivElement>(null);
  const cartPreviewRef = useRef<HTMLDivElement>(null);
  const cartHoverTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
      if (
        cartPreviewRef.current &&
        !cartPreviewRef.current.contains(e.target as Node)
      ) {
        setShowCartPreview(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const trimmed = searchQuery.trim().toLowerCase();
  const baseSearchMatches = trimmed
    ? products.filter((p) => {
        const editorialId = resolveProductEditorialCategory(p);
        const editorialLabel = getEditorialCategoryLabel(editorialId, language);
        const parentLabel = getParentCategoryLabel(p.category, language);
        const haystack = [
          p.name[language],
          p.subtitle[language],
          p.sku,
          p.ean || '',
          p.brand || '',
          editorialLabel,
          parentLabel,
          p.homologation[language],
          ...(p.compatibiliteTags || []),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(trimmed);
      })
    : [];

  const scopeCountMap = new Map<ProductCategory, number>();
  for (const p of baseSearchMatches) {
    scopeCountMap.set(p.category, (scopeCountMap.get(p.category) || 0) + 1);
  }
  const quickScopeChips = PARENT_CATEGORY_ORDER.filter(
    (cat) => (scopeCountMap.get(cat) || 0) > 0
  ).map((cat) => ({
    id: cat,
    label: getParentCategoryLabel(cat, language),
    count: scopeCountMap.get(cat) || 0,
  }));

  const allSearchMatches = sortProductsByTaxonomy(
    baseSearchMatches.filter(
      (p) =>
        searchScope === 'all' ||
        p.category === searchScope ||
        Boolean(p.extraCategories?.includes(searchScope))
    )
  );
  const instantMatches = allSearchMatches.slice(0, 8);
  const groupedInstantMatches = groupProductsByTaxonomy(instantMatches);

  const cartSubtotalEur = cart.reduce((acc, item) => {
    const color = item.product.colorOptions.find((c) => c.id === item.colorId);
    const battery = item.product.batteryOptions.find(
      (b) => b.id === item.batteryId
    );
    const unitPrice =
      item.product.priceEur +
      (color?.priceDeltaEur ?? 0) +
      (battery?.priceDeltaEur ?? 0);
    return acc + unitPrice * item.quantity;
  }, 0);

  const openCartHover = () => {
    if (cartHoverTimeoutRef.current) {
      window.clearTimeout(cartHoverTimeoutRef.current);
      cartHoverTimeoutRef.current = null;
    }
    setShowCartPreview(true);
  };

  const closeCartHover = () => {
    if (cartHoverTimeoutRef.current) {
      window.clearTimeout(cartHoverTimeoutRef.current);
    }
    cartHoverTimeoutRef.current = window.setTimeout(() => {
      setShowCartPreview(false);
    }, 180);
  };

  const customerLabel =
    authDisplayName ||
    (authUserEmail ? authUserEmail.split('@')[0] : null) ||
    t.nav.accountLabel;

  const logoPos = branding?.logoPosition || 'left';
  const transparentLogo = Boolean(branding?.logoTransparentBg);

  return (
    <header className="bg-[#0F172A]/95 backdrop-blur-md text-white border-b border-white/10 sticky top-0 z-40">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-2 sm:py-3">
        <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-2 sm:gap-3 md:gap-5 min-w-0">
          {/* Brand Logo / Wordmark */}
          <a
            href="#top"
            className={`flex items-center gap-2 sm:gap-2.5 min-w-0 max-w-[54%] md:max-w-none flex-initial text-sm sm:text-base lg:text-lg font-bold tracking-tight text-white md:whitespace-nowrap md:shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand-highlight,#10B981)] rounded ${
              logoPos === 'center'
                ? 'md:order-2 md:mx-auto'
                : logoPos === 'right'
                ? 'md:order-3 md:flex-row-reverse md:text-right'
                : 'md:order-1'
            }`}
          >
            {branding?.logoUrl ? (
              <img
                src={branding.logoUrl}
                alt={branding.logoAlt || companyName}
                style={{ height: `${logoHeightPx}px`, maxHeight: `${logoHeightPx}px` }}
                className={`max-w-[110px] sm:max-w-[210px] w-auto object-contain rounded shrink-0 transition-all ${
                  transparentLogo
                    ? 'bg-transparent p-0 mix-blend-lighten drop-shadow-sm'
                    : 'bg-white/95 px-1 sm:px-1.5 py-0.5'
                }`}
              />
            ) : (
              <Bike className="w-5 h-5 text-[var(--brand-highlight,#10B981)] shrink-0" />
            )}
            {(() => {
              const parts = companyName.split('/').map((s) => s.trim()).filter(Boolean);
              const topTitle = parts[0] || companyName;
              const subTitle = parts.length > 1 ? parts.slice(1).join(' / ') : '';
              return (
                <span className="flex flex-col min-w-0 leading-[1.1]">
                  <span className="text-xs sm:text-sm lg:text-base font-extrabold tracking-tight text-white truncate">
                    {topTitle}
                  </span>
                  {subTitle && (
                    <span className="text-[10px] sm:text-xs font-semibold tracking-wider text-white/85 truncate mt-0.5">
                      {subTitle}
                    </span>
                  )}
                </span>
              );
            })()}
          </a>

          {/* Central Amazon-style Smart Search Bar */}
          <div
            ref={searchWrapperRef}
            className={`relative order-3 w-full md:flex-1 md:max-w-2xl ${
              logoPos === 'center'
                ? 'md:order-1 md:max-w-md'
                : logoPos === 'right'
                ? 'md:order-1'
                : 'md:order-2'
            }`}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setShowDropdown(false);
                onSubmitSearch();
              }}
              className="flex items-stretch bg-white rounded-lg overflow-hidden border border-slate-300 focus-within:ring-2 focus-within:ring-[var(--brand-highlight,#10B981)]"
              role="search"
            >
              <label htmlFor="header-search-scope" className="sr-only">
                {t.nav.allCategories}
              </label>
              <select
                id="header-search-scope"
                value={searchScope}
                onChange={(e) =>
                  onSearchScopeChange(e.target.value as ProductCategory | 'all')
                }
                className="hidden sm:block bg-slate-100 text-slate-700 text-xs font-medium px-3 py-2 border-r border-slate-200 focus:outline-none cursor-pointer shrink-0"
              >
                <option value="all">{t.nav.allCategories}</option>
                {PARENT_CATEGORY_ORDER.map((cat) => (
                  <option key={cat} value={cat}>
                    {getParentCategoryLabel(cat, language)}
                  </option>
                ))}
              </select>

              <label htmlFor="header-search-input" className="sr-only">
                {t.nav.searchPlaceholder}
              </label>
              <input
                id="header-search-input"
                type="text"
                value={searchQuery}
                onFocus={() => setShowDropdown(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setShowDropdown(false);
                  }
                }}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  setShowDropdown(true);
                }}
                placeholder={t.nav.searchPlaceholder}
                className="flex-1 min-w-0 px-3 sm:px-3.5 py-1.5 sm:py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none bg-white"
              />

              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    setShowDropdown(false);
                  }}
                  aria-label={t.nav.clearSearch}
                  className="px-2.5 text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              <button
                type="submit"
                aria-label="Search"
                className="px-3.5 sm:px-4 bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            {/* Instant Search Results Popover */}
            {showDropdown && trimmed.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white text-slate-900 rounded-lg border border-slate-200 shadow-xl overflow-hidden z-50">
                <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {allSearchMatches.length} {t.nav.resultsFound}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowDropdown(false)}
                    className="text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
                  >
                    {t.pdp.close}
                  </button>
                </div>
                {quickScopeChips.length > 0 && (
                  <div className="px-3.5 py-2 border-b border-slate-100 bg-white flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSearchScopeChange('all')}
                      className={`px-2 py-0.5 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                        searchScope === 'all'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {t.nav.allCategories} ({baseSearchMatches.length})
                    </button>
                    {quickScopeChips.map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => onSearchScopeChange(chip.id)}
                        className={`px-2 py-0.5 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                          searchScope === chip.id
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {chip.label} ({chip.count})
                      </button>
                    ))}
                  </div>
                )}
                {instantMatches.length === 0 ? (
                  <div className="px-4 py-5 text-sm text-slate-500">
                    {t.catalog.noResultsTitle}
                  </div>
                ) : (
                  <>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                      {groupedInstantMatches.map((group) => (
                        <div key={group.categoryId}>
                          <div className="px-3.5 py-1 bg-slate-50/90 text-[10px] font-semibold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                            <span>{getEditorialCategoryLabel(group.categoryId, language)}</span>
                            <span className="tabular-nums">{group.items.length}</span>
                          </div>
                          <ul className="divide-y divide-slate-100">
                            {group.items.map((product) => (
                              <li key={product.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowDropdown(false);
                                    onSelectProduct(product);
                                  }}
                                  className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-slate-50 text-left transition-colors cursor-pointer"
                                >
                                  <ProductImage
                                    src={product.image}
                                    alt={product.name[language]}
                                    className="w-12 h-9 object-cover rounded border border-slate-200 shrink-0 bg-slate-50"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <p className="text-sm font-medium text-slate-900 truncate">
                                      {product.name[language]}
                                    </p>
                                    <p className="text-xs text-slate-500 truncate">
                                      {product.brand ? `${product.brand} · ` : ''}
                                      {getEditorialCategoryLabel(
                                        resolveProductEditorialCategory(product),
                                        language
                                      )}{' '}
                                      · {product.highlights.range[language]}
                                    </p>
                                  </div>
                                  <span className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                                    {formatPrice(product.priceEur, currency, language)}{' '}
                                    <span className="text-[11px] font-semibold text-slate-500">
                                      {t.nav.ttcLabel}
                                    </span>
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                    {allSearchMatches.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDropdown(false);
                          onSubmitSearch();
                        }}
                        className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 border-t border-slate-200 text-xs font-semibold text-[var(--brand-accent,#059669)] flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>
                          {language === 'de'
                            ? `Alle ${allSearchMatches.length} Ergebnisse im Katalog anzeigen`
                            : `Voir les ${allSearchMatches.length} résultats dans le catalogue`}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Controls: Language, Currency, Customer Account & Interactive Cart Preview */}
          <div
            className={`order-2 flex items-center justify-end gap-1.5 sm:gap-2 shrink-0 ${
              logoPos === 'right' ? 'md:order-2' : 'md:order-3'
            }`}
          >
            {/* Language Switcher (FR / EN / DE) */}
            <div className="flex items-center bg-white/10 border border-white/15 rounded-lg px-1.5 sm:px-2 py-1.5">
              <Globe className="w-3.5 h-3.5 text-[var(--brand-highlight,#10B981)] mr-1 shrink-0" />
              <label htmlFor="lang-select" className="sr-only">
                {t.nav.languageLabel}
              </label>
              <select
                id="lang-select"
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as Language)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer uppercase"
              >
                <option value="fr" className="bg-[#1E293B] text-white">
                  FR
                </option>
                <option value="en" className="bg-[#1E293B] text-white">
                  EN
                </option>
                <option value="de" className="bg-[#1E293B] text-white">
                  DE
                </option>
              </select>
            </div>

            {/* Currency Converter (EUR / USD / GBP / CHF) */}
            <div className="hidden sm:flex items-center bg-white/10 border border-white/15 rounded-lg px-2 py-1.5">
              <Coins className="w-3.5 h-3.5 text-[var(--brand-highlight,#10B981)] mr-1.5 shrink-0" />
              <label htmlFor="currency-select" className="sr-only">
                {t.nav.currencyLabel}
              </label>
              <select
                id="currency-select"
                value={currency}
                onChange={(e) => onCurrencyChange(e.target.value as Currency)}
                className="bg-transparent text-xs font-semibold text-white focus:outline-none cursor-pointer tabular-nums"
              >
                <option value="EUR" className="bg-[#1E293B] text-white">
                  EUR (€)
                </option>
                <option value="USD" className="bg-[#1E293B] text-white">
                  USD ($)
                </option>
                <option value="GBP" className="bg-[#1E293B] text-white">
                  GBP (£)
                </option>
                <option value="CHF" className="bg-[#1E293B] text-white">
                  CHF
                </option>
              </select>
            </div>

            {/* Customer Account Button */}
            <button
              type="button"
              onClick={onOpenAuth}
              aria-label={customerLabel}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 hover:text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] sm:min-h-[40px]"
            >
              <User className="w-3.5 h-3.5 text-[var(--brand-highlight,#10B981)] shrink-0" />
              <span className="hidden lg:inline max-w-[120px] truncate">
                {customerLabel}
              </span>
            </button>

            {/* Interactive Cart Preview + Drawer Trigger */}
            <div
              ref={cartPreviewRef}
              className="relative"
              onMouseEnter={openCartHover}
              onMouseLeave={closeCartHover}
            >
              <div className="inline-flex items-stretch rounded-lg overflow-hidden border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setShowCartPreview(false);
                    onOpenCart();
                  }}
                  aria-label={t.nav.cart}
                  className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px] sm:min-h-[40px]"
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">{t.nav.cart}</span>
                  <span className="font-mono text-xs bg-black/25 px-1.5 py-0.5 rounded tabular-nums">
                    {cartCount}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={t.nav.cartPreviewTitle}
                  aria-expanded={showCartPreview}
                  onClick={() => setShowCartPreview((v) => !v)}
                  className="px-1.5 sm:px-2 bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] border-l border-white/20 text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${
                      showCartPreview ? 'rotate-180' : ''
                    }`}
                  />
                </button>
              </div>

              {/* Interactive Cart Preview Popover */}
              {showCartPreview && (
                <div className="absolute right-0 mt-2 w-[310px] sm:w-[360px] max-w-[calc(100vw-1.5rem)] bg-white text-slate-900 rounded-xl border border-slate-200 shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      {t.nav.cartPreviewTitle} ({cartCount})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowCartPreview(false)}
                      aria-label={t.pdp.close}
                      className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {cart.length === 0 ? (
                    <div className="p-5 text-center space-y-2">
                      <ShoppingBag className="w-7 h-7 text-slate-300 mx-auto" />
                      <p className="text-xs text-slate-500">
                        {t.nav.cartPreviewEmpty}
                      </p>
                    </div>
                  ) : (
                    <>
                      <ul className="max-h-64 overflow-y-auto divide-y divide-slate-100 px-4 py-2">
                        {cart.map((item) => {
                          const color =
                            item.product.colorOptions.find(
                              (c) => c.id === item.colorId
                            ) ?? item.product.colorOptions[0];
                          const battery =
                            item.product.batteryOptions.find(
                              (b) => b.id === item.batteryId
                            ) ?? item.product.batteryOptions[0];
                          const unitPriceEur =
                            item.product.priceEur +
                            (color?.priceDeltaEur ?? 0) +
                            (battery?.priceDeltaEur ?? 0);

                          return (
                            <li
                              key={`${item.product.id}-${item.colorId}-${item.batteryId}`}
                              className="py-2.5 flex items-start gap-2.5"
                            >
                              <ProductImage
                                src={item.product.image}
                                alt={item.product.name[language]}
                                className="w-14 h-11 object-cover rounded border border-slate-200 shrink-0 bg-slate-50"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-slate-900 truncate">
                                  {item.product.name[language]}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {color?.label[language]} ·{' '}
                                  {battery?.label[language]}
                                </p>
                                <div className="mt-1.5 flex items-center justify-between gap-2">
                                  <div className="inline-flex items-center border border-slate-200 rounded">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateQuantity(
                                          item.product.id,
                                          item.colorId,
                                          item.batteryId,
                                          -1
                                        )
                                      }
                                      className="px-1.5 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                                      aria-label="Decrease"
                                    >
                                      -
                                    </button>
                                    <span className="px-2 py-0.5 text-[11px] font-mono font-semibold tabular-nums">
                                      {item.quantity}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onUpdateQuantity(
                                          item.product.id,
                                          item.colorId,
                                          item.batteryId,
                                          1
                                        )
                                      }
                                      className="px-1.5 py-0.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                                      aria-label="Increase"
                                    >
                                      +
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-bold text-slate-900 font-mono tabular-nums">
                                      {formatPrice(
                                        unitPriceEur * item.quantity,
                                        currency,
                                        language
                                      )}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onRemoveItem(
                                          item.product.id,
                                          item.colorId,
                                          item.batteryId
                                        )
                                      }
                                      aria-label={t.cart.remove}
                                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>

                      <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
                        <div className="flex items-baseline justify-between">
                          <span className="text-xs font-medium text-slate-600">
                            {t.cart.subtotal}
                          </span>
                          <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                            {formatPrice(cartSubtotalEur, currency, language)}{' '}
                            <span className="text-xs font-semibold text-slate-600">
                              {t.nav.ttcLabel}
                            </span>
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setShowCartPreview(false);
                              onOpenCart();
                            }}
                            className="px-3 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-900 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            {t.nav.cartPreviewOpenCart}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowCartPreview(false);
                              onProceedToCheckout();
                            }}
                            className="inline-flex items-center justify-center gap-1 px-3 py-2 bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            <span>{t.nav.cartPreviewCheckout}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {(onOpenCompare || onOpenGarage || onOpenCompliance || onToggleDarkMode) && (
        <nav
          aria-label="Outils catalogue et conformité"
          className="border-t border-white/10 bg-[#0B1120]/90"
        >
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-1.5 flex items-center justify-between gap-2 overflow-x-auto">
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {onOpenCompare && (
                <button
                  type="button"
                  onClick={onOpenCompare}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>{v2Nav.compare}</span>
                  {compareCount > 0 && (
                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 rounded bg-[#2563EB] text-white tabular-nums">
                      {compareCount}
                    </span>
                  )}
                </button>
              )}
              {onOpenGarage && (
                <button
                  type="button"
                  onClick={onOpenGarage}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <CarFront className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>{v2Nav.garage}</span>
                </button>
              )}
              {onOpenCompliance && (
                <button
                  type="button"
                  onClick={onOpenCompliance}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>{v2Nav.compliance}</span>
                </button>
              )}
            </div>
            {onToggleDarkMode && (
              <button
                type="button"
                onClick={onToggleDarkMode}
                aria-label={isDarkMode ? v2Nav.lightMode : v2Nav.darkMode}
                title={isDarkMode ? v2Nav.lightMode : v2Nav.darkMode}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium text-slate-200 hover:text-white hover:bg-white/10 border border-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isDarkMode ? (
                  <Sun className="w-3.5 h-3.5 text-amber-300" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-slate-300" />
                )}
                <span className="hidden sm:inline">
                  {isDarkMode ? v2Nav.lightMode : v2Nav.darkMode}
                </span>
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
