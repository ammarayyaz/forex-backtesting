import React, { useEffect, useRef, useState } from 'react';
import {
  CandlestickChart,
  Palette,
  RotateCcw,
  Maximize2,
  ExternalLink,
  Copy,
  Check,
  Trash2,
  Eye,
  EyeOff,
  SlidersHorizontal,
} from 'lucide-react';
import type { Candle, ForexPair, Timeframe } from '../types/forex';
import { ForexMath } from '../services/forexMath';
import {
  CANDLE_COLOR_PRESETS,
  CANVAS_THEME_PRESETS,
  getTradingViewChartUrl,
  resolveCanvasColors,
  type CandleColorPreset,
  type CanvasThemePreset,
  type ChartAppearanceSettings,
} from './chartSettingsConfig';
import type { ChartSettingsTab } from './ChartSettingsModal';

export interface ChartContextMenuState {
  x: number;
  y: number;
  containerWidth: number;
  containerHeight: number;
  price: number | null;
  candle: Candle | null;
}

interface ChartContextMenuProps {
  menuState: ChartContextMenuState | null;
  pair: ForexPair;
  timeframe: Timeframe;
  isDark: boolean;
  settings: ChartAppearanceSettings;
  showGrid: boolean;
  showCrosshairLines: boolean;
  showBidAskLines: boolean;
  showEMA: boolean;
  showOHLCStrip: boolean;
  onClose: () => void;
  onOpenSettings: (tab: ChartSettingsTab) => void;
  onUpdateSettings: (patch: Partial<ChartAppearanceSettings>) => void;
  onResetDefaults: () => void;
  onResetZoom: () => void;
  onToggleGrid: () => void;
  onToggleCrosshairLines: () => void;
  onToggleBidAskLines: () => void;
  onToggleEMA: () => void;
  onToggleOHLCStrip: () => void;
  onRemoveAllOverlays: () => void;
}

