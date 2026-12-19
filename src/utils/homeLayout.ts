import type {
  HomeContainerWidth,
  HomeDesktopColumns,
  HomeHeightPreset,
  HomeLayoutSettings,
  HomeSectionId,
  HomeSectionLayoutConfig,
} from '../types/store';

export const HOME_SECTION_ORDER_DEFAULT: HomeSectionId[] = [
  'hero',
  'campaign_banner',
  'promo_carousel',
  'universes_spotlight',
];

export const HOME_SECTION_METADATA: Record<
  HomeSectionId,
  {
    title: string;
    subtitle: string;
    supportsColumns: boolean;
    columnsHint: string;
    defaultCustomHeightPx: number;
    defaultPaddingPx: number;
    defaultColumns: HomeDesktopColumns;
  }
> = {
  hero: {
    title: 'Bannière principale Hero',
    subtitle: 'Bloc d’accroche « Re-découvrez la ville... », diaporama / vidéo et réassurance',
    supportsColumns: true,
    columnsHint: 'Colonnes de réassurance en pied de Hero',
    defaultCustomHeightPx: 440,
    defaultPaddingPx: 40,
    defaultColumns: 4,
  },
  campaign_banner: {
    title: 'Bandeau Campagne Saisonnière',
    subtitle: 'Bannière promotionnelle active (ex. Offres Spéciales, compte à rebours & code promo)',
    supportsColumns: false,
    columnsHint: 'Largeur et hauteur du bandeau',
    defaultCustomHeightPx: 240,
    defaultPaddingPx: 24,
    defaultColumns: 4,
  },
  promo_carousel: {
    title: 'Carrousel Sélection Spéciale',
    subtitle: 'Grille horizontale des produits mis en avant pendant la période promotionnelle',
    supportsColumns: true,
    columnsHint: 'Nombre de produits par ligne sur ordinateur',
    defaultCustomHeightPx: 360,
    defaultPaddingPx: 24,
    defaultColumns: 6,
  },
  universes_spotlight: {
    title: 'Section Univers & Mise en avant',
    subtitle: '« Nos 4 univers Smart Mobilité », carte vedette du bas et sélection recommandée',
    supportsColumns: true,
    columnsHint: 'Nombre de cartes / produits par ligne sur ordinateur',
    defaultCustomHeightPx: 480,
    defaultPaddingPx: 48,
    defaultColumns: 4,
  },
};

export function createDefaultHomeLayoutSettings(): HomeLayoutSettings {
  return {
    sections: HOME_SECTION_ORDER_DEFAULT.map((id) => {
      const meta = HOME_SECTION_METADATA[id];
      return {
        id,
        visible: true,
        heightPreset: 'normal',
        customHeightPx: meta.defaultCustomHeightPx,
        containerWidth: 'wide_1400',
        desktopColumns: meta.defaultColumns,
        verticalPaddingPx: meta.defaultPaddingPx,
      };
    }),
  };
}

export function normalizeHomeLayoutSettings(
  incoming?: Partial<HomeLayoutSettings> | null
): HomeLayoutSettings {
  const defaults = createDefaultHomeLayoutSettings();
  const rawList = Array.isArray(incoming?.sections) ? incoming!.sections : [];
  const validIds = new Set<HomeSectionId>(HOME_SECTION_ORDER_DEFAULT);
  const seen = new Set<HomeSectionId>();
  const normalized: HomeSectionLayoutConfig[] = [];

  const coerceHeightPreset = (val: unknown): HomeHeightPreset => {
    if (val === 'compact' || val === 'normal' || val === 'large' || val === 'custom') {
      return val;
    }
    return 'normal';
  };

  const coerceWidth = (val: unknown): HomeContainerWidth => {
    if (val === 'full' || val === 'wide_1400' || val === 'standard_1200') {
      return val;
    }
    return 'wide_1400';
  };

  const coerceCols = (val: unknown, fallback: HomeDesktopColumns): HomeDesktopColumns => {
    const n = Number(val);
    if (n === 3 || n === 4 || n === 5 || n === 6) return n;
    return fallback;
  };

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const id = item.id as HomeSectionId;
    if (!validIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    const meta = HOME_SECTION_METADATA[id];
    const customPx = Number(item.customHeightPx);
    const padPx = Number(item.verticalPaddingPx);
    normalized.push({
      id,
      visible: typeof item.visible === 'boolean' ? item.visible : true,
      heightPreset: coerceHeightPreset(item.heightPreset),
      customHeightPx:
        Number.isFinite(customPx) && customPx >= 120
          ? Math.min(1200, Math.round(customPx))
          : meta.defaultCustomHeightPx,
      containerWidth: coerceWidth(item.containerWidth),
      desktopColumns: coerceCols(item.desktopColumns, meta.defaultColumns),
      verticalPaddingPx:
        Number.isFinite(padPx) && padPx >= 0
          ? Math.min(160, Math.round(padPx))
          : meta.defaultPaddingPx,
    });
  }

  for (const def of defaults.sections) {
    if (!seen.has(def.id)) {
      normalized.push(def);
    }
  }

  return {
    sections: normalized,
    updatedAt: typeof incoming?.updatedAt === 'string' ? incoming.updatedAt : undefined,
  };
}

export function getHomeContainerClass(width: HomeContainerWidth | undefined): string {
  if (width === 'full') return 'max-w-full';
  if (width === 'standard_1200') return 'max-w-[1200px]';
  return 'max-w-[1400px]';
}

export function getDesktopGridColumnsClass(
  cols: HomeDesktopColumns | undefined
): string {
  switch (cols) {
    case 3:
      return 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-3';
    case 5:
      return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5';
    case 6:
      return 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6';
    case 4:
    default:
      return 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-4';
  }
}

export function resolveSectionTargetHeightPx(
  cfg: HomeSectionLayoutConfig | undefined,
  id: HomeSectionId
): number | undefined {
  if (!cfg) return undefined;
  if (cfg.heightPreset === 'custom') {
    return Math.max(140, Math.min(1200, cfg.customHeightPx || 360));
  }
  const map: Record<HomeSectionId, Record<'compact' | 'normal' | 'large', number>> = {
    hero: { compact: 320, normal: 420, large: 540 },
    campaign_banner: { compact: 170, normal: 220, large: 310 },
    promo_carousel: { compact: 300, normal: 360, large: 430 },
    universes_spotlight: { compact: 280, normal: 360, large: 460 },
  };
  return map[id][cfg.heightPreset];
}
