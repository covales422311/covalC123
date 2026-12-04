import type { BrandingSettings, ThemePresetId } from '../types/store';

export interface ThemePresetDefinition {
  id: Exclude<ThemePresetId, 'custom'>;
  label: string;
  description: string;
  primaryColor: string;
  accentColor: string;
  highlightColor: string;
  surfaceColor: string;
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'coval-emerald',
    label: 'Coval Émeraude (Défaut)',
    description: 'Anthracite industriel & vert mobilité électrique',
    primaryColor: '#1E293B',
    accentColor: '#059669',
    highlightColor: '#10B981',
    surfaceColor: '#FFFFFF',
  },
  {
    id: 'cobalt-tech',
    label: 'Cobalt & Bleu Électrique',
    description: 'Bleu nuit profond & bleu cobalt haute visibilité',
    primaryColor: '#0F172A',
    accentColor: '#2563EB',
    highlightColor: '#3B82F6',
    surfaceColor: '#F8FAFC',
  },
  {
    id: 'obsidian-gold',
    label: 'Obsidienne & Ambre Or',
    description: 'Noir carbone & accentuation ambre premium',
    primaryColor: '#18181B',
    accentColor: '#B45309',
    highlightColor: '#D97706',
    surfaceColor: '#FFFFFF',
  },
  {
    id: 'terracotta-motion',
    label: 'Ardoise & Cuivre Atelier',
    description: 'Gris ardoise & terre cuite chaleureuse',
    primaryColor: '#27272A',
    accentColor: '#C2410C',
    highlightColor: '#EA580C',
    surfaceColor: '#FAFAF9',
  },
];

function sanitizeHexColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function darkenHexColor(hex: string, amount = 18): string {
  const clean = sanitizeHexColor(hex, '#059669').slice(1);
  const r = Math.max(0, parseInt(clean.slice(0, 2), 16) - amount);
  const g = Math.max(0, parseInt(clean.slice(2, 4), 16) - amount);
  const b = Math.max(0, parseInt(clean.slice(4, 6), 16) - amount);
  return `#${r.toString(16).padStart(2, '0')}${g
    .toString(16)
    .padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export const GOOGLE_FONTS_OPTIONS = [
  'Archivo',
  'Plus Jakarta Sans',
  'Inter',
  'Outfit',
  'Montserrat',
  'Space Grotesk',
  'DM Sans',
  'Playfair Display',
] as const;

function sanitizeFontName(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const clean = value.trim();
  return (GOOGLE_FONTS_OPTIONS as readonly string[]).includes(clean)
    ? clean
    : fallback;
}

function loadGoogleFontsStylesheet(fonts: string[]): void {
  if (typeof document === 'undefined') return;
  const unique = Array.from(new Set(fonts.filter(Boolean)));
  if (unique.length === 0) return;
  const families = unique
    .map((f) => `family=${encodeURIComponent(f)}:wght@400;500;600;700;800`)
    .join('&');
  const href = `https://fonts.googleapis.com/css2?${families}&display=swap`;
  let link = document.getElementById('dynamic-google-fonts') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.id = 'dynamic-google-fonts';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }
  if (link.href !== href) {
    link.href = href;
  }
}

export function applyBrandingTheme(branding: BrandingSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const primary = sanitizeHexColor(branding.primaryColor, '#1E293B');
  const accent = sanitizeHexColor(branding.accentColor, '#059669');
  const highlight = sanitizeHexColor(branding.highlightColor, '#10B981');
  const surface = sanitizeHexColor(branding.surfaceColor, '#FFFFFF');
  const headingFont = sanitizeFontName(branding.headingFont, 'Archivo');
  const bodyFont = sanitizeFontName(branding.bodyFont, 'Plus Jakarta Sans');

  loadGoogleFontsStylesheet([headingFont, bodyFont]);

  root.style.setProperty('--brand-primary', primary);
  root.style.setProperty('--brand-primary-dark', darkenHexColor(primary, 16));
  root.style.setProperty('--brand-accent', accent);
  root.style.setProperty('--brand-accent-hover', darkenHexColor(accent, 18));
  root.style.setProperty('--brand-highlight', highlight);
  root.style.setProperty('--brand-surface', surface);
  root.style.setProperty('--brand-heading-font', `"${headingFont}", ui-sans-serif, system-ui, sans-serif`);
  root.style.setProperty('--brand-body-font', `"${bodyFont}", ui-sans-serif, system-ui, sans-serif`);
}
