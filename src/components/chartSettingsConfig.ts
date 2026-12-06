import type { Timeframe } from '../types/forex';

export interface ChartAppearanceSettings {
  // Candle colors
  upColor: string;
  downColor: string;
  borderVisible: boolean;
  borderUpColor: string;
  borderDownColor: string;
  wickVisible: boolean;
  wickUpColor: string;
  wickDownColor: string;

  // Canvas colors (null = inherit active light/dark theme default)
  customBackground: string | null;
  customGridColor: string | null;
  customCrosshairColor: string | null;
  customTextColor: string | null;
  customBorderColor: string | null;

  // Overlays & Elements
  showWatermark: boolean;
  showVolume: boolean;
  ema20Color: string;
  ema50Color: string;
}

export const DEFAULT_CHART_APPEARANCE: ChartAppearanceSettings = {
  upColor: '#10B981',
  downColor: '#F43F5E',
  borderVisible: true,
  borderUpColor: '#10B981',
  borderDownColor: '#F43F5E',
  wickVisible: true,
  wickUpColor: '#10B981',
  wickDownColor: '#F43F5E',
  customBackground: null,
  customGridColor: null,
  customCrosshairColor: null,
  customTextColor: null,
  customBorderColor: null,
  showWatermark: true,
  showVolume: true,
  ema20Color: '#9333EA',
  ema50Color: '#6366F1',
};

export interface CandleColorPreset {
  id: string;
  name: string;
  upColor: string;
  downColor: string;
  borderUpColor: string;
  borderDownColor: string;
  wickUpColor: string;
  wickDownColor: string;
}

export const CANDLE_COLOR_PRESETS: CandleColorPreset[] = [
  {
    id: 'quantfx',
    name: 'QuantFX Default',
    upColor: '#10B981',
    downColor: '#F43F5E',
    borderUpColor: '#10B981',
    borderDownColor: '#F43F5E',
    wickUpColor: '#10B981',
    wickDownColor: '#F43F5E',
  },
  {
    id: 'tradingview',
    name: 'TradingView Classic',
    upColor: '#26A69A',
    downColor: '#EF5350',
    borderUpColor: '#26A69A',
    borderDownColor: '#EF5350',
    wickUpColor: '#26A69A',
    wickDownColor: '#EF5350',
  },
  {
    id: 'institutional',
    name: 'Institutional Blue',
    upColor: '#2563EB',
    downColor: '#64748B',
    borderUpColor: '#2563EB',
    borderDownColor: '#64748B',
    wickUpColor: '#3B82F6',
    wickDownColor: '#94A3B8',
  },
  {
    id: 'hollow-mono',
    name: 'Monochrome Contrast',
    upColor: '#E4E4E7',
    downColor: '#3F3F46',
    borderUpColor: '#A1A1AA',
    borderDownColor: '#52525B',
    wickUpColor: '#A1A1AA',
    wickDownColor: '#71717A',
  },
  {
    id: 'cyan-amber',
    name: 'Cyan & Amber',
    upColor: '#06B6D4',
    downColor: '#F59E0B',
    borderUpColor: '#06B6D4',
    borderDownColor: '#F59E0B',
    wickUpColor: '#22D3EE',
    wickDownColor: '#FBBF24',
  },
];

export interface CanvasThemePreset {
  id: string;
  name: string;
  background: string | null;
  gridColor: string | null;
  textColor: string | null;
  borderColor: string | null;
  crosshairColor: string | null;
  previewBg: string;
}

export const CANVAS_THEME_PRESETS: CanvasThemePreset[] = [
  {
    id: 'auto',
    name: 'Auto (Theme)',
    background: null,
    gridColor: null,
    textColor: null,
    borderColor: null,
    crosshairColor: null,
    previewBg: '#7C3AED',
  },
  {
    id: 'tv-dark',
    name: 'TradingView Dark',
    background: '#131722',
    gridColor: '#1E222D',
    textColor: '#B2B5BE',
    borderColor: '#2A2E39',
    crosshairColor: '#787B86',
    previewBg: '#131722',
  },
  {
    id: 'pitch-black',
    name: 'Pitch Black',
    background: '#000000',
    gridColor: '#141418',
    textColor: '#A1A1AA',
    borderColor: '#1F1F24',
    crosshairColor: '#3F3F46',
    previewBg: '#000000',
  },
  {
    id: 'midnight',
    name: 'Midnight Slate',
    background: '#0B0F19',
    gridColor: '#161D2F',
    textColor: '#94A3B8',
    borderColor: '#1E293B',
    crosshairColor: '#475569',
    previewBg: '#0B0F19',
  },
  {
    id: 'clean-white',
    name: 'Pure White',
    background: '#FFFFFF',
    gridColor: '#F1F5F9',
    textColor: '#64748B',
    borderColor: '#E2E8F0',
    crosshairColor: '#94A3B8',
    previewBg: '#FFFFFF',
  },
];

const APPEARANCE_STORAGE_KEY = 'quantfx_chart_appearance_v1';

export function loadChartAppearance(): ChartAppearanceSettings {
  try {
    const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (!raw) return DEFAULT_CHART_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<ChartAppearanceSettings>;
    return { ...DEFAULT_CHART_APPEARANCE, ...parsed };
  } catch {
    return DEFAULT_CHART_APPEARANCE;
  }
}

export function saveChartAppearance(settings: ChartAppearanceSettings): void {
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage write failures
  }
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
  }
  return `rgba(16, 185, 129, ${alpha})`;
}

export function resolveCanvasColors(settings: ChartAppearanceSettings, isDark: boolean) {
  return {
    background: settings.customBackground ?? (isDark ? '#000000' : '#FFFFFF'),
    textColor: settings.customTextColor ?? (isDark ? '#A1A1AA' : '#897E9C'),
    gridColor: settings.customGridColor ?? (isDark ? '#141418' : '#F4EFFB'),
    borderColor: settings.customBorderColor ?? (isDark ? '#1F1F24' : '#E8DEF4'),
    crosshairColor: settings.customCrosshairColor ?? (isDark ? '#3F3F46' : '#BCAED9'),
  };
}

const TV_INTERVAL_MAP: Record<Timeframe, string> = {
  M1: '1',
  M5: '5',
  M15: '15',
  M30: '30',
  H1: '60',
  H4: '240',
  D1: 'D',
};

export function getTradingViewChartUrl(pairId: string, timeframe: Timeframe): string {
  const interval = TV_INTERVAL_MAP[timeframe] ?? '15';
  return `https://www.tradingview.com/chart/?symbol=FX:${encodeURIComponent(pairId)}&interval=${interval}`;
}
