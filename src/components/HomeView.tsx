import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Pause, Play, ShieldCheck, CarFront, ArrowLeftRight } from 'lucide-react';
import type {
  Currency,
  Language,
  Product,
  ProductCategory,
  SeasonalCampaign,
} from '../types/store';
import { formatPrice } from '../utils/currency';
import { resolveActiveSeasonalCampaign } from '../utils/seasonalCampaigns';
import { ProductVisual } from './ProductVisual';
import { SeasonalCampaignBanner } from './SeasonalCampaignBanner';
import heroEditorialImg from '../assets/images/hero_emobility_europe_1797680979507.jpg';
import ebikeEditorialImg from '../assets/images/product_ebike_urban_1797680979948.jpg';
import escooterEditorialImg from '../assets/images/product_escooter_125_1797680980313.jpg';
import emotoEditorialImg from '../assets/images/product_emoto_flagship_1797680980862.jpg';
import quadricycleEditorialImg from '../assets/images/product_quadricycle_l7e_1797680981872.jpg';
import batteryEditorialImg from '../assets/images/product_battery_pack_1797680981346.jpg';

interface HomeViewProps {
  language: Language;
  currency: Currency;
  companyName: string;
  cityLabel: string;
  products: Product[];
  campaigns: SeasonalCampaign[];
  appliedPromoCode: string;
  onApplyPromoCode: (code: string, discountPercent: number) => void;
  onExploreCatalog: (category?: ProductCategory | 'all') => void;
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
  if (lower.includes('l1e') || lower.includes('50cc') || lower.includes('am')) {
    return 'AM / L1e';
  }
  if (lower.includes('15194')) return 'EN 15194';
  if (lower.includes('ce')) return 'CE';
  return raw.slice(0, 22);
}

function getLocalizedCategoryLabel(
  cat: ProductCategory,
  language: Language
): string {
  const map: Record<ProductCategory, { fr: string; de: string; en: string }> = {
    ebikes: { fr: 'Vélos électriques', de: 'E-Bikes', en: 'E-Bikes' },
    quadricycles: { fr: 'Quadricycles L6e/L7e', de: 'Leichtmobile L6e/L7e', en: 'Quadricycles L6e/L7e' },
    electric_scooters: { fr: 'Scooters & Motos', de: 'E-Roller & Motorräder', en: 'E-Scooters & E-Motos' },
    scooters: { fr: 'Trottinettes', de: 'E-Tretroller', en: 'Kick Scooters' },
    evolutive: { fr: 'Mobilité évolutive', de: 'Mitwachsende Mobilität', en: 'Adaptive Mobility' },
    accessories: { fr: 'Batteries & Accessoires', de: 'Akkus & Zubehör', en: 'Batteries & Accessories' },
  };
  return map[cat]?.[language] ?? cat;
}

