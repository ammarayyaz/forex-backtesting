import { useState, useCallback } from 'react';
import {
  DEFAULT_CHART_APPEARANCE,
  loadChartAppearance,
  saveChartAppearance,
  type ChartAppearanceSettings,
} from '../components/chartSettingsConfig';
import type { ChartSettingsTab } from '../components/ChartSettingsModal';

export interface ChartLayersController {
  appearance: ChartAppearanceSettings;
  updateAppearance: (patch: Partial<ChartAppearanceSettings>) => void;
  showEMA: boolean;
  toggleEMA: () => void;
  showOHLCStrip: boolean;
  toggleOHLCStrip: () => void;
  showVertGrid: boolean;
  toggleVertGrid: () => void;
  showHorzGrid: boolean;
  toggleHorzGrid: () => void;
  showCrosshairLines: boolean;
  toggleCrosshairLines: () => void;
  showIndicatorPriceLines: boolean;
  toggleIndicatorPriceLines: () => void;
  showBidAskLines: boolean;
  toggleBidAskLines: () => void;
  isAnyLineActive: boolean;
  toggleAllGrid: (enable?: boolean) => void;
  toggleGridOnly: () => void;
  removeAllOverlays: () => void;
  resetDefaults: () => void;
  isSettingsOpen: boolean;
  settingsTab: ChartSettingsTab;
  openSettings: (tab?: ChartSettingsTab) => void;
  closeSettings: () => void;
}

function readBoolPref(key: string, fallback: boolean): boolean {
  try {
    const saved = localStorage.getItem(key);
    return saved !== null ? saved === 'true' : fallback;
  } catch {
    return fallback;
  }
}

function writeBoolPref(key: string, val: boolean): void {
  try {
    localStorage.setItem(key, String(val));
  } catch {
    // ignore storage failures
  }
}

