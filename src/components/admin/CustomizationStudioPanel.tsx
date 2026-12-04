import {
  useState,
  ChangeEvent,
  FormEvent,
  Dispatch,
  SetStateAction,
} from 'react';
import {
  Palette,
  Upload,
  Loader2,
  Save,
  FileText,
  Type,
  FileDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
} from 'lucide-react';
import type { OrderRecord, StoreSettings } from '../../types/store';
import { THEME_PRESETS, GOOGLE_FONTS_OPTIONS } from '../../utils/theme';
import { uploadAdminMediaFile } from '../../services/mediaUploadService';
import { downloadFrenchInvoicePdf } from '../../utils/invoicePdf';
import { MediaUploadProgress } from './MediaUploadProgress';

interface CustomizationStudioPanelProps {
  token: string;
  settingsDraft: StoreSettings;
  setSettingsDraft: Dispatch<SetStateAction<StoreSettings>>;
  isSavingSettings: boolean;
  isUploadingLogo: boolean;
  logoUploadProgress?: number | null;
  onLogoUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onSaveSettings: (e: FormEvent) => Promise<void> | void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

const SAMPLE_PREVIEW_ORDER: OrderRecord = {
  orderNumber: 'LS-2027-APERCU',
  transactionId: 'TX-PREVIEW-001',
  createdAt: new Date().toISOString(),
  provider: 'Stripe (Carte Bancaire)',
  paymentPlan: 'full',
  paymentStatus: 'Payé intégralement',
  fulfillmentStatus: 'En préparation',
  currency: 'EUR',
  deliveryMode: 'shipping',
  totalWeightKg: 21.5,
  itemsExclVatEur: 1495.83,
  vatRate: 0.2,
  vatAmountEur: 299.17,
  deliveryFeeEur: 0,
  registrationFeeEur: 0,
  grandTotalEur: 1795,
  paidNowEur: 1795,
  balanceOnDeliveryEur: 0,
  customer: {
    fullName: 'Client Exemple Strasbourg',
    email: 'client@libertysport.fr',
    phone: '+33 6 00 00 00 00',
    address: '14 Rue de la Mobilité',
    postalCode: '67600',
    city: 'Sélestat',
    countryCode: 'FR',
    countryLabel: 'France',
  },
  items: [
    {
      sku: 'LS-VAE-PRO',
      name: 'VTC Électrique Touring Pro',
      variantLabel: 'Anthracite · 630 Wh',
      quantity: 1,
      unitPriceTtcEur: 1795,
      isReservation: false,
    },
  ],
};

export function CustomizationStudioPanel({
  token,
  settingsDraft,
  setSettingsDraft,
  isSavingSettings,
  isUploadingLogo,
  logoUploadProgress = null,
  onLogoUpload,
  onSaveSettings,
  onNotify,
  onError,
}: CustomizationStudioPanelProps) {
  const [isUploadingInvoiceBg, setIsUploadingInvoiceBg] = useState(false);
  const [invoiceBgProgress, setInvoiceBgProgress] = useState<number | null>(null);

  const tpl = settingsDraft.invoiceTemplate || {
    showLogo: true,
    borderColor: settingsDraft.branding.primaryColor || '#003314',
    accentColor: settingsDraft.branding.accentColor || '#C2410C',
    backgroundImageUrl: '',
    watermarkText: 'FACTURE',
    watermarkOpacity: 0.08,
  };

  const updateTemplate = (patch: Partial<typeof tpl>) => {
    setSettingsDraft((prev) => ({
      ...prev,
      invoiceTemplate: {
        ...(prev.invoiceTemplate || tpl),
        ...patch,
      },
    }));
  };

  const handleInvoiceBgUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setIsUploadingInvoiceBg(true);
    setInvoiceBgProgress(0);
    try {
      const uploaded = await uploadAdminMediaFile(file, token, {
        optimizeImageFallback: true,
        onProgress: (pct) => setInvoiceBgProgress(pct),
      });
      updateTemplate({ backgroundImageUrl: uploaded.url });
      onNotify(
        uploaded.provider === 'cloudinary'
          ? 'Image de fond importée sur Cloudinary (WebP/AVIF auto) ! Cliquez sur "Enregistrer le Studio".'
          : 'Image de fond facture importée ! Cliquez sur "Enregistrer le Studio" pour publier.'
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de l’import de l’image de fond.'
      );
    } finally {
      setIsUploadingInvoiceBg(false);
      window.setTimeout(() => setInvoiceBgProgress(null), 900);
      e.target.value = '';
    }
  };