export function HomeView({
  language,
  currency,
  companyName,
  cityLabel,
  products,
  campaigns,
  appliedPromoCode,
  onApplyPromoCode,
  onExploreCatalog,
  onOpenCompliance,
  onOpenGarage,
  onOpenCompare,
  onSelectProduct,
  onAddToCart,
}: HomeViewProps) {
  const [motionPaused, setMotionPaused] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) setMotionPaused(true);
  }, []);

  const liveCampaign = useMemo(
    () => resolveActiveSeasonalCampaign(campaigns),
    [campaigns]
  );

  // Pick 3 diverse flagship vehicles from real store catalog
  const featured = useMemo(() => {
    const picks: Product[] = [];
    const preferredCats: ProductCategory[] = [
      'quadricycles',
      'ebikes',
      'electric_scooters',
      'scooters',
    ];
    for (const cat of preferredCats) {
      const candidate = products.find(
        (p) => p.category === cat && p.inStock && p.image
      );
      if (candidate && !picks.some((x) => x.id === candidate.id)) {
        picks.push(candidate);
      }
      if (picks.length >= 3) break;
    }
    if (picks.length < 3) {
      for (const p of products) {
        if (!picks.some((x) => x.id === p.id)) picks.push(p);
        if (picks.length >= 3) break;
      }
    }
    return picks;
  }, [products]);

  const editorialUniverses: Array<{
    id: ProductCategory;
    title: string;
    spec: string;
    image: string;
    count: number;
  }> = useMemo(() => {
    const countFor = (cat: ProductCategory) =>
      products.filter(
        (p) => p.category === cat || (p.extraCategories || []).includes(cat)
      ).length;
    return [
      {
        id: 'ebikes',
        title: getLocalizedCategoryLabel('ebikes', language),
        spec: 'EN 15194 · 25 km/h',
        image: ebikeEditorialImg,
        count: countFor('ebikes'),
      },
      {
        id: 'electric_scooters',
        title: getLocalizedCategoryLabel('electric_scooters', language),
        spec: 'AM / L1e · A1 / L3e',
        image: escooterEditorialImg,
        count: countFor('electric_scooters'),
      },
      {
        id: 'quadricycles',
        title: getLocalizedCategoryLabel('quadricycles', language),
        spec: 'L6e / L7e · 45–80 km/h',
        image: quadricycleEditorialImg,
        count: countFor('quadricycles'),
      },
      {
        id: 'scooters',
        title: getLocalizedCategoryLabel('scooters', language),
        spec: 'CE · Urbain & GT',
        image: emotoEditorialImg,
        count: countFor('scooters'),
      },
      {
        id: 'accessories',
        title: getLocalizedCategoryLabel('accessories', language),
        spec: 'UE 2023/1542 · Batteries',
        image: batteryEditorialImg,
        count: countFor('accessories'),
      },
    ];
  }, [products, language]);

  const copy = useMemo(() => {
    if (language === 'de') {
      return {
        kicker: `${companyName} · ${cityLabel} & München`,
        title: 'Europäische Elektromobilität mit Präzision.',
        subtitle:
          'Zugelassene E-Bikes, E-Roller AM/L1e & A1/L3e, Leichtmobile L6e/L7e und zertifizierte Batterien – bereit für den digitalen EU-Batteriepass 2023/1542.',
        primaryCta: 'Katalog entdecken',
        secondaryCta: 'EU-Konformität & Batteriepass',
        pause: 'Animation pausieren',
        play: 'Animation starten',
        featuredTitle: 'Ausgewählte Fahrzeuge',
        featuredSub: 'Direkt aus unserem realen Lagerbestand in Frankreich & Deutschland.',
        viewAll: 'Gesamten Katalog ansehen',
        universesTitle: 'Alle Produktwelten',
        universesSub: 'Homologierte Fahrzeuge und kompatibles Zubehör auf einen Blick.',
        models: 'Modelle',
        inStock: 'auf Lager',
        preorder: 'Reservierung',
        inclVat: 'inkl. MwSt.',
        addToBag: 'In den Warenkorb',
        craftTitle: 'Rückverfolgbarkeit & EU-Standards',
        craftSub:
          'Jedes Fahrzeug wird mit serieller Dokumentation, COC-Zertifikat und transparenter EU-MwSt. ausgeliefert.',
        pillars: [
          {
            num: '01',
            title: 'Serielles ERP & BOM-Bestand',
            desc: 'Echtzeit-Synchronisation von Fahrzeugen, Batterien und Ladegeräten ab den Lagern Sélestat (FR-SEL) und München (DE-MUN).',
            accent: 'text-[#2563EB]',
          },
          {
            num: '02',
            title: 'EU-Batteriepass 2023/1542',
            desc: 'QR-Pass gemäß Art. 77 mit Zellchemie, Recyclinganteil, CO₂-Fußabdruck und ADR-Recyclinghinweisen.',
            accent: 'text-[#10B981]',
          },
          {
            num: '03',
            title: 'Automatisierte OSS-USt.',
            desc: 'Rechtskonforme Berechnung für FR, DE, BE, ES, IT und NL mit 10-jähriger Rechnungsarchivierung.',
            accent: 'text-[#0F172A] dark:text-slate-200',
          },
        ],
        quickGarage: 'Meine Garage & COC',
        quickCompare: 'Direktvergleich',
        quickCompliance: 'Batteriepass-Register',
      };
    }
    if (language === 'en') {
      return {
        kicker: `${companyName} · ${cityLabel} & Munich`,
        title: 'European electric mobility, engineered precisely.',
        subtitle:
          'Homologated e-bikes, AM/L1e & A1/L3e scooters, L6e/L7e quadricycles, and certified traction batteries ready for EU 2023/1542 Battery Passports.',
        primaryCta: 'Explore catalog',
        secondaryCta: 'EU Compliance & Passport',
        pause: 'Pause motion',
        play: 'Play motion',
        featuredTitle: 'Featured Collection',
        featuredSub: 'Drawn live from our real inventory across France and Germany.',
        viewAll: 'View full catalog',
        universesTitle: 'Explore by Universe',
        universesSub: 'Homologated electric vehicles and guaranteed compatible accessories.',
        models: 'models',
        inStock: 'in stock',
        preorder: 'Pre-order',
        inclVat: 'incl. VAT',
        addToBag: 'Add to bag',
        craftTitle: 'Traceability & EU Compliance',
        craftSub:
          'Every vehicle ships with serialized documentation, COC certificate, and automated cross-border EU VAT.',
        pillars: [
          {
            num: '01',
            title: 'Serialized BOM ERP',
            desc: 'Real-time synchronization across vehicles, shared batteries, and chargers from Sélestat (FR-SEL) and Munich (DE-MUN).',
            accent: 'text-[#2563EB]',
          },
          {
            num: '02',
            title: 'EU 2023/1542 Passport',
            desc: 'Scannable Art. 77 QR battery passport covering chemistry, recycled content, carbon footprint, and ADR recycling.',
            accent: 'text-[#10B981]',
          },
          {
            num: '03',
            title: 'Automated OSS VAT',
            desc: 'Compliant EU VAT rules across FR, DE, BE, ES, IT, and NL with 10-year invoice archiving.',
            accent: 'text-[#0F172A] dark:text-slate-200',
          },
        ],
        quickGarage: 'My Garage & COC',
        quickCompare: 'Side-by-side Compare',
        quickCompliance: 'Battery Passport Registry',
      };
    }
    return {
      kicker: `${companyName} · ${cityLabel} & Munich`,
      title: 'Mobilité électrique européenne de précision.',
      subtitle:
        'Vélos électriques EN 15194, scooters AM/L1e & A1/L3e, quadricycles L6e/L7e et batteries certifiées prêtes pour le passeport numérique UE 2023/1542.',
      primaryCta: 'Découvrir le catalogue',
      secondaryCta: 'Conformité UE & Passeport',
      pause: 'Mettre en pause',
      play: 'Relancer',
      featuredTitle: 'Sélection éditoriale',
      featuredSub: 'Issue directement de nos stocks réels en France et en Allemagne.',
      viewAll: 'Voir tout le catalogue',
      universesTitle: 'Univers & homologations',
      universesSub: 'Véhicules homologués route et accessoires garantis compatibles.',
      models: 'modèles',
      inStock: 'en stock',
      preorder: 'Réservation',
      inclVat: 'TTC',
      addToBag: 'Ajouter au panier',
      craftTitle: 'Traçabilité & exigences européennes',
      craftSub:
        'Chaque véhicule est livré avec suivi sérialisé, certificat COC et facturation TVA intracommunautaire conforme.',
      pillars: [
        {
          num: '01',
          title: 'ERP sérialisé & stock BOM',
          desc: 'Synchronisation temps réel des véhicules, batteries partagées et chargeurs depuis Sélestat (FR-SEL) et Munich (DE-MUN).',
          accent: 'text-[#2563EB]',
        },
        {
          num: '02',
          title: 'Passeport Batterie UE 2023/1542',
          desc: 'QR code Art. 77 détaillant chimie, contenu recyclé, empreinte carbone et filière de recyclage ADR.',
          accent: 'text-[#10B981]',
        },
        {
          num: '03',
          title: 'TVA automatisée OSS',
          desc: 'Calcul transparent FR 20 %, DE 19 %, BE/ES/NL 21 %, IT 22 % et archivage légal des factures 10 ans.',
          accent: 'text-[#0F172A] dark:text-slate-200',
        },
      ],
      quickGarage: 'Mon Garage & COC',
      quickCompare: 'Comparateur côte à côte',
      quickCompliance: 'Registre Passeports UE',
    };
  }, [language, companyName, cityLabel]);

  const ribbonStatements = [
    language === 'de'
      ? 'Direktversand ab Lager Sélestat (FR-SEL) & München (DE-MUN)'
      : language === 'en'
      ? 'Direct dispatch from Sélestat (FR-SEL) & Munich (DE-MUN) hubs'
      : 'Expédition directe depuis Sélestat (FR-SEL) & Munich (DE-MUN)',
    language === 'de'
      ? 'EU-Batteriepass 2023/1542 Art. 77 ab 18. Feb. 2027'
      : language === 'en'
      ? 'EU 2023/1542 Art. 77 Battery Passport ready (18 Feb 2027)'
      : 'Passeport Batterie UE 2023/1542 Art. 77 (18 fév. 2027)',
    'FR 20% · DE 19% · BE/ES/NL 21% · IT 22%',
    language === 'de'
      ? '14 Tage gesetzliches EU-Widerrufsrecht'
      : language === 'en'
      ? '14-day EU statutory right of withdrawal'
      : 'Droit de rétractation européen 14 jours',
  ];

  const heroBannerSrc = liveCampaign?.bannerImageUrl || heroEditorialImg;

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* 1. Editorial Hero with Ken Burns Motion & Pause Control */}
      <section className="relative w-full overflow-hidden bg-[#0F172A] text-white">
        <div className="relative min-h-[520px] lg:min-h-[600px] max-w-[1440px] mx-auto flex items-end">
          <img
            src={heroBannerSrc}
            alt={liveCampaign?.title || copy.title}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover object-center editorial-ken-burns ${
              motionPaused ? 'editorial-ken-burns-paused' : ''
            }`}
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0B1120]/95 via-[#0B1120]/55 to-[#0B1120]/20"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-[1280px] mx-auto px-5 md:px-8 pb-12 sm:pb-14 pt-24 sm:pt-28 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-2xl space-y-5">
              <p className="text-xs font-medium tracking-[0.12em] uppercase text-slate-300">
                {copy.kicker}
                {liveCampaign?.badgeText ? ` · ${liveCampaign.badgeText}` : ''}
              </p>
              <h1 className="text-[clamp(2.1rem,4.4vw,3.65rem)] font-bold leading-[1.08] tracking-tight text-white">
                {liveCampaign?.title || copy.title}
              </h1>
              <p className="text-base md:text-lg text-slate-200 leading-relaxed max-w-xl">
                {liveCampaign?.subtitle || copy.subtitle}
              </p>
              <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onExploreCatalog('all')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0F172A] bg-white hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{copy.primaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onOpenCompliance}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white border border-white/30 hover:bg-white/10 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-[#10B981]" />
                  <span>{copy.secondaryCta}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMotionPaused((p) => !p)}
              aria-pressed={motionPaused}
              className="self-start lg:self-end inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-black/45 hover:bg-black/65 border border-white/25 rounded-md backdrop-blur-sm transition-colors cursor-pointer"
            >
              {motionPaused ? (
                <Play className="w-3.5 h-3.5" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
              <span>{motionPaused ? copy.play : copy.pause}</span>
            </button>
          </div>
        </div>

        {/* Smooth promotional marquee ribbon honoring reduced-motion & pause control */}
        <div className="border-t border-white/15 bg-[#0B1120] py-3 overflow-hidden">
          <div
            className={`flex whitespace-nowrap w-max editorial-marquee-track ${
              motionPaused ? 'editorial-marquee-paused' : ''
            }`}
          >
            {[...ribbonStatements, ...ribbonStatements].map((txt, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-6 px-6 text-xs text-slate-300 tracking-wide"
              >
                <span>{txt}</span>
                <span aria-hidden="true" className="text-[#10B981]">
                  ·
                </span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Optional Seasonal Campaign Video / Promo Showcase */}
      {campaigns.length > 0 && (
        <div className="max-w-[1280px] mx-auto px-5 md:px-8">
          <SeasonalCampaignBanner
            displayMode="banner_only"
            campaigns={campaigns}
            products={products}
            language={language}
            currency={currency}
            appliedPromoCode={appliedPromoCode}
            onApplyPromoCode={onApplyPromoCode}
            onSelectProduct={onSelectProduct}
            onAddToCart={onAddToCart}
          />
        </div>
      )}

      {/* 2. Featured Collection Grid (3-column uniform editorial aspect ratio) */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A] dark:text-white">
              {copy.featuredTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {copy.featuredSub}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onExploreCatalog('all')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:text-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{copy.viewAll}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 lg:gap-8">
          {featured.map((item) => {
            const homBadge = formatHomologationBadge(item.homologation[language]);
            const inStockReal = item.inStock && item.stockCount > 0;
            return (
              <article
                key={item.id}
                className="group flex flex-col bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
              >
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
                <div className="p-6 flex flex-col flex-1 justify-between gap-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="truncate">
                        {getLocalizedCategoryLabel(item.category, language)}
                      </span>
                      <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[#0F172A] dark:text-slate-200 shrink-0">
                        {homBadge}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(item)}
                      className="block text-left text-lg font-semibold text-[#0F172A] dark:text-white hover:text-[#2563EB] transition-colors cursor-pointer"
                    >
                      {item.name[language]}
                    </button>
                    <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                      {item.subtitle[language]}
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums pt-3 border-t border-slate-100 dark:border-slate-800">
                      <span>{item.highlights.range[language]}</span>
                      <span>·</span>
                      <span>{item.highlights.power[language]}</span>
                      <span>·</span>
                      <span
                        className={
                          inStockReal
                            ? 'text-[#10B981] font-medium'
                            : 'text-amber-600 dark:text-amber-400'
                        }
                      >
                        {inStockReal
                          ? `${item.stockCount} ${copy.inStock}`
                          : copy.preorder}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-lg font-semibold font-mono tabular-nums text-[#0F172A] dark:text-white">
                          {formatPrice(item.priceEur, currency, language)}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {copy.inclVat} · {item.vatRatePercent ?? (language === 'de' ? 19 : 20)}%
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
                        className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {copy.addToBag}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. Editorial Universe Cards using copied _import_v2 assets */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 space-y-6">
        <div className="space-y-1.5 border-b border-slate-200 dark:border-slate-800 pb-5">
          <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A] dark:text-white">
            {copy.universesTitle}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {copy.universesSub}
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {editorialUniverses.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => onExploreCatalog(u.id)}
              className="group relative aspect-[4/3] lg:aspect-[3/4] rounded-lg overflow-hidden bg-[#0F172A] text-left cursor-pointer border border-slate-200 dark:border-slate-800"
            >
              <img
                src={u.image}
                alt={u.title}
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-[#0B1120]/90 via-[#0B1120]/30 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 p-4 space-y-1">
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#10B981]">
                  {u.spec}
                </p>
                <p className="text-sm font-semibold text-white leading-snug">
                  {u.title}
                </p>
                <p className="text-[11px] font-mono text-slate-300 tabular-nums">
                  {u.count} {copy.models}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Craftsmanship & EU Traceability Pillars */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 pb-4">
        <div className="border-t border-slate-200 dark:border-slate-800 pt-14 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
          <div className="lg:col-span-4 space-y-4">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A] dark:text-white">
              {copy.craftTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {copy.craftSub}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={onOpenCompare}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>{copy.quickCompare}</span>
              </button>
              <button
                type="button"
                onClick={onOpenGarage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <CarFront className="w-3.5 h-3.5 text-[#10B981]" />
                <span>{copy.quickGarage}</span>
              </button>
              <button
                type="button"
                onClick={onOpenCompliance}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-[#0F172A] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#10B981]" />
                <span>{copy.quickCompliance}</span>
              </button>
            </div>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-8">
            {copy.pillars.map((pillar) => (
              <div key={pillar.num} className="space-y-2.5">
                <p className={`font-mono text-xs tabular-nums ${pillar.accent}`}>
                  {pillar.num}
                </p>
                <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">
                  {pillar.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {pillar.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
