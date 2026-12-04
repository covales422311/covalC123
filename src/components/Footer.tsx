import type {
  Currency,
  Language,
  ProductCategory,
  StoreSettings,
} from '../types/store';
import type { TranslationDictionary } from '../i18n/translations';
import type { LegalDocId } from './LegalPagesModal';
import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import { X, MessageCircle, Cookie } from 'lucide-react';

export type InfoModalType = 'warranty' | 'delivery' | 'l6e' | null;

interface FooterProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  currency: Currency;
  onCurrencyChange: (curr: Currency) => void;
  onSelectCategory: (cat: ProductCategory) => void;
  onOpenInfo: (info: InfoModalType) => void;
  onOpenLegal: (doc: LegalDocId) => void;
  onOpenCookieSettings: () => void;
  settings?: StoreSettings;
  t: TranslationDictionary;
}

export function Footer({
  language,
  onLanguageChange,
  currency,
  onCurrencyChange,
  onSelectCategory,
  onOpenInfo,
  onOpenLegal,
  onOpenCookieSettings,
  settings = DEFAULT_STORE_SETTINGS,
  t,
}: FooterProps) {
  const legal = settings.legal;
  const branding = settings.branding;
  const logoHeightPx = Math.min(96, Math.max(24, branding?.logoHeightPx || 40));
  const whatsappClean = legal.whatsappNumber.replace(/[^\d]/g, '');

  const legalLabels: Record<
    LegalDocId,
    { fr: string; de: string; en: string }
  > = {
    mentions: {
      fr: 'Mentions légales',
      de: 'Impressum',
      en: 'Legal Notice',
    },
    cgv: {
      fr: 'Conditions Générales de Vente (CGV)',
      de: 'Allgemeine Geschäftsbedingungen (AGB)',
      en: 'Terms & Conditions of Sale',
    },
    shipping_returns: {
      fr: 'Livraison & Retour sous 14 jours',
      de: 'Versand & 14 Tage Widerrufsrecht',
      en: 'Delivery & 14-Day Returns',
    },
    privacy: {
      fr: 'Politique de confidentialité (RGPD)',
      de: 'Datenschutzerklärung (DSGVO)',
      en: 'Privacy Policy (GDPR)',
    },
  };

  const cookieButtonLabel: Record<Language, string> = {
    fr: 'Gestion des cookies (CMP)',
    de: 'Cookie-Einstellungen (CMP)',
    en: 'Cookie Preferences (CMP)',
  };

  return (
    <footer className="bg-[var(--brand-primary,#0F172A)] text-slate-300">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-white/15">
          {/* Brand & Dynamic French HQ Info */}
          <div className="lg:col-span-4 min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5 text-lg sm:text-xl font-bold tracking-tight text-white min-w-0">
              {branding?.logoUrl && (
                <img
                  src={branding.logoUrl}
                  alt={branding.logoAlt || legal.companyName}
                  style={{ height: `${logoHeightPx}px` }}
                  className="max-w-[140px] sm:max-w-[220px] max-h-[48px] sm:max-h-none w-auto object-contain rounded bg-white/95 px-2 py-0.5 shrink-0"
                />
              )}
              {(() => {
                const parts = legal.companyName
                  .split('/')
                  .map((s) => s.trim())
                  .filter(Boolean);
                const topTitle = parts[0] || legal.companyName;
                const subTitle =
                  parts.length > 1 ? parts.slice(1).join(' / ') : '';
                return (
                  <span className="flex flex-col min-w-0 leading-[1.15]">
                    <span className="text-base sm:text-lg font-extrabold tracking-tight text-white break-words">
                      {topTitle}
                    </span>
                    {subTitle && (
                      <span className="text-xs sm:text-sm font-semibold tracking-wider text-white/85 break-words mt-0.5">
                        {subTitle}
                      </span>
                    )}
                  </span>
                );
              })()}
            </div>
            <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
              {t.footer.tagline}
            </p>
            <div className="pt-2 space-y-1 text-xs text-slate-300 break-words">
              <p className="font-semibold text-white">{t.footer.hqLabel}</p>
              <p>{legal.hqAddress}</p>
              <p className="font-mono tabular-nums break-all sm:break-words">
                {legal.phone} · {legal.email}
              </p>
              <p className="font-mono text-[11px] text-slate-400 break-words">
                SIRET {legal.siret} · TVA {legal.vatNumber}
              </p>
            </div>

            {/* Dynamic WhatsApp Business & Social Links */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5 text-xs">
              {whatsappClean && (
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white font-semibold transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp Business</span>
                </a>
              )}
              {legal.socialLinks.instagram && (
                <a
                  href={legal.socialLinks.instagram}
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-300 hover:text-white underline-offset-2 hover:underline"
                >
                  Instagram
                </a>
              )}
              {legal.socialLinks.linkedin && (
                <a
                  href={legal.socialLinks.linkedin}
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-300 hover:text-white underline-offset-2 hover:underline"
                >
                  LinkedIn
                </a>
              )}
              {legal.socialLinks.youtube && (
                <a
                  href={legal.socialLinks.youtube}
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-300 hover:text-white underline-offset-2 hover:underline"
                >
                  YouTube
                </a>
              )}
            </div>
          </div>

          {/* Column 1: Catalog */}
          <div className="lg:col-span-2 min-w-0 space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-white">
              {t.footer.colCatalog}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('ebikes')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {t.catalog.ebikes}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('quadricycles')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {t.catalog.quadricycles}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('accessories')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {t.catalog.accessories}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 2: Warranty & Services */}
          <div className="lg:col-span-3 min-w-0 space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-white">
              {t.footer.colSupport}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfo('warranty')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {t.footer.warrantyLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfo('delivery')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {t.footer.deliveryLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfo('l6e')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {t.footer.l6eGuideLink}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenInfo('warranty')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {t.footer.sparePartsLink}
                </button>
              </li>
            </ul>
          </div>

          {/* Column 3: Legal Pages + Quick Preferences */}
          <div className="lg:col-span-3 min-w-0 space-y-4">
            <h3 className="text-xs font-semibold tracking-wide text-white">
              {t.footer.colCompany}
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('mentions')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {legalLabels.mentions[language]}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('cgv')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {legalLabels.cgv[language]}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('shipping_returns')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {legalLabels.shipping_returns[language]}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('privacy')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {legalLabels.privacy[language]}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenCookieSettings}
                  className="inline-flex items-center gap-1.5 text-[var(--brand-highlight,#10B981)] hover:text-white transition-colors text-left cursor-pointer font-semibold"
                >
                  <Cookie className="w-3.5 h-3.5" />
                  <span>{cookieButtonLabel[language]}</span>
                </button>
              </li>
            </ul>

            <div className="pt-2 flex flex-wrap items-center gap-2">
              <select
                aria-label={t.nav.languageLabel}
                value={language}
                onChange={(e) => onLanguageChange(e.target.value as Language)}
                className="bg-slate-800 border border-slate-600 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white focus:outline-none cursor-pointer"
              >
                <option value="fr">Français (FR)</option>
                <option value="en">English (EN)</option>
                <option value="de">Deutsch (DE)</option>
              </select>

              <select
                aria-label={t.nav.currencyLabel}
                value={currency}
                onChange={(e) => onCurrencyChange(e.target.value as Currency)}
                className="bg-slate-800 border border-slate-600 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white focus:outline-none cursor-pointer"
              >
                <option value="EUR">EUR (€)</option>
                <option value="USD">USD ($)</option>
                <option value="GBP">GBP (£)</option>
                <option value="CHF">CHF</option>
              </select>
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Legal Links */}
        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-300">
          <p className="break-words max-w-full">
            © 2026 LIBERTY SPORT. Tous droits réservés.
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 max-w-full text-slate-400">
            <button
              type="button"
              onClick={() => onOpenLegal('mentions')}
              className="hover:text-white underline underline-offset-2 cursor-pointer"
            >
              Mentions Légales
            </button>
            <span className="text-slate-600">|</span>
            <button
              type="button"
              onClick={() => onOpenLegal('cgv')}
              className="hover:text-white underline underline-offset-2 cursor-pointer"
            >
              CGV
            </button>
            <span className="text-slate-600">·</span>
            <span>Stripe · Mollie · PayPal Business · Acompte {settings.payments.depositPercent} %</span>
            <button
              type="button"
              onClick={onOpenCookieSettings}
              className="hover:text-white underline underline-offset-2 cursor-pointer"
            >
              {cookieButtonLabel[language]}
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

interface InfoModalProps {
  activeInfo: InfoModalType;
  onClose: () => void;
  t: TranslationDictionary;
}

export function InfoModal({ activeInfo, onClose, t }: InfoModalProps) {
  if (!activeInfo) return null;

  const contentMap = {
    warranty: {
      title: t.infoModal.warrantyTitle,
      body: t.infoModal.warrantyBody,
    },
    delivery: {
      title: t.infoModal.deliveryTitle,
      body: t.infoModal.deliveryBody,
    },
    l6e: {
      title: t.infoModal.l6eTitle,
      body: t.infoModal.l6eBody,
    },
  }[activeInfo];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h3 className="text-lg font-bold text-[#1E293B]">
            {contentMap.title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.infoModal.close}
            className="p-1 text-slate-500 hover:text-[#1E293B] rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          {contentMap.body}
        </p>
        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {t.infoModal.close}
          </button>
        </div>
      </div>
    </div>
  );
}
