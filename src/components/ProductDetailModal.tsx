import { useState, useEffect, useRef, FormEvent, MouseEvent } from 'react';
import {
  X,
  ShieldCheck,
  Truck,
  CheckCircle2,
  Wrench,
  ShoppingBag,
  Star,
  BadgeCheck,
  Clock,
  Images,
  Leaf,
  ZoomIn,
  ZoomOut,
  Lock,
  FileDown,
  Film,
  MessageCircle,
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  RotateCcw,
} from 'lucide-react';
import type {
  Currency,
  CustomerReview,
  Language,
  Product,
  StoreSettings,
} from '../types/store';
import type { TranslationDictionary } from '../i18n/translations';
import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import { getHomologationLegalNotice } from '../data/taxonomy';
import { formatPrice } from '../utils/currency';
import { estimateProductMaxBonusEur } from '../utils/ecoBonus';
import { downloadProductSpecSheetPdf } from '../utils/invoicePdf';
import { computeDiscountBadgePercent } from '../utils/seasonalCampaigns';
import { parseSafeVideoSource } from '../utils/videoUrl';
import { parseSpecsJsonSafe } from '../utils/csvCatalogImport';
import { ProductImage } from './ProductImage';
import { StarRating } from './StarRating';
import { injectProductJsonLd } from '../utils/seoJsonLd';
import { trackContact, trackEcommerceEvent } from '../services/consentService';
import { V2_TRANSLATIONS } from '../i18n/v2Translations';

function resolveLocalizedValue(
  raw: unknown,
  language: Language,
  fallback = ''
): string {
  if (typeof raw === 'string') return raw.trim() || fallback;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const v = obj[language] ?? obj.fr ?? obj.en ?? obj.de;
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return fallback;
}

interface ProductDetailModalProps {
  product: Product | null;
  initialColorId?: string;
  initialBatteryId?: string;
  language: Language;
  currency: Currency;
  companyName?: string;
  settings?: StoreSettings;
  allProducts?: Product[];
  onSelectProduct?: (product: Product) => void;
  t: TranslationDictionary;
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

export function ProductDetailModal({
  product,
  initialColorId,
  initialBatteryId,
  language,
  currency,
  companyName = 'FREIHEITSSPORT / LIBERTY SPORT',
  settings = DEFAULT_STORE_SETTINGS,
  allProducts = [],
  onSelectProduct,
  t,
  onClose,
  onAddToCart,
  onBuyNow,
  onAddReview,
}: ProductDetailModalProps) {
  const [selectedColorId, setSelectedColorId] = useState<string>('');
  const [selectedBatteryId, setSelectedBatteryId] = useState<string>('');
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [showVideoMode, setShowVideoMode] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({
    x: 50,
    y: 50,
  });
  const [quantity, setQuantity] = useState<number>(1);
  const [reviewName, setReviewName] = useState('');
  const [reviewCity, setReviewCity] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewHeadline, setReviewHeadline] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [reviewSaved, setReviewSaved] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const productId = product?.id ?? null;

