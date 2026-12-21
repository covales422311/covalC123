import { useState, useEffect, ChangeEvent } from 'react';
import {
  Film,
  Sparkles,
  Upload,
  Link2,
  Play,
  Download,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  MonitorPlay,
  Package,
  Info,
} from 'lucide-react';
import type { Product, StoreSettings } from '../../types/store';
import { uploadAdminMediaFile } from '../../services/mediaUploadService';
import { MediaUploadProgress } from './MediaUploadProgress';
import { AiProviderSelector } from './AiProviderSelector';
import { parseSafeVideoSource } from '../../utils/videoUrl';
import { emitStoreRefresh } from '../../services/storeRepository';

interface StoryboardScene {
  timecode: string;
  shot: string;
  caption: string;
}

interface VideoFlowProject {
  id: string;
  title: string;
  productId?: string;
  productName?: string;
  aspectRatio: '16:9' | '9:16';
  durationLabel: string;
  prompt: string;
  voiceover?: string;
  storyboardScenes: StoryboardScene[];
  videoUrl: string;
  sourceType: 'upload' | 'external';
  attachedTargets: string[];
  createdAt: string;
  updatedAt: string;
}

interface VideoFlowStudioPanelProps {
  token: string;
  products: Product[];
  companyName: string;
  settings: StoreSettings;
  onProductVideoAttached: (updatedProducts: Product[]) => void;
  onHeroVideoAttached: (updatedSettings: StoreSettings) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

export function VideoFlowStudioPanel({
  token,
  products,
  companyName,
  onProductVideoAttached,
  onHeroVideoAttached,
  onNotify,
  onError,
}: VideoFlowStudioPanelProps) {
  const [projects, setProjects] = useState<VideoFlowProject[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Script & project composer state
  const [selectedProductId, setSelectedProductId] = useState<string>(
    products[0]?.id || ''
  );
  const [projectTitle, setProjectTitle] = useState('');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [durationLabel, setDurationLabel] = useState('15s');
  const [tone, setTone] = useState('Dynamique, urbain & premium européen');
  const [customGoal, setCustomGoal] = useState('');
  const [promptText, setPromptText] = useState('');
  const [voiceoverText, setVoiceoverText] = useState('');
  const [storyboardScenes, setStoryboardScenes] = useState<StoryboardScene[]>([]);
  const [videoUrlInput, setVideoUrlInput] = useState('');

  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [attachingKey, setAttachingKey] = useState<string | null>(null);
  const [attachProductTargets, setAttachProductTargets] = useState<
    Record<string, string>
  >({});

  const loadProjects = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/video-flow/projects', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { projects?: VideoFlowProject[] };
        setProjects(Array.isArray(data.projects) ? data.projects : []);
      }
    } catch {
      // ignore initial fetch hiccup
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleGenerateScript = async () => {
    setIsGeneratingScript(true);
    try {
      const res = await fetch('/api/admin/video-flow/enhance-prompt', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          productId: selectedProductId || undefined,
          aspectRatio,
          durationLabel,
          tone,
          customGoal,
        }),
      });
      const data = (await res.json()) as {
        title?: string;
        hook?: string;
        voiceover?: string;
        prompt?: string;
        storyboardScenes?: StoryboardScene[];
        provider?: string;
        providerUsed?: string;
        model?: string;
        modelUsed?: string;
        error?: string;
      };
      if (!res.ok) {
        onError(data.error || 'Impossible de générer le script publicitaire.');
        return;
      }
      if (data.title) setProjectTitle(data.title);
      if (data.prompt) setPromptText(data.prompt);
      if (data.voiceover) {
        setVoiceoverText(
          data.hook ? `[Accroche] ${data.hook}\n\n${data.voiceover}` : data.voiceover
        );
      }
      if (Array.isArray(data.storyboardScenes)) {
        setStoryboardScenes(data.storyboardScenes);
      }
      const prov = data.providerUsed || data.provider;
      const mdl = data.modelUsed || data.model;
      onNotify(
        prov && prov !== 'fallback'
          ? `Script & storyboard générés via ${prov}${mdl ? ` (${mdl})` : ''}.`
          : 'Script & storyboard générés avec le moteur éditorial local.'
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la génération du script.'
      );
    } finally {
      setIsGeneratingScript(false);
    }
  };

  const handleUploadVideoFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingVideo(true);
    setUploadProgress(5);
    try {
      const uploaded = await uploadAdminMediaFile(file, token, {
        optimizeImageFallback: false,
        onProgress: (pct) => setUploadProgress(pct),
      });
      setVideoUrlInput(uploaded.url);
      if (!projectTitle.trim()) {
        setProjectTitle(file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '));
      }
      onNotify('Fichier vidéo MP4/WebM hébergé avec succès.');
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Erreur lors du téléversement du fichier vidéo.'
      );
    } finally {
      setIsUploadingVideo(false);
      window.setTimeout(() => setUploadProgress(null), 900);
      e.target.value = '';
    }
  };

  const handleSaveProject = async () => {
    const cleanUrl = videoUrlInput.trim();
    if (!cleanUrl) {
      onError('Importez un fichier vidéo MP4/WebM ou saisissez une URL vidéo.');
      return;
    }
    const prod = products.find((p) => p.id === selectedProductId);
    setIsSavingProject(true);
    try {
      const res = await fetch('/api/admin/video-flow/projects', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title:
            projectTitle.trim() ||
            (prod ? `Spot · ${prod.name.fr}` : `Spot ${companyName}`),
          productId: prod?.id,
          productName: prod?.name.fr,
          aspectRatio,
          durationLabel,
          prompt: promptText,
          voiceover: voiceoverText,
          storyboardScenes,
          videoUrl: cleanUrl,
          sourceType: cleanUrl.startsWith('/uploads/') ? 'upload' : 'external',
        }),
      });
      const data = (await res.json()) as {
        project?: VideoFlowProject;
        projects?: VideoFlowProject[];
        error?: string;
      };
      if (!res.ok) {
        onError(data.error || 'Impossible d’enregistrer le projet vidéo.');
        return;
      }
      if (Array.isArray(data.projects)) {
        setProjects(data.projects);
      } else {
        await loadProjects();
      }
      onNotify('Projet vidéo enregistré dans votre bibliothèque Studio.');
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la sauvegarde du projet.'
      );
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleAttachProject = async (
    project: VideoFlowProject,
    targetType: 'hero' | 'product',
    targetProductId?: string
  ) => {
    const key = `${project.id}-${targetType}`;
    setAttachingKey(key);
    try {
      const res = await fetch('/api/admin/video-flow/attach', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          projectId: project.id,
          videoUrl: project.videoUrl,
          targetType,
          productId: targetProductId,
        }),
      });
      const data = (await res.json()) as {
        products?: Product[];
        settings?: StoreSettings;
        projects?: VideoFlowProject[];
        error?: string;
      };
      if (!res.ok) {
        onError(data.error || 'Échec de l’application de la vidéo.');
        return;
      }
      if (Array.isArray(data.products)) {
        onProductVideoAttached(data.products);
        emitStoreRefresh('product_update', data.products);
      }
      if (data.settings) {
        onHeroVideoAttached(data.settings);
        emitStoreRefresh('settings_update');
      }
      if (Array.isArray(data.projects)) {
        setProjects(data.projects);
      }
      onNotify(
        targetType === 'hero'
          ? 'Vidéo appliquée en 1 clic sur la bannière d’accueil (mode Vidéo activé) !'
          : 'Vidéo rattachée en 1 clic à la fiche produit !'
      );
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Erreur lors du rattachement vidéo.'
      );
    } finally {
      setAttachingKey(null);
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/video-flow/projects/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setProjects((prev) => prev.filter((p) => p.id !== id));
        onNotify('Projet vidéo supprimé.');
      }
    } catch {
      onError('Impossible de supprimer ce projet.');
    }
  };

  const previewSource = videoUrlInput.trim()
    ? parseSafeVideoSource(videoUrlInput.trim())
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#003314] text-white flex items-center justify-center shrink-0">
              <Film className="w-5 h-5 text-[#10B981]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1E293B]">
                Studio Vidéo &amp; Scripts Publicitaires
              </h2>
              <p className="text-xs text-slate-500">
                Préparez vos scripts &amp; storyboards produit, hébergez vos vidéos MP4/WebM et publiez-les en 1 clic sur la bannière d’accueil ou vos fiches catalogue.
              </p>
            </div>
          </div>
        </div>
        <AiProviderSelector
          adminToken={token}
          onNotify={onNotify}
          onError={onError}
        />

        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <Info className="w-4 h-4 shrink-0 text-amber-700 mt-0.5" />
          <div>
            <strong>Synthèse vidéo IA désactivée :</strong> la génération vidéo automatique par IA nécessite l’activation d’une clé de facturation payante (non activée). Le générateur de scripts/storyboards et l’importation MP4 vers la bannière d’accueil et les fiches produits restent 100 % opérationnels.
          </div>
        </div>
      </div>

      {/* Composer Grid: Left AI Script Director, Right Video Media Upload & Live Player */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Script & Storyboard Builder */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#059669]" />
              <span>1. Scénario &amp; Storyboard Publicitaire</span>
            </h3>
            <button
              type="button"
              disabled={isGeneratingScript}
              onClick={handleGenerateScript}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              {isGeneratingScript ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {isGeneratingScript ? 'Rédaction...' : 'Générer Script IA'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Produit mis en avant
              </label>
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="">Vitrine générale {companyName}</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name.fr} ({p.priceEur} €)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Format d’affichage
              </label>
              <select
                value={aspectRatio}
                onChange={(e) =>
                  setAspectRatio(e.target.value as '16:9' | '9:16')
                }
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="16:9">16:9 Paysage (Hero / Fiche)</option>
                <option value="9:16">9:16 Vertical (Reels / Shorts)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Durée cible
              </label>
              <select
                value={durationLabel}
                onChange={(e) => setDurationLabel(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="10s">10 secondes (Flash)</option>
                <option value="15s">15 secondes (Standard)</option>
                <option value="30s">30 secondes (Présentation)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tonalité / Angle créatif
              </label>
              <input
                type="text"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Brief ou message clé (optionnel)
              </label>
              <input
                type="text"
                value={customGoal}
                onChange={(e) => setCustomGoal(e.target.value)}
                placeholder="Ex: Mettre en avant la livraison 48h et la garantie 2 ans"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Titre du projet vidéo
              </label>
              <input
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="Ex: Campagne Printemps Urban Glide S7"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Description des plans / Prompt caméra
              </label>
              <textarea
                rows={3}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder="Séquence d’ouverture, angle caméra, ambiance lumineuse..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Texte Voix-Off / Sous-titres
              </label>
              <textarea
                rows={3}
                value={voiceoverText}
                onChange={(e) => setVoiceoverText(e.target.value)}
                placeholder="Voix-off ou phrases d’accroche affichées à l’écran..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {storyboardScenes.length > 0 && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 space-y-2">
              <div className="text-xs font-bold text-[#065F46]">
                Découpage Storyboard ({storyboardScenes.length} plans)
              </div>
              <div className="space-y-1.5">
                {storyboardScenes.map((scene, idx) => (
                  <div
                    key={`scene-${idx}`}
                    className="bg-white border border-emerald-100 rounded-lg p-2 text-[11px]"
                  >
                    <span className="font-mono font-bold text-[#059669] mr-2">
                      {scene.timecode}
                    </span>
                    <span className="font-semibold text-[#1E293B]">
                      {scene.shot}
                    </span>
                    <div className="text-slate-500 mt-0.5">{scene.caption}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Video Upload / URL & Preview */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#1E293B] flex items-center gap-2">
              <Play className="w-4 h-4 text-[#059669]" />
              <span>2. Source Vidéo MP4 &amp; Publication</span>
            </h3>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
              {isUploadingVideo ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
              )}
              <span>
                {isUploadingVideo ? 'Envoi...' : 'Importer MP4 / WebM'}
              </span>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                disabled={isUploadingVideo}
                onChange={handleUploadVideoFile}
                className="sr-only"
              />
            </label>
          </div>

          <MediaUploadProgress
            percent={uploadProgress}
            label="Téléversement de la vidéo..."
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              URL vidéo MP4, WebM, YouTube ou Vimeo
            </label>
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={videoUrlInput}
                onChange={(e) => setVideoUrlInput(e.target.value)}
                placeholder="/uploads/spot-velo.mp4 ou https://..."
                className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="aspect-video w-full rounded-xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center">
            {previewSource?.kind === 'native' ? (
              <video
                src={previewSource.src}
                controls
                playsInline
                className="w-full h-full object-contain"
              />
            ) : previewSource?.kind === 'youtube' ? (
              <iframe
                src={previewSource.src}
                title="Aperçu vidéo studio"
                className="w-full h-full border-0"
                allowFullScreen
              />
            ) : (
              <div className="text-center text-slate-400 px-6 space-y-1.5">
                <Film className="w-8 h-8 mx-auto text-slate-600" />
                <p className="text-xs font-medium">
                  Importez un fichier MP4/WebM ou collez un lien vidéo pour prévisualiser
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              disabled={isSavingProject || !videoUrlInput.trim()}
              onClick={handleSaveProject}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {isSavingProject ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>Enregistrer dans la bibliothèque Studio</span>
            </button>
          </div>
        </div>
      </div>

      {/* Saved Studio Video Projects Library with 1-Click Publish */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-[#1E293B]">
              Bibliothèque des Projets Vidéo ({projects.length})
            </h3>
            <p className="text-xs text-slate-500">
              Téléchargez vos clips MP4 ou déployez-les en 1 clic sur votre page d’accueil ou vos fiches catalogue.
            </p>
          </div>
          {isLoading && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
        </div>

        {projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            Aucun projet vidéo enregistré pour le moment. Importez un MP4 ou ajoutez une URL ci-dessus pour constituer votre médiathèque.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map((proj) => {
              const safeSrc = parseSafeVideoSource(proj.videoUrl);
              const selectedTargetProdId =
                attachProductTargets[proj.id] ||
                proj.productId ||
                products[0]?.id ||
                '';

              return (
                <div
                  key={proj.id}
                  className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50 flex flex-col"
                >
                  <div className="aspect-video bg-slate-950">
                    {safeSrc?.kind === 'native' ? (
                      <video
                        src={safeSrc.src}
                        controls
                        playsInline
                        className="w-full h-full object-contain"
                      />
                    ) : safeSrc ? (
                      <iframe
                        src={safeSrc.src}
                        title={proj.title}
                        className="w-full h-full border-0"
                        allowFullScreen
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                        <AlertCircle className="w-4 h-4 mr-1.5" /> Source vidéo non lisible
                      </div>
                    )}
                  </div>

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-sm text-[#1E293B]">
                          {proj.title}
                        </div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600 shrink-0">
                          {proj.aspectRatio} · {proj.durationLabel}
                        </span>
                      </div>
                      {proj.prompt && (
                        <p className="text-xs text-slate-600 line-clamp-2">
                          {proj.prompt}
                        </p>
                      )}
                      {proj.attachedTargets.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {proj.attachedTargets.slice(0, 3).map((tgt) => (
                            <span
                              key={tgt}
                              className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[#065F46]"
                            >
                              {tgt}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-200">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={attachingKey === `${proj.id}-hero`}
                          onClick={() => void handleAttachProject(proj, 'hero')}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#003314] hover:bg-[#059669] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                        >
                          <MonitorPlay className="w-3.5 h-3.5" />
                          <span>Définir Bannière Accueil</span>
                        </button>

                        {safeSrc?.kind === 'native' && (
                          <a
                            href={safeSrc.src}
                            download
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>MP4</span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleDeleteProject(proj.id)}
                          aria-label="Supprimer le projet vidéo"
                          className="p-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <select
                          aria-label="Choisir un produit à associer"
                          value={selectedTargetProdId}
                          onChange={(e) =>
                            setAttachProductTargets((prev) => ({
                              ...prev,
                              [proj.id]: e.target.value,
                            }))
                          }
                          className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name.fr}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={
                            !selectedTargetProdId ||
                            attachingKey === `${proj.id}-product`
                          }
                          onClick={() =>
                            void handleAttachProject(
                              proj,
                              'product',
                              selectedTargetProdId
                            )
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shrink-0"
                        >
                          <Package className="w-3.5 h-3.5" />
                          <span>Attacher fiche</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
