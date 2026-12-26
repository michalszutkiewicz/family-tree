import type { BackgroundTemplate, CardColorTag, Gender, ThemeMode } from '../types/family';

export interface ColorTagConfig {
  id: CardColorTag;
  label: string;
  swatch: string;
  accentBar: string;
  avatarBg: string;
  avatarText: string;
  ring: string;
  minimapColor: string;
}

export const COLOR_TAGS: Record<CardColorTag, ColorTagConfig> = {
  default: {
    id: 'default',
    label: 'Neutralny',
    swatch: '#94a3b8',
    accentBar: 'bg-slate-400 dark:bg-slate-500',
    avatarBg: 'bg-slate-100 dark:bg-slate-800',
    avatarText: 'text-slate-700 dark:text-slate-200',
    ring: 'ring-slate-300 dark:ring-slate-600',
    minimapColor: '#94a3b8',
  },
  emerald: {
    id: 'emerald',
    label: 'Szmaragdowy',
    swatch: '#10b981',
    accentBar: 'bg-emerald-500',
    avatarBg: 'bg-emerald-100 dark:bg-emerald-950/70',
    avatarText: 'text-emerald-800 dark:text-emerald-300',
    ring: 'ring-emerald-300 dark:ring-emerald-700',
    minimapColor: '#10b981',
  },
  sky: {
    id: 'sky',
    label: 'Błękitny',
    swatch: '#0ea5e9',
    accentBar: 'bg-sky-500',
    avatarBg: 'bg-sky-100 dark:bg-sky-950/70',
    avatarText: 'text-sky-800 dark:text-sky-300',
    ring: 'ring-sky-300 dark:ring-sky-700',
    minimapColor: '#0ea5e9',
  },
  rose: {
    id: 'rose',
    label: 'Różany',
    swatch: '#f43f5e',
    accentBar: 'bg-rose-500',
    avatarBg: 'bg-rose-100 dark:bg-rose-950/70',
    avatarText: 'text-rose-800 dark:text-rose-300',
    ring: 'ring-rose-300 dark:ring-rose-700',
    minimapColor: '#f43f5e',
  },
  amber: {
    id: 'amber',
    label: 'Bursztynowy',
    swatch: '#f59e0b',
    accentBar: 'bg-amber-500',
    avatarBg: 'bg-amber-100 dark:bg-amber-950/70',
    avatarText: 'text-amber-800 dark:text-amber-300',
    ring: 'ring-amber-300 dark:ring-amber-700',
    minimapColor: '#f59e0b',
  },
  violet: {
    id: 'violet',
    label: 'Fioletowy',
    swatch: '#8b5cf6',
    accentBar: 'bg-violet-500',
    avatarBg: 'bg-violet-100 dark:bg-violet-950/70',
    avatarText: 'text-violet-800 dark:text-violet-300',
    ring: 'ring-violet-300 dark:ring-violet-700',
    minimapColor: '#8b5cf6',
  },
  teal: {
    id: 'teal',
    label: 'Morski',
    swatch: '#14b8a6',
    accentBar: 'bg-teal-500',
    avatarBg: 'bg-teal-100 dark:bg-teal-950/70',
    avatarText: 'text-teal-800 dark:text-teal-300',
    ring: 'ring-teal-300 dark:ring-teal-700',
    minimapColor: '#14b8a6',
  },
  slate: {
    id: 'slate',
    label: 'Grafitowy',
    swatch: '#475569',
    accentBar: 'bg-slate-600 dark:bg-slate-400',
    avatarBg: 'bg-slate-200 dark:bg-slate-700',
    avatarText: 'text-slate-800 dark:text-slate-100',
    ring: 'ring-slate-400 dark:ring-slate-500',
    minimapColor: '#475569',
  },
};

export const COLOR_TAG_LIST: ColorTagConfig[] = Object.values(COLOR_TAGS);

export const GENDER_LABELS: Record<Gender, string> = {
  female: 'Kobieta',
  male: 'Mężczyzna',
  other: 'Inna',
  unspecified: 'Nie określono',
};

export const EDGE_COLOR_PRESETS = [
  { label: 'Ciemny brąz', value: '#4a3728' },
  { label: 'Sepia', value: '#6b4f3a' },
  { label: 'Butelkowa zieleń', value: '#1f3a2e' },
  { label: 'Leśna zieleń', value: '#2d4c3b' },
  { label: 'Grafitowy', value: '#475569' },
  { label: 'Łupkowy', value: '#64748b' },
];

export interface BackgroundTemplateOption {
  id: BackgroundTemplate;
  name: string;
  badge: string;
  description: string;
  isPoster: boolean;
  lightBg: string;
  darkBg: string;
  dotLight: string;
  dotDark: string;
  edgeStroke: string;
  edgeWidth: number;
  swatchColors: [string, string, string];
}

