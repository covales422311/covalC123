import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ShieldCheck,
  Truck,
  Wrench,
  Bike,
  CarFront,
  Zap,
  Sparkles,
  Package,
  Gauge,
} from 'lucide-react';
import type { TranslationDictionary } from '../i18n/translations';
import type {
  HeroMediaSettings,
  HomeSectionLayoutConfig,
  ProductCategory,
} from '../types/store';
import {
  getHomeContainerClass,
  resolveSectionTargetHeightPx,
} from '../utils/homeLayout';
import { parseSafeVideoSource } from '../utils/videoUrl';
import { ProductImage } from './ProductImage';

interface HeroSectionProps {
  t: TranslationDictionary;
  companyName: string;
  cityLabel: string;
  heroMedia?: HeroMediaSettings;
  layoutConfig?: HomeSectionLayoutConfig;
  onExploreCatalog: () => void;
  onExploreQuadricycles: () => void;
  onQuickCategory?: (category: ProductCategory, subQuery?: string) => void;
}

const FALLBACK_HERO_IMG =
  '/src/assets/images/hero_coval_mobility_1795076865885.jpg';

export function HeroSection({
  t,
  companyName,
  cityLabel,
  heroMedia,
  layoutConfig,
  onExploreCatalog,
  onExploreQuadricycles,
  onQuickCategory,
}: HeroSectionProps) {
  const slides =
    heroMedia?.slides && heroMedia.slides.length > 0
      ? heroMedia.slides
      : [
          {
            id: 'default-slide',
            url: FALLBACK_HERO_IMG,
            caption: `${cityLabel} · EN 15194 & L6e-BP`,
          },
        ];

  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    setVideoError(false);
  }, [heroMedia?.videoUrl]);

  const parsedVideo =
    heroMedia?.mode === 'video' ? parseSafeVideoSource(heroMedia.videoUrl) : null;
  const isVideoMode = Boolean(parsedVideo) && !videoError;
  const autoplayMs =
    Math.max(2, Math.min(30, heroMedia?.autoplaySeconds || 5)) * 1000;

  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (activeSlideIndex >= slides.length) {
      setActiveSlideIndex(0);
    }
  }, [slides.length, activeSlideIndex]);

  useEffect(() => {
    if (isVideoMode || slides.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveSlideIndex((prev) => (prev + 1) % slides.length);
    }, autoplayMs);
    return () => window.clearInterval(timer);
  }, [isVideoMode, slides.length, isPaused, autoplayMs]);

  const currentSlide = slides[activeSlideIndex] || slides[0];

  const reassurances = [
    {
      icon: Wrench,
      title: t.hero.reassurance1Title,
      sub: t.hero.reassurance1Sub,
    },
    {
      icon: ShieldCheck,
      title: t.hero.reassurance2Title,
      sub: t.hero.reassurance2Sub,
    },
    {
      icon: Truck,
      title: t.hero.reassurance3Title,
      sub: t.hero.reassurance3Sub,
    },
    {
      icon: RotateCcw,
      title: t.hero.reassurance4Title,
      sub: t.hero.reassurance4Sub,
    },
  ];

  const urbanCategories: Array<{
    cat: ProductCategory;
    sub?: string;
    label: string;
    icon: typeof Bike;
  }> = [
    { cat: 'ebikes', label: t.catalog.ebikes, icon: Bike },
    { cat: 'quadricycles', label: 'VSP Électriques (L6e)', icon: CarFront },
    { cat: 'electric_scooters', label: t.catalog.electricScooters, icon: Gauge },
    { cat: 'scooters', label: t.catalog.scooters, icon: Zap },
    { cat: 'evolutive', label: t.catalog.evolutive, icon: Sparkles },
    { cat: 'accessories', label: 'Cargo, Remorques & Pièces', icon: Package },
  ];

  return (
    <section
      id="top"
      className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-[var(--brand-primary,#0F172A)] to-emerald-950 text-white border-b border-slate-800"
    >
      {/* Immersive Full-Bleed Background Video Layer (gyroroue-shop.fr inspiration when Video Mode active) */}
      {isVideoMode && parsedVideo && (
        <div
          className="absolute inset-0 z-0 pointer-events-none overflow-hidden"
          aria-hidden="true"
        >
          {parsedVideo.kind === 'youtube' ? (
            <iframe
              src={parsedVideo.src}
              title={`${companyName} Hero Video`}
              allow="autoplay; encrypted-media"
              className="w-full h-full scale-125 object-cover opacity-35"
            />
          ) : (
            <video
              key={parsedVideo.src}
              src={parsedVideo.src}
              poster={heroMedia?.videoPosterUrl || FALLBACK_HERO_IMG}
              onError={() => setVideoError(true)}
              autoPlay
              muted
              loop
              playsInline
              className="w-full h-full object-cover opacity-35"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-slate-950/50" />
        </div>
      )}

      <div
        className={`relative z-10 ${getHomeContainerClass(
          layoutConfig?.containerWidth
        )} mx-auto px-4 sm:px-6 lg:px-8`}
        style={{
          paddingTop: `${layoutConfig?.verticalPaddingPx ?? 40}px`,
          paddingBottom: `${layoutConfig?.verticalPaddingPx ?? 40}px`,
        }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-5 min-w-0 flex flex-col justify-center py-2">
            <p className="text-xs font-semibold tracking-wide text-emerald-300 mb-3">
              {t.hero.kicker}
            </p>
            <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-white leading-[1.12] text-balance mb-4 break-words">
              {t.hero.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl mb-6">
              {t.hero.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 mb-6">
              <button
                type="button"
                onClick={onExploreCatalog}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3 bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white text-sm font-semibold rounded-lg transition-colors whitespace-normal sm:whitespace-nowrap text-center cursor-pointer min-h-[44px] shadow-sm"
              >
                <span>{t.hero.ctaPrimary}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={onExploreQuadricycles}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 text-white border border-white/25 text-sm font-semibold rounded-lg transition-colors whitespace-normal sm:whitespace-nowrap text-center cursor-pointer min-h-[44px]"
              >
                {t.hero.ctaSecondary}
              </button>
            </div>

            {/* Urban Mobility Quick Category Strip */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/15">
              {urbanCategories.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      if (onQuickCategory) {
                        onQuickCategory(item.cat, item.sub);
                      } else if (item.cat === 'quadricycles') {
                        onExploreQuadricycles();
                      } else {
                        onExploreCatalog();
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] sm:text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    <Icon className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Hero Visual: Dynamic Sliding Photo Carousel or Interactive Video Player */}
          <div className="lg:col-span-7 min-w-0">
            <div
              className="relative h-full min-h-[260px] sm:min-h-[320px] rounded-xl overflow-hidden border border-white/15 bg-slate-900 group shadow-2xl"
              style={{
                minHeight: `${
                  resolveSectionTargetHeightPx(layoutConfig, 'hero') ?? 420
                }px`,
              }}
              onMouseEnter={() => setIsPaused(true)}
              onMouseLeave={() => setIsPaused(false)}
            >
              {isVideoMode && parsedVideo ? (
                parsedVideo.kind === 'youtube' ? (
                  <iframe
                    src={parsedVideo.src}
                    title={`${companyName} Showcase Video`}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full min-h-[260px] border-0"
                    style={{
                      minHeight: `${
                        resolveSectionTargetHeightPx(layoutConfig, 'hero') ?? 420
                      }px`,
                    }}
                  />
                ) : (
                  <video
                    key={parsedVideo.src}
                    src={parsedVideo.src}
                    poster={heroMedia?.videoPosterUrl || FALLBACK_HERO_IMG}
                    onError={() => setVideoError(true)}
                    autoPlay
                    muted
                    loop
                    playsInline
                    controls
                    className="w-full h-full object-cover min-h-[260px]"
                    style={{
                      minHeight: `${
                        resolveSectionTargetHeightPx(layoutConfig, 'hero') ?? 420
                      }px`,
                    }}
                  />
                )
              ) : (
                <>
                  {slides.map((slide, idx) => (
                    <div
                      key={`${slide.id}-${idx}`}
                      className={`absolute inset-0 transition-opacity duration-700 ${
                        idx === activeSlideIndex
                          ? 'opacity-100 z-10'
                          : 'opacity-0 z-0 pointer-events-none'
                      }`}
                    >
                      <ProductImage
                        src={slide.url}
                        alt={
                          slide.caption ||
                          `${companyName} ${cityLabel} showroom`
                        }
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}

                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent pointer-events-none z-20" />

                  {slides.length > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Slide précédent"
                        onClick={() =>
                          setActiveSlideIndex(
                            (prev) => (prev - 1 + slides.length) % slides.length
                          )
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-slate-900/65 hover:bg-slate-900/90 text-white flex items-center justify-center border border-white/20 transition-opacity cursor-pointer"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Slide suivant"
                        onClick={() =>
                          setActiveSlideIndex(
                            (prev) => (prev + 1) % slides.length
                          )
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-slate-900/65 hover:bg-slate-900/90 text-white flex items-center justify-center border border-white/20 transition-opacity cursor-pointer"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}

                  <div className="absolute bottom-3 left-3 right-3 sm:bottom-6 sm:left-6 sm:right-6 z-30 flex flex-wrap items-center justify-between gap-2.5 text-white">
                    <div className="max-w-full text-xs sm:text-sm font-medium bg-slate-950/55 backdrop-blur-xs px-3 py-1.5 rounded-lg border border-white/15 break-words">
                      <span className="font-semibold">
                        {currentSlide?.caption || `${companyName} · ${cityLabel}`}
                      </span>
                      {!(currentSlide?.caption || '').match(/EN\s*15194|L6e/i) && (
                        <>
                          <span className="mx-2 text-white/60" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-white/90">EN 15194 &amp; L6e-BP</span>
                        </>
                      )}
                    </div>

                    {slides.length > 1 && (
                      <div className="flex items-center gap-1.5 bg-slate-950/55 backdrop-blur-xs px-2.5 py-1.5 rounded-full border border-white/15">
                        {slides.map((s, idx) => (
                          <button
                            key={`${s.id}-dot-${idx}`}
                            type="button"
                            aria-label={`Aller à la diapositive ${idx + 1}`}
                            onClick={() => setActiveSlideIndex(idx)}
                            className={`h-2 rounded-full transition-all cursor-pointer ${
                              idx === activeSlideIndex
                                ? 'w-5 bg-white'
                                : 'w-2 bg-white/45 hover:bg-white/80'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Reassurance Strip directly below Hero Split */}
        <div
          className={`mt-8 pt-6 border-t border-white/15 grid grid-cols-1 sm:grid-cols-2 ${
            layoutConfig?.desktopColumns === 3
              ? 'lg:grid-cols-3'
              : layoutConfig?.desktopColumns === 5
              ? 'lg:grid-cols-5'
              : layoutConfig?.desktopColumns === 6
              ? 'lg:grid-cols-6'
              : 'lg:grid-cols-4'
          } gap-5`}
        >
          {reassurances.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3">
                <div className="p-2 rounded-lg bg-white/10 text-emerald-300 border border-white/15 shrink-0">
                  <Icon className="w-4 h-4" strokeWidth={1.75} />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                    {item.sub}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