  useEffect(() => {
    if (product) {
      setSelectedColorId(initialColorId || product.colorOptions[0]?.id || '');
      setSelectedBatteryId(
        initialBatteryId || product.batteryOptions[0]?.id || ''
      );
      setActivePhotoIndex(0);
      setShowVideoMode(false);
      setIsZoomed(false);
      setQuantity(1);
      setReviewSaved(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, initialColorId, initialBatteryId]);

  const galleryCount = product?.gallery?.length
    ? product.gallery.length
    : product
    ? 1
    : 0;

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (galleryCount > 1) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setShowVideoMode(false);
          setIsZoomed(false);
          setActivePhotoIndex((idx) => (idx - 1 + galleryCount) % galleryCount);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setShowVideoMode(false);
          setIsZoomed(false);
          setActivePhotoIndex((idx) => (idx + 1) % galleryCount);
        }
      }
    }
    if (productId) {
      document.addEventListener('keydown', handleKey);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [productId, galleryCount]);

  useEffect(() => {
    injectProductJsonLd({
      product,
      colorId: selectedColorId,
      batteryId: selectedBatteryId,
      language,
      settings,
    });
    return () => {
      injectProductJsonLd({
        product: null,
        language,
        settings,
      });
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

  const galleryPhotos =
    product.gallery && product.gallery.length > 0
      ? product.gallery
      : [product.image];
  const activePhotoSrc = galleryPhotos[activePhotoIndex] || product.image;
  const parsedProductVideo = parseSafeVideoSource(product.videoUrl);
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
            a: `Voraussichtliche Lieferzeit: ${product.deliveryWindow.de}. Sendungsnummer per E-Mail nach Versand.`,
          },
          {
            q: 'Welche Garantie und Rückgabebedingungen gelten?',
            a: `Garantie: ${product.warranty.de}. Gesetzliches Widerrufsrecht von 14 Kalendertagen ab Erhalt.`,
          },
          {
            q: 'Sind Ersatzteile und Akkus kompatibel verfügbar?',
            a: `Kontaktieren Sie unser Team (${settings.legal.email}) mit Referenz ${product.sku}.`,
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
            a: `Estimated window: ${product.deliveryWindow.en}. Carrier tracking is emailed on dispatch.`,
          },
          {
            q: 'What warranty and return policy apply?',
            a: `Warranty: ${product.warranty.en}. Statutory 14-day withdrawal right applies from receipt.`,
          },
          {
            q: 'Are spare parts and compatible batteries available?',
            a: `Contact our support team (${settings.legal.email}) with reference ${product.sku}.`,
          },
        ]
      : [
          {
            q: 'Ce modèle est-il homologué pour la route en France et en Allemagne ?',
            a: `${homNotice.text}${homNotice.warning ? ` ${homNotice.warning}` : ''}`,
          },
          {
            q: 'Comment se déroule la livraison et le suivi ?',
            a: `Délai indicatif : ${product.deliveryWindow.fr}. Le suivi transporteur est transmis par e-mail dès l’expédition.`,
          },
          {
            q: 'Quelles sont la garantie et les conditions de retour ?',
            a: `Garantie : ${product.warranty.fr}. Droit légal de rétractation de 14 jours calendaires à réception.`,
          },
          {
            q: 'Les pièces détachées et batteries compatibles sont-elles disponibles ?',
            a: `Contactez notre équipe (${settings.legal.email}) avec la référence ${product.sku}.`,
          },
        ];

  const activeColor =
    product.colorOptions.find((c) => c.id === selectedColorId) ??
    product.colorOptions[0];
  const activeBattery =
    product.batteryOptions.find((b) => b.id === selectedBatteryId) ??
    product.batteryOptions[0];

  const isInStock =
    product.inStock &&
    product.stockCount > 0 &&
    (activeColor?.inStock ?? true) &&
    (activeBattery?.inStock ?? true);

  const deltaEur =
    (activeColor?.priceDeltaEur ?? 0) + (activeBattery?.priceDeltaEur ?? 0);
  const unitPriceEur = product.priceEur + deltaEur;
  const originalUnitPriceEur =
    typeof product.originalPriceEur === 'number' &&
    product.originalPriceEur > product.priceEur
      ? product.originalPriceEur + deltaEur
      : undefined;
  const discountPct = computeDiscountBadgePercent(
    unitPriceEur,
    originalUnitPriceEur
  );
  const defaultVatPct = product.vatRatePercent ?? (language === 'de' ? 19 : 20);
  const unitPriceHtEur =
    typeof product.priceHtEur === 'number' &&
    product.priceHtEur > 0 &&
    (activeColor?.priceDeltaEur ?? 0) === 0 &&
    (activeBattery?.priceDeltaEur ?? 0) === 0
      ? product.priceHtEur
      : unitPriceEur / (1 + defaultVatPct / 100);
  const installmentEur = Math.round(unitPriceEur / 3);
  const maxEcoBonusEur = estimateProductMaxBonusEur(product);
  const netAfterBonusEur = Math.max(0, unitPriceEur - maxEcoBonusEur);

  const displayedRange =
    activeBattery?.rangeOverride?.[language] ??
    resolveLocalizedValue(product.highlights?.range, language, '—');

  const descriptionText = resolveLocalizedValue(
    product.description,
    language,
    resolveLocalizedValue(product.subtitle, language, '')
  );

  const rawParsedSpecs = parseSpecsJsonSafe(product.specs);
  const displaySpecs =
    rawParsedSpecs.length > 0
      ? rawParsedSpecs
      : [
          ...(product.brand
            ? [
                {
                  label: { fr: 'Marque', de: 'Marke', en: 'Brand' },
                  value: { fr: product.brand, de: product.brand, en: product.brand },
                },
              ]
            : []),
          {
            label: {
              fr: 'Catégorie / Homologation',
              de: 'Kategorie / Zulassung',
              en: 'Category / Homologation',
            },
            value: {
              fr: resolveLocalizedValue(product.homologation, 'fr', 'CE Certifié'),
              de: resolveLocalizedValue(product.homologation, 'de', 'CE Zertifiziert'),
              en: resolveLocalizedValue(product.homologation, 'en', 'CE Certified'),
            },
          },
          {
            label: { fr: 'Autonomie', de: 'Reichweite', en: 'Range' },
            value: {
              fr: resolveLocalizedValue(product.highlights?.range, 'fr', '—'),
              de: resolveLocalizedValue(product.highlights?.range, 'de', '—'),
              en: resolveLocalizedValue(product.highlights?.range, 'en', '—'),
            },
          },
          {
            label: {
              fr: 'Puissance moteur',
              de: 'Motorleistung',
              en: 'Motor Power',
            },
            value: {
              fr: resolveLocalizedValue(product.highlights?.power, 'fr', '—'),
              de: resolveLocalizedValue(product.highlights?.power, 'de', '—'),
              en: resolveLocalizedValue(product.highlights?.power, 'en', '—'),
            },
          },
          ...(product.highlights?.chargingTime
            ? [
                {
                  label: {
                    fr: 'Temps de recharge',
                    de: 'Ladezeit',
                    en: 'Charging time',
                  },
                  value: {
                    fr: resolveLocalizedValue(product.highlights.chargingTime, 'fr', '—'),
                    de: resolveLocalizedValue(product.highlights.chargingTime, 'de', '—'),
                    en: resolveLocalizedValue(product.highlights.chargingTime, 'en', '—'),
                  },
                },
              ]
            : []),
          {
            label: {
              fr: 'Vitesse maximale',
              de: 'Höchstgeschwindigkeit',
              en: 'Max Speed',
            },
            value: {
              fr: resolveLocalizedValue(product.highlights?.maxSpeed, 'fr', '—'),
              de: resolveLocalizedValue(product.highlights?.maxSpeed, 'de', '—'),
              en: resolveLocalizedValue(product.highlights?.maxSpeed, 'en', '—'),
            },
          },
          ...(product.dimensions
            ? [
                {
                  label: { fr: 'Dimensions', de: 'Abmessungen', en: 'Dimensions' },
                  value: {
                    fr: product.dimensions,
                    de: product.dimensions,
                    en: product.dimensions,
                  },
                },
              ]
            : []),
          {
            label: { fr: 'Poids', de: 'Gewicht', en: 'Weight' },
            value: {
              fr: `${product.weightKg} kg`,
              de: `${product.weightKg} kg`,
              en: `${product.weightKg} kg`,
            },
          },
        ];

  const handleGalleryMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!isZoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomOrigin({ x, y });
  };

  const ratingCounts = [5, 4, 3, 2, 1].map((stars) => {
    const matching = product.reviews.filter((r) => r.rating === stars).length;
    const baseTotal = Math.max(product.reviews.length, 1);
    const pct = Math.round((matching / baseTotal) * 100);
    return { stars, pct, matching };
  });

  const handleSubmitReview = (e: FormEvent) => {
    e.preventDefault();
    if (!reviewName.trim() || !reviewHeadline.trim() || !reviewBody.trim()) {
      return;
    }
    const newReview: CustomerReview = {
      id: `rev-${Date.now()}`,
      author: reviewName.trim(),
      location: reviewCity.trim() || 'France',
      rating: reviewRating,
      date: new Date().toISOString().slice(0, 10),
      verified: true,
      title: {
        fr: reviewHeadline.trim(),
        de: reviewHeadline.trim(),
        en: reviewHeadline.trim(),
      },
      comment: {
        fr: reviewBody.trim(),
        de: reviewBody.trim(),
        en: reviewBody.trim(),
      },
    };
    onAddReview(product.id, newReview);
    setReviewName('');
    setReviewCity('');
    setReviewHeadline('');
    setReviewBody('');
    setReviewRating(5);
    setReviewSaved(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 lg:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-5xl max-h-[86vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Top Bar */}
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500 min-w-0 truncate">
            <span className="font-semibold text-[#1E293B] truncate">
              {companyName}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono shrink-0">
              {t.pdp.sku} {product.sku}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.pdp.close}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-700 hover:text-[#1E293B] hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
          >
            <span>{t.pdp.close}</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3.5 sm:p-5 space-y-6">
          {/* Compact 3-Column Layout: Left Gallery + Arrows + Zoom | Center Title & Specs | Right Buy Box */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT COLUMN: Image Gallery with Directional Arrows, Interactive Zoom + Product Video */}
            <div className="lg:col-span-5 min-w-0 space-y-2.5 lg:sticky lg:top-14">
              {showVideoMode && parsedProductVideo ? (
                <div className="relative aspect-[16/10] max-h-[300px] sm:max-h-[330px] w-full rounded-xl overflow-hidden border border-slate-200 bg-black">
                  {parsedProductVideo.kind === 'youtube' ? (
                    <iframe
                      src={parsedProductVideo.src}
                      title={`${product.name[language]} Video`}
                      allow="autoplay; encrypted-media; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  ) : (
                    <video
                      src={parsedProductVideo.src}
                      controls
                      autoPlay
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              ) : (
                <div
                  onClick={() => setIsZoomed((z) => !z)}
                  onMouseMove={handleGalleryMouseMove}
                  onMouseLeave={() => setIsZoomed(false)}
                  className={`relative aspect-[16/10] max-h-[300px] sm:max-h-[330px] w-full rounded-xl overflow-hidden border border-slate-200 bg-[#F3F4F6] select-none ${
                    isZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
                  }`}
                >
                  <div
                    className="w-full h-full transition-transform duration-150 ease-out"
                    style={{
                      transform: isZoomed ? 'scale(2)' : 'scale(1)',
                      transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                    }}
                  >
                    <ProductImage
                      src={activePhotoSrc}
                      alt={product.name[language]}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Directional Arrows to cycle gallery photos */}
                  {galleryPhotos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsZoomed(false);
                          setActivePhotoIndex(
                            (idx) =>
                              (idx - 1 + galleryPhotos.length) %
                              galleryPhotos.length
                          );
                        }}
                        aria-label={
                          language === 'de'
                            ? 'Vorheriges Bild'
                            : language === 'en'
                            ? 'Previous image'
                            : 'Image précédente'
                        }
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/92 hover:bg-white text-slate-900 border border-slate-200 shadow-md flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsZoomed(false);
                          setActivePhotoIndex(
                            (idx) => (idx + 1) % galleryPhotos.length
                          );
                        }}
                        aria-label={
                          language === 'de'
                            ? 'Nächstes Bild'
                            : language === 'en'
                            ? 'Next image'
                            : 'Image suivante'
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/92 hover:bg-white text-slate-900 border border-slate-200 shadow-md flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}

                  {/* Promo Discount Badge */}
                  {discountPct > 0 && (
                    <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded bg-red-600 text-white text-xs font-bold tabular-nums shadow-sm pointer-events-none">
                      -{discountPct}%
                    </span>
                  )}

                  {/* Zoom Toggle & Counter */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsZoomed((z) => !z);
                    }}
                    className="absolute top-2.5 right-2.5 z-10 px-2 py-1 rounded-lg bg-slate-900/75 hover:bg-slate-900 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    {isZoomed ? (
                      <>
                        <ZoomOut className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{t.pdp.zoomActive}</span>
                      </>
                    ) : (
                      <>
                        <ZoomIn className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{t.pdp.zoomEnable}</span>
                      </>
                    )}
                  </button>

                  <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[11px] font-mono inline-flex items-center gap-1.5 pointer-events-none">
                    <Images className="w-3.5 h-3.5 text-[#10B981]" />
                    <span>
                      {activePhotoIndex + 1} / {galleryPhotos.length}
                    </span>
                  </div>
                </div>
              )}

              {/* Clickable Thumbnails + Video Switch */}
              {(galleryPhotos.length > 1 || parsedProductVideo) && (
                <div className="grid grid-cols-4 gap-2">
                  {galleryPhotos.map((src, idx) => {
                    const active = !showVideoMode && idx === activePhotoIndex;
                    return (
                      <button
                        key={`${src}-${idx}`}
                        type="button"
                        onClick={() => {
                          setShowVideoMode(false);
                          setActivePhotoIndex(idx);
                          setIsZoomed(false);
                        }}
                        className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-all cursor-pointer bg-[#F3F4F6] ${
                          active
                            ? 'border-[#059669] ring-2 ring-[#10B981]/30'
                            : 'border-slate-200 hover:border-slate-300 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <ProductImage
                          src={src}
                          alt={`${product.name[language]} (${idx + 1})`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                  {parsedProductVideo && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowVideoMode(true);
                        setIsZoomed(false);
                      }}
                      className={`aspect-[4/3] rounded-lg border-2 flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-all cursor-pointer ${
                        showVideoMode
                          ? 'border-[#059669] bg-emerald-50 text-[#065F46]'
                          : 'border-slate-200 bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      <Film className="w-4 h-4 text-[#10B981]" />
                      <span>Vidéo</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* CENTER COLUMN: Title, Calculated Eco-Bonus Badge, Variants & Key Tech Specs */}
            <div className="lg:col-span-4 min-w-0 space-y-5">
              <div>
                <h2
                  id="pdp-title"
                  className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E293B] leading-tight"
                >
                  {product.name[language]}
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1.5">
                  {product.subtitle[language]}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                  {product.reviewCount > 0 && (
                    <StarRating
                      rating={product.rating}
                      reviewCount={product.reviewCount}
                      reviewsLabel={t.pdp.verifiedReviews}
                      size="md"
                    />
                  )}
                  {product.brand && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                      {product.brand}
                    </span>
                  )}
                  {product.ean && (
                    <span className="text-[11px] font-mono text-slate-500">
                      EAN {product.ean}
                    </span>
                  )}
                  {product.isDropship && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                      Expédition directe Europe
                    </span>
                  )}
                </div>
              </div>

              {/* Calculated State Ecological Bonus Card */}
              {maxEcoBonusEur > 0 && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/75 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#065F46]">
                      <Leaf className="w-4 h-4 text-[#059669] shrink-0" />
                      <span>{t.pdp.ecoBonusBadgeTitle}</span>
                    </span>
                    <span className="text-sm font-bold font-mono text-[#059669] tabular-nums">
                      -{formatPrice(maxEcoBonusEur, currency, language)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-700">
                    <span>{t.pdp.ecoNetEstimatedLabel}</span>
                    <span className="font-mono font-bold text-[#1E293B] tabular-nums">
                      {formatPrice(netAfterBonusEur, currency, language)}{' '}
                      {t.nav.ttcLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {t.pdp.ecoBonusComputedNote}
                  </p>
                </div>
              )}

              {descriptionText && (
                <div className="space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {language === 'de' ? 'Beschreibung' : language === 'en' ? 'Description' : 'Description'}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {descriptionText}
                  </p>
                </div>
              )}

              {/* Color Selection */}
              <div className="pt-2 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  {t.pdp.colorSelect} :{' '}
                  <span className="text-[#1E293B]">
                    {activeColor?.label[language]}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.colorOptions.map((col) => {
                    const isSelected = col.id === activeColor?.id;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => setSelectedColorId(col.id)}
                        className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#059669] bg-emerald-50/70 ring-1 ring-[#059669] text-[#1E293B] font-semibold'
                            : 'border-slate-200 hover:border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0"
                          style={{ backgroundColor: col.colorHex }}
                          aria-hidden="true"
                        />
                        <span>{col.label[language]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Battery / Capacity Selection */}
              <div>
                <div className="text-xs font-semibold text-slate-700 mb-2">
                  {t.pdp.batterySelect}
                </div>
                <div className="space-y-2">
                  {product.batteryOptions.map((bat) => {
                    const isSelected = bat.id === activeBattery?.id;
                    return (
                      <button
                        key={bat.id}
                        type="button"
                        onClick={() => setSelectedBatteryId(bat.id)}
                        className={`w-full px-3 py-2 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#059669] bg-emerald-50/70 ring-1 ring-[#059669]'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#1E293B] truncate">
                            {bat.label[language]}
                          </div>
                          {!bat.inStock && (
                            <div className="text-[11px] text-amber-800 font-medium truncate">
                              {t.catalog.reservationBadge}
                            </div>
                          )}
                        </div>
                        <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                          {bat.priceDeltaEur === 0
                            ? 'Base'
                            : `+${formatPrice(
                                bat.priceDeltaEur,
                                currency,
                                language
                              )}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Key Technical Specs Summary (Autonomie, Batterie, Vitesse max, Puissance, Poids) */}
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t.pdp.keySpecsTitle}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="border border-slate-200 rounded-lg p-2.5 bg-slate-50">
                    <div className="text-[11px] text-slate-500">
                      {t.catalog.specRange}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#1E293B] font-mono tabular-nums mt-0.5">
                      {displayedRange}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-2.5 bg-slate-50">
                    <div className="text-[11px] text-slate-500">
                      {t.catalog.specSpeed}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#1E293B] font-mono tabular-nums mt-0.5">
                      {product.highlights.maxSpeed[language]}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-2.5 bg-slate-50">
                    <div className="text-[11px] text-slate-500">
                      {t.catalog.batteryLabel}
                    </div>
                    <div className="text-xs font-bold text-[#1E293B] font-mono tabular-nums mt-0.5 truncate">
                      {activeBattery?.label[language]}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-2.5 bg-slate-50">
                    <div className="text-[11px] text-slate-500">
                      {t.catalog.specPower}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#1E293B] font-mono tabular-nums mt-0.5">
                      {product.highlights.power[language]}
                    </div>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-2.5 bg-slate-50">
                    <div className="text-[11px] text-slate-500">
                      {t.catalog.specWeight}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-[#1E293B] font-mono tabular-nums mt-0.5">
                      {product.highlights.weight[language]}
                    </div>
                  </div>
                  {product.highlights.chargingTime && (
                    <div className="border border-slate-200 rounded-lg p-2.5 bg-slate-50">
                      <div className="text-[11px] text-slate-500">
                        {t.catalog.specCharging}
                      </div>
                      <div className="text-xs sm:text-sm font-bold text-[#1E293B] font-mono tabular-nums mt-0.5">
                        {product.highlights.chargingTime[language]}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {product.compatibiliteTags && product.compatibiliteTags.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="font-bold text-slate-700 mb-1">
                    {t.catalog.garageFilterBadge}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {product.compatibiliteTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700 font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Amazon-Style "Buy Box" (Boîte d'achat) */}
            <aside className="lg:col-span-3 min-w-0 lg:sticky lg:top-20">
              <div className="border border-slate-200 rounded-xl bg-white shadow-sm p-4 sm:p-5 space-y-4">
                <div className="pb-3 border-b border-slate-100 space-y-1">
                  {discountPct > 0 && originalUnitPriceEur && (
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-red-600 text-white text-[11px] font-bold tabular-nums">
                        -{discountPct}%
                      </span>
                      <span className="text-sm text-slate-400 line-through font-mono tabular-nums">
                        {formatPrice(originalUnitPriceEur, currency, language)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span
                      className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${
                        discountPct > 0 ? 'text-red-600' : 'text-[#1E293B]'
                      }`}
                    >
                      {formatPrice(unitPriceEur, currency, language)}
                    </span>
                    <span className="text-xs font-bold text-slate-800">
                      {t.nav.ttcLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {t.pdp.vatTtcNote} ·{' '}
                    <span className="font-mono">
                      HT : {formatPrice(unitPriceHtEur, currency, language)} (
                      {language === 'de' ? 'MwSt.' : 'TVA'} {defaultVatPct} %)
                    </span>
                  </p>
                  <p className="text-xs text-slate-600 tabular-nums pt-0.5">
                    {t.pdp.financingPrefix}{' '}
                    <span className="font-semibold text-[#1E293B]">
                      {formatPrice(installmentEur, currency, language)}
                    </span>{' '}
                    {t.pdp.financingSuffix}
                  </p>
                </div>

                {/* Live Stock Status */}
                <div>
                  {isInStock ? (
                    <div className="flex items-center gap-2 text-sm font-bold text-[#059669]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{t.catalog.inStock}</span>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
                      <Clock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>{t.catalog.reservationBadge}</span>
                    </div>
                  )}
                </div>

                {/* Quantity Selector */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    {t.pdp.quantity}
                  </span>
                  <div className="flex items-center border border-slate-300 rounded-lg bg-slate-50">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200 rounded-l-lg cursor-pointer"
                    >
                      -
                    </button>
                    <span className="px-3 py-1.5 text-sm font-mono font-bold text-[#1E293B] tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                      className="px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-200 rounded-r-lg cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Primary Buy Box Actions: Add to Cart & Buy Now */}
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onAddToCart(
                        product,
                        activeColor?.id ?? '',
                        activeBattery?.id ?? '',
                        quantity
                      );
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer min-h-[44px]"
                  >
                    <ShoppingBag className="w-4 h-4 shrink-0" />
                    <span>
                      {isInStock ? t.pdp.addToCart : t.pdp.reserveToCart}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onBuyNow(
                        product,
                        activeColor?.id ?? '',
                        activeBattery?.id ?? '',
                        quantity
                      );
                    }}
                    className="w-full px-4 py-3 bg-[var(--brand-primary,#1E293B)] hover:opacity-90 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer min-h-[44px]"
                  >
                    {t.pdp.buyNow}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void downloadProductSpecSheetPdf(product, settings, language)
                    }
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 text-[#1E293B] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <FileDown className="w-4 h-4 text-[#059669] shrink-0" />
                    <span>
                      {language === 'de'
                        ? 'Technisches Datenblatt (PDF)'
                        : language === 'en'
                        ? 'Download Spec Sheet (PDF)'
                        : 'Télécharger la Fiche Technique (PDF)'}
                    </span>
                  </button>

                  {whatsappUrl && (
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackContact('whatsapp')}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#065F46] text-xs font-semibold rounded-lg transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 text-[#059669] shrink-0" />
                      <span>
                        {language === 'de'
                          ? 'Frage per WhatsApp'
                          : language === 'en'
                          ? 'Ask on WhatsApp'
                          : 'Poser une question sur WhatsApp'}
                      </span>
                    </a>
                  )}
                </div>

                {/* Delivery, Warranty & Homologation Trust Details */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5 text-xs">
                  <div className="flex items-start gap-2">
                    <Truck className="w-4 h-4 text-[var(--brand-accent,#059669)] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#1E293B]">
                        {t.pdp.deliveryLabel} :{' '}
                      </span>
                      <span className="text-slate-600">
                        {isInStock
                          ? product.deliveryWindow[language]
                          : t.pdp.reservationDelivery}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <ShieldCheck className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-[#1E293B]">
                        {t.pdp.warrantyLabel} :{' '}
                      </span>
                      <span className="text-slate-600">
                        {product.warranty[language]}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Wrench className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                    <span className="text-slate-600">
                      {t.pdp.assemblyValue}
                    </span>
                  </div>
                  <div className="flex items-start gap-2 text-[11px] text-slate-500 pt-1">
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>{t.pdp.secureTransaction}</span>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600 space-y-1">
                    <div>{V2_TRANSLATIONS[language].product.bomLabel}</div>
                    <div>{V2_TRANSLATIONS[language].product.reservationCardNote}</div>
                    <div>{V2_TRANSLATIONS[language].product.reservationSepaNote}</div>
                  </div>
                </div>
              </div>
            </aside>
          </div>

          {/* 4-Column Reassurance Bar & Homologation Notice */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <div className="text-xs leading-snug">
                  <div className="font-semibold text-[#1E293B]">{homNotice.badge}</div>
                  <div className="text-slate-500">Conformité CE / norme</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <div className="text-xs leading-snug">
                  <div className="font-semibold text-[#1E293B]">Garantie 2 ans</div>
                  <div className="text-slate-500">Légale &amp; suivi SAV</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Wrench className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <div className="text-xs leading-snug">
                  <div className="font-semibold text-[#1E293B]">Pièces détachées</div>
                  <div className="text-slate-500">Batteries &amp; chargeurs</div>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <RotateCcw className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <div className="text-xs leading-snug">
                  <div className="font-semibold text-[#1E293B]">Rétractation 14 jours</div>
                  <div className="text-slate-500">Droit légal UE</div>
                </div>
              </div>
            </div>

            {homNotice.warning && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold">{homNotice.badge}</div>
                  <p>{homNotice.text}</p>
                  <p className="font-semibold">{homNotice.warning}</p>
                </div>
              </div>
            )}
          </div>

          {product.category !== 'accessories' && allProducts.length > 0 && (() => {
            const tags = (product.compatibiliteTags || []).map((tag) =>
              tag.toLowerCase()
            );
            const compatible = allProducts
              .filter(
                (p) =>
                  p.id !== product.id &&
                  p.category === 'accessories' &&
                  p.inStock &&
                  p.stockCount > 0
              )
              .filter((acc) => {
                if (tags.length === 0) return true;
                const accTags = (acc.compatibiliteTags || []).map((x) =>
                  x.toLowerCase()
                );
                if (accTags.length === 0) return true;
                return (
                  accTags.some((tItem) =>
                    tags.some((vt) => vt.includes(tItem) || tItem.includes(vt))
                  ) ||
                  acc.name.fr.toLowerCase().includes('universel') ||
                  acc.name.fr.toLowerCase().includes('casque') ||
                  acc.name.fr.toLowerCase().includes('antivol')
                );
              })
              .slice(0, 4);
            if (compatible.length === 0) return null;
            return (
              <div className="pt-6 border-t border-slate-200 space-y-3">
                <h3 className="text-lg font-bold text-[#1E293B]">
                  {V2_TRANSLATIONS[language].product.compatibleAccessories}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {compatible.map((acc) => (
                    <div
                      key={acc.id}
                      className="border border-slate-200 rounded-xl p-3 bg-slate-50 flex flex-col justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectProduct?.(acc)}
                        className="text-left space-y-2 cursor-pointer"
                      >
                        <ProductImage
                          src={acc.image}
                          alt={acc.name[language]}
                          className="w-full aspect-[4/3] object-cover rounded-lg border border-slate-200 bg-white"
                        />
                        <div className="text-xs font-bold text-[#1E293B] line-clamp-2">
                          {acc.name[language]}
                        </div>
                      </button>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-xs font-mono font-bold text-[#059669] tabular-nums">
                          {formatPrice(acc.priceEur, currency, language)}
                        </span>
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
                          className="px-2.5 py-1 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-[11px] font-semibold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Detailed Technical Datasheet Table */}
          <div className="pt-6 border-t border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="text-xl font-bold text-[#1E293B]">
                {t.pdp.specsTitle}
              </h3>
              <button
                type="button"
                onClick={() =>
                  void downloadProductSpecSheetPdf(product, settings, language)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#1E293B] cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 text-[#059669]" />
                <span>
                  {language === 'de'
                    ? 'Datenblatt PDF'
                    : 'Fiche Technique PDF'}
                </span>
              </button>
            </div>
            <div className="border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <tbody>
                  {displaySpecs.map((spec, idx) => {
                    const labelText = resolveLocalizedValue(spec.label, language, '—');
                    const valueText = resolveLocalizedValue(spec.value, language, '—');
                    return (
                      <tr
                        key={`${labelText}-${idx}`}
                        className={idx % 2 === 0 ? 'bg-slate-50' : 'bg-white'}
                      >
                        <th
                          scope="row"
                          className="py-3 px-3 sm:px-4 text-xs sm:text-sm font-semibold text-slate-700 w-[38%] sm:w-1/3 border-b border-slate-200 align-top break-words"
                        >
                          {labelText}
                        </th>
                        <td className="py-3 px-3 sm:px-4 text-xs sm:text-sm text-[#1E293B] border-b border-slate-200 tabular-nums break-words">
                          {valueText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Integrated 4-Question Product FAQ Accordion */}
          <div className="pt-6 border-t border-slate-200 space-y-3">
            <h3 className="text-xl font-bold text-[#1E293B] flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#059669] shrink-0" />
              <span>
                {language === 'de'
                  ? 'Häufige Fragen zu diesem Modell'
                  : language === 'en'
                  ? 'Frequently Asked Questions'
                  : 'Questions fréquentes sur ce modèle'}
              </span>
            </h3>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={item.q} className="bg-white">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-3.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Customer Reviews & Rating Distribution */}
          <div className="pt-6 border-t border-slate-200">
            <h3 className="text-xl font-bold text-[#1E293B] mb-6">
              {t.pdp.reviewsTitle}
            </h3>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Rating Breakdown */}
              <div className="lg:col-span-4 min-w-0 space-y-4">
                {product.reviewCount > 0 ? (
                  <div className="border border-slate-200 rounded-xl p-5 bg-slate-50">
                    <div className="flex items-baseline gap-2">
                      <span className="text-4xl font-bold text-[#1E293B] font-mono tabular-nums">
                        {product.rating.toFixed(1)}
                      </span>
                      <span className="text-sm text-slate-600">{t.pdp.outOf5}</span>
                    </div>
                    <div className="mt-2">
                      <StarRating
                        rating={product.rating}
                        reviewCount={product.reviewCount}
                        reviewsLabel={t.pdp.verifiedReviews}
                      />
                    </div>
                    <p className="text-xs text-slate-500 mt-2">
                      {t.pdp.basedOn} {product.reviewCount} {t.pdp.verifiedReviews}
                    </p>

                    <div className="mt-5 space-y-2">
                      {ratingCounts.map((row) => (
                        <div
                          key={row.stars}
                          className="flex items-center gap-2.5 text-xs"
                        >
                          <span className="w-8 font-mono text-slate-700 tabular-nums">
                            {row.stars} ★
                          </span>
                          <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#10B981] rounded-full"
                              style={{ width: `${row.pct}%` }}
                            />
                          </div>
                          <span className="w-9 text-right font-mono text-slate-600 tabular-nums">
                            {row.pct}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl p-5 bg-slate-50 text-xs text-slate-600 leading-relaxed">
                    {language === 'de'
                      ? 'Noch keine Bewertungen für dieses Modell. Teilen Sie als Erster Ihre Erfahrung.'
                      : language === 'en'
                      ? 'No reviews yet for this model. Be the first to share your experience.'
                      : 'Aucun avis pour le moment — soyez le premier à partager votre retour sur ce modèle.'}
                  </div>
                )}

                {/* Write a Review Form */}
                <form
                  onSubmit={handleSubmitReview}
                  className="border border-slate-200 rounded-xl p-5 bg-white space-y-3"
                >
                  <h4 className="text-sm font-bold text-[#1E293B]">
                    {t.pdp.writeReviewTitle}
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={reviewName}
                      onChange={(e) => setReviewName(e.target.value)}
                      placeholder={t.pdp.reviewName}
                      className="w-full min-w-0 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                    <input
                      type="text"
                      value={reviewCity}
                      onChange={(e) => setReviewCity(e.target.value)}
                      placeholder={t.pdp.reviewCity}
                      className="w-full min-w-0 px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {t.pdp.reviewRating}
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          className="p-0.5 cursor-pointer"
                          aria-label={`${star} stars`}
                        >
                          <Star
                            className={`w-4 h-4 ${
                              star <= reviewRating
                                ? 'fill-[#10B981] text-[#10B981]'
                                : 'fill-slate-200 text-slate-200'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <input
                    type="text"
                    required
                    value={reviewHeadline}
                    onChange={(e) => setReviewHeadline(e.target.value)}
                    placeholder={t.pdp.reviewHeadline}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />

                  <textarea
                    required
                    rows={3}
                    value={reviewBody}
                    onChange={(e) => setReviewBody(e.target.value)}
                    placeholder={t.pdp.reviewBody}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#10B981]"
                  />

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    {t.pdp.submitReview}
                  </button>

                  {reviewSaved && (
                    <p className="text-xs font-medium text-[#059669]">
                      {t.pdp.reviewSuccess}
                    </p>
                  )}
                </form>
              </div>

              {/* Right Verified Reviews List */}
              <div className="lg:col-span-8 min-w-0 divide-y divide-slate-200">
                {product.reviews.map((rev) => (
                  <div key={rev.id} className="py-5 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-[#1E293B]">
                          {rev.author}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500">{rev.location}</span>
                        {rev.verified && (
                          <>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#059669] font-medium">
                              <BadgeCheck className="w-3.5 h-3.5" />
                              {t.pdp.verifiedPurchase}
                            </span>
                          </>
                        )}
                      </div>
                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                        {rev.date}
                      </span>
                    </div>

                    <div className="mb-2">
                      <StarRating rating={rev.rating} />
                    </div>

                    <h4 className="text-sm font-bold text-[#1E293B]">
                      {rev.title[language]}
                    </h4>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {rev.comment[language]}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