export const BACKGROUND_TEMPLATES: BackgroundTemplateOption[] = [
  {
    id: 'technical',
    name: 'Techniczny',
    badge: 'Roboczy',
    description: 'Robocze białe karty z paskami pokoleń i siatką kropek',
    isPoster: false,
    lightBg: '#faf8f5',
    darkBg: '#0c1112',
    dotLight: '#d8d2c7',
    dotDark: '#1f2928',
    edgeStroke: '#4a3728',
    edgeWidth: 2,
    swatchColors: ['#faf8f5', '#10b981', '#4a3728'],
  },
  {
    id: 'vintage',
    name: 'Vintage / Pergamin',
    badge: 'Prezentowy',
    description: 'Kremowy papier czerpany, podwójna ramka i klasyczny Cormorant',
    isPoster: true,
    lightBg: '#F4EFE6',
    darkBg: '#F4EFE6',
    dotLight: 'transparent',
    dotDark: 'transparent',
    edgeStroke: '#5C4A32',
    edgeWidth: 1.5,
    swatchColors: ['#F4EFE6', '#8C6D46', '#2E2218'],
  },
  {
    id: 'botanical',
    name: 'Botaniczny / Akwarela',
    badge: 'Prezentowy',
    description: 'Złamana biel, portrety w łuku, szałwiowe gałązki i font Lora',
    isPoster: true,
    lightBg: '#FAF9F6',
    darkBg: '#FAF9F6',
    dotLight: 'transparent',
    dotDark: 'transparent',
    edgeStroke: '#4A6B53',
    edgeWidth: 1.5,
    swatchColors: ['#FAF9F6', '#5F7A61', '#2D4C3B'],
  },
  {
    id: 'luxury',
    name: 'Szmaragd i Złoto',
    badge: 'Prezentowy',
    description: 'Głęboka butelkowa zieleń, podwójna złota ramka i galowy Cinzel',
    isPoster: true,
    lightBg: '#10201C',
    darkBg: '#10201C',
    dotLight: 'transparent',
    dotDark: 'transparent',
    edgeStroke: 'rgba(212, 175, 55, 0.8)',
    edgeWidth: 1.5,
    swatchColors: ['#10201C', '#D4AF37', '#F3EFE6'],
  },
];

/**
 * Migrates legacy template IDs ('minimal', 'forest', 'parchment') cleanly into the new 4-template system.
 */
export function normalizeBackgroundTemplate(raw: unknown): BackgroundTemplate {
  if (raw === 'technical' || raw === 'vintage' || raw === 'botanical' || raw === 'luxury') {
    return raw;
  }
  if (raw === 'parchment') return 'vintage';
  if (raw === 'forest') return 'botanical';
  return 'technical';
}

export function isPosterTemplate(template: BackgroundTemplate): boolean {
  return template !== 'technical';
}

export function getBackgroundTemplateMeta(id: BackgroundTemplate): BackgroundTemplateOption {
  return BACKGROUND_TEMPLATES.find((t) => t.id === id) ?? BACKGROUND_TEMPLATES[0];
}

export function getCanvasBackgroundColor(
  template: BackgroundTemplate,
  theme: ThemeMode
): string {
  const meta = getBackgroundTemplateMeta(template);
  // Gift poster templates keep their authentic print palette regardless of UI light/dark chrome
  if (meta.isPoster) return meta.lightBg;
  return theme === 'dark' ? meta.darkBg : meta.lightBg;
}

/**
 * Resolves the effective edge stroke color & width for the active template.
 * Gift poster templates enforce their own fine-art cohesive ink color & hairline 1.5px width.
 */
export function resolveTemplateEdgeAppearance(
  template: BackgroundTemplate,
  customEdgeColor: string,
  theme: ThemeMode
): { strokeColor: string; strokeWidth: number } {
  const meta = getBackgroundTemplateMeta(template);
  if (meta.isPoster) {
    return {
      strokeColor: meta.edgeStroke,
      strokeWidth: meta.edgeWidth,
    };
  }
  return {
    strokeColor: resolveEdgeStrokeColor(customEdgeColor, theme),
    strokeWidth: 2,
  };
}

/**
 * Ensures very dark brown / bottle-green edge colors stay crisp and legible in dark mode.
 */
export function resolveEdgeStrokeColor(edgeColor: string, theme: ThemeMode): string {
  if (theme !== 'dark') return edgeColor;
  const lower = edgeColor.toLowerCase();
  if (lower === '#4a3728') return '#b99f89';
  if (lower === '#6b4f3a') return '#c8ae98';
  if (lower === '#1f3a2e') return '#7fb096';
  if (lower === '#2d4c3b') return '#8ec0a5';
  if (lower === '#475569') return '#94a3b8';
  return edgeColor;
}