export const ChartContextMenu: React.FC<ChartContextMenuProps> = ({
  menuState,
  pair,
  timeframe,
  isDark,
  settings,
  showGrid,
  showCrosshairLines,
  showBidAskLines,
  showEMA,
  showOHLCStrip,
  onClose,
  onOpenSettings,
  onUpdateSettings,
  onResetDefaults,
  onResetZoom,
  onToggleGrid,
  onToggleCrosshairLines,
  onToggleBidAskLines,
  onToggleEMA,
  onToggleOHLCStrip,
  onRemoveAllOverlays,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [copiedMenuRef, setCopiedMenuRef] = useState<ChartContextMenuState | null>(null);
  const copiedPrice = menuState !== null && copiedMenuRef === menuState;

  useEffect(() => {
    if (!menuState) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [menuState, onClose]);

  if (!menuState) return null;

  const menuWidth = 272;
  const estimatedHeight = 460;
  const clampedX = Math.max(
    8,
    Math.min(menuState.x, Math.max(8, menuState.containerWidth - menuWidth - 8))
  );
  const clampedY = Math.max(
    8,
    Math.min(menuState.y, Math.max(8, menuState.containerHeight - estimatedHeight - 8))
  );

  const resolvedCanvas = resolveCanvasColors(settings, isDark);
  const formattedPrice =
    menuState.price !== null ? ForexMath.formatPrice(menuState.price, pair.decimals) : null;

  const handleCopyPrice = () => {
    if (!formattedPrice) return;
    navigator.clipboard?.writeText(formattedPrice).catch(() => {});
    setCopiedMenuRef(menuState);
    setTimeout(() => {
      onClose();
    }, 350);
  };

  const applyCandlePreset = (preset: CandleColorPreset) => {
    onUpdateSettings({
      upColor: preset.upColor,
      downColor: preset.downColor,
      borderUpColor: preset.borderUpColor,
      borderDownColor: preset.borderDownColor,
      wickUpColor: preset.wickUpColor,
      wickDownColor: preset.wickDownColor,
    });
  };

  const applyCanvasPreset = (preset: CanvasThemePreset) => {
    onUpdateSettings({
      customBackground: preset.background,
      customGridColor: preset.gridColor,
      customTextColor: preset.textColor,
      customBorderColor: preset.borderColor,
      customCrosshairColor: preset.crosshairColor,
    });
  };

  const removeToggleItems: {
    label: string;
    active: boolean;
    onToggle: () => void;
  }[] = [
    { label: 'Grid Lines', active: showGrid, onToggle: onToggleGrid },
    { label: 'EMA 20 & 50', active: showEMA, onToggle: onToggleEMA },
    {
      label: 'Volume Bars',
      active: settings.showVolume,
      onToggle: () => onUpdateSettings({ showVolume: !settings.showVolume }),
    },
    { label: 'Bid / Ask Lines', active: showBidAskLines, onToggle: onToggleBidAskLines },
    { label: 'Crosshair Guides', active: showCrosshairLines, onToggle: onToggleCrosshairLines },
    {
      label: 'Watermark',
      active: settings.showWatermark,
      onToggle: () => onUpdateSettings({ showWatermark: !settings.showWatermark }),
    },
    { label: 'OHLC Info Bar', active: showOHLCStrip, onToggle: onToggleOHLCStrip },
  ];

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Chart Canvas Context Menu"
      onContextMenu={(e) => e.preventDefault()}
      style={{ left: `${clampedX}px`, top: `${clampedY}px`, width: `${menuWidth}px` }}
      className="absolute z-50 bg-white dark:bg-[#0A0A0C] border border-[#E8DEF4] dark:border-[#27272A] rounded-lg shadow-2xl text-xs text-[#1A1325] dark:text-[#EDEDED] select-none overflow-hidden animate-in fade-in zoom-in-95 duration-75"
    >
      {/* Header: Clicked Panel & Candle Details */}
      <div className="px-3 py-2 bg-[#FAF7FD] dark:bg-[#111115] border-b border-[#E8DEF4] dark:border-[#1F1F24] space-y-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-[#1A1325] dark:text-[#EDEDED]">{pair.symbol}</span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#F3EEF9] dark:bg-[#1F1F24] text-[#7C3AED] dark:text-[#A78BFA]">
              {timeframe}
            </span>
          </div>

          {/* Current Canvas & Candle Color Swatch Summary */}
          <div
            className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-[#E8DEF4] dark:border-[#27272A]"
            style={{ backgroundColor: resolvedCanvas.background }}
            title="Current Canvas & Candle Colors"
          >
            <span
              className="w-1.5 h-2.5 rounded-[1px]"
              style={{ backgroundColor: settings.upColor }}
            />
            <span
              className="w-1.5 h-2.5 rounded-[1px]"
              style={{ backgroundColor: settings.downColor }}
            />
          </div>
        </div>

        {/* Cursor Price & Candle Details */}
        <div className="flex items-center justify-between text-[11px] text-[#5B526D] dark:text-[#A1A1AA]">
          <span>
            Price:{' '}
            <strong className="font-mono text-[#1A1325] dark:text-[#EDEDED]">
              {formattedPrice ?? 'N/A'}
            </strong>
          </span>
          {formattedPrice && (
            <button
              type="button"
              onClick={handleCopyPrice}
              className="inline-flex items-center gap-1 text-[10px] font-medium text-[#7C3AED] dark:text-[#A78BFA] hover:underline cursor-pointer"
            >
              {copiedPrice ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copiedPrice ? 'Copied' : 'Copy'}</span>
            </button>
          )}
        </div>

        {menuState.candle && (
          <div className="text-[10px] text-[#897E9C] dark:text-[#71717A] flex items-center justify-between pt-0.5 border-t border-[#E8DEF4]/60 dark:border-[#1F1F24]">
            <span>{ForexMath.formatPakistaniTime(menuState.candle.time, false)}</span>
            <span className="font-mono">
              C: {ForexMath.formatPrice(menuState.candle.close, pair.decimals)}
            </span>
          </div>
        )}
      </div>

      {/* Edit Canvas & Candles Colors */}
      <div className="p-1.5 border-b border-[#F4EFFB] dark:border-[#1F1F24] space-y-1">
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenSettings('candles');
          }}
          className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] text-left transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 font-medium">
            <CandlestickChart className="w-3.5 h-3.5 text-[#7C3AED]" />
            <span>Edit Candles Color...</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: settings.upColor }} />
            <span className="w-2.5 h-2.5 rounded-xs" style={{ backgroundColor: settings.downColor }} />
          </span>
        </button>

        {/* Quick 1-click Candle Presets */}
        <div className="px-2 py-1 flex items-center justify-between">
          <span className="text-[10px] font-medium text-[#897E9C] dark:text-[#71717A]">
            Candle Presets
          </span>
          <div className="flex items-center gap-1">
            {CANDLE_COLOR_PRESETS.map((preset) => {
              const active =
                settings.upColor.toLowerCase() === preset.upColor.toLowerCase() &&
                settings.downColor.toLowerCase() === preset.downColor.toLowerCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.name}
                  onClick={() => applyCandlePreset(preset)}
                  className={`flex items-center p-0.5 rounded border cursor-pointer transition-transform active:scale-95 ${
                    active
                      ? 'border-[#7C3AED] ring-1 ring-[#7C3AED]'
                      : 'border-[#E8DEF4] dark:border-[#27272A] hover:border-[#7C3AED]/60'
                  }`}
                >
                  <span className="w-2 h-3 rounded-l-[1px]" style={{ backgroundColor: preset.upColor }} />
                  <span className="w-2 h-3 rounded-r-[1px]" style={{ backgroundColor: preset.downColor }} />
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenSettings('canvas');
          }}
          className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] text-left transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 font-medium">
            <Palette className="w-3.5 h-3.5 text-[#7C3AED]" />
            <span>Edit Canvas & Grid...</span>
          </span>
          <span
            className="w-4 h-3 rounded-xs border border-black/15 dark:border-white/25"
            style={{ backgroundColor: resolvedCanvas.background }}
          />
        </button>

        {/* Quick 1-click Canvas Presets */}
        <div className="px-2 py-1 flex items-center justify-between">
          <span className="text-[10px] font-medium text-[#897E9C] dark:text-[#71717A]">
            Canvas Theme
          </span>
          <div className="flex items-center gap-1.5">
            {CANVAS_THEME_PRESETS.map((preset) => {
              const active = settings.customBackground === preset.background;
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.name}
                  onClick={() => applyCanvasPreset(preset)}
                  className={`w-4 h-4 rounded-full border cursor-pointer transition-transform active:scale-95 ${
                    active
                      ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/40'
                      : 'border-black/20 dark:border-white/25 hover:scale-110'
                  }`}
                  style={{ backgroundColor: preset.previewBg }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Remove / Toggle Canvas Elements */}
      <div className="p-1.5 border-b border-[#F4EFFB] dark:border-[#1F1F24]">
        <div className="px-2 py-1 flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A]">
            Remove / Show Elements
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSettings('overlays');
            }}
            className="text-[10px] font-medium text-[#7C3AED] dark:text-[#A78BFA] hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-2.5 h-2.5" />
            <span>More</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-0.5">
          {removeToggleItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onToggle}
              className="flex items-center justify-between px-2 py-1 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] text-[11px] transition-colors cursor-pointer"
            >
              <span className={item.active ? 'text-[#1A1325] dark:text-[#EDEDED]' : 'text-[#897E9C] dark:text-[#71717A] line-through'}>
                {item.label}
              </span>
              {item.active ? (
                <Eye className="w-3 h-3 text-[#10B981] shrink-0" />
              ) : (
                <EyeOff className="w-3 h-3 text-[#897E9C] dark:text-[#71717A] shrink-0" />
              )}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            onRemoveAllOverlays();
            onClose();
          }}
          className="mt-1 w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[#F43F5E]/10 text-[#F43F5E] text-[11px] font-medium transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
          <span>Remove All Guides & Indicators</span>
        </button>
      </div>

      {/* View & TradingView Actions */}
      <div className="p-1.5 space-y-0.5">
        <button
          type="button"
          onClick={() => {
            onResetZoom();
            onClose();
          }}
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] text-left text-[11px] font-medium transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5 text-[#897E9C] dark:text-[#71717A]" />
          <span>Reset Chart View</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onResetDefaults();
            onClose();
          }}
          className="w-full flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] text-left text-[11px] font-medium transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5 text-[#897E9C] dark:text-[#71717A]" />
          <span>Reset Canvas & Candle Colors</span>
        </button>

        <a
          href={getTradingViewChartUrl(pair.id, timeframe)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
          className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] text-[11px] font-semibold text-[#2563EB] dark:text-[#38BDF8] transition-colors"
        >
          <span className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Show {pair.symbol} in TradingView</span>
          </span>
        </a>
      </div>
    </div>
  );
};
