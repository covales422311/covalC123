import { useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  FileDown,
  ShieldCheck,
  Star,
  Truck,
  X,
} from 'lucide-react';
import type {
  Currency,
  CustomerReview,
  Language,
  Product,
  StoreSettings,
} from '../types/store';
import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import { formatPrice } from '../utils/currency';
import { downloadProductSpecSheetPdf } from '../utils/invoicePdf';
import { injectProductJsonLd } from '../utils/seoJsonLd';
import { trackEcommerceEvent } from '../services/consentService';
import { V2_TRANSLATIONS } from '../i18n/v2Translations';
import { formatHomologationBadge } from './HomeView';
import { ProductVisual } from './ProductVisual';

interface ProductModalProps {
  product: Product | null;
  initialColorId?: string;
  initialBatteryId?: string;
  language: Language;
  currency: Currency;
  settings?: StoreSettings;
  allProducts: Product[];
  onSelectProduct: (product: Product) => void;
  onClose: () => void;
  onAddToCart: (
    product: Product,
    colorId: string,
    batteryId: string,
    quantity: number
  ) => void;
  onBuyNow: (
    product: Product,
    colorId: string,
    batteryId: string,
    quantity: number
  ) => void;
  onAddReview: (productId: string, review: CustomerReview) => void;
}

