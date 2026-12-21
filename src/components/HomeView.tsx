import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Pause,
  Play,
  ShieldCheck,
  CarFront,
  ArrowLeftRight,
  RotateCcw,
  Lock,
  Truck,
  Headphones,
  Wrench,
  Building2,
  Heart,
  Tag,
  Sparkles,
  BookOpen,
  BatteryCharging,
  HelpCircle,
  CheckCircle2,
  Star,
  Phone,
  MessageCircle,
} from 'lucide-react';
import type {
  Currency,
  Language,
  Product,
  SeasonalCampaign,
  StoreSettings,
} from '../types/store';
import type { LegalDocId } from './LegalPagesModal';
import {
  EDITORIAL_TAXONOMY,
  countProductsByEditorialCategory,
  getEditorialCategoryLabel,
  partitionCatalogForStorefront,
  resolveProductEditorialCategory,
  type CatalogCategorySelection,
} from '../data/taxonomy';
import { formatPrice } from '../utils/currency';
import { resolveActiveSeasonalCampaign } from '../utils/seasonalCampaigns';
import { ProductVisual } from './ProductVisual';
import { SeasonalCampaignBanner } from './SeasonalCampaignBanner';
import { trackContact } from '../services/consentService';
import heroEditorialImg from '../assets/images/hero_emobility_europe_1797680979507.jpg';
import heroCovalImg from '../assets/images/hero_coval_mobility_1795076865885.jpg';
import ebikeEditorialImg from '../assets/images/product_ebike_urban_1797680979948.jpg';
import escooterEditorialImg from '../assets/images/product_escooter_125_1797680980313.jpg';
import kickScooterEditorialImg from '../assets/images/scooter_pro_gt_1795950021676.jpg';
import emotoEditorialImg from '../assets/images/product_emoto_flagship_1797680980862.jpg';
import emonoEditorialImg from '../assets/images/editorial_emono_euc_1797873942289.jpg';
import quadricycleEditorialImg from '../assets/images/product_quadricycle_l7e_1797680981872.jpg';
import sparePartsEditorialImg from '../assets/images/editorial_spare_parts_1797873942754.jpg';
import batteryEditorialImg from '../assets/images/product_battery_pack_1797680981346.jpg';
import accEditorialImg from '../assets/images/acc_smart_helmet_1795076866238.jpg';

interface HomeViewProps {
  language: Language;
  currency: Currency;
  companyName: string;
  cityLabel: string;
  products: Product[];
  settings?: StoreSettings;
  campaigns: SeasonalCampaign[];
  appliedPromoCode: string;
  favoriteIds?: string[];
  onToggleFavorite?: (productId: string) => void;
  onApplyPromoCode: (code: string, discountPercent: number) => void;
  onExploreCatalog: (category?: CatalogCategorySelection) => void;
  onSelectOutlet?: () => void;
  onOpenContact?: (prefillSubject?: string) => void;
  onOpenLegal?: (doc: LegalDocId) => void;
  onOpenCompliance: () => void;
  onOpenGarage: () => void;
  onOpenCompare: () => void;
  onSelectProduct: (product: Product) => void;
  onAddToCart: (
    product: Product,
    colorId: string,
    batteryId: string,
    quantity?: number
  ) => void;
}

export function formatHomologationBadge(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('l7e')) return 'L7e';
  if (lower.includes('l6e')) return 'L6e';
  if (lower.includes('l3e') || lower.includes('125')) return 'A1 / L3e';
  if (lower.includes('l1e') || lower.includes('50cc') || /\bam\b/.test(lower)) {
    return 'AM / L1e';
  }
  if (lower.includes('15194')) return 'EN 15194';
  if (lower.includes('17128')) return 'EN 17128';
  if (lower.includes('euc') || lower.includes('gyroroue')) return 'EUC';
  if (lower.includes('ce')) return 'CE';
  return raw.slice(0, 22);
}

function getLocalizedCategoryLabel(
  product: Product,
  language: Language
): string {
  return getEditorialCategoryLabel(
    resolveProductEditorialCategory(product),
    language
  );
}

