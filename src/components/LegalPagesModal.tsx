import { useEffect, useRef, useState } from 'react';
import {
  X,
  Scale,
  FileText,
  Truck,
  Shield,
  Cookie,
  Copy,
  Check,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { DEFAULT_STORE_SETTINGS } from '../data/defaultSettings';
import type { Language, StoreSettings } from '../types/store';

export type LegalDocId =
  | 'mentions'
  | 'cgv'
  | 'delivery'
  | 'returns'
  | 'shipping_returns'
  | 'privacy';

interface LegalPagesModalProps {
  activeDoc: LegalDocId | null;
  onSelectDoc: (doc: LegalDocId) => void;
  onClose: () => void;
  onOpenCookieSettings?: () => void;
  language: Language;
  settings?: StoreSettings;
}

export function LegalPagesModal({
  activeDoc,
  onSelectDoc,
  onClose,
  onOpenCookieSettings,
  language,
  settings = DEFAULT_STORE_SETTINGS,
}: LegalPagesModalProps) {
  const [copiedWithdrawal, setCopiedWithdrawal] = useState(false);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isModalOpen = Boolean(activeDoc);

  useEffect(() => {
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') onCloseRef.current();
    }
    if (isModalOpen) {
      document.addEventListener('keydown', handleEsc);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleEsc);
      document.body.style.overflow = '';
    };
  }, [isModalOpen]);

  if (!activeDoc) return null;

  const legal = settings.legal;
  const isDe = language === 'de';

  const tabs: {
    id: LegalDocId;
    label: Record<Language, string>;
    icon: typeof Scale;
  }[] = [
    {
      id: 'mentions',
      label: {
        fr: 'Mentions légales (FR & Impressum DE)',
        de: 'Impressum (§ 5 DDG) & Rechtliche Hinweise',
        en: 'Legal Notice & German Impressum',
      },
      icon: Scale,
    },
    {
      id: 'cgv',
      label: {
        fr: 'CGV · Expédition Directe & VSP',
        de: 'AGB · Direktversand & L6e-VSP',
        en: 'Terms (CGV · Direct Dispatch & L6e)',
      },
      icon: FileText,
    },
    {
      id: 'delivery',
      label: {
        fr: 'Politique de livraison',
        de: 'Versandbedingungen',
        en: 'Delivery Policy',
      },
      icon: Truck,
    },
    {
      id: 'returns',
      label: {
        fr: 'Politique de retour & remboursement',
        de: 'Widerruf & Rückgaberecht (14 Tage)',
        en: 'Returns & Refunds (14 Days)',
      },
      icon: RotateCcw,
    },
    {
      id: 'privacy',
      label: {
        fr: 'Politique de confidentialité (RGPD)',
        de: 'Datenschutz (DSGVO & CNIL)',
        en: 'Privacy Policy (GDPR / DSGVO)',
      },
      icon: Shield,
    },
  ];

  const withdrawalTemplate = isDe
    ? `An ${legal.companyName} (${legal.legalForm}), ${legal.hqAddress} — E-Mail: ${legal.email}
Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über den Kauf der folgenden Waren (*):
- Bestellnummer: [CEC-2026-XXXXXX]
- Bestellt am (*) / erhalten am (*): [TT.MM.JJJJ]
- Name des/der Verbraucher(s): [Vor- und Nachname]
- Anschrift des/der Verbraucher(s): [Vollständige Adresse]
- Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier):
- Datum: [TT.MM.JJJJ]`
    : `À l'attention de ${legal.companyName} (${legal.legalForm}), ${legal.hqAddress} — Courriel : ${legal.email}
Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien ci-dessous :
- Numéro de commande : [CEC-2026-XXXXXX]
- Commandé le : [JJ/MM/AAAA] / Reçu le : [JJ/MM/AAAA]
- Nom du consommateur : [Nom et Prénom]
- Adresse du consommateur : [Adresse complète]
- Signature (en cas de notification sur papier) :
- Date : [JJ/MM/AAAA]`;

  const handleCopyWithdrawal = async () => {
    try {
      await navigator.clipboard.writeText(withdrawalTemplate);
      setCopiedWithdrawal(true);
      window.setTimeout(() => setCopiedWithdrawal(false), 2000);
    } catch {
      // Fallback no-op if clipboard blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 lg:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Informations légales et réglementaires"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-7 py-4 flex items-center justify-between gap-3">
          <div className="text-sm sm:text-base font-bold text-[var(--brand-primary,#1E293B)] min-w-0 break-words">
            {legal.companyName} ·{' '}
            {isDe
              ? 'Rechtliche Konformität Frankreich, Deutschland & EU'
              : 'Conformité France, Allemagne (DDG/DSGVO) & UE'}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-slate-500 hover:text-[var(--brand-primary,#1E293B)] hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-7 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active =
              activeDoc === tab.id ||
              (activeDoc === 'shipping_returns' && tab.id === 'returns');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectDoc(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--brand-primary,#1E293B)] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label[language]}</span>
              </button>
            );
          })}
        </div>

        {/* Document Prose */}
        <div className="p-4 sm:p-8 text-sm text-slate-700 leading-relaxed space-y-6 break-words">
          {activeDoc === 'mentions' && (
            <>
              <h2 className="text-xl font-bold text-[var(--brand-primary,#1E293B)]">
                {isDe
                  ? 'Impressum (§ 5 DDG / TMG) & Rechtliche Hinweise (Frankreich / Deutschland)'
                  : 'Mentions légales (LCEN France) & Impressum Allemagne (§ 5 DDG / TMG)'}
              </h2>
              <section className="space-y-1.5 bg-slate-50 border border-slate-200 rounded-xl p-4">
                <h3 className="font-bold text-[var(--brand-primary,#1E293B)]">
                  1. Éditeur &amp; Représentation France / Allemagne (Anbieterkennzeichnung)
                </h3>
                <p>
                  <strong>
                    {legal.companyName} {legal.legalForm}
                  </strong>{' '}
                  — Capital social : {legal.capital}.
                </p>
                <p>
                  Siège social (France) : {legal.hqAddress} · {legal.rcs} · SIRET :{' '}
                  {legal.siret} · TVA / USt-IdNr. : {legal.vatNumber}.
                </p>
                <p>
                  Desserte &amp; Représentation transfrontalière Allemagne (Bade-Wurtemberg / Kehl – Freiburg) :
                  Téléphone : {legal.phone} · E-Mail : {legal.email}.
                </p>
              </section>
              <section className="space-y-1.5">
                <h3 className="font-bold text-[var(--brand-primary,#1E293B)]">
                  2. Informations réglementaires, médiation (OS-Plattform) &amp; hébergement
                </h3>
                <p className="whitespace-pre-line">{legal.legalTexts.mentions}</p>
                <p className="text-xs text-slate-600 pt-2">
                  Hinweis gemäß § 36 VSBG &amp; Art. 14 ODR-VO: Plateforme européenne de règlement en
                  ligne des litiges (RLL / OS) accessible sur{' '}
                  <span className="font-mono">https://ec.europa.eu/consumers/odr</span>.
                </p>
              </section>
            </>
          )}

          {activeDoc === 'cgv' && (
            <>
              <h2 className="text-xl font-bold text-[var(--brand-primary,#1E293B)]">
                {isDe
                  ? 'Allgemeine Geschäftsbedingungen (AGB · Frankreich, Deutschland & Direktversand / VSP L6e)'
                  : 'Conditions Générales de Vente (CGV · France, Allemagne, Expédition Directe & VSP L6e)'}
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-emerald-200 bg-emerald-50/60 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#065F46]">
                    <RotateCcw className="w-4 h-4 text-[var(--brand-accent,#059669)]" />
                    <span>Rétractation / Widerrufsrecht 14 jours</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Droit légal de rétractation de <strong>14 jours calendaires</strong> (art.
                    L.221-18 C. conso &amp; § 355 BGB / Directive 2011/83/UE) sans motif.
                    Remboursement sous <strong>14 jours</strong> maximum sur le moyen de
                    paiement initial (acompte de {settings.payments.depositPercent} % inclus).
                  </p>
                </div>

                <div className="border border-slate-200 bg-slate-50 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--brand-primary,#1E293B)]">
                    <ShieldCheck className="w-4 h-4 text-[var(--brand-accent,#059669)]" />
                    <span>Garanties légales (France &amp; Allemagne)</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong>Conformité / Gewährleistung : 2 ans</strong> (art. L.217-3 C. conso &amp;
                    § 437 BGB). <strong>Vices cachés : 2 ans</strong> (art. 1641 Code civil).
                  </p>
                </div>
              </div>

              <p className="whitespace-pre-line">{legal.legalTexts.cgv}</p>

              <section className="space-y-2 bg-amber-50/60 border border-amber-200 rounded-xl p-4">
                <h3 className="font-bold text-amber-950 text-xs uppercase tracking-wider">
                  Clauses Spécifiques Voitures Sans Permis (VSP L6e) &amp; Expédition Directe Usine
                </h3>
                <ul className="list-disc pl-5 text-xs text-amber-950 space-y-1">
                  <li>
                    <strong>Homologation VSP L6e :</strong> Chaque quadricycle léger électrique (45 km/h)
                    est livré avec son Certificat de Conformité européen (CoC L6e-BP). La conduite en
                    France requiert le brevet de sécurité routière (AM) dès 14 ans (ou permis B/AM en
                    Allemagne selon réglementation locale). L’immatriculation (ANTS en France) et
                    l’assurance responsabilité civile sont obligatoires avant mise en circulation.
                  </li>
                  <li>
                    <strong>Expédition directe depuis nos usines partenaires :</strong> Pour les modèles
                    expédiés directement depuis nos sites industriels partenaires agréés, {legal.companyName}{' '}
                    demeure votre seul vendeur contractuel et interlocuteur SAV/garantie unique
                    vis-à-vis du consommateur (aucun surcoût douanier caché en UE).
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5 pt-3 border-t border-slate-200">
                <h3 className="font-bold text-[var(--brand-primary,#1E293B)]">
                  Fiscalité dynamique France / Allemagne &amp; Paiement
                </h3>
                <p>
                  TVA France : <strong>{settings.logistics.vatRateEu} %</strong> · MwSt. Allemagne :{' '}
                  <strong>19 %</strong> · Exportation hors UE (Suisse, UK, USA) :{' '}
                  <strong>{settings.logistics.vatRateNonEu} % HT</strong> · Acompte réservation :{' '}
                  <strong>{settings.payments.depositPercent} %</strong> (solde{' '}
                  {100 - settings.payments.depositPercent} % à la livraison).
                </p>
              </section>
            </>
          )}

          {activeDoc === 'delivery' && (
            <>
              <h2 className="text-xl font-bold text-[var(--brand-primary,#1E293B)]">
                {isDe
                  ? 'Versand- und Lieferbedingungen (Frankreich, Deutschland & EU)'
                  : language === 'en'
                  ? 'Delivery & Shipping Policy (France, Germany & EU)'
                  : 'Politique de livraison (France, Allemagne & UE)'}
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 bg-slate-50 rounded-xl p-4 space-y-1.5">
                  <h3 className="text-xs font-bold text-[var(--brand-primary,#1E293B)]">
                    {isDe
                      ? 'Kostenlose Abholung'
                      : language === 'en'
                      ? 'Free Store Pickup'
                      : 'Retrait gratuit en point de vente'}
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    <strong>{settings.logistics.pickupAddress}</strong>
                  </p>
                </div>

                <div className="border border-emerald-200 bg-emerald-50/60 rounded-xl p-4 space-y-1.5">
                  <h3 className="text-xs font-bold text-[#065F46]">
                    {isDe
                      ? 'Versandkostenfrei'
                      : language === 'en'
                      ? 'Free Shipping Threshold'
                      : 'Livraison offerte'}
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {isDe
                      ? `Kostenloser Versand ab ${settings.logistics.freeShippingThresholdEur} EUR Bestellwert.`
                      : language === 'en'
                      ? `Free shipping from ${settings.logistics.freeShippingThresholdEur} EUR.`
                      : `Livraison gratuite dès ${settings.logistics.freeShippingThresholdEur} EUR d’achat.`}
                  </p>
                </div>
              </div>

              <section className="space-y-2 text-sm text-slate-700">
                <h3 className="font-bold text-[var(--brand-primary,#1E293B)]">
                  {isDe
                    ? 'Versandarten & Lieferzeiten'
                    : language === 'en'
                    ? 'Carriers & Delivery Windows'
                    : 'Modes d’expédition & délais'}
                </h3>
                <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm">
                  <li>
                    <strong>Accessoires, pièces détachées et chargeurs :</strong>{' '}
                    expédition suivie en France, Allemagne et Union européenne (délai indiqué sur
                    chaque fiche produit).
                  </li>
                  <li>
                    <strong>Vélos, trottinettes, motos &amp; monocycles électriques :</strong>{' '}
                    emballage renforcé avec numéro de suivi transporteur communiqué dès le départ.
                  </li>
                  <li>
                    <strong>Véhicules volumineux / quadricycles (L6e/L7e) :</strong>{' '}
                    livraison sur palette ou transporteur spécialisé sur rendez-vous (vérification de
                    l’état à réception recommandée).
                  </li>
                  <li>
                    <strong>Expédition directe usine partenaire :</strong> {legal.companyName} reste
                    votre seul vendeur et interlocuteur SAV, sans frais de douane cachés en UE.
                  </li>
                </ul>
              </section>

              <p className="text-xs text-slate-600 pt-2 border-t border-slate-200">
                Pour toute question sur un délai ou un suivi de colis, contactez-nous à{' '}
                <strong>{legal.email}</strong> ou au <strong>{legal.phone}</strong>.
              </p>
            </>
          )}

          {(activeDoc === 'returns' || activeDoc === 'shipping_returns') && (
            <>
              <h2 className="text-xl font-bold text-[var(--brand-primary,#1E293B)]">
                {isDe
                  ? 'Widerrufsrecht & Rückgaberecht (14 Tage)'
                  : language === 'en'
                  ? 'Returns, Refunds & 14-Day Withdrawal Policy'
                  : 'Politique de retour, remboursement & rétractation 14 jours'}
              </h2>
              <p className="whitespace-pre-line">{legal.legalTexts.returns}</p>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[var(--brand-primary,#1E293B)]">
                    {isDe
                      ? 'Muster-Widerrufsformular (Anlage 2 zu Art. 246a § 1 Abs. 2 EGBGB)'
                      : 'Formulaire type de rétractation (Art. R.221-1 C. conso & EGBGB DE)'}
                  </h3>
                  <button
                    type="button"
                    onClick={handleCopyWithdrawal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {copiedWithdrawal ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[var(--brand-accent,#059669)]" />
                        <span>{isDe ? 'Kopiert!' : 'Copié !'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{isDe ? 'Formular kopieren' : 'Copier le formulaire'}</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="text-[11px] font-mono text-slate-700 bg-white border border-slate-200 rounded-lg p-3 whitespace-pre-wrap break-words leading-relaxed overflow-x-auto">
                  {withdrawalTemplate}
                </pre>
              </div>

              <section className="space-y-1.5 pt-2 border-t border-slate-200">
                <h3 className="font-bold text-[var(--brand-primary,#1E293B)]">
                  Conditions logistiques France &amp; Allemagne
                </h3>
                <p>
                  Retrait gratuit : <strong>{settings.logistics.pickupAddress}</strong>.
                  Livraison gratuite dès{' '}
                  <strong>{settings.logistics.freeShippingThresholdEur} EUR</strong> d’achat.
                  Pour exercer votre droit de rétractation sous 14 jours, écrivez à{' '}
                  <strong>{legal.email}</strong>.
                </p>
              </section>
            </>
          )}

          {activeDoc === 'privacy' && (
            <>
              <h2 className="text-xl font-bold text-[var(--brand-primary,#1E293B)]">
                Politique de confidentialité &amp; Datenschutzerklärung (RGPD / DSGVO / TTDSG)
              </h2>
              <p className="whitespace-pre-line">{legal.legalTexts.privacy}</p>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-[var(--brand-primary,#1E293B)]">
                    Traceurs bloqués par défaut (Art. 6(1)(a) DSGVO / TTDSG / CNIL)
                  </div>
                  <p className="text-xs text-slate-600">
                    Vous pouvez modifier ou retirer votre consentement aux traceurs à tout moment.
                  </p>
                </div>
                {onOpenCookieSettings && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCookieSettings();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--brand-primary,#1E293B)] hover:opacity-95 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Cookie className="w-3.5 h-3.5 text-[var(--brand-highlight,#10B981)]" />
                    <span>Gérer mes préférences cookies</span>
                  </button>
                )}
              </div>

              <section className="space-y-1.5 pt-2 border-t border-slate-200">
                <h3 className="font-bold text-[var(--brand-primary,#1E293B)]">
                  Contact DPO / Datenschutzbeauftragter &amp; Autorités de contrôle (CNIL / BfDI)
                </h3>
                <p>
                  Exercez vos droits d’accès (Art. 15 DSGVO), rectification (Art. 16), effacement
                  (Art. 17), portabilité (Art. 20) et opposition (Art. 21) à l’adresse{' '}
                  <strong>{legal.email}</strong> ou par courrier à{' '}
                  <strong>{legal.hqAddress}</strong>. Réclamation auprès de la{' '}
                  <strong>CNIL</strong> (www.cnil.fr) ou de l’autorité allemande compétente (LfDI
                  Baden-Württemberg).
                </p>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
