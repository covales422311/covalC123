import { useEffect, useState, type DragEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  LayoutTemplate,
  Loader2,
  RotateCcw,
  Save,
} from 'lucide-react';
import type {
  HomeContainerWidth,
  HomeDesktopColumns,
  HomeHeightPreset,
  HomeLayoutSettings,
  HomeSectionId,
  HomeSectionLayoutConfig,
  StoreSettings,
} from '../../types/store';
import {
  HOME_SECTION_METADATA,
  createDefaultHomeLayoutSettings,
  normalizeHomeLayoutSettings,
} from '../../utils/homeLayout';
import { safeParseJson } from '../../services/localAdminFallback';
import { emitStoreRefresh } from '../../services/storeRepository';

interface HomeLayoutManagerPanelProps {
  token: string;
  settings: StoreSettings;
  onSettingsUpdated: (nextSettings: StoreSettings) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

const HEIGHT_PRESETS: Array<{ id: HomeHeightPreset; label: string }> = [
  { id: 'compact', label: 'Compacte' },
  { id: 'normal', label: 'Normale' },
  { id: 'large', label: 'Grande' },
  { id: 'custom', label: 'Personnalisée (px)' },
];

const WIDTH_OPTIONS: Array<{ id: HomeContainerWidth; label: string }> = [
  { id: 'full', label: 'Pleine largeur (100 %)' },
  { id: 'wide_1400', label: 'Large (1400 px)' },
  { id: 'standard_1200', label: 'Standard (1200 px)' },
];

const COLUMN_OPTIONS: HomeDesktopColumns[] = [3, 4, 5, 6];

export function HomeLayoutManagerPanel({
  token,
  settings,
  onSettingsUpdated,
  onNotify,
  onError,
}: HomeLayoutManagerPanelProps) {
  const [layout, setLayout] = useState<HomeLayoutSettings>(() =>
    normalizeHomeLayoutSettings(settings.homeLayout)
  );
  const [draggedId, setDraggedId] = useState<HomeSectionId | null>(null);
  const [dragOverId, setDragOverId] = useState<HomeSectionId | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const settingsLayoutKey = JSON.stringify(settings.homeLayout || {});
  useEffect(() => {
    setLayout(normalizeHomeLayoutSettings(settings.homeLayout));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsLayoutKey]);

  const moveSection = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= layout.sections.length) return;
    setLayout((prev) => {
      const next = [...prev.sections];
      const [moved] = next.splice(index, 1);
      next.splice(nextIdx, 0, moved);
      return { ...prev, sections: next };
    });
  };

  const updateSection = (
    id: HomeSectionId,
    patch: Partial<HomeSectionLayoutConfig>
  ) => {
    setLayout((prev) => ({
      ...prev,
      sections: prev.sections.map((sec) =>
        sec.id === id ? { ...sec, ...patch } : sec
      ),
    }));
  };

  const handleDragStart = (id: HomeSectionId) => {
    setDraggedId(id);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, targetId: HomeSectionId) => {
    e.preventDefault();
    if (dragOverId !== targetId) {
      setDragOverId(targetId);
    }
  };

  const handleDrop = (targetId: HomeSectionId) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    setLayout((prev) => {
      const next = [...prev.sections];
      const fromIndex = next.findIndex((s) => s.id === draggedId);
      const toIndex = next.findIndex((s) => s.id === targetId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const [item] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, item);
      return { ...prev, sections: next };
    });
    setDraggedId(null);
    setDragOverId(null);
  };

  const handleResetDefaults = () => {
    setLayout(createDefaultHomeLayoutSettings());
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch('/api/admin/home-layout', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ homeLayout: layout }),
      });
      const parsed = await safeParseJson<{
        homeLayout?: HomeLayoutSettings;
        settings?: StoreSettings;
        error?: string;
      }>(res);
      if (!parsed.ok || !parsed.data?.homeLayout) {
        throw new Error(
          parsed.error || 'Impossible d’enregistrer la mise en page.'
        );
      }
      const nextSettings: StoreSettings = parsed.data.settings
        ? { ...settings, ...parsed.data.settings, homeLayout: parsed.data.homeLayout }
        : { ...settings, homeLayout: parsed.data.homeLayout };
      onSettingsUpdated(nextSettings);
      emitStoreRefresh('settings_update');
      onNotify(
        'Mise en page de l’accueil enregistrée et appliquée immédiatement.'
      );
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Erreur lors de la sauvegarde de la mise en page.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold text-[#1E293B] flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-[#059669]" />
            <span>Gestionnaire de Mise en Page de l’Accueil</span>
          </h2>
          <p className="text-xs text-slate-600 max-w-2xl">
            Réorganisez l’ordre vertical des 4 blocs principaux, affichez ou masquez
            chaque section, et ajustez les hauteurs, largeurs de conteneur et
            colonnes produits sur ordinateur.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Réinitialiser par défaut</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>Enregistrer la mise en page</span>
          </button>
        </div>
      </div>

      {/* Live Mini Architecture Preview */}
      <div className="border border-slate-200 rounded-xl bg-slate-50 p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs text-slate-600 font-semibold">
          <span>Aperçu de l’ordre public actuel</span>
          <span className="tabular-nums">
            {layout.sections.filter((s) => s.visible).length} / {layout.sections.length} blocs visibles
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {layout.sections.map((sec, idx) => {
            const meta = HOME_SECTION_METADATA[sec.id];
            const widthTag =
              sec.containerWidth === 'full'
                ? '100%'
                : sec.containerWidth === 'standard_1200'
                ? '1200px'
                : '1400px';
            return (
              <div
                key={sec.id}
                className={`rounded-lg border px-3 py-2.5 text-xs transition-colors ${
                  sec.visible
                    ? 'bg-white border-emerald-200 text-slate-900'
                    : 'bg-slate-100 border-slate-200 text-slate-400 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#003314] tabular-nums">
                    0{idx + 1}.
                  </span>
                  <span className="text-[11px] font-medium tabular-nums">
                    {sec.visible ? 'Visible' : 'Masqué'}
                  </span>
                </div>
                <div className="font-semibold truncate mt-1">{meta.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  {widthTag} ·{' '}
                  {sec.heightPreset === 'custom'
                    ? `${sec.customHeightPx}px`
                    : HEIGHT_PRESETS.find((h) => h.id === sec.heightPreset)?.label}
                  {meta.supportsColumns ? ` · ${sec.desktopColumns} col.` : ''}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4 Reorderable & Configurable Blocks */}
      <div className="space-y-4">
        {layout.sections.map((sec, index) => {
          const meta = HOME_SECTION_METADATA[sec.id];
          const isDragging = draggedId === sec.id;
          const isDropTarget = dragOverId === sec.id && draggedId !== sec.id;

          return (
            <div
              key={sec.id}
              draggable
              onDragStart={() => handleDragStart(sec.id)}
              onDragOver={(e) => handleDragOver(e, sec.id)}
              onDragLeave={() => setDragOverId(null)}
              onDrop={() => handleDrop(sec.id)}
              onDragEnd={() => {
                setDraggedId(null);
                setDragOverId(null);
              }}
              className={`rounded-xl border p-4 sm:p-5 transition-all ${
                isDropTarget
                  ? 'border-[#059669] bg-emerald-50/40'
                  : sec.visible
                  ? 'border-slate-200 bg-white'
                  : 'border-slate-200 bg-slate-50/80'
              } ${isDragging ? 'opacity-60' : ''}`}
            >
              {/* Top Row: Order Handle + Title + Up/Down + Visible Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    title="Glisser-déposer pour réorganiser"
                    className="mt-0.5 p-1.5 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 cursor-grab active:cursor-grabbing shrink-0"
                  >
                    <GripVertical className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-[#059669] tabular-nums">
                        Position {index + 1}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                      <h3 className="text-sm sm:text-base font-bold text-[#1E293B]">
                        {meta.title}
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{meta.subtitle}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveSection(index, -1)}
                    disabled={index === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    <span>Monter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(index, 1)}
                    disabled={index === layout.sections.length - 1}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700 cursor-pointer disabled:cursor-not-allowed"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                    <span>Descendre</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateSection(sec.id, { visible: !sec.visible })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      sec.visible
                        ? 'bg-emerald-50 border-emerald-300 text-[#003314] hover:bg-emerald-100'
                        : 'bg-slate-100 border-slate-300 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {sec.visible ? (
                      <>
                        <Eye className="w-3.5 h-3.5 text-[#059669]" />
                        <span>Affiché</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Masqué</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Controls Grid: Height, Width, Columns, Vertical Spacing */}
              <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Hauteur du bloc
                  </label>
                  <select
                    value={sec.heightPreset}
                    onChange={(e) =>
                      updateSection(sec.id, {
                        heightPreset: e.target.value as HomeHeightPreset,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm bg-white text-slate-900"
                  >
                    {HEIGHT_PRESETS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {sec.heightPreset === 'custom' && (
                    <div className="mt-2 flex items-center gap-2">
                      <input
                        type="range"
                        min={160}
                        max={820}
                        step={10}
                        value={sec.customHeightPx}
                        onChange={(e) =>
                          updateSection(sec.id, {
                            customHeightPx: Number(e.target.value),
                          })
                        }
                        className="flex-1 accent-[#059669]"
                      />
                      <input
                        type="number"
                        min={140}
                        max={1200}
                        value={sec.customHeightPx}
                        onChange={(e) =>
                          updateSection(sec.id, {
                            customHeightPx: Math.max(
                              140,
                              Math.min(1200, Number(e.target.value) || 360)
                            ),
                          })
                        }
                        className="w-20 px-2 py-1 border border-slate-300 rounded text-xs font-mono tabular-nums"
                      />
                      <span className="text-xs text-slate-500">px</span>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Largeur du conteneur
                  </label>
                  <select
                    value={sec.containerWidth}
                    onChange={(e) =>
                      updateSection(sec.id, {
                        containerWidth: e.target.value as HomeContainerWidth,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs sm:text-sm bg-white text-slate-900"
                  >
                    {WIDTH_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Colonnes sur ordinateur
                  </label>
                  {meta.supportsColumns ? (
                    <div className="grid grid-cols-4 gap-1.5">
                      {COLUMN_OPTIONS.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() =>
                            updateSection(sec.id, { desktopColumns: col })
                          }
                          className={`py-2 rounded-lg border text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                            sec.desktopColumns === col
                              ? 'bg-[#003314] border-[#003314] text-white'
                              : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {col}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-500">
                      Pleine largeur du bandeau
                    </div>
                  )}
                  <p className="text-[11px] text-slate-500 mt-1">
                    {meta.columnsHint}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1.5">
                    <span>Espacement vertical</span>
                    <span className="font-mono tabular-nums text-[#003314]">
                      {sec.verticalPaddingPx} px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={96}
                    step={4}
                    value={sec.verticalPaddingPx}
                    onChange={(e) =>
                      updateSection(sec.id, {
                        verticalPaddingPx: Number(e.target.value),
                      })
                    }
                    className="w-full accent-[#059669]"
                  />
                  <div className="flex justify-between text-[11px] text-slate-400 tabular-nums mt-1">
                    <span>Serré (8px)</span>
                    <span>Aéré (96px)</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