export function HomeView({
  language,
  currency,
  companyName,
  cityLabel,
  products,
  settings,
  campaigns,
  appliedPromoCode,
  favoriteIds = [],
  onToggleFavorite,
  onApplyPromoCode,
  onExploreCatalog,
  onSelectOutlet,
  onOpenContact,
  onOpenLegal,
  onOpenCompliance,
  onOpenGarage,
  onOpenCompare,
  onSelectProduct,
  onAddToCart,
}: HomeViewProps) {
  const [motionPaused, setMotionPaused] = useState(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) setMotionPaused(true);
  }, []);

  const liveCampaign = useMemo(
    () => resolveActiveSeasonalCampaign(campaigns),
    [campaigns]
  );

  // Enforce storefront merchandising cap (5-15 flagship, 25-30 visible, excess safely in reserve)
  const catalogPartition = useMemo(
    () => partitionCatalogForStorefront(products, settings?.catalogDisplay),
    [products, settings?.catalogDisplay]
  );

  const visibleCatalog = catalogPartition.visibleProducts;
  const flagshipProducts = catalogPartition.flagshipProducts;

  // Real catalog price range for transparent above-the-fold display
  const priceRange = useMemo(() => {
    const prices = visibleCatalog
      .map((p) => Number(p.priceEur))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (prices.length === 0) return null;
    return { min: Math.min(...prices), max: Math.max(...prices) };
  }, [visibleCatalog]);

  const directPhone = settings?.legal?.phone?.trim() || '';
  const directPhoneHref = directPhone
    ? `tel:${directPhone.replace(/[^\d+]/g, '')}`
    : '';
  const directWhatsappClean = (settings?.legal?.whatsappNumber || '').replace(
    /[^\d]/g,
    ''
  );

  // Real discounted items only (originalPriceEur > priceEur)
  const promoProducts = useMemo(
    () =>
      visibleCatalog
        .filter(
          (p) =>
            typeof p.originalPriceEur === 'number' &&
            p.originalPriceEur > p.priceEur
        )
        .slice(0, 4),
    [visibleCatalog]
  );

  // Honest selection (no fake sales counts): prioritize in-stock rated or curated items distinct from top promo
  const curatedSelection = useMemo(() => {
    const sorted = [...visibleCatalog].sort((a, b) => {
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      if ((b.reviewCount || 0) !== (a.reviewCount || 0)) {
        return (b.reviewCount || 0) - (a.reviewCount || 0);
      }
      return (b.rating || 0) - (a.rating || 0);
    });
    return sorted.slice(0, 4);
  }, [visibleCatalog]);

  // New Arrivals sorted by real createdAt date (or reverse insertion order if unset)
  const newArrivals = useMemo(() => {
    const hasDates = visibleCatalog.some((p) => Boolean(p.createdAt));
    if (hasDates) {
      return [...visibleCatalog]
        .sort((a, b) =>
          (b.createdAt || '').localeCompare(a.createdAt || '')
        )
        .slice(0, 4);
    }
    return [...visibleCatalog].reverse().slice(0, 4);
  }, [visibleCatalog]);

  // Real brands strictly derived from products (zero invented brand names!)
  const realBrands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of visibleCatalog) {
      const b = (p.brand || '').trim();
      if (!b) continue;
      counts.set(b, (counts.get(b) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [visibleCatalog]);

  // Hero slides (compact 240-340px carousel integrating live campaign & branding slides)
  const heroSlides = useMemo(() => {
    const slides: Array<{
      id: string;
      image: string;
      kicker: string;
      title: string;
      subtitle: string;
      ctaLabel: string;
      action: () => void;
    }> = [];

    if (liveCampaign) {
      slides.push({
        id: `camp-${liveCampaign.id}`,
        image: liveCampaign.bannerImageUrl || heroEditorialImg,
        kicker: liveCampaign.badgeText || `${companyName} · ${cityLabel}`,
        title: liveCampaign.title,
        subtitle: liveCampaign.subtitle,
        ctaLabel:
          language === 'de'
            ? 'Angebote ansehen'
            : language === 'en'
            ? 'View offers'
            : 'Voir les offres',
        action: () => {
          if (onSelectOutlet && promoProducts.length > 0) onSelectOutlet();
          else onExploreCatalog('all');
        },
      });
    }

    const customSlides = settings?.branding?.heroMedia?.slides || [];
    if (customSlides.length > 0) {
      customSlides.slice(0, 3).forEach((s, idx) => {
        if (!s.url) return;
        slides.push({
          id: s.id || `brand-${idx}`,
          image: s.url,
          kicker: `${companyName} · ${cityLabel}`,
          title:
            s.caption ||
            (language === 'de'
              ? 'Europäische Elektromobilität'
              : language === 'en'
              ? 'European electric mobility'
              : 'Mobilité électrique européenne'),
          subtitle:
            language === 'de'
              ? 'E-Bikes, E-Roller, E-Motos, Einräder & Ersatzteile ab Lager.'
              : language === 'en'
              ? 'E-bikes, scooters, e-motos, EUCs & certified spare parts.'
              : 'e-Vélos, e-Trottinettes, e-Motos, monocycles et pièces détachées certifiées.',
          ctaLabel:
            language === 'de'
              ? 'Katalog entdecken'
              : language === 'en'
              ? 'Explore catalog'
              : 'Découvrir le catalogue',
          action: () => onExploreCatalog('all'),
        });
      });
    } else {
      slides.push(
        {
          id: 'default-1',
          image: heroEditorialImg,
          kicker: `${companyName} · ${cityLabel}`,
          title:
            language === 'de'
              ? 'Elektromobilität mit Präzision.'
              : language === 'en'
              ? 'Electric mobility, engineered precisely.'
              : 'La mobilité électrique de précision.',
          subtitle:
            language === 'de'
              ? 'Zugelassene E-Bikes, E-Tretroller, E-Motos, Leichtmobile L6e/L7e & Ersatzteile.'
              : language === 'en'
              ? 'Homologated e-bikes, scooters, e-motos, L6e/L7e quadricycles & spare parts.'
              : 'e-Vélos EN 15194, e-Trottinettes, e-Motos, quadricycles L6e/L7e et pièces de rechange.',
          ctaLabel:
            language === 'de'
              ? 'Katalog entdecken'
              : language === 'en'
              ? 'Explore catalog'
              : 'Découvrir le catalogue',
          action: () => onExploreCatalog('all'),
        },
        {
          id: 'default-2',
          image: heroCovalImg,
          kicker:
            language === 'de'
              ? 'Ersatzteile & Batterien'
              : language === 'en'
              ? 'Spare Parts & Batteries'
              : 'Pièces détachées & batteries',
          title:
            language === 'de'
              ? 'Langfristige Versorgung & Service.'
              : language === 'en'
              ? 'Built to last with spare parts ready.'
              : 'Des pièces détachées suivies pour durer.',
          subtitle:
            language === 'de'
              ? 'Zusatzakkus, Schnellladegeräte, Bremsen, Reifen & Zubehör.'
              : language === 'en'
              ? 'Replacement batteries, fast chargers, brakes, tires & gear.'
              : 'Batteries additionnelles, chargeurs rapides, freinage et équipements certifiés.',
          ctaLabel:
            language === 'de'
              ? 'Ersatzteile ansehen'
              : language === 'en'
              ? 'Browse spare parts'
              : 'Voir les pièces',
          action: () => onExploreCatalog('spare_parts'),
        }
      );
    }

    return slides;
  }, [liveCampaign, settings, companyName, cityLabel, language, onExploreCatalog, onSelectOutlet, promoProducts.length]);

  useEffect(() => {
    if (motionPaused || heroSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % heroSlides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [motionPaused, heroSlides.length]);

  const currentSlide = heroSlides[activeSlideIndex % heroSlides.length];

  // 9 Shop-by-Category visual universes with REAL catalog counts
  const categoryUniverses = useMemo(() => {
    const counts = countProductsByEditorialCategory(visibleCatalog);
    const labelOf = (id: (typeof EDITORIAL_TAXONOMY)[number]['id']) =>
      EDITORIAL_TAXONOMY.find((c) => c.id === id)?.label[language] ?? id;

    return [
      {
        id: 'ebikes' as CatalogCategorySelection,
        title: language === 'fr' ? 'e-Bikes & VAE' : 'e-Bikes',
        spec: 'EN 15194 · 25 km/h',
        image: ebikeEditorialImg,
        count: counts.ebike_urban + counts.ebike_allroad + counts.ebike_cargo,
      },
      {
        id: 'kick_scooter' as CatalogCategorySelection,
        title: labelOf('kick_scooter'),
        spec: 'EN 17128 · EDPM',
        image: kickScooterEditorialImg,
        count: counts.kick_scooter,
      },
      {
        id: 'emoto' as CatalogCategorySelection,
        title: labelOf('emoto'),
        spec: 'A1 / A2 · L3e',
        image: emotoEditorialImg,
        count: counts.emoto,
      },
      {
        id: 'electric_scooters' as CatalogCategorySelection,
        title:
          language === 'de'
            ? 'E-Roller 50/125'
            : language === 'en'
            ? 'E-Scooters 50/125'
            : 'Scooters électriques',
        spec: 'L1e / L3e',
        image: escooterEditorialImg,
        count: counts.escooter_50 + counts.escooter_125 + counts.emoto,
      },
      {
        id: 'e_monocycle' as CatalogCategorySelection,
        title: labelOf('e_monocycle'),
        spec: 'EUC · Gyroroue',
        image: emonoEditorialImg,
        count: counts.e_monocycle,
      },
      {
        id: 'quadricycles' as CatalogCategorySelection,
        title:
          language === 'de'
            ? 'Leichtmobile L6e/L7e'
            : language === 'en'
            ? 'Quadricycles L6e/L7e'
            : 'Quads & véhicules L6e/L7e',
        spec: 'CoC UE · 45–80 km/h',
        image: quadricycleEditorialImg,
        count: counts.quad_l6e + counts.quad_l7e,
      },
      {
        id: 'spare_parts' as CatalogCategorySelection,
        title: labelOf('spare_parts'),
        spec: 'OEM · Moteur, freins',
        image: sparePartsEditorialImg,
        count: counts.spare_parts,
      },
      {
        id: 'battery_pack' as CatalogCategorySelection,
        title:
          language === 'de'
            ? 'Akkus & Ladegeräte'
            : language === 'en'
            ? 'Batteries & Chargers'
            : 'Batteries & chargeurs',
        spec: 'UN38.3 · IEC 61851',
        image: batteryEditorialImg,
        count: counts.battery_pack + counts.fast_charger,
      },
      {
        id: 'accessories' as CatalogCategorySelection,
        title:
          language === 'de'
            ? 'Zubehör & Schutz'
            : language === 'en'
            ? 'Accessories & Gear'
            : 'Accessoires & équipements',
        spec: 'EN 1078 · CE',
        image: accEditorialImg,
        count: counts.safety_gear + counts.accessories_parts,
      },
    ];
  }, [visibleCatalog, language]);

  const servicesStrip = useMemo(
    () => [
      {
        icon: RotateCcw,
        title:
          language === 'de'
            ? '14 Tage Widerruf'
            : language === 'en'
            ? '14-day withdrawal'
            : 'Rétractation 14 jours',
        desc:
          language === 'de'
            ? 'Gemäß EU-Bedingungen'
            : language === 'en'
            ? 'Per EU statutory terms'
            : 'Selon conditions légales',
        onClick: () => onOpenLegal?.('returns'),
      },
      {
        icon: Lock,
        title:
          language === 'de'
            ? 'Sichere Zahlung'
            : language === 'en'
            ? 'Secure payment'
            : 'Paiement sécurisé',
        desc:
          language === 'de'
            ? 'Verschlüsselt · Karte & Überweisung'
            : language === 'en'
            ? 'Encrypted card & bank transfer'
            : 'Carte & virement SEPA',
        onClick: () => onOpenLegal?.('cgv'),
      },
      {
        icon: Truck,
        title:
          language === 'de'
            ? 'Sendungsverfolgung'
            : language === 'en'
            ? 'Tracked delivery'
            : 'Livraison suivie',
        desc:
          language === 'de'
            ? 'Paket & Spedition EU'
            : language === 'en'
            ? 'Parcel & carrier EU'
            : 'Colis & transporteur UE',
        onClick: () => onOpenLegal?.('delivery'),
      },
      {
        icon: ShieldCheck,
        title:
          language === 'de'
            ? 'Garantie 2 Jahre'
            : language === 'en'
            ? '2-year warranty'
            : 'Garantie 2 ans',
        desc:
          language === 'de'
            ? 'Gesetzliche Gewährleistung'
            : language === 'en'
            ? 'Statutory EU conformity'
            : 'Conformité légale UE',
        onClick: () => onOpenLegal?.('cgv'),
      },
      {
        icon: Wrench,
        title:
          language === 'de'
            ? 'Ersatzteile verfügbar'
            : language === 'en'
            ? 'Spare parts ready'
            : 'Pièces détachées',
        desc:
          language === 'de'
            ? 'Akkus, Bremsen, Zubehör'
            : language === 'en'
            ? 'Batteries, brakes & gear'
            : 'Suivi & compatibilité',
        onClick: () => onExploreCatalog('spare_parts'),
      },
      {
        icon: Headphones,
        title:
          language === 'de'
            ? 'Kundenservice'
            : language === 'en'
            ? 'Customer support'
            : 'Conseil & support',
        desc:
          language === 'de'
            ? 'Vor- & Nachverkauf'
            : language === 'en'
            ? 'Pre & after-sales help'
            : 'Avant & après-vente',
        onClick: () => onOpenContact?.(),
      },
      {
        icon: Building2,
        title:
          language === 'de'
            ? 'B2B / Großhandel'
            : language === 'en'
            ? 'Wholesale / B2B'
            : 'Vente en gros / Pro',
        desc:
          language === 'de'
            ? 'Individuelles Angebot'
            : language === 'en'
            ? 'Custom fleet quotes'
            : 'Devis flottes & revendeurs',
        onClick: () =>
          onOpenContact?.('Demande Vente en gros / Devis Pro B2B'),
      },
    ],
    [language, onOpenLegal, onExploreCatalog, onOpenContact]
  );

  const faqs = useMemo(
    () =>
      language === 'de'
        ? [
            {
              q: 'Welche Fahrzeuge sind straßenzugelassen?',
              a: 'E-Bikes bis 25 km/h (EN 15194), E-Roller AM/L1e (45 km/h) und A1/L3e (125 cm³) sowie Leichtmobile L6e/L7e verfügen über die angegebene EU-Zulassung. Modelle über 25 km/h ohne COC sind nur für Privatgelände zugelassen.',
            },
            {
              q: 'Wie lange gilt die Garantie und wie funktionieren Rücksendungen?',
              a: 'Es gilt die gesetzliche Gewährleistung von 2 Jahren gemäß EU-Recht. Verbraucher haben ein 14-tägiges Widerrufsrecht gemäß unseren Rückgabebedingungen.',
            },
            {
              q: 'Gibt es Ersatzteile und kompatible Zusatzakkus?',
              a: 'Ja, wir führen Ersatzteile, Bremsen, Ladegeräte und kompatible Akkupacks. Nutzen Sie die Filterfunktion „Kompatibel mit Fahrzeug“ im Katalog.',
            },
          ]
        : language === 'en'
        ? [
            {
              q: 'Which vehicles are legal on public roads?',
              a: 'EN 15194 e-bikes (25 km/h), EN 17128 kick scooters (check national speed caps), and CoC-homologated L1e/L3e/L6e/L7e vehicles are street legal subject to local licence/insurance rules. High-speed units >25 km/h without CoC are strictly for private property.',
            },
            {
              q: 'How do warranty and 14-day returns work?',
              a: 'All products are covered by the 2-year EU statutory warranty of conformity. Consumers have a 14-day statutory right of withdrawal per our Returns Policy.',
            },
            {
              q: 'Are spare parts and batteries available long-term?',
              a: 'Yes, we stock certified replacement batteries, chargers, brakes, and wear parts. Use the compatibility selector in the catalog to match your model.',
            },
          ]
        : [
            {
              q: 'Quels véhicules sont homologués pour la voie publique ?',
              a: 'Les VAE EN 15194 (25 km/h max.), les trottinettes EN 17128 (bridées à 25 km/h — assurance RC requise) et les véhicules L1e/L3e/L6e/L7e livrés avec certificat de conformité (CoC) sont autorisés sur route selon le permis requis. Tout engin dépassant 25 km/h sans homologation CoC est réservé à un terrain privé.',
            },
            {
              q: 'Comment fonctionnent la livraison et la garantie de 2 ans ?',
              a: 'Les accessoires et pièces sont expédiés en colis suivi ; les véhicules volumineux voyagent via transporteur spécialisé avec prise de rendez-vous. Tous les produits bénéficient de la garantie légale de conformité de 2 ans et du droit de rétractation de 14 jours selon nos conditions.',
            },
            {
              q: 'Comment vérifier la compatibilité d’une batterie ou pièce détachée ?',
              a: 'Chaque fiche précise la tension (36V/48V/52V/60V/72V) et les modèles compatibles. Utilisez le filtre « Compatible avec le véhicule » dans le catalogue ou contactez notre équipe avec votre référence produit avant commande.',
            },
          ],
    [language]
  );

  const renderProductCard = (item: Product, compact = false) => {
    const homBadge = formatHomologationBadge(item.homologation[language]);
    const inStockReal = item.inStock && item.stockCount > 0;
    const isFav = favoriteIds.includes(item.id);
    const hasPromo =
      typeof item.originalPriceEur === 'number' &&
      item.originalPriceEur > item.priceEur;
    const discountPct = hasPromo
      ? Math.round(
          ((item.originalPriceEur! - item.priceEur) / item.originalPriceEur!) *
            100
        )
      : 0;

    return (
      <article
        key={item.id}
        className="group relative flex flex-col bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
      >
        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(item.id);
            }}
            aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            className="absolute top-2.5 right-2.5 z-10 p-1.5 rounded-full bg-white/90 hover:bg-white text-slate-600 shadow-sm cursor-pointer"
          >
            <Heart
              className={`w-3.5 h-3.5 ${
                isFav ? 'fill-rose-500 text-rose-500' : 'text-slate-500'
              }`}
            />
          </button>
        )}

        {hasPromo && discountPct > 0 && (
          <span className="absolute top-2.5 left-2.5 z-10 px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-bold tabular-nums shadow-sm">
            -{discountPct}%
          </span>
        )}

        <button
          type="button"
          onClick={() => onSelectProduct(item)}
          className="aspect-[4/3] w-full overflow-hidden bg-slate-100 dark:bg-slate-900 cursor-pointer"
        >
          <ProductVisual
            imageUrl={item.image}
            alt={item.name[language]}
            category={item.category}
            sku={item.sku}
            className="transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </button>

        <div className={`${compact ? 'p-4 gap-3' : 'p-5 gap-4'} flex flex-col flex-1 justify-between`}>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="truncate">
                {getLocalizedCategoryLabel(item, language)}
              </span>
              <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 shrink-0">
                {homBadge}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectProduct(item)}
              className={`block text-left font-semibold text-[#0F172A] dark:text-white hover:text-[#059669] transition-colors cursor-pointer line-clamp-2 ${
                compact ? 'text-sm' : 'text-base'
              }`}
            >
              {item.name[language]}
            </button>
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 font-mono">
              <span className="truncate">Réf. {item.sku}</span>
              {item.reviewCount > 0 && (
                <span className="inline-flex items-center gap-0.5 text-amber-600 font-semibold shrink-0">
                  <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                  {item.rating.toFixed(1)} ({item.reviewCount})
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
              <span className="text-slate-500 truncate">
                {item.highlights.range[language]}
              </span>
              <span
                className={
                  inStockReal
                    ? 'text-[#059669] font-semibold shrink-0'
                    : 'text-amber-600 font-medium shrink-0'
                }
              >
                {inStockReal
                  ? language === 'de'
                    ? 'Auf Lager'
                    : language === 'en'
                    ? 'In stock'
                    : 'En stock'
                  : language === 'de'
                  ? 'Reservierung'
                  : language === 'en'
                  ? 'Pre-order'
                  : 'Sur commande'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div>
                {hasPromo && (
                  <p className="text-[11px] text-slate-400 line-through font-mono tabular-nums leading-none mb-0.5">
                    {formatPrice(item.originalPriceEur!, currency, language)}
                  </p>
                )}
                <p className="text-base font-bold font-mono tabular-nums text-[#0F172A] dark:text-white leading-tight">
                  {formatPrice(item.priceEur, currency, language)}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onAddToCart(
                    item,
                    item.colorOptions[0]?.id ?? '',
                    item.batteryOptions[0]?.id ?? '',
                    1
                  )
                }
                className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F172A] dark:bg-[#059669] hover:bg-[#059669] dark:hover:bg-[#047857] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {language === 'de'
                  ? 'Warenkorb'
                  : language === 'en'
                  ? 'Add'
                  : 'Ajouter'}
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* 3. COMPACT HERO BANNER / SLIDER (240px mobile -> 290px tablet -> 340px desktop) */}
      <section className="relative w-full overflow-hidden bg-[#0F172A] text-white">
        <div className="relative h-[240px] sm:h-[290px] lg:h-[340px] max-w-[1440px] mx-auto flex items-center">
          <img
            src={currentSlide.image}
            alt={currentSlide.title}
            referrerPolicy="no-referrer"
            fetchPriority="high"
            decoding="async"
            className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-700 ${
              motionPaused ? '' : 'editorial-ken-burns'
            }`}
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#0B1120]/92 via-[#0B1120]/65 to-[#0B1120]/25"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-[1280px] mx-auto px-5 md:px-8 flex flex-col justify-center gap-3">
            <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-emerald-300">
              {currentSlide.kicker}
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-[1.12] tracking-tight text-white max-w-xl">
              {currentSlide.title}
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-slate-200 max-w-lg line-clamp-2">
              {currentSlide.subtitle}
            </p>
            {priceRange && (
              <p className="text-xs sm:text-sm font-semibold text-emerald-200 tabular-nums">
                {language === 'de'
                  ? `Modelle von ${formatPrice(priceRange.min, currency, language)} bis ${formatPrice(priceRange.max, currency, language)}`
                  : language === 'en'
                  ? `Models from ${formatPrice(priceRange.min, currency, language)} to ${formatPrice(priceRange.max, currency, language)}`
                  : `Tarifs de ${formatPrice(priceRange.min, currency, language)} à ${formatPrice(priceRange.max, currency, language)} TTC`}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={currentSlide.action}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-[#0F172A] bg-[#10B981] hover:bg-[#34D399] rounded-md shadow-sm transition-colors cursor-pointer"
              >
                <span>{currentSlide.ctaLabel}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {directPhoneHref && (
                <a
                  href={directPhoneHref}
                  onClick={() => trackContact('phone')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/30 rounded-md transition-colors tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>{directPhone}</span>
                </a>
              )}
              {directWhatsappClean && (
                <a
                  href={`https://wa.me/${directWhatsappClean}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackContact('whatsapp')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-white border border-white/30 hover:bg-white/15 rounded-md transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>WhatsApp</span>
                </a>
              )}
              <button
                type="button"
                onClick={onOpenCompliance}
                className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-medium text-white border border-white/25 hover:bg-white/10 rounded-md transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                <span>
                  {language === 'fr' ? 'Conformité UE' : 'EU Compliance'}
                </span>
              </button>
            </div>
          </div>

          {/* Slider controls */}
          {heroSlides.length > 1 && (
            <div className="absolute bottom-3 right-4 z-20 flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Diapositive précédente"
                onClick={() =>
                  setActiveSlideIndex(
                    (i) => (i - 1 + heroSlides.length) % heroSlides.length
                  )
                }
                className="p-1.5 rounded bg-black/45 hover:bg-black/70 border border-white/20 text-white cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center gap-1 px-1">
                {heroSlides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setActiveSlideIndex(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeSlideIndex % heroSlides.length
                        ? 'w-5 bg-[#10B981]'
                        : 'w-1.5 bg-white/45 hover:bg-white/75'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                aria-label="Diapositive suivante"
                onClick={() =>
                  setActiveSlideIndex((i) => (i + 1) % heroSlides.length)
                }
                className="p-1.5 rounded bg-black/45 hover:bg-black/70 border border-white/20 text-white cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label={motionPaused ? 'Lire' : 'Pause'}
                onClick={() => setMotionPaused((p) => !p)}
                className="p-1.5 rounded bg-black/45 hover:bg-black/70 border border-white/20 text-white cursor-pointer"
              >
                {motionPaused ? (
                  <Play className="w-3.5 h-3.5" />
                ) : (
                  <Pause className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4. SERVICES & GUARANTEES STRIP (immediately after Hero, legally prudent, clickable) */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-8 -mt-6 relative z-10">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-sm">
          {servicesStrip.map((srv) => {
            const Icon = srv.icon;
            return (
              <button
                key={srv.title}
                type="button"
                onClick={srv.onClick}
                className="flex flex-col items-start gap-1 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/70 text-left transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4 text-[#059669] shrink-0" />
                <span className="text-[11px] font-bold text-[#0F172A] dark:text-white leading-tight">
                  {srv.title}
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                  {srv.desc}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 5. SPECIAL PROMOTIONS (immediately after Services — real campaigns & real discounts only) */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-8 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white flex items-center gap-2">
              <Tag className="w-5 h-5 text-rose-600" />
              <span>
                {language === 'de'
                  ? 'Sonderangebote & Aktionen'
                  : language === 'en'
                  ? 'Special Promotions'
                  : 'Promotions & offres du moment'}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {language === 'de'
                ? 'Aktuelle Kampagnen, reduzierte Modelle und B2B-Konditionen.'
                : language === 'en'
                ? 'Active seasonal campaigns, real discounts, and B2B quotes.'
                : 'Campagnes actives, prix remisés vérifiés et offres professionnelles.'}
            </p>
          </div>
          {onSelectOutlet && (
            <button
              type="button"
              onClick={onSelectOutlet}
              className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
            >
              <span>
                {language === 'de'
                  ? 'Zum Outlet'
                  : language === 'en'
                  ? 'See Outlet'
                  : 'Voir l’Outlet / Déstockage'}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {liveCampaign && (
          <SeasonalCampaignBanner
            displayMode="banner_only"
            campaigns={campaigns}
            products={visibleCatalog}
            language={language}
            currency={currency}
            appliedPromoCode={appliedPromoCode}
            externalPaused={motionPaused}
            onToggleExternalPause={() => setMotionPaused((p) => !p)}
            onApplyPromoCode={onApplyPromoCode}
            onSelectProduct={onSelectProduct}
            onAddToCart={onAddToCart}
          />
        )}

        {promoProducts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {promoProducts.map((item) => renderProductCard(item, true))}
          </div>
        )}

        {!liveCampaign && promoProducts.length === 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => onExploreCatalog('battery_pack')}
              className="flex items-center justify-between gap-3 p-4 rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors text-left cursor-pointer"
            >
              <div>
                <p className="text-[10px] uppercase tracking-wider text-emerald-300 font-semibold">
                  Pack énergie
                </p>
                <p className="text-sm font-bold mt-0.5">
                  Batteries &amp; chargeurs compatibles
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-emerald-400 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => onExploreCatalog('spare_parts')}
              className="flex items-center justify-between gap-3 p-4 rounded-xl bg-emerald-950 text-white hover:bg-emerald-900 transition-colors text-left cursor-pointer"
            >
              <div>
                <p className="text-[10px] uppercase tracking-wider text-emerald-300 font-semibold">
                  Entretien &amp; SAV
                </p>
                <p className="text-sm font-bold mt-0.5">
                  Pièces détachées OEM &amp; sécurité
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-emerald-400 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() =>
                onOpenContact?.('Demande Vente en gros / Devis Pro B2B')
              }
              className="flex items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 hover:border-[#059669] transition-colors text-left cursor-pointer"
            >
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#059669] font-semibold">
                  Offres Pro / Flottes
                </p>
                <p className="text-sm font-bold text-[#0F172A] dark:text-white mt-0.5">
                  Demander un devis vente en gros
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#059669] shrink-0" />
            </button>
          </div>
        )}
      </section>

      {/* 6. SHOP BY CATEGORY (9 visual cards incl. Monocycles EUC & Pièces détachées) */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-8 space-y-5">
        <div className="space-y-1 border-b border-slate-200 dark:border-slate-800 pb-4">
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
            {language === 'de'
              ? 'Nach Kategorie einkaufen'
              : language === 'en'
              ? 'Shop by category'
              : 'Acheter par catégorie'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {language === 'de'
              ? 'Alle Fahrzeugwelten, Ersatzteile und kompatibles Zubehör.'
              : language === 'en'
              ? 'Every mobility universe, spare parts, and compatible gear.'
              : 'Tous nos univers véhicules, pièces détachées et équipements compatibles.'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
          {categoryUniverses.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => onExploreCatalog(u.id)}
              className="group relative aspect-[4/3] rounded-lg overflow-hidden bg-[#0F172A] text-left cursor-pointer border border-slate-200 dark:border-slate-800"
            >
              <img
                src={u.image}
                alt={u.title}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#0B1120]/90 via-[#0B1120]/35 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 p-3 space-y-0.5">
                <p className="font-mono text-[9px] uppercase tracking-wider text-[#10B981]">
                  {u.spec}
                </p>
                <p className="text-xs sm:text-sm font-semibold text-white leading-tight line-clamp-2">
                  {u.title}
                </p>
                <p className="text-[10px] font-mono text-slate-300 tabular-nums">
                  {u.count}{' '}
                  {language === 'de'
                    ? 'Art.'
                    : language === 'en'
                    ? 'items'
                    : u.count > 1
                    ? 'articles'
                    : 'article'}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 7. FEATURED / FLAGSHIP PRODUCTS (5 to 15 flagship rule strictly enforced) */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-8 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#059669]" />
              <span>
                {language === 'de'
                  ? 'Top-Modelle & Empfehlungen'
                  : language === 'en'
                  ? 'Flagship Products'
                  : 'Produits phares'}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {language === 'fr'
                ? `${flagshipProducts.length} modèles phares sélectionnés sur ${visibleCatalog.length} références actives en boutique.`
                : `${flagshipProducts.length} featured models from ${visibleCatalog.length} active store listings.`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onExploreCatalog('all')}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#059669] hover:text-[#047857] cursor-pointer"
          >
            <span>
              {language === 'de'
                ? 'Alle ansehen'
                : language === 'en'
                ? 'View catalog'
                : 'Voir tout le catalogue'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {flagshipProducts.slice(0, 8).map((item) => renderProductCard(item))}
        </div>
      </section>

      {/* 8. HONEST CURATED SELECTION (never fabricated sales rankings!) */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-8 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              {language === 'de'
                ? 'Unsere Auswahl'
                : language === 'en'
                ? 'Shop Selection'
                : 'Sélection de la boutique'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {language === 'de'
                ? 'Ausgewählte, sofort verfügbare Modelle ohne fiktive Rankings.'
                : language === 'en'
                ? 'Curated in-stock models selected by our team.'
                : 'Modèles disponibles sélectionnés par notre équipe selon leur polyvalence et leur disponibilité réelle.'}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {curatedSelection.map((item) => renderProductCard(item, true))}
        </div>
      </section>

      {/* 9. NEW ARRIVALS */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-8 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              {language === 'de'
                ? 'Neuheiten'
                : language === 'en'
                ? 'New Arrivals'
                : 'Nouveautés du catalogue'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {language === 'fr'
                ? 'Dernières références ajoutées à la vitrine.'
                : 'Latest additions to our catalog.'}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {newArrivals.map((item) => renderProductCard(item, true))}
        </div>
      </section>

      {/* 10. BRANDS SECTION (strictly real brands present in catalog; never fabricated!) */}
      {realBrands.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 md:px-8 space-y-4">
          <h2 className="text-xl md:text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
            {language === 'de'
              ? 'Marken im Katalog'
              : language === 'en'
              ? 'Brands in Catalog'
              : 'Marques disponibles'}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {realBrands.map((brand) => (
              <button
                key={brand.name}
                type="button"
                onClick={() => onExploreCatalog('all')}
                className="px-4 py-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] hover:border-[#059669] text-center transition-colors cursor-pointer"
              >
                <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                  {brand.name}
                </p>
                <p className="text-[11px] font-mono text-slate-500">
                  {brand.count} réf.
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 11. GUIDES, MAINTENANCE, COMPATIBILITY, BATTERY INFO & FAQ (honest, no fake reviews) */}
      <section className="max-w-[1280px] mx-auto px-4 md:px-8 space-y-8 pt-2">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-2.5">
            <BookOpen className="w-5 h-5 text-[#059669]" />
            <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
              Guide d’homologation &amp; permis
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Vérifiez les règles applicables entre VAE EN 15194 (25 km/h),
              EDPM, scooters L1e/L3e et quadricycles sans permis L6e/L7e avant
              de choisir votre modèle.
            </p>
            <button
              type="button"
              onClick={onOpenCompliance}
              className="text-xs font-semibold text-[#059669] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Consulter le registre UE</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-2.5">
            <BatteryCharging className="w-5 h-5 text-[#059669]" />
            <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
              Entretien &amp; batteries lithium
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Stockez votre batterie entre 40 % et 60 % hors gel, utilisez le
              chargeur d’origine certifié IEC 61851 et consultez le passeport
              numérique de batterie (UE 2023/1542).
            </p>
            <button
              type="button"
              onClick={onOpenGarage}
              className="text-xs font-semibold text-[#059669] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Ouvrir Mon Garage &amp; CoC</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] space-y-2.5">
            <CheckCircle2 className="w-5 h-5 text-[#059669]" />
            <h3 className="text-base font-bold text-[#0F172A] dark:text-white">
              Comparateur &amp; compatibilité
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Comparez jusqu’à 3 véhicules côte à côte (autonomie, puissance,
              homologation, poids) et filtrez les pièces et accessoires adaptés
              à votre référence.
            </p>
            <button
              type="button"
              onClick={onOpenCompare}
              className="text-xs font-semibold text-[#059669] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Ouvrir le comparateur</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Interactive FAQ Accordion */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-[#0F172A] p-5 sm:p-6 space-y-3">
          <h3 className="text-lg font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#059669]" />
            <span>Questions fréquentes</span>
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {faqs.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={faq.q} className="py-3">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full flex items-center justify-between gap-3 text-left text-sm font-semibold text-[#0F172A] dark:text-white cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {faq.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
