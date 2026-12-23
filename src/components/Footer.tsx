import { useEffect, useState, type FormEvent } from 'react';
import type {
  Currency,
  Language,
  ProductCategory,
  StoreSettings,
} from '../types/store';
import type { TranslationDictionary } from '../i18n/translations';
import type { LegalDocId } from './LegalPagesModal';
import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import { sendContactEmail, subscribeToNewsletter } from '../services/emailService';
import { trackContact, trackLead } from '../services/consentService';
import {
  X,
  MessageCircle,
  Cookie,
  Mail,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';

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
  contactOpen?: boolean;
  contactPrefillSubject?: string;
  onCloseExternalContact?: () => void;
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
  contactOpen,
  contactPrefillSubject,
  onCloseExternalContact,
  settings = DEFAULT_STORE_SETTINGS,
  t,
}: FooterProps) {
  const legal = settings.legal;
  const branding = settings.branding;
  const logoHeightPx = Math.min(96, Math.max(24, branding?.logoHeightPx || 40));
  const whatsappClean = legal.whatsappNumber.replace(/[^\d]/g, '');
  const [logoFailed, setLogoFailed] = useState(false);
  const rawLogoUrl = branding?.logoUrl?.trim() || '';
  const resolvedLogoUrl =
    rawLogoUrl === '/uploads/brand-logo-freiheitssport.jpg'
      ? '/brand-logo-freiheitssport.jpg'
      : rawLogoUrl || '/brand-logo-freiheitssport.jpg';
  useEffect(() => {
    setLogoFailed(false);
  }, [resolvedLogoUrl]);

  const [isContactOpen, setIsContactOpen] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [isSendingContact, setIsSendingContact] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterFeedback, setNewsletterFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const closeContactModal = () => {
    setIsContactOpen(false);
    onCloseExternalContact?.();
  };

  useEffect(() => {
    if (contactOpen) {
      setContactFeedback(null);
      if (contactPrefillSubject) {
        setContactSubject(contactPrefillSubject);
      }
      setIsContactOpen(true);
    }
  }, [contactOpen, contactPrefillSubject]);

  useEffect(() => {
    if (!isContactOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsContactOpen(false);
        onCloseExternalContact?.();
      }
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [isContactOpen, onCloseExternalContact]);

  const contactCopy = {
    fr: {
      button: 'Nous contacter',
      title: 'Contacter notre équipe',
      subtitle:
        'Posez votre question (véhicule, livraison, SAV ou devis) — réponse directe sur votre boîte e-mail.',
      nameLabel: 'Nom complet *',
      emailLabel: 'Votre e-mail *',
      phoneLabel: 'Téléphone (optionnel)',
      subjectLabel: 'Objet de la demande',
      messageLabel: 'Votre message *',
      submit: 'Envoyer le message',
      sending: 'Envoi en cours...',
      sentLive: 'Votre message a bien été envoyé à notre équipe. Merci !',
      sentPreview: 'Votre message a bien été envoyé à notre équipe. Merci !',
      close: 'Fermer',
    },
    de: {
      button: 'Kontakt aufnehmen',
      title: 'Unser Team kontaktieren',
      subtitle:
        'Stellen Sie Ihre Frage zu Modellen, Lieferung oder Service — wir antworten Ihnen direkt per E-Mail.',
      nameLabel: 'Vollständiger Name *',
      emailLabel: 'Ihre E-Mail *',
      phoneLabel: 'Telefon (optional)',
      subjectLabel: 'Betreff',
      messageLabel: 'Ihre Nachricht *',
      submit: 'Nachricht senden',
      sending: 'Wird gesendet...',
      sentLive: 'Ihre Nachricht wurde erfolgreich an unser Team gesendet.',
      sentPreview: 'Ihre Nachricht wurde erfolgreich an unser Team gesendet.',
      close: 'Schließen',
    },
    en: {
      button: 'Contact us',
      title: 'Contact our team',
      subtitle:
        'Ask a question about vehicles, delivery, or support — we reply directly by email.',
      nameLabel: 'Full name *',
      emailLabel: 'Your email *',
      phoneLabel: 'Phone (optional)',
      subjectLabel: 'Subject',
      messageLabel: 'Your message *',
      submit: 'Send message',
      sending: 'Sending...',
      sentLive: 'Your message has been sent to our team. Thank you!',
      sentPreview: 'Your message has been sent to our team. Thank you!',
      close: 'Close',
    },
  }[language];

  const handleSubmitContact = async (e: FormEvent) => {
    e.preventDefault();
    setContactFeedback(null);
    setIsSendingContact(true);
    try {
      const res = await sendContactEmail({
        name: contactName,
        email: contactEmail,
        phone: contactPhone,
        subject: contactSubject,
        message: contactMessage,
      });
      setContactFeedback({
        type: 'success',
        text: res.sentLive ? contactCopy.sentLive : contactCopy.sentPreview,
      });
      trackLead('contact_form');
      setContactName('');
      setContactEmail('');
      setContactPhone('');
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      setContactFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Erreur lors de l’envoi du message.',
      });
    } finally {
      setIsSendingContact(false);
    }
  };

  const handleSubmitNewsletter = async (e: FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterFeedback(null);
    setNewsletterLoading(true);
    try {
      const res = await subscribeToNewsletter(newsletterEmail.trim(), 'footer');
      setNewsletterFeedback({
        type: 'success',
        text: res.message,
      });
      trackLead('newsletter');
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterFeedback({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : "Erreur lors de l'inscription à la newsletter.",
      });
    } finally {
      setNewsletterLoading(false);
    }
  };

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
    delivery: {
      fr: 'Politique de livraison',
      de: 'Versandbedingungen',
      en: 'Delivery Policy',
    },
    returns: {
      fr: 'Politique de retour & remboursement',
      de: 'Rückgabe- & Widerrufsrecht (14 Tage)',
      en: 'Returns & Refunds (14 Days)',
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
    fr: 'Gestion des cookies',
    de: 'Cookie-Einstellungen',
    en: 'Cookie Preferences',
  };

  return (
    <footer className="bg-[#0B1120] border-t border-white/10 text-slate-300 mt-16">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-white/15">
          {/* Brand & Dynamic French HQ Info */}
          <div className="lg:col-span-4 min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5 text-lg sm:text-xl font-bold tracking-tight text-white min-w-0">
              {!logoFailed && resolvedLogoUrl && (
                <img
                  src={resolvedLogoUrl}
                  alt={branding?.logoAlt || legal.companyName}
                  loading="eager"
                  decoding="async"
                  onError={() => setLogoFailed(true)}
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
                <a
                  href={`tel:${legal.phone.replace(/[^\d+]/g, '')}`}
                  onClick={() => trackContact('phone')}
                  className="hover:text-white transition-colors"
                >
                  {legal.phone}
                </a>
                {' · '}
                <a
                  href={`mailto:${legal.email}`}
                  onClick={() => trackContact('email')}
                  className="hover:text-white transition-colors"
                >
                  {legal.email}
                </a>
              </p>
              <p className="font-mono text-[11px] text-slate-400 break-words">
                SIRET {legal.siret} · TVA {legal.vatNumber}
              </p>
            </div>

            {/* Dynamic WhatsApp Business, Contact & Social Links */}
            <div className="pt-2 flex flex-wrap items-center gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  trackContact('form');
                  setContactFeedback(null);
                  setIsContactOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold transition-colors cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{contactCopy.button}</span>
              </button>
              {whatsappClean && (
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackContact('whatsapp')}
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
                  rel="noopener noreferrer"
                  className="text-slate-300 hover:text-white underline-offset-2 hover:underline"
                >
                  Instagram
                </a>
              )}
              {legal.socialLinks.linkedin && (
                <a
                  href={legal.socialLinks.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-300 hover:text-white underline-offset-2 hover:underline"
                >
                  LinkedIn
                </a>
              )}
              {legal.socialLinks.youtube && (
                <a
                  href={legal.socialLinks.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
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
                  onClick={() => onSelectCategory('quadricycles')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {t.catalog.quadricycles}
                </button>
              </li>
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
                  onClick={() => onSelectCategory('electric_scooters')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {t.catalog.electricScooters}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('scooters')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {t.catalog.scooters}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('evolutive')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {t.catalog.evolutive}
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
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setContactFeedback(null);
                    setIsContactOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 text-[var(--brand-highlight,#10B981)] hover:text-white transition-colors text-left cursor-pointer font-semibold"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{contactCopy.button}</span>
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
                  onClick={() => {
                    setContactFeedback(null);
                    setIsContactOpen(true);
                  }}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {language === 'de'
                    ? 'Kontakt'
                    : language === 'en'
                    ? 'Contact'
                    : 'Contact'}
                </button>
              </li>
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
                  onClick={() => onOpenLegal('delivery')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {legalLabels.delivery[language]}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('returns')}
                  className="hover:text-white transition-colors text-left cursor-pointer"
                >
                  {legalLabels.returns[language]}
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

        {/* Compact Newsletter Double Opt-in Bar */}
        <div className="py-6 border-b border-white/15 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-[var(--brand-highlight,#10B981)] shrink-0" />
              <span>
                Newsletter &amp; Offres Saisonnières
              </span>
            </h3>
            <p className="text-xs text-slate-300">
              Recevez nos lancements, codes promotionnels exclusifs et guides mobilité. Désinscription possible à tout moment.
            </p>
          </div>

          <div className="w-full lg:w-auto lg:min-w-[420px] space-y-2">
            <form
              onSubmit={handleSubmitNewsletter}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="votre.email@exemple.fr"
                aria-label="Adresse e-mail pour la newsletter"
                className="flex-1 px-3.5 py-2 rounded-lg bg-white/10 border border-white/20 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--brand-highlight,#10B981)]"
              />
              <button
                type="submit"
                disabled={newsletterLoading}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer shrink-0"
              >
                {newsletterLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>S&apos;inscrire</span>
              </button>
            </form>
            {newsletterFeedback && (
              <p
                className={`text-xs font-medium ${
                  newsletterFeedback.type === 'success'
                    ? 'text-emerald-300'
                    : 'text-rose-300'
                }`}
              >
                {newsletterFeedback.text}
              </p>
            )}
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
            <span>Paiement 100 % sécurisé · Cartes &amp; Virement · Acompte {settings.payments.depositPercent} %</span>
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

      {/* Interactive Contact Modal */}
      {isContactOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={closeContactModal}
        >
          <div
            className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#1E293B] flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[var(--brand-accent,#059669)]" />
                  <span>{contactCopy.title}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {contactCopy.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={closeContactModal}
                aria-label={contactCopy.close}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitContact} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {contactCopy.nameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Jean Dupont"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {contactCopy.emailLabel}
                  </label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="jean@exemple.fr"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {contactCopy.phoneLabel}
                  </label>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+33 6 12 34 56 78"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {contactCopy.subjectLabel}
                  </label>
                  <input
                    type="text"
                    value={contactSubject}
                    onChange={(e) => setContactSubject(e.target.value)}
                    placeholder="Question modèle / Livraison"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {contactCopy.messageLabel}
                </label>
                <textarea
                  required
                  rows={4}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-900 leading-relaxed"
                />
              </div>

              {contactFeedback && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs font-medium ${
                    contactFeedback.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {contactFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{contactFeedback.text}</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeContactModal}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer"
                >
                  {contactCopy.close}
                </button>
                <button
                  type="submit"
                  disabled={isSendingContact}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--brand-accent,#059669)] hover:bg-[var(--brand-accent-hover,#047857)] disabled:opacity-60 text-white font-semibold cursor-pointer"
                >
                  {isSendingContact ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isSendingContact
                      ? contactCopy.sending
                      : contactCopy.submit}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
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
