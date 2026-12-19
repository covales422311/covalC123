import { useEffect, useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import type { AppView, CampaignItem, CatalogItem, Locale } from '../types';
import { categoryLabel, TRANSLATIONS } from '../i18n';
import { formatBatteryCap, formatEur } from '../utils/format';
import { ProductVisual } from './ProductVisual';

interface HomeViewProps {
  locale: Locale;
  campaigns: CampaignItem[];
  catalog: CatalogItem[];
  ossActive: boolean;
  onNavigate: (view: AppView, category?: string) => void;
  onSelectProduct: (item: CatalogItem) => void;
  onAddToCart: (item: CatalogItem) => void;
}

export function HomeView({
  locale,
  campaigns,
  catalog,
  ossActive,
  onNavigate,
  onSelectProduct,
  onAddToCart,
}: HomeViewProps) {
  const t = TRANSLATIONS[locale];
  const [motionPaused, setMotionPaused] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) setMotionPaused(true);
  }, []);

  const liveCampaign = campaigns.find((c) => c.computedStatus === 'live') ?? campaigns[0];
  const featured = catalog.filter((p) => p.imageUrl !== null).slice(0, 3);

  const ribbonStatements = [
    locale === 'de'
      ? 'Direktversand ab Lager Lyon & München'
      : locale === 'en'
        ? 'Direct dispatch from Lyon & Munich hubs'
        : 'Expédition directe depuis Lyon & Munich',
    locale === 'de'
      ? 'EU-Batteriepass 2023/1542 Art. 77 ab 18. Feb. 2027'
      : locale === 'en'
        ? 'EU 2023/1542 Art. 77 Battery Passport ready (18 Feb 2027)'
        : 'Passeport Batterie UE 2023/1542 Art. 77 (18 fév. 2027)',
    ossActive
      ? locale === 'de'
        ? 'EU-OSS-MwSt.-Automatik aktiv (> 10.000 € Schwelle)'
        : locale === 'en'
          ? 'EU OSS VAT automation active (> €10,000 threshold)'
          : 'TVA intracommunautaire OSS active (seuil 10 000 € dépassé)'
      : 'FR 20% · DE 19% · BE/ES/NL 21% · IT 22%',
    locale === 'de'
      ? '14 Tage gesetzliches EU-Widerrufsrecht'
      : locale === 'en'
        ? '14-day EU statutory right of withdrawal'
        : 'Droit de rétractation européen 14 jours',
  ];

  return (
    <div className="space-y-20">
      {/* 1. Editorial Hero with Programmable Seasonal Showcase & Motion Control */}
      <section className="relative w-full overflow-hidden bg-[#0F172A] text-white">
        <div className="relative min-h-[540px] lg:min-h-[600px] max-w-[1440px] mx-auto flex items-end">
          <img
            src={liveCampaign?.imageUrl || '/src/assets/images/hero_emobility_europe_1797680979507.jpg'}
            alt={liveCampaign?.title[locale] || t.hero.title}
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover object-center editorial-ken-burns ${
              motionPaused ? 'editorial-ken-burns-paused' : ''
            }`}
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0B1120]/95 via-[#0B1120]/55 to-[#0B1120]/20"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full max-w-[1280px] mx-auto px-5 md:px-8 pb-14 pt-28 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-2xl space-y-5">
              <p className="text-xs font-medium tracking-[0.12em] uppercase text-slate-300">
                {t.hero.kicker}
                {liveCampaign ? ` · ${liveCampaign.seasonTag[locale]}` : ''}
              </p>
              <h1 className="text-[clamp(2.15rem,4.4vw,3.65rem)] font-bold leading-[1.08] tracking-tight text-white">
                {t.hero.title}
              </h1>
              <p className="text-base md:text-lg text-slate-200 leading-relaxed max-w-xl">
                {liveCampaign ? liveCampaign.subtitle[locale] : t.hero.subtitle}
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('catalog', liveCampaign?.targetCategory || 'all')}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#0F172A] bg-white hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{t.hero.primaryCta}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('compliance')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white border border-white/30 hover:bg-white/10 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.hero.secondaryCta}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMotionPaused((p) => !p)}
              aria-pressed={motionPaused}
              className="self-start lg:self-end inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-black/45 hover:bg-black/65 border border-white/25 rounded-md backdrop-blur-sm transition-colors cursor-pointer"
            >
              {motionPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{motionPaused ? t.hero.play : t.hero.pause}</span>
            </button>
          </div>
        </div>

        {/* Smooth promotional marquee ribbon honoring reduced-motion & pause control */}
        <div className="border-t border-white/15 bg-[#0B1120] py-3 overflow-hidden">
          <div className={`flex whitespace-nowrap w-max editorial-marquee-track ${motionPaused ? 'editorial-marquee-paused' : ''}`}>
            {[...ribbonStatements, ...ribbonStatements].map((txt, idx) => (
              <span key={idx} className="inline-flex items-center gap-6 px-6 text-xs text-slate-300 tracking-wide">
                <span>{txt}</span>
                <span aria-hidden="true" className="text-[#10B981]">·</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Featured Collection Grid (3-column uniform aspect ratio) */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div className="space-y-1.5">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A] dark:text-white">
              {t.sections.featuredTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">{t.sections.featuredSub}</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:text-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{t.nav.catalog}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {featured.map((item) => (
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
                  imageUrl={item.imageUrl}
                  alt={item.name[locale]}
                  category={item.category}
                  sku={item.sku}
                  accent={item.visualAccent}
                  className="transition-transform duration-500 group-hover:scale-[1.03]"
                />
              </button>
              <div className="p-6 flex flex-col flex-1 justify-between gap-5">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{categoryLabel(item.category, locale)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.homologation.replace(/_/g, ' ')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(item)}
                    className="block text-left text-lg font-semibold text-[#0F172A] dark:text-white hover:text-[#2563EB] transition-colors cursor-pointer"
                  >
                    {item.name[locale]}
                  </button>
                  <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">{item.subtitle[locale]}</p>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-4 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums pt-3 border-t border-slate-100 dark:border-slate-800">
                    {item.rangeKm && <span>{item.rangeKm} km</span>}
                    {item.batteryWh && <span>{formatBatteryCap(item.batteryWh)}</span>}
                    <span>{item.availability.bomConstrainedAvailable} {t.product.inStock.toLowerCase()}</span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-lg font-semibold font-mono tabular-nums text-[#0F172A] dark:text-white">
                        {formatEur(item.priceTtc, locale)}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {t.product.inclVat} · {item.tax.vatRatePct}% {item.tax.market}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddToCart(item)}
                      disabled={item.availability.bomConstrainedAvailable <= 0}
                      className="px-4 py-2 text-xs font-medium text-white bg-[#0F172A] dark:bg-[#2563EB] hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t.product.addToBag}
                    </button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. Craftsmanship & EU Traceability Pillars */}
      <section className="max-w-[1280px] mx-auto px-5 md:px-8">
        <div className="border-t border-slate-200 dark:border-slate-800 pt-14 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-4 space-y-3">
            <h2 className="text-2xl md:text-3xl font-semibold tracking-tight text-[#0F172A] dark:text-white">
              {t.sections.craftTitle}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.sections.craftSub}
            </p>
          </div>
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-2.5">
              <p className="font-mono text-xs text-[#2563EB] tabular-nums">01</p>
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">Serialized BOM ERP</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Shared BP-2400 battery modules synchronize virtual availability across standalone packs and L1e/L3e vehicles in real time.
              </p>
            </div>
            <div className="space-y-2.5">
              <p className="font-mono text-xs text-[#10B981] tabular-nums">02</p>
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">EU 2023/1542 Passport</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Every traction battery carries a scannable QR passport detailing chemistry, recycled content, carbon footprint, and ADR recycling.
              </p>
            </div>
            <div className="space-y-2.5">
              <p className="font-mono text-xs text-[#0F172A] dark:text-slate-300 tabular-nums">03</p>
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-white">Automated OSS VAT</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Transparent tax computation across France, Germany, and the EU with Lyon and Munich stock routing and 10-year invoice archiving.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