export function useChartLayers(): ChartLayersController {
  const [appearance, setAppearance] = useState<ChartAppearanceSettings>(() => loadChartAppearance());
  const [showEMA, setShowEMA] = useState<boolean>(() => readBoolPref('quantfx_show_ema', true));
  const [showOHLCStrip, setShowOHLCStrip] = useState<boolean>(() =>
    readBoolPref('quantfx_show_ohlc_strip', true)
  );

  const [showVertGrid, setShowVertGrid] = useState<boolean>(() =>
    readBoolPref('quantfx_show_vert_grid', true)
  );
  const [showHorzGrid, setShowHorzGrid] = useState<boolean>(() =>
    readBoolPref('quantfx_show_horz_grid', true)
  );
  const [showCrosshairLines, setShowCrosshairLines] = useState<boolean>(() =>
    readBoolPref('quantfx_show_crosshair_lines', true)
  );
  const [showIndicatorPriceLines, setShowIndicatorPriceLines] = useState<boolean>(() =>
    readBoolPref('quantfx_show_indicator_lines', true)
  );
  const [showBidAskLines, setShowBidAskLines] = useState<boolean>(() =>
    readBoolPref('quantfx_show_bidask_lines', true)
  );

  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [settingsTab, setSettingsTab] = useState<ChartSettingsTab>('candles');

  const updateAppearance = useCallback((patch: Partial<ChartAppearanceSettings>) => {
    setAppearance((prev) => {
      const next = { ...prev, ...patch };
      saveChartAppearance(next);
      return next;
    });
  }, []);

  const toggleEMA = useCallback(() => {
    setShowEMA((prev) => {
      const next = !prev;
      writeBoolPref('quantfx_show_ema', next);
      return next;
    });
  }, []);

  const toggleOHLCStrip = useCallback(() => {
    setShowOHLCStrip((prev) => {
      const next = !prev;
      writeBoolPref('quantfx_show_ohlc_strip', next);
      return next;
    });
  }, []);

  const toggleVertGrid = useCallback(() => {
    setShowVertGrid((prev) => {
      const next = !prev;
      writeBoolPref('quantfx_show_vert_grid', next);
      return next;
    });
  }, []);

  const toggleHorzGrid = useCallback(() => {
    setShowHorzGrid((prev) => {
      const next = !prev;
      writeBoolPref('quantfx_show_horz_grid', next);
      return next;
    });
  }, []);

  const toggleCrosshairLines = useCallback(() => {
    setShowCrosshairLines((prev) => {
      const next = !prev;
      writeBoolPref('quantfx_show_crosshair_lines', next);
      return next;
    });
  }, []);

  const toggleIndicatorPriceLines = useCallback(() => {
    setShowIndicatorPriceLines((prev) => {
      const next = !prev;
      writeBoolPref('quantfx_show_indicator_lines', next);
      return next;
    });
  }, []);

  const toggleBidAskLines = useCallback(() => {
    setShowBidAskLines((prev) => {
      const next = !prev;
      writeBoolPref('quantfx_show_bidask_lines', next);
      return next;
    });
  }, []);

  const isAnyLineActive =
    showVertGrid ||
    showHorzGrid ||
    showCrosshairLines ||
    showIndicatorPriceLines ||
    showBidAskLines;

  const toggleAllGrid = useCallback(
    (enable?: boolean) => {
      const target = typeof enable === 'boolean' ? enable : !isAnyLineActive;
      setShowVertGrid(target);
      setShowHorzGrid(target);
      setShowCrosshairLines(target);
      setShowIndicatorPriceLines(target);
      setShowBidAskLines(target);
      writeBoolPref('quantfx_show_vert_grid', target);
      writeBoolPref('quantfx_show_horz_grid', target);
      writeBoolPref('quantfx_show_crosshair_lines', target);
      writeBoolPref('quantfx_show_indicator_lines', target);
      writeBoolPref('quantfx_show_bidask_lines', target);
    },
    [isAnyLineActive]
  );

  const toggleGridOnly = useCallback(() => {
    const target = !(showVertGrid || showHorzGrid);
    setShowVertGrid(target);
    setShowHorzGrid(target);
    writeBoolPref('quantfx_show_vert_grid', target);
    writeBoolPref('quantfx_show_horz_grid', target);
  }, [showVertGrid, showHorzGrid]);

  const removeAllOverlays = useCallback(() => {
    setShowEMA(false);
    writeBoolPref('quantfx_show_ema', false);
    updateAppearance({ showVolume: false, showWatermark: false });
    toggleAllGrid(false);
  }, [updateAppearance, toggleAllGrid]);

  const resetDefaults = useCallback(() => {
    setAppearance(DEFAULT_CHART_APPEARANCE);
    saveChartAppearance(DEFAULT_CHART_APPEARANCE);
    setShowEMA(true);
    writeBoolPref('quantfx_show_ema', true);
    setShowOHLCStrip(true);
    writeBoolPref('quantfx_show_ohlc_strip', true);
    toggleAllGrid(true);
  }, [toggleAllGrid]);

  const openSettings = useCallback((tab: ChartSettingsTab = 'candles') => {
    setSettingsTab(tab);
    setIsSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => {
    setIsSettingsOpen(false);
  }, []);

  return {
    appearance,
    updateAppearance,
    showEMA,
    toggleEMA,
    showOHLCStrip,
    toggleOHLCStrip,
    showVertGrid,
    toggleVertGrid,
    showHorzGrid,
    toggleHorzGrid,
    showCrosshairLines,
    toggleCrosshairLines,
    showIndicatorPriceLines,
    toggleIndicatorPriceLines,
    showBidAskLines,
    toggleBidAskLines,
    isAnyLineActive,
    toggleAllGrid,
    toggleGridOnly,
    removeAllOverlays,
    resetDefaults,
    isSettingsOpen,
    settingsTab,
    openSettings,
    closeSettings,
  };
}