export function ProductModal({
  product,
  initialColorId,
  initialBatteryId,
  language,
  currency,
  settings = DEFAULT_STORE_SETTINGS,
  allProducts,
  onSelectProduct,
  onClose,
  onAddToCart,
  onBuyNow,
  onAddReview,
}: ProductModalProps) {
  const [selectedColorId, setSelectedColorId] = useState('');
  const [selectedBatteryId, setSelectedBatteryId] = useState('');
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewCity, setReviewCity] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewHeadline, setReviewHeadline] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [reviewSaved, setReviewSaved] = useState(false);

  const productId = product?.id ?? null;

  useEffect(() => {
    if (!product) return;
    setSelectedColorId(initialColorId || product.colorOptions[0]?.id || '');
    setSelectedBatteryId(
      initialBatteryId || product.batteryOptions[0]?.id || ''
    );
    setActivePhotoIndex(0);
    setReviewSaved(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, initialColorId, initialBatteryId]);

  useEffect(() => {
    if (!productId) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onEsc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onEsc);
      document.body.style.overflow = '';
    };
  }, [productId, onClose]);

  useEffect(() => {
    injectProductJsonLd({
      product,
      colorId: selectedColorId,
      batteryId: selectedBatteryId,
      language,
      settings,
    });
    return () => {
      injectProductJsonLd({ product: null, language, settings });
    };
  }, [product, selectedColorId, selectedBatteryId, language, settings]);

  useEffect(() => {
    if (!product) return;
    trackEcommerceEvent({
      event: 'view_item',
      currency: 'EUR',
      value: product.priceEur,
      items: [
        {
          item_id: product.sku,
          item_name: product.name[language] || product.name.fr,
          item_category: product.category,
          price: product.priceEur,
          quantity: 1,
        },
      ],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId]);

  if (!product) return null;

  const v2ProductCopy = V2_TRANSLATIONS[language].product;
  const gallery =
    product.gallery && product.gallery.length > 0
      ? product.gallery
      : [product.image];
  const activePhoto = gallery[activePhotoIndex] || product.image;

  const activeColor =
    product.colorOptions.find((c) => c.id === selectedColorId) ??
    product.colorOptions[0];
  const activeBattery =
    product.batteryOptions.find((b) => b.id === selectedBatteryId) ??
    product.batteryOptions[0];

  const deltaEur =
    (activeColor?.priceDeltaEur ?? 0) + (activeBattery?.priceDeltaEur ?? 0);
  const unitTtcEur = product.priceEur + deltaEur;
  const vatPct = product.vatRatePercent ?? (language === 'de' ? 19 : 20);
  const unitHtEur = unitTtcEur / (1 + vatPct / 100);
  const isInStock =
    product.inStock &&
    product.stockCount > 0 &&
    (activeColor?.inStock ?? true) &&
    (activeBattery?.inStock ?? true);

  const homBadge = formatHomologationBadge(product.homologation[language]);

  const compatibleAccessories = allProducts
    .filter(
      (p) =>
        p.id !== product.id &&
        p.category === 'accessories' &&
        p.inStock &&
        p.stockCount > 0
    )
    .filter((acc) => {
      const tags = (product.compatibiliteTags || []).map((x) => x.toLowerCase());
      if (tags.length === 0) return true;
      const accTags = (acc.compatibiliteTags || []).map((x) => x.toLowerCase());
      if (accTags.length === 0) return true;
      return (
        accTags.some((a) => tags.some((v) => v.includes(a) || a.includes(v))) ||
        acc.name.fr.toLowerCase().includes('universel') ||
        acc.name.fr.toLowerCase().includes('casque') ||
        acc.name.fr.toLowerCase().includes('antivol')
      );
    })
    .slice(0, 6);

  const handleReviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reviewAuthor.trim() || !reviewBody.trim()) return;
    const rev: CustomerReview = {
      id: `rev_${Date.now()}`,
      author: reviewAuthor.trim(),
      location: reviewCity.trim() || (language === 'de' ? 'DE' : 'FR'),
      rating: reviewRating,
      date: new Date().toISOString().slice(0, 10),
      verified: false,
      title: {
        fr: reviewHeadline.trim() || 'Avis client',
        de: reviewHeadline.trim() || 'Kundenbewertung',
        en: reviewHeadline.trim() || 'Customer review',
      },
      comment: {
        fr: reviewBody.trim(),
        de: reviewBody.trim(),
        en: reviewBody.trim(),
      },
    };
    onAddReview(product.id, rev);
    setReviewAuthor('');
    setReviewCity('');
    setReviewHeadline('');
    setReviewBody('');
    setReviewSaved(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={product.name[language]}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-white/90 dark:bg-slate-800/90 text-[#0F172A] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Top Editorial 2-Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-6 bg-slate-100 dark:bg-slate-900 flex flex-col">
            <div className="aspect-[4/3] lg:aspect-auto lg:flex-1 min-h-[280px] lg:min-h-[440px] w-full overflow-hidden">
              <ProductVisual
                imageUrl={activePhoto}
                alt={product.name[language]}
                category={product.category}
                sku={product.sku}
              />
            </div>
            {gallery.length > 1 && (
              <div className="flex items-center gap-2 p-3 overflow-x-auto bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800">
                {gallery.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`w-16 h-12 rounded-md overflow-hidden border shrink-0 cursor-pointer ${
                      idx === activePhotoIndex
                        ? 'border-[#2563EB] ring-1 ring-[#2563EB]'
                        : 'border-slate-200 dark:border-slate-700 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <ProductVisual
                      imageUrl={url}
                      alt={`${product.name[language]} ${idx + 1}`}
                      category={product.category}
                      sku={product.sku}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-6 p-6 md:p-8 space-y-6">
            <div className="space-y-2 pr-8">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono">{product.sku}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-200">
                  {homBadge}
                </span>
                {product.brand && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{product.brand}</span>
                  </>
                )}
              </div>
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                {product.name[language]}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {product.description[language] || product.subtitle[language]}
              </p>
            </div>

            {/* Pricing & EU VAT Transparency */}
            <div className="py-4 border-y border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex items-baseline gap-3 flex-wrap">
                <span className="text-3xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                  {formatPrice(unitTtcEur, currency, language)}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  TTC ({language === 'de' ? 'MwSt.' : 'TVA'} {vatPct}%)
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {formatPrice(unitHtEur, currency, language)} HT ·{' '}
                {isInStock
                  ? `${product.stockCount} en stock`
                  : 'Sur réservation'}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5 pt-0.5">
                <Truck className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                <span>{product.deliveryWindow[language]}</span>
              </p>
            </div>

            {/* Color Options */}
            {product.colorOptions.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {language === 'de'
                    ? 'Ausführung / Farbe'
                    : language === 'en'
                    ? 'Finish / Color'
                    : 'Finition / Coloris'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.colorOptions.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedColorId(c.id)}
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        selectedColorId === c.id
                          ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#0F172A] dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border border-black/15"
                        style={{ backgroundColor: c.colorHex }}
                      />
                      <span>{c.label[language]}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Battery Options */}
            {product.batteryOptions.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {language === 'de'
                    ? 'Akku-Konfiguration'
                    : language === 'en'
                    ? 'Battery Configuration'
                    : 'Configuration batterie'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.batteryOptions.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBatteryId(b.id)}
                      className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        selectedBatteryId === b.id
                          ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#0F172A] dark:text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span>{b.label[language]}</span>
                      {b.priceDeltaEur > 0 && (
                        <span className="ml-1.5 font-mono text-[11px] text-[#2563EB]">
                          +{formatPrice(b.priceDeltaEur, currency, language)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Reservation & BOM note */}
            <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3 space-y-1">
              <div className="flex items-center gap-1.5 font-medium text-[#0F172A] dark:text-white">
                <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                <span>{v2ProductCopy.bomLabel}</span>
              </div>
              <div>{v2ProductCopy.reservationCardNote}</div>
              <div>{v2ProductCopy.reservationSepaNote}</div>
            </div>

            {/* Primary Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  onAddToCart(
                    product,
                    activeColor?.id ?? '',
                    activeBattery?.id ?? '',
                    1
                  )
                }
                className="w-full py-3 text-sm font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-blue-700 rounded-md transition-colors cursor-pointer"
              >
                {language === 'de'
                  ? 'In den Warenkorb'
                  : language === 'en'
                  ? 'Add to bag'
                  : 'Ajouter au panier'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onBuyNow(
                    product,
                    activeColor?.id ?? '',
                    activeBattery?.id ?? '',
                    1
                  )
                }
                className="w-full py-3 text-sm font-semibold text-[#0F172A] dark:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md transition-colors cursor-pointer"
              >
                {language === 'de'
                  ? 'Sofort kaufen'
                  : language === 'en'
                  ? 'Buy now'
                  : 'Acheter maintenant'}
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                void downloadProductSpecSheetPdf(product, settings, language)
              }
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
            >
              <FileDown className="w-4 h-4 text-[#10B981]" />
              <span>
                {language === 'de'
                  ? 'Technisches Datenblatt (PDF)'
                  : language === 'en'
                  ? 'Download Spec Sheet (PDF)'
                  : 'Télécharger la fiche technique (PDF)'}
              </span>
            </button>

            {/* Key Technical Specs Grid */}
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-2 text-xs">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {language === 'de' ? 'Reichweite' : language === 'en' ? 'Range' : 'Autonomie'}
                </dt>
                <dd className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">
                  {product.highlights.range[language] || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {language === 'de' ? 'Leistung' : language === 'en' ? 'Power' : 'Puissance'}
                </dt>
                <dd className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">
                  {product.highlights.power[language] || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {language === 'de' ? 'V-max' : language === 'en' ? 'Top speed' : 'Vitesse max'}
                </dt>
                <dd className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">
                  {product.highlights.maxSpeed[language] || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {language === 'de' ? 'Gewicht' : language === 'en' ? 'Weight' : 'Poids'}
                </dt>
                <dd className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">
                  {product.highlights.weight[language] || `${product.weightKg} kg`}
                </dd>
              </div>
              {product.highlights.chargingTime && (
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">
                    {language === 'de' ? 'Ladezeit' : language === 'en' ? 'Charge time' : 'Recharge'}
                  </dt>
                  <dd className="font-mono font-semibold text-[#0F172A] dark:text-white tabular-nums">
                    {product.highlights.chargingTime[language]}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {language === 'de' ? 'Garantie' : language === 'en' ? 'Warranty' : 'Garantie'}
                </dt>
                <dd className="font-mono font-semibold text-[#0F172A] dark:text-white">
                  {product.warranty[language]}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Bottom Sections: Compatible Accessories & Reviews */}
        <div className="border-t border-slate-200 dark:border-slate-800 p-6 md:p-8 space-y-10">
          {product.category !== 'accessories' &&
            compatibleAccessories.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-[#0F172A] dark:text-white">
                  {v2ProductCopy.compatibleAccessories}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {compatibleAccessories.map((acc) => (
                    <div
                      key={acc.id}
                      className="flex items-center justify-between gap-3 p-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectProduct(acc)}
                        className="min-w-0 text-left cursor-pointer"
                      >
                        <p className="text-sm font-medium text-[#0F172A] dark:text-white truncate hover:text-[#2563EB]">
                          {acc.name[language]}
                        </p>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatPrice(acc.priceEur, currency, language)} ·{' '}
                          {acc.sku}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onAddToCart(
                            acc,
                            acc.colorOptions[0]?.id ?? '',
                            acc.batteryOptions[0]?.id ?? '',
                            1
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F172A] dark:bg-[#2563EB] rounded-md shrink-0 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4">
              <h3 className="text-lg font-semibold text-[#0F172A] dark:text-white">
                {language === 'de'
                  ? 'Kundenbewertungen'
                  : language === 'en'
                  ? 'Customer reviews'
                  : 'Avis clients vérifiés'}
              </h3>
              {product.reviews.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {language === 'de'
                    ? 'Noch keine Bewertungen.'
                    : language === 'en'
                    ? 'No reviews yet for this model.'
                    : 'Aucun avis pour ce modèle pour le moment.'}
                </p>
              ) : (
                <div className="space-y-4">
                  {product.reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="pb-4 border-b border-slate-100 dark:border-slate-800 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-medium text-[#0F172A] dark:text-white">
                          {rev.author} · {rev.location}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-amber-600 dark:text-amber-400">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          {rev.rating}/5
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        {rev.comment[language]}
                      </p>
                      {rev.verified && (
                        <p className="inline-flex items-center gap-1 text-[11px] text-[#10B981]">
                          <Check className="w-3 h-3" />{' '}
                          {language === 'de'
                            ? 'Verifizierter Kauf'
                            : language === 'en'
                            ? 'Verified purchase'
                            : 'Achat vérifié'}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <form
              onSubmit={handleReviewSubmit}
              className="lg:col-span-5 space-y-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5"
            >
              <h4 className="text-sm font-semibold text-[#0F172A] dark:text-white">
                {language === 'de'
                  ? 'Bewertung schreiben'
                  : language === 'en'
                  ? 'Write a review'
                  : 'Laisser un avis'}
              </h4>
              <input
                type="text"
                required
                value={reviewAuthor}
                onChange={(e) => setReviewAuthor(e.target.value)}
                placeholder={
                  language === 'de'
                    ? 'Ihr Name'
                    : language === 'en'
                    ? 'Your name'
                    : 'Votre nom'
                }
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={reviewCity}
                  onChange={(e) => setReviewCity(e.target.value)}
                  placeholder={language === 'de' ? 'Stadt' : 'Ville'}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
                />
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
                >
                  <option value={5}>5 / 5</option>
                  <option value={4}>4 / 5</option>
                  <option value={3}>3 / 5</option>
                </select>
              </div>
              <input
                type="text"
                value={reviewHeadline}
                onChange={(e) => setReviewHeadline(e.target.value)}
                placeholder={
                  language === 'de' ? 'Titel' : language === 'en' ? 'Headline' : 'Titre'
                }
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
              />
              <textarea
                required
                rows={3}
                value={reviewBody}
                onChange={(e) => setReviewBody(e.target.value)}
                placeholder={
                  language === 'de'
                    ? 'Erfahrung mit Reichweite, Laden, Lieferung…'
                    : language === 'en'
                    ? 'Share feedback on range, charging, delivery…'
                    : 'Partagez votre retour sur l’autonomie, la recharge…'
                }
                className="w-full px-3 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-md text-[#0F172A] dark:text-white"
              />
              <button
                type="submit"
                className="w-full py-2 text-xs font-semibold text-white bg-[#0F172A] dark:bg-[#2563EB] rounded-md cursor-pointer"
              >
                {language === 'de'
                  ? 'Absenden'
                  : language === 'en'
                  ? 'Submit review'
                  : 'Publier l’avis'}
              </button>
              {reviewSaved && (
                <p className="text-xs text-[#10B981]">
                  {language === 'de'
                    ? 'Vielen Dank für Ihre Bewertung.'
                    : language === 'en'
                    ? 'Thank you for your review.'
                    : 'Merci, votre avis a été publié.'}
                </p>
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
