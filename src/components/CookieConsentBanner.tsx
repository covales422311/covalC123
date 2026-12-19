import { useState, useEffect } from 'react';
import { ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import type { Language, TrackingSettings } from '../types/store';
import {
  ConsentPreferences,
  saveConsentPreferences,
} from '../services/consentService';

interface CookieConsentBannerProps {
  language: Language;
  tracking?: TrackingSettings;
  isOpen: boolean;
  currentConsent: ConsentPreferences | null;
  onConsentUpdated: (prefs: ConsentPreferences) => void;
  onClose: () => void;
  onOpenPrivacy: () => void;
}

const CMP_COPY: Record<
  Language,
  {
    title: string;
    desc: string;
    blockedBadge: string;
    refuseAll: string;
    customize: string;
    acceptAll: string;
    saveChoices: string;
    essentialTitle: string;
    essentialDesc: string;
    alwaysOn: string;
    analyticsTitle: string;
    analyticsDesc: string;
    marketingTitle: string;
    marketingDesc: string;
    privacyLink: string;
  }
> = {
  fr: {
    title: 'Gestion de votre consentement aux cookies (RGPD / CNIL)',
    desc: 'Par défaut, tous les traceurs non essentiels (Google Analytics, Pixel Facebook) sont bloqués. Vous pouvez refuser tout aussi facilement qu’accepter ou personnaliser vos choix.',
    blockedBadge: 'Traceurs bloqués tant que vous n’acceptez pas',
    refuseAll: 'Tout refuser',
    customize: 'Personnaliser',
    acceptAll: 'Tout accepter',
    saveChoices: 'Enregistrer mes choix',
    essentialTitle: 'Cookies strictement nécessaires',
    essentialDesc:
      'Panier d’achat, langue/devise détectée, calcul TVA et sécurité du paiement.',
    alwaysOn: 'Toujours actif',
    analyticsTitle: 'Mesure d’audience (Google Analytics 4)',
    analyticsDesc:
      'Statistiques anonymisées de fréquentation pour améliorer nos fiches techniques.',
    marketingTitle: 'Publicité & Retargeting (Pixel Meta / Facebook)',
    marketingDesc:
      'Mesure des campagnes et offres mobilité électrique sur les réseaux sociaux.',
    privacyLink: 'Consulter la Politique de confidentialité',
  },
  de: {
    title: 'Verwaltung Ihrer Cookie-Einwilligung (DSGVO / ePrivacy)',
    desc: 'Standardmäßig sind alle nicht erforderlichen Tracker (Google Analytics, Facebook Pixel) blockiert. Sie können ebenso einfach ablehnen wie zustimmen oder Ihre Auswahl anpassen.',
    blockedBadge: 'Tracker bis zur Zustimmung blockiert',
    refuseAll: 'Alle ablehnen',
    customize: 'Anpassen',
    acceptAll: 'Alle akzeptieren',
    saveChoices: 'Auswahl speichern',
    essentialTitle: 'Technisch notwendige Cookies',
    essentialDesc:
      'Warenkorb, erkannte Sprache/Währung, MwSt.-Berechnung und Zahlungssicherheit.',
    alwaysOn: 'Immer aktiv',
    analyticsTitle: 'Reichweitenmessung (Google Analytics 4)',
    analyticsDesc:
      'Anonymisierte Nutzungsstatistiken zur Optimierung unserer Produktseiten.',
    marketingTitle: 'Marketing & Retargeting (Meta / Facebook Pixel)',
    marketingDesc:
      'Erfolgsmessung unserer Elektromobilitäts-Kampagnen in sozialen Netzwerken.',
    privacyLink: 'Datenschutzerklärung lesen',
  },
  en: {
    title: 'Manage Your Cookie Consent (GDPR / ePrivacy)',
    desc: 'By default, all non-essential trackers (Google Analytics, Facebook Pixel) are strictly blocked. Refusing is just as easy as accepting, or you can customize your preferences.',
    blockedBadge: 'Trackers blocked until you accept',
    refuseAll: 'Refuse all',
    customize: 'Customize',
    acceptAll: 'Accept all',
    saveChoices: 'Save my choices',
    essentialTitle: 'Strictly Necessary Storage',
    essentialDesc:
      'Shopping cart, localized language/currency, VAT calculation, and checkout security.',
    alwaysOn: 'Always active',
    analyticsTitle: 'Audience Measurement (Google Analytics 4)',
    analyticsDesc:
      'Anonymized traffic analytics used to improve technical product sheets.',
    marketingTitle: 'Advertising & Measurement (Meta / Facebook Pixel)',
    marketingDesc:
      'Campaign attribution and electric mobility offers across social platforms.',
    privacyLink: 'Read Privacy Policy',
  },
};

export function CookieConsentBanner({
  language,
  tracking,
  isOpen,
  currentConsent,
  onConsentUpdated,
  onClose,
  onOpenPrivacy,
}: CookieConsentBannerProps) {
  const [showDetails, setShowDetails] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(
    Boolean(currentConsent?.analytics)
  );
  const [marketingEnabled, setMarketingEnabled] = useState(
    Boolean(currentConsent?.marketing)
  );

  useEffect(() => {
    setAnalyticsEnabled(Boolean(currentConsent?.analytics));
    setMarketingEnabled(Boolean(currentConsent?.marketing));
  }, [currentConsent, isOpen]);

  if (!isOpen) return null;

  const copy = CMP_COPY[language];

  const handleAcceptAll = () => {
    const saved = saveConsentPreferences(
      { analytics: true, marketing: true, status: 'accepted_all' },
      tracking
    );
    onConsentUpdated(saved);
    setShowDetails(false);
    onClose();
  };

  const handleRefuseAll = () => {
    const saved = saveConsentPreferences(
      { analytics: false, marketing: false, status: 'refused_all' },
      tracking
    );
    onConsentUpdated(saved);
    setShowDetails(false);
    onClose();
  };

  const handleSaveCustom = () => {
    const status =
      analyticsEnabled && marketingEnabled
        ? 'accepted_all'
        : !analyticsEnabled && !marketingEnabled
        ? 'refused_all'
        : 'custom';
    const saved = saveConsentPreferences(
      {
        analytics: analyticsEnabled,
        marketing: marketingEnabled,
        status,
      },
      tracking
    );
    onConsentUpdated(saved);
    setShowDetails(false);
    onClose();
  };

  return (
    <div
      className="fixed bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 z-50 max-w-4xl mx-auto"
      role="dialog"
      aria-modal="false"
      aria-label={copy.title}
    >
      <div className="bg-white border-2 border-slate-300 rounded-2xl shadow-2xl p-4 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[var(--brand-accent,#059669)] shrink-0" />
              <h2 className="text-sm sm:text-base font-bold text-[#1E293B] break-words">
                {copy.title}
              </h2>
              <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded max-w-full break-words">
                {copy.blockedBadge}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {copy.desc}{' '}
              <button
                type="button"
                onClick={onOpenPrivacy}
                className="underline font-semibold text-[#1E293B] hover:text-[var(--brand-accent,#059669)] cursor-pointer"
              >
                {copy.privacyLink}
              </button>
            </p>
          </div>
          {currentConsent && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {showDetails && (
          <div className="border-t border-b border-slate-200 py-4 space-y-3 bg-slate-50/70 px-3 sm:px-4 rounded-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-bold text-[#1E293B]">
                  {copy.essentialTitle}
                </div>
                <div className="text-xs text-slate-600">
                  {copy.essentialDesc}
                </div>
              </div>
              <span className="text-[11px] font-semibold text-[#047857] bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded shrink-0">
                {copy.alwaysOn}
              </span>
            </div>

            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-[#1E293B]">
                  {copy.analyticsTitle}
                </div>
                <div className="text-xs text-slate-600">
                  {copy.analyticsDesc}
                </div>
              </div>
              <input
                type="checkbox"
                checked={analyticsEnabled}
                onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                className="w-5 h-5 accent-[var(--brand-accent,#059669)] mt-0.5 cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-start justify-between gap-4 cursor-pointer">
              <div>
                <div className="text-xs font-bold text-[#1E293B]">
                  {copy.marketingTitle}
                </div>
                <div className="text-xs text-slate-600">
                  {copy.marketingDesc}
                </div>
              </div>
              <input
                type="checkbox"
                checked={marketingEnabled}
                onChange={(e) => setMarketingEnabled(e.target.checked)}
                className="w-5 h-5 accent-[var(--brand-accent,#059669)] mt-0.5 cursor-pointer shrink-0"
              />
            </label>
          </div>
        )}

        {/* CNIL Equal-Prominence Symmetrical Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleRefuseAll}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border-2 border-[#1E293B] bg-white hover:bg-slate-100 text-[#1E293B] text-xs sm:text-sm font-bold transition-colors cursor-pointer"
          >
            {copy.refuseAll}
          </button>

          {showDetails ? (
            <button
              type="button"
              onClick={handleSaveCustom}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border-2 border-slate-400 bg-slate-100 hover:bg-slate-200 text-[#1E293B] text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              {copy.saveChoices}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowDetails(true)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border-2 border-slate-300 bg-white hover:bg-slate-50 text-[#1E293B] text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{copy.customize}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleAcceptAll}
            className="w-full min-h-[44px] px-4 py-2.5 rounded-lg border-2 border-transparent bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
          >
            {copy.acceptAll}
          </button>
        </div>
      </div>
    </div>
  );
}
