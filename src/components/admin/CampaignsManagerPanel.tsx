import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Tag,
  Trash2,
  Wand2,
} from 'lucide-react';
import type { Product, SeasonalCampaign } from '../../types/store';
import { safeParseJson } from '../../services/localAdminFallback';
import { uploadAdminMediaFile } from '../../services/mediaUploadService';
import { detectSeasonalPeriodPreset } from '../../utils/seasonalCampaigns';
import { emitStoreRefresh } from '../../services/storeRepository';
import { AiProviderSelector } from './AiProviderSelector';

interface CampaignsManagerPanelProps {
  token: string;
  products: Product[];
  companyName: string;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

const SEASON_TYPES = [
  { value: 'noel', label: 'Noël & Fin d’Année' },
  { value: 'soldes_hiver', label: "Soldes d'Hiver" },
  { value: 'printemps_velo', label: 'Printemps du Vélo' },
  { value: 'mobilite_ete', label: 'Cap sur la Mobilité / Soleil' },
  { value: 'soldes_ete', label: "Soldes d'Été" },
  { value: 'rentree', label: 'Rentrée Mobilité' },
  { value: 'black_friday', label: 'Black Friday' },
  { value: 'custom', label: 'Campagne Personnalisée' },
];

function toDatetimeLocal(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function buildEmptyDraft(): SeasonalCampaign {
  const preset = detectSeasonalPeriodPreset();
  const now = new Date();
  return {
    id: `camp-${Date.now()}`,
    title: preset.title,
    subtitle: preset.subtitle,
    seasonType: preset.seasonType,
    badgeText: preset.badgeText,
    promoCode: preset.promoCode,
    discountPercent: preset.discountPercent,
    bannerImageUrl: '',
    bannerGradientFrom: preset.bannerGradientFrom,
    bannerGradientTo: preset.bannerGradientTo,
    startDate: now.toISOString(),
    endDate: preset.endDateIso,
    isActive: true,
    promotedProductIds: [],
  };
}

export function CampaignsManagerPanel({
  token,
  products,
  companyName,
  onNotify,
  onError,
}: CampaignsManagerPanelProps) {
  const [campaigns, setCampaigns] = useState<SeasonalCampaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SeasonalCampaign>(() => buildEmptyDraft());
  const [saving, setSaving] = useState(false);

  const [aiPromptHint, setAiPromptHint] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [generatingCanvasBanner, setGeneratingCanvasBanner] = useState(false);

  const loadCampaigns = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/campaigns');
      const parsed = await safeParseJson<{ campaigns?: SeasonalCampaign[] }>(res);
      if (parsed.ok && Array.isArray(parsed.data?.campaigns)) {
        setCampaigns(parsed.data.campaigns);
      }
    } catch {
      onError('Impossible de charger les campagnes saisonnières.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCampaigns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectEdit = (camp: SeasonalCampaign) => {
    setEditingId(camp.id);
    setDraft(structuredClone(camp));
  };

  const handleCreateNew = () => {
    setEditingId(null);
    setDraft(buildEmptyDraft());
  };

  const handleSaveCampaign = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) {
      onError('Le titre de la campagne est obligatoire.');
      return;
    }
    if (draft.startDate && draft.endDate) {
      const sMs = Date.parse(draft.startDate);
      const eMs = Date.parse(draft.endDate);
      if (!Number.isNaN(sMs) && !Number.isNaN(eMs) && eMs < sMs) {
        onError('La date de fin doit être postérieure à la date de début.');
        return;
      }
    }
    if (
      draft.discountPercent < 0 ||
      draft.discountPercent > 70 ||
      Number.isNaN(Number(draft.discountPercent))
    ) {
      onError('La remise de campagne doit être comprise entre 0 % et 70 %.');
      return;
    }
    setSaving(true);
    try {
      const isUpdate = Boolean(editingId && campaigns.some((c) => c.id === editingId));
      const url = isUpdate
        ? `/api/admin/campaigns/${encodeURIComponent(editingId!)}`
        : '/api/admin/campaigns';
      const res = await fetch(url, {
        method: isUpdate ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(draft),
      });
      const parsed = await safeParseJson<{
        campaign?: SeasonalCampaign;
        campaigns?: SeasonalCampaign[];
        error?: string;
      }>(res);
      if (!res.ok || !parsed.data?.campaigns) {
        onError(parsed.data?.error || 'Impossible d’enregistrer la campagne.');
        return;
      }
      setCampaigns(parsed.data.campaigns);
      if (parsed.data.campaign) {
        setEditingId(parsed.data.campaign.id);
        setDraft(structuredClone(parsed.data.campaign));
      }
      emitStoreRefresh('campaigns_update');
      onNotify('Campagne saisonnière enregistrée et publiée immédiatement sur la boutique.');
    } catch {
      onError('Erreur réseau lors de la sauvegarde de la campagne.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    if (!token || token === 'local-admin-session') {
      onError('Session serveur requise pour supprimer une campagne dans Supabase.');
      return;
    }
    try {
      const res = await fetch(`/api/admin/campaigns/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const parsed = await safeParseJson<{
        campaigns?: SeasonalCampaign[];
        error?: string;
      }>(res);
      if (res.ok && parsed.data?.campaigns) {
        setCampaigns(parsed.data.campaigns);
        if (editingId === id) handleCreateNew();
        emitStoreRefresh('campaigns_update');
        onNotify('Campagne supprimée et retirée de la boutique.');
      } else {
        onError(
          parsed.data?.error ||
            parsed.error ||
            'Impossible de supprimer cette campagne dans Supabase.'
        );
      }
    } catch {
      onError('Impossible de supprimer cette campagne.');
    }
  };

  const handleGenerateAiCopy = async () => {
    setGeneratingAi(true);
    try {
      const res = await fetch('/api/admin/campaigns/generate-ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          promptHint: aiPromptHint,
          seasonType: draft.seasonType,
        }),
      });
      const parsed = await safeParseJson<{
        suggestion?: Partial<SeasonalCampaign>;
        source?: string;
      }>(res);
      if (res.ok && parsed.data?.suggestion) {
        const s = parsed.data.suggestion;
        setDraft((prev) => ({
          ...prev,
          title: s.title || prev.title,
          subtitle: s.subtitle || prev.subtitle,
          badgeText: s.badgeText || prev.badgeText,
          promoCode: s.promoCode || prev.promoCode,
          discountPercent:
            typeof s.discountPercent === 'number'
              ? s.discountPercent
              : prev.discountPercent,
          bannerGradientFrom: s.bannerGradientFrom || prev.bannerGradientFrom,
          bannerGradientTo: s.bannerGradientTo || prev.bannerGradientTo,
        }));
        const src = parsed.data.source || 'calendar-preset';
        onNotify(
          src === 'openrouter-ai'
            ? 'Texte et code promo générés via OpenRouter (modèle gratuit).'
            : src === 'groq-ai'
            ? 'Texte et code promo générés via Groq (modèle gratuit).'
            : src === 'gemini-ai'
            ? 'Texte et code promo générés via Gemini.'
            : 'Proposition générée depuis le calendrier saisonnier.'
        );
      }
    } catch {
      onError('Erreur lors de la génération IA.');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleBannerUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadingBanner(true);
    try {
      const uploaded = await uploadAdminMediaFile(file, token, {
        optimizeImageFallback: true,
      });
      setDraft((prev) => ({ ...prev, bannerImageUrl: uploaded.url }));
      onNotify('Bannière uploadée sur Cloudinary !');
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Erreur upload bannière.'
      );
    } finally {
      setUploadingBanner(false);
      e.target.value = '';
    }
  };

  const handleGenerateAndUploadCanvasBanner = async () => {
    setGeneratingCanvasBanner(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1440;
      canvas.height = 420;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas indisponible');

      const grad = ctx.createLinearGradient(0, 0, 1440, 420);
      grad.addColorStop(0, draft.bannerGradientFrom || '#003314');
      grad.addColorStop(1, draft.bannerGradientTo || '#059669');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1440, 420);

      // Subtle geometric diagonal highlight
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.beginPath();
      ctx.moveTo(920, 0);
      ctx.lineTo(1440, 0);
      ctx.lineTo(1440, 420);
      ctx.lineTo(740, 420);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#d1fae5';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(
        `${companyName.toUpperCase()} · ${draft.badgeText || 'OFFRE SAISONNIÈRE'}`,
        72,
        105
      );

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 52px system-ui, sans-serif';
      ctx.fillText((draft.title || 'Offre Spéciale').slice(0, 42), 72, 185);

      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText((draft.subtitle || '').slice(0, 78), 72, 245);

      if (draft.promoCode) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(72, 290, 340, 68);
        ctx.fillStyle = '#003314';
        ctx.font = 'bold 28px monospace';
        ctx.fillText(
          `CODE : ${draft.promoCode} (-${draft.discountPercent}%)`,
          94,
          334
        );
      }

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Échec génération PNG'))),
          'image/png'
        );
      });
      const file = new File([blob], `campaign-${draft.seasonType}.png`, {
        type: 'image/png',
      });
      const uploaded = await uploadAdminMediaFile(file, token, {
        optimizeImageFallback: true,
      });
      setDraft((prev) => ({ ...prev, bannerImageUrl: uploaded.url }));
      onNotify('Bannière générée et hébergée sur Cloudinary !');
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Impossible de générer la bannière.'
      );
    } finally {
      setGeneratingCanvasBanner(false);
    }
  };

  const toggleProductInCampaign = (productId: string) => {
    setDraft((prev) => {
      const current = prev.promotedProductIds || [];
      const exists = current.includes(productId);
      return {
        ...prev,
        promotedProductIds: exists
          ? current.filter((id) => id !== productId)
          : [...current, productId],
      };
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#003314] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#059669]" />
            <span>Campagnes Promotionnelles Saisonnières &amp; Codes Promo</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilotez la bannière dynamique d’accueil, le compte à rebours et les codes promotionnels appliqués dans le panier et le tunnel de commande.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreateNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nouvelle campagne</span>
        </button>
      </div>

      <AiProviderSelector adminToken={token} onNotify={onNotify} onError={onError} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="lg:col-span-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Campagnes enregistrées ({campaigns.length})
          </h3>
          {loading ? (
            <div className="p-6 bg-white border border-slate-200 rounded-xl text-xs text-slate-500 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Chargement…</span>
            </div>
          ) : campaigns.length === 0 ? (
            <div className="p-5 bg-white border border-slate-200 rounded-xl text-xs text-slate-600">
              Aucune campagne enregistrée manuellement — la boutique affiche la campagne automatique du mois en cours.
            </div>
          ) : (
            <div className="space-y-2.5">
              {campaigns.map((camp) => (
                <div
                  key={camp.id}
                  className={`p-4 rounded-xl border transition-colors ${
                    editingId === camp.id
                      ? 'border-[#059669] bg-emerald-50/40'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectEdit(camp)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                            camp.isActive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {camp.isActive ? 'Active' : 'Inactive'}
                        </span>
                        {camp.promoCode && (
                          <span className="font-mono text-[10px] font-bold text-[#059669]">
                            {camp.promoCode} (-{camp.discountPercent}%)
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-[#1E293B] mt-1 truncate">
                        {camp.title}
                      </h4>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCampaign(camp.id)}
                      aria-label={`Supprimer ${camp.title}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Editor */}
        <form
          onSubmit={handleSaveCampaign}
          className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          {/* AI Assistant Studio */}
          <div className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-[#003314]">
              <Wand2 className="w-4 h-4 text-[#059669]" />
              <span>Assistant IA Studio · Génération automatique de texte &amp; visuel</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={aiPromptHint}
                onChange={(e) => setAiPromptHint(e.target.value)}
                placeholder="Ex: Offre spéciale Printemps sur les VTT électriques et casques"
                className="flex-1 px-3 py-2 text-xs bg-white border border-emerald-300 rounded-lg"
              />
              <button
                type="button"
                disabled={generatingAi}
                onClick={() => void handleGenerateAiCopy()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#003314] hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                {generatingAi ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>Générer avec IA</span>
              </button>
              <button
                type="button"
                disabled={generatingCanvasBanner}
                onClick={() => void handleGenerateAndUploadCanvasBanner()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                {generatingCanvasBanner ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="w-3.5 h-3.5" />
                )}
                <span>Créer bannière Cloudinary</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="sm:col-span-2 flex items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
              <label className="inline-flex items-center gap-2 font-bold text-[#1E293B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, isActive: e.target.checked }))
                  }
                  className="accent-[#059669]"
                />
                <span>Activer cette campagne sur la boutique</span>
              </label>
              <span className="text-[11px] text-slate-500">
                ID: {draft.id}
              </span>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Période saisonnière
              </label>
              <select
                value={draft.seasonType}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, seasonType: e.target.value }))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
              >
                {SEASON_TYPES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Badge promotionnel
              </label>
              <input
                type="text"
                value={draft.badgeText}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, badgeText: e.target.value }))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm uppercase font-bold"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Titre principal *
              </label>
              <input
                type="text"
                required
                value={draft.title}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, title: e.target.value }))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Sous-titre descriptif
              </label>
              <textarea
                rows={2}
                value={draft.subtitle}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, subtitle: e.target.value }))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-[#059669]" />
                <span>Code promo</span>
              </label>
              <input
                type="text"
                value={draft.promoCode}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    promoCode: e.target.value.toUpperCase(),
                  }))
                }
                placeholder="PRINTEMPS10"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-sm uppercase font-bold"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Pourcentage de remise (%)
              </label>
              <input
                type="number"
                min={0}
                max={80}
                value={draft.discountPercent}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    discountPercent: Math.max(0, Math.min(80, Number(e.target.value) || 0)),
                  }))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#059669]" />
                <span>Date de début</span>
              </label>
              <input
                type="datetime-local"
                value={toDatetimeLocal(draft.startDate)}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    startDate: e.target.value
                      ? new Date(e.target.value).toISOString()
                      : '',
                  }))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#059669]" />
                <span>Date de fin (Compte à rebours)</span>
              </label>
              <input
                type="datetime-local"
                value={toDatetimeLocal(draft.endDate)}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    endDate: e.target.value
                      ? new Date(e.target.value).toISOString()
                      : '',
                  }))
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Dégradé début (hex)
              </label>
              <input
                type="color"
                value={draft.bannerGradientFrom || '#003314'}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, bannerGradientFrom: e.target.value }))
                }
                className="w-full h-10 p-1 border border-slate-300 rounded-lg bg-white"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Dégradé fin (hex)
              </label>
              <input
                type="color"
                value={draft.bannerGradientTo || '#059669'}
                onChange={(e) =>
                  setDraft((p) => ({ ...p, bannerGradientTo: e.target.value }))
                }
                className="w-full h-10 p-1 border border-slate-300 rounded-lg bg-white"
              />
            </div>

            <div className="sm:col-span-2 space-y-2">
              <label className="block font-semibold text-slate-700">
                Image d&apos;arrière-plan bannière (Cloudinary)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={draft.bannerImageUrl}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, bannerImageUrl: e.target.value }))
                  }
                  placeholder="https://res.cloudinary.com/..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                />
                <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold cursor-pointer shrink-0">
                  {uploadingBanner ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5" />
                  )}
                  <span>Importer image</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleBannerUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {draft.bannerImageUrl && (
                <img
                  src={draft.bannerImageUrl}
                  alt="Aperçu bannière"
                  className="w-full h-24 object-cover rounded-lg border border-slate-200"
                />
              )}
            </div>

            <div className="sm:col-span-2 space-y-2">
              <label className="block font-semibold text-slate-700">
                Produits mis en avant dans « Sélection Spéciale » ({draft.promotedProductIds.length} sélectionnés)
              </label>
              <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-lg p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50">
                {products.map((prod) => {
                  const checked = draft.promotedProductIds.includes(prod.id);
                  return (
                    <label
                      key={prod.id}
                      className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer truncate"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleProductInCampaign(prod.id)}
                        className="accent-[#059669] shrink-0"
                      />
                      <span className="truncate font-medium">{prod.name.fr}</span>
                      <span className="text-[10px] font-mono text-slate-500 ml-auto shrink-0">
                        {prod.priceEur} €
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>
                {saving ? 'Enregistrement…' : 'Enregistrer la campagne'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
