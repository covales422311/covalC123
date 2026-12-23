import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileDown,
  Heart,
  HelpCircle,
  MessageCircle,
  RotateCcw,
  ShieldCheck,
  Star,
  Truck,
  Wrench,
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
import { getHomologationLegalNotice } from '../data/taxonomy';
import { formatPrice } from '../utils/currency';
import { downloadProductSpecSheetPdf } from '../utils/invoicePdf';
import { injectProductJsonLd } from '../utils/seoJsonLd';
import { trackContact, trackEcommerceEvent } from '../services/consentService';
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
  isFavorite?: boolean;
  onToggleFavorite?: (productId: string) => void;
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
  isFavorite = false,
  onToggleFavorite,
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
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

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

  const galleryCount = product?.gallery?.length
    ? product.gallery.length
    : product
    ? 1
    : 0;

  useEffect(() => {
    if (!productId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (galleryCount > 1) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setActivePhotoIndex((idx) => (idx - 1 + galleryCount) % galleryCount);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setActivePhotoIndex((idx) => (idx + 1) % galleryCount);
        }
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [productId, onClose, galleryCount]);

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
  const homNotice = getHomologationLegalNotice(product, language);
  const whatsappClean = (settings.legal.whatsappNumber || '').replace(/[^\d]/g, '');
  const whatsappUrl = whatsappClean
    ? `https://wa.me/${whatsappClean}?text=${encodeURIComponent(
        language === 'de'
          ? `Hallo, ich habe eine Frage zu ${product.name.de} (${product.sku}).`
          : language === 'en'
          ? `Hello, I have a question about ${product.name.en} (${product.sku}).`
          : `Bonjour, j'ai une question concernant ${product.name.fr} (Réf. ${product.sku}).`
      )}`
    : '';
  const faqItems =
    language === 'de'
      ? [
          {
            q: 'Ist dieses Modell in Frankreich und Deutschland straßenzugelassen?',
            a: `${homNotice.text}${homNotice.warning ? ` ${homNotice.warning}` : ''}`,
          },
          {
            q: 'Wie erfolgt die Lieferung und Sendungsverfolgung?',
            a: `Voraussichtliche Lieferzeit: ${product.deliveryWindow.de}. Sendungsnummer per E-Mail nach Versand. Größere Fahrzeuge werden per Spedition mit Terminabsprache geliefert.`,
          },
          {
            q: 'Welche Garantie und Rückgabebedingungen gelten?',
            a: `Garantie: ${product.warranty.de}. Gesetzliches Widerrufsrecht von 14 Kalendertagen ab Erhalt.`,
          },
          {
            q: 'Sind Ersatzteile und Akkus kompatibel verfügbar?',
            a: `Original- oder kompatible Ersatzteile und Ladegeräte erhalten Sie über unser Team (${settings.legal.email}). Geben Sie die Referenz ${product.sku} an.`,
          },
        ]
      : language === 'en'
      ? [
          {
            q: 'Is this model road-legal in France and Germany?',
            a: `${homNotice.text}${homNotice.warning ? ` ${homNotice.warning}` : ''}`,
          },
          {
            q: 'How are delivery and tracking handled?',
            a: `Estimated window: ${product.deliveryWindow.en}. Carrier tracking is emailed on dispatch. Bulky vehicles ship via scheduled freight delivery.`,
          },
          {
            q: 'What warranty and return policy apply?',
            a: `Warranty: ${product.warranty.en}. Statutory 14-day withdrawal right applies from receipt.`,
          },
          {
            q: 'Are spare parts and compatible batteries available?',
            a: `Contact our support team (${settings.legal.email}) with reference ${product.sku} to verify spare parts, chargers, and battery compatibility.`,
          },
        ]
      : [
          {
            q: 'Ce modèle est-il homologué pour la route en France et en Allemagne ?',
            a: `${homNotice.text}${homNotice.warning ? ` ${homNotice.warning}` : ''}`,
          },
          {
            q: 'Comment se déroule la livraison et le suivi ?',
            a: `Délai indicatif : ${product.deliveryWindow.fr}. Le suivi transporteur est transmis par e-mail dès l’expédition ; les véhicules volumineux sont livrés sur rendez-vous.`,
          },
          {
            q: 'Quelles sont la garantie et les conditions de retour ?',
            a: `Garantie : ${product.warranty.fr}. Droit légal de rétractation de 14 jours calendaires à réception de votre commande.`,
          },
          {
            q: 'Les pièces détachées et batteries compatibles sont-elles disponibles ?',
            a: `Notre équipe (${settings.legal.email}) vous confirme la compatibilité des batteries, chargeurs et pièces détachées pour la référence ${product.sku}.`,
          },
        ];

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
        className="relative w-full max-w-4xl max-h-[86vh] overflow-y-auto bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 z-20 p-1.5 rounded-full bg-white/95 dark:bg-slate-800/95 text-[#0F172A] dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 shadow-sm transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top Editorial 2-Column Layout (Compact viewport height) */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-6 bg-slate-100 dark:bg-slate-900 flex flex-col justify-center">
            <div className="relative h-[230px] sm:h-[290px] lg:h-[340px] w-full overflow-hidden group">
              <ProductVisual
                imageUrl={activePhoto}
                alt={product.name[language]}
                category={product.category}
                sku={product.sku}
              />

              {gallery.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActivePhotoIndex(
                        (idx) => (idx - 1 + gallery.length) % gallery.length
                      )
                    }
                    aria-label={
                      language === 'de'
                        ? 'Vorheriges Bild'
                        : language === 'en'
                        ? 'Previous image'
                        : 'Image précédente'
                    }
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 dark:bg-slate-900/85 hover:bg-white dark:hover:bg-slate-800 text-[#0F172A] dark:text-white border border-slate-200/80 dark:border-slate-700 shadow-md flex items-center justify-center transition-all cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActivePhotoIndex((idx) => (idx + 1) % gallery.length)
                    }
                    aria-label={
                      language === 'de'
                        ? 'Nächstes Bild'
                        : language === 'en'
                        ? 'Next image'
                        : 'Image suivante'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 dark:bg-slate-900/85 hover:bg-white dark:hover:bg-slate-800 text-[#0F172A] dark:text-white border border-slate-200/80 dark:border-slate-700 shadow-md flex items-center justify-center transition-all cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[11px] font-mono tabular-nums pointer-events-none">
                    {activePhotoIndex + 1} / {gallery.length}
                  </span>
                </>
              )}
            </div>
            {gallery.length > 1 && (
              <div className="flex items-center gap-1.5 p-2 overflow-x-auto bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800">
                {gallery.map((url, idx) => (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`w-14 h-10 rounded-md overflow-hidden border shrink-0 cursor-pointer transition-all ${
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

          <div className="lg:col-span-6 p-4 sm:p-5 space-y-3.5">
            <div className="space-y-1.5 pr-8">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className="font-mono">{product.sku}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-200">
                  {homBadge}
                </span>
                {product.brand && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{product.brand}</span>
                  </>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white leading-snug">
                {product.name[language]}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                {product.description[language] || product.subtitle[language]}
              </p>
            </div>

            {/* Pricing & EU VAT Transparency */}
            <div className="py-2.5 border-y border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <span className="text-2xl font-bold font-mono tabular-nums text-[#0F172A] dark:text-white">
                  {formatPrice(unitTtcEur, currency, language)}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  TTC ({language === 'de' ? 'MwSt.' : 'TVA'} {vatPct}%)
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  · {formatPrice(unitHtEur, currency, language)} HT ·{' '}
                  {isInStock
                    ? `${product.stockCount} en stock`
                    : 'Sur réservation'}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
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

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void downloadProductSpecSheetPdf(product, settings, language)
                }
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 text-xs font-medium text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md cursor-pointer"
              >
                <FileDown className="w-4 h-4 text-[#10B981] shrink-0" />
                <span>
                  {language === 'de'
                    ? 'Datenblatt (PDF)'
                    : language === 'en'
                    ? 'Spec Sheet (PDF)'
                    : 'Fiche technique (PDF)'}
                </span>
              </button>

              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(product.id)}
                  aria-label={isFavorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
                  className={`inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium border rounded-md transition-colors cursor-pointer ${
                    isFavorite
                      ? 'border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
                  <span>
                    {isFavorite
                      ? language === 'de'
                        ? 'Gespeichert'
                        : language === 'en'
                        ? 'Saved'
                        : 'Favori'
                      : language === 'de'
                      ? 'Merken'
                      : language === 'en'
                      ? 'Save'
                      : 'Favoris'}
                  </span>
                </button>
              )}
            </div>

            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackContact('whatsapp')}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-xs font-semibold text-[#065F46] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 rounded-md transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#059669] shrink-0" />
                <span>
                  {language === 'de'
                    ? 'Frage zu diesem Modell per WhatsApp'
                    : language === 'en'
                    ? 'Ask a question on WhatsApp'
                    : 'Poser une question sur WhatsApp'}
                </span>
              </a>
            )}

            {/* Homologation Notice & >25 km/h Warning */}
            <div
              className={`rounded-md border p-3 text-xs space-y-1 ${
                homNotice.warning
                  ? 'border-amber-300 bg-amber-50 text-amber-950 dark:bg-amber-950/35 dark:border-amber-800 dark:text-amber-100'
                  : 'border-slate-200 bg-slate-50 text-slate-700 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-300'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {homNotice.warning ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0" />
                )}
                <span>{homNotice.badge}</span>
              </div>
              <p className="leading-relaxed">{homNotice.text}</p>
              {homNotice.warning && (
                <p className="font-semibold leading-relaxed pt-0.5">
                  {homNotice.warning}
                </p>
              )}
            </div>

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

        {/* 4-Column Reassurance Strip directly under the Buy Box */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 px-6 md:px-8 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
            <div className="text-xs leading-snug">
              <div className="font-semibold text-[#0F172A] dark:text-white">
                {homNotice.badge}
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                {language === 'de'
                  ? 'EU-Konformität / Norm'
                  : language === 'en'
                  ? 'CE / EU Compliance'
                  : 'Conformité CE / norme'}
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Check className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
            <div className="text-xs leading-snug">
              <div className="font-semibold text-[#0F172A] dark:text-white">
                {language === 'de'
                  ? '2 Jahre Garantie'
                  : language === 'en'
                  ? '2-Year Warranty'
                  : 'Garantie 2 ans'}
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                {language === 'de'
                  ? 'Gesetzlich & Kundendienst'
                  : language === 'en'
                  ? 'Statutory & support'
                  : 'Légale & suivi SAV'}
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Wrench className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
            <div className="text-xs leading-snug">
              <div className="font-semibold text-[#0F172A] dark:text-white">
                {language === 'de'
                  ? 'Ersatzteile verfügbar'
                  : language === 'en'
                  ? 'Spare parts available'
                  : 'Pièces détachées'}
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                {language === 'de'
                  ? 'Akkus, Ladegeräte & Teile'
                  : language === 'en'
                  ? 'Batteries, chargers & parts'
                  : 'Batteries, chargeurs & SAV'}
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <RotateCcw className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
            <div className="text-xs leading-snug">
              <div className="font-semibold text-[#0F172A] dark:text-white">
                {language === 'de'
                  ? '14 Tage Widerruf'
                  : language === 'en'
                  ? '14-Day Withdrawal'
                  : 'Rétractation 14 jours'}
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                {language === 'de'
                  ? 'Gesetzliches Rückgaberecht'
                  : language === 'en'
                  ? 'EU statutory right'
                  : 'Droit légal UE'}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Sections: Compatible Accessories, FAQ & Reviews */}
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

          {/* Integrated 4-Question Product FAQ Accordion */}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-[#0F172A] dark:text-white flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-[#059669] shrink-0" />
              <span>
                {language === 'de'
                  ? 'Häufige Fragen zu diesem Modell'
                  : language === 'en'
                  ? 'Frequently Asked Questions'
                  : 'Questions fréquentes sur ce modèle'}
              </span>
            </h3>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="bg-white dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/70 cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-3.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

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