  const logoPos = settingsDraft.branding.logoPosition || 'left';
  const transparentBg = Boolean(settingsDraft.branding.logoTransparentBg);
  const headingFont = settingsDraft.branding.headingFont || 'Archivo';
  const bodyFont = settingsDraft.branding.bodyFont || 'Plus Jakarta Sans';

  return (
    <form onSubmit={onSaveSettings} className="space-y-6">
      {/* Top Action Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B] flex items-center gap-2">
            <Palette className="w-5 h-5 text-[var(--brand-accent,#059669)]" />
            <span>Studio de Personnalisation en Ligne (Style &amp; Facturation)</span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Ajustez en direct le logo (taille, position, transparence), la
            typographie Google Fonts, les couleurs et le modèle de facture PDF.
          </p>
        </div>

        <button
          type="submit"
          disabled={isSavingSettings}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-bold cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>
            {isSavingSettings ? 'Enregistrement...' : 'Enregistrer le Studio'}
          </span>
        </button>
      </div>

      {/* SECTION A: IDENTITÉ VISUELLE DU SITE */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <h3 className="text-sm font-bold text-[#1E293B] border-b border-slate-200 pb-3">
          1. Identité Visuelle du Site (Logo, Position, Transparence &amp; Polices)
        </h3>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Controls */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
                {isUploadingLogo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-[#10B981]" />
                )}
                <span>
                  {isUploadingLogo
                    ? 'Import...'
                    : 'Importer Logo (PNG/JPG/SVG)'}
                </span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  disabled={isUploadingLogo}
                  onChange={onLogoUpload}
                  className="sr-only"
                />
              </label>

              {settingsDraft.branding.logoUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      branding: { ...prev.branding, logoUrl: '' },
                    }))
                  }
                  className="px-3 py-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold cursor-pointer"
                >
                  Retirer le logo
                </button>
              )}
            </div>

            <MediaUploadProgress
              percent={logoUploadProgress}
              label="Envoi du logo..."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  URL du Logo
                </label>
                <input
                  type="text"
                  value={settingsDraft.branding.logoUrl}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      branding: { ...prev.branding, logoUrl: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Position du Logo dans le Header
                </label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      ['left', 'Gauche', AlignLeft],
                      ['center', 'Centre', AlignCenter],
                      ['right', 'Droite', AlignRight],
                    ] as const
                  ).map(([pos, label, Icon]) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() =>
                        setSettingsDraft((prev) => ({
                          ...prev,
                          branding: { ...prev.branding, logoPosition: pos },
                        }))
                      }
                      className={`inline-flex items-center justify-center gap-1 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                        logoPos === pos
                          ? 'bg-[#1E293B] text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Slider Taille (px) + Rendu transparent */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>Taille du Logo</span>
                  <span className="font-mono">
                    {settingsDraft.branding.logoHeightPx || 40} px
                  </span>
                </div>
                <input
                  type="range"
                  min={24}
                  max={96}
                  step={2}
                  value={settingsDraft.branding.logoHeightPx || 40}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      branding: {
                        ...prev.branding,
                        logoHeightPx: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-[#059669] cursor-pointer"
                />
              </div>

              <label className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={transparentBg}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      branding: {
                        ...prev.branding,
                        logoTransparentBg: e.target.checked,
                      },
                    }))
                  }
                  className="accent-[#059669]"
                />
                <div>
                  <div className="text-xs font-bold text-[#1E293B]">
                    Rendu transparent (suppression fond blanc)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Retire le cartouche blanc derrière le logo dans le header
                  </div>
                </div>
              </label>
            </div>

            {/* Google Fonts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  <Type className="w-3.5 h-3.5 inline mr-1" />
                  Police des Titres (Google Fonts)
                </label>
                <select
                  value={headingFont}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      branding: {
                        ...prev.branding,
                        headingFont: e.target.value,
                      },
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {GOOGLE_FONTS_OPTIONS.map((font) => (
                    <option key={font} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  <Type className="w-3.5 h-3.5 inline mr-1" />
                  Police du Texte Courant (Google Fonts)
                </label>
                <select
                  value={bodyFont}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      branding: { ...prev.branding, bodyFont: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {GOOGLE_FONTS_OPTIONS.map((font) => (
                    <option key={font} value={font}>
                      {font}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Live Header Preview */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Aperçu temps réel En-tête &amp; Typographie
            </span>
            <div
              className="rounded-xl p-4 border border-slate-300 space-y-4"
              style={{ backgroundColor: settingsDraft.branding.surfaceColor }}
            >
              <div
                className={`rounded-lg px-3.5 py-3 flex items-center gap-3 text-white ${
                  logoPos === 'center'
                    ? 'justify-center'
                    : logoPos === 'right'
                    ? 'justify-end flex-row-reverse'
                    : 'justify-between'
                }`}
                style={{ backgroundColor: settingsDraft.branding.primaryColor }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {settingsDraft.branding.logoUrl && (
                    <img
                      src={settingsDraft.branding.logoUrl}
                      alt={settingsDraft.branding.logoAlt}
                      style={{
                        height: `${Math.min(
                          72,
                          Math.max(
                            24,
                            settingsDraft.branding.logoHeightPx || 40
                          )
                        )}px`,
                      }}
                      className={`w-auto object-contain rounded ${
                        transparentBg
                          ? 'bg-transparent mix-blend-lighten'
                          : 'bg-white/95 px-1.5 py-0.5'
                      }`}
                    />
                  )}
                  <span
                    className="text-xs font-extrabold tracking-tight"
                    style={{ fontFamily: headingFont }}
                  >
                    FREIHEITSSPORT / LIBERTY SPORT
                  </span>
                </div>
                {logoPos === 'left' && (
                  <span
                    className="px-2.5 py-1 rounded text-[11px] font-semibold shrink-0"
                    style={{
                      backgroundColor: settingsDraft.branding.accentColor,
                    }}
                  >
                    Panier
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <div
                  className="text-sm font-extrabold"
                  style={{
                    color: settingsDraft.branding.primaryColor,
                    fontFamily: headingFont,
                  }}
                >
                  Titre exemple ({headingFont})
                </div>
                <p
                  className="text-xs text-slate-600"
                  style={{ fontFamily: bodyFont }}
                >
                  Paragraphe exemple en {bodyFont} · Couleur dominante{' '}
                  <span className="font-mono">
                    {settingsDraft.branding.primaryColor}
                  </span>
                  .
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Dominant Hex Colors + Presets */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-200">
          {(
            [
              ['primaryColor', 'Couleur dominante (Header / Titres)'],
              ['accentColor', 'Couleur boutons & CTA'],
              ['highlightColor', 'Couleur accentuation'],
              ['surfaceColor', 'Fond de page'],
            ] as const
          ).map(([field, label]) => (
            <div key={field}>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {label}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settingsDraft.branding[field]}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      branding: {
                        ...prev.branding,
                        themePreset: 'custom',
                        [field]: e.target.value,
                      },
                    }))
                  }
                  className="w-9 h-9 p-0.5 border border-slate-300 rounded bg-white cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  value={settingsDraft.branding[field]}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      branding: {
                        ...prev.branding,
                        themePreset: 'custom',
                        [field]: e.target.value,
                      },
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                setSettingsDraft((prev) => ({
                  ...prev,
                  branding: {
                    ...prev.branding,
                    themePreset: preset.id,
                    primaryColor: preset.primaryColor,
                    accentColor: preset.accentColor,
                    highlightColor: preset.highlightColor,
                    surfaceColor: preset.surfaceColor,
                  },
                }))
              }
              className={`p-2.5 rounded-lg border text-left text-xs cursor-pointer ${
                settingsDraft.branding.themePreset === preset.id
                  ? 'border-[#059669] bg-emerald-50/60'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-1 mb-1">
                <span
                  className="w-3.5 h-3.5 rounded"
                  style={{ backgroundColor: preset.primaryColor }}
                />
                <span
                  className="w-3.5 h-3.5 rounded"
                  style={{ backgroundColor: preset.accentColor }}
                />
              </div>
              <div className="font-bold text-[#1E293B] truncate">
                {preset.label}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* SECTION B: MODÈLE DE FACTURE PDF PERSONNALISÉ */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#059669]" />
            <span>
              2. Modèle de Facture PDF Personnalisé (Logo, Bordures, Fond &amp;
              Filigrane)
            </span>
          </h3>
          <button
            type="button"
            onClick={() =>
              void downloadFrenchInvoicePdf(SAMPLE_PREVIEW_ORDER, settingsDraft)
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Télécharger un aperçu Facture PDF</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 space-y-4">
            <label className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={tpl.showLogo}
                onChange={(e) => updateTemplate({ showLogo: e.target.checked })}
                className="accent-[#059669]"
              />
              <span className="text-xs font-semibold text-[#1E293B]">
                Afficher le logo officiel de la boutique en en-tête de facture PDF
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Couleur de bordure &amp; cadre A4
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={tpl.borderColor}
                    onChange={(e) =>
                      updateTemplate({ borderColor: e.target.value })
                    }
                    className="w-9 h-9 p-0.5 border border-slate-300 rounded cursor-pointer"
                  />
                  <input
                    type="text"
                    value={tpl.borderColor}
                    onChange={(e) =>
                      updateTemplate({ borderColor: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Couleur d’accentuation (Totaux / En-têtes)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={tpl.accentColor}
                    onChange={(e) =>
                      updateTemplate({ accentColor: e.target.value })
                    }
                    className="w-9 h-9 p-0.5 border border-slate-300 rounded cursor-pointer"
                  />
                  <input
                    type="text"
                    value={tpl.accentColor}
                    onChange={(e) =>
                      updateTemplate({ accentColor: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Texte du filigrane diagonal (ex : FACTURE, PAYÉ)
                </label>
                <input
                  type="text"
                  value={tpl.watermarkText}
                  onChange={(e) =>
                    updateTemplate({ watermarkText: e.target.value })
                  }
                  placeholder="FACTURE"
                  className="w-full px-3 py-2 text-xs font-bold uppercase border border-slate-300 rounded-lg"
                />
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>Opacité du filigrane</span>
                  <span className="font-mono">
                    {Math.round((tpl.watermarkOpacity ?? 0.08) * 100)} %
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.5}
                  step={0.02}
                  value={tpl.watermarkOpacity ?? 0.08}
                  onChange={(e) =>
                    updateTemplate({
                      watermarkOpacity: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#059669] cursor-pointer"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Image d’arrière-plan de facture (optionnelle)
              </label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={tpl.backgroundImageUrl}
                  onChange={(e) =>
                    updateTemplate({ backgroundImageUrl: e.target.value })
                  }
                  placeholder="/uploads/fond-facture.png ou https://..."
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 cursor-pointer">
                  {isUploadingInvoiceBg ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Importer</span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    disabled={isUploadingInvoiceBg}
                    onChange={handleInvoiceBgUpload}
                    className="sr-only"
                  />
                </label>
                {tpl.backgroundImageUrl && (
                  <button
                    type="button"
                    onClick={() => updateTemplate({ backgroundImageUrl: '' })}
                    className="px-3 py-2 rounded-lg border border-rose-200 text-rose-700 text-xs font-semibold cursor-pointer"
                  >
                    Effacer
                  </button>
                )}
              </div>
              <MediaUploadProgress
                percent={invoiceBgProgress}
                label="Envoi de l’arrière-plan facture..."
              />
            </div>
          </div>

          {/* Live A4 Miniature Preview */}
          <div className="lg:col-span-5">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
              Aperçu miniature Facture A4
            </span>
            <div
              className="relative rounded-xl bg-white p-5 min-h-[260px] overflow-hidden shadow-xs flex flex-col justify-between"
              style={{
                border: `3px solid ${tpl.borderColor}`,
              }}
            >
              {tpl.backgroundImageUrl && (
                <img
                  src={tpl.backgroundImageUrl}
                  alt="Fond facture"
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  style={{ opacity: Math.max(0.08, tpl.watermarkOpacity || 0.1) }}
                />
              )}
              {tpl.watermarkText && (tpl.watermarkOpacity ?? 0.08) > 0 && (
                <div
                  className="absolute inset-0 flex items-center justify-center pointer-events-none select-none font-extrabold text-4xl tracking-widest uppercase -rotate-35"
                  style={{
                    color: tpl.borderColor,
                    opacity: tpl.watermarkOpacity ?? 0.08,
                  }}
                >
                  {tpl.watermarkText}
                </div>
              )}

              <div className="relative z-10 flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  {tpl.showLogo && settingsDraft.branding.logoUrl && (
                    <img
                      src={settingsDraft.branding.logoUrl}
                      alt="Logo"
                      className="h-8 w-auto object-contain"
                    />
                  )}
                  <div>
                    <div
                      className="text-xs font-extrabold"
                      style={{ color: tpl.borderColor }}
                    >
                      {settingsDraft.legal.companyName}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      SIRET {settingsDraft.legal.siret}
                    </div>
                  </div>
                </div>
                <span
                  className="px-2 py-0.5 rounded text-[10px] font-bold text-white"
                  style={{ backgroundColor: tpl.accentColor }}
                >
                  FACTURE #LS-2027
                </span>
              </div>

              <div className="relative z-10 text-[11px] text-slate-700 space-y-1 my-4">
                <div className="flex justify-between font-semibold">
                  <span>1× VTC Électrique Touring Pro</span>
                  <span className="font-mono">1 795,00 €</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Dont TVA France (20 %)</span>
                  <span className="font-mono">299,17 €</span>
                </div>
              </div>

              <div
                className="relative z-10 pt-2 border-t flex justify-between items-center text-xs font-extrabold"
                style={{
                  borderColor: tpl.borderColor,
                  color: tpl.accentColor,
                }}
              >
                <span>TOTAL TTC RÉGLÉ</span>
                <span className="font-mono">1 795,00 €</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
