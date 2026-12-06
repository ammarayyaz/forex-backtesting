import React, { useState, useEffect } from 'react';
import {
  X,
  RotateCcw,
  ExternalLink,
  CandlestickChart,
  Palette,
  Layers,
  EyeOff,
  Check,
} from 'lucide-react';
import type { ForexPair, Timeframe } from '../types/forex';
import {
  CANDLE_COLOR_PRESETS,
  CANVAS_THEME_PRESETS,
  getTradingViewChartUrl,
  resolveCanvasColors,
  type CandleColorPreset,
  type CanvasThemePreset,
  type ChartAppearanceSettings,
} from './chartSettingsConfig';

export type ChartSettingsTab = 'candles' | 'canvas' | 'overlays';

interface ChartSettingsModalProps {
  isOpen: boolean;
  initialTab?: ChartSettingsTab;
  onClose: () => void;
  pair: ForexPair;
  timeframe: Timeframe;
  isDark: boolean;
  settings: ChartAppearanceSettings;
  onUpdateSettings: (patch: Partial<ChartAppearanceSettings>) => void;
  onResetDefaults: () => void;
  showVertGrid: boolean;
  showHorzGrid: boolean;
  showCrosshairLines: boolean;
  showIndicatorPriceLines: boolean;
  showBidAskLines: boolean;
  showEMA: boolean;
  showOHLCStrip: boolean;
  onToggleVertGrid: () => void;
  onToggleHorzGrid: () => void;
  onToggleCrosshairLines: () => void;
  onToggleIndicatorPriceLines: () => void;
  onToggleBidAskLines: () => void;
  onToggleEMA: () => void;
  onToggleOHLCStrip: () => void;
  onRemoveAllOverlays: () => void;
}

interface ColorControlRowProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
  onClear?: () => void;
  isAuto?: boolean;
}

const ColorControlRow: React.FC<ColorControlRowProps> = ({
  label,
  value,
  onChange,
  onClear,
  isAuto = false,
}) => {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-xs font-medium text-[#1A1325] dark:text-[#EDEDED]">{label}</span>
      <div className="flex items-center gap-2">
        {onClear && !isAuto && (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] font-medium text-[#897E9C] dark:text-[#71717A] hover:text-[#7C3AED] dark:hover:text-[#A78BFA] px-1.5 py-0.5 rounded bg-[#FAF7FD] dark:bg-[#141418] border border-[#E8DEF4] dark:border-[#27272A] cursor-pointer transition-colors"
            title="Reset to theme default"
          >
            Auto
          </button>
        )}
        <label className="relative flex items-center gap-2 bg-[#FAF7FD] dark:bg-[#141418] border border-[#E8DEF4] dark:border-[#27272A] rounded px-2 py-1 cursor-pointer hover:border-[#7C3AED]/60 transition-colors">
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="w-4 h-4 p-0 border-0 rounded cursor-pointer bg-transparent"
            aria-label={label}
          />
          <span className="text-[11px] font-mono uppercase text-[#5B526D] dark:text-[#A1A1AA] w-14">
            {isAuto ? 'AUTO' : value}
          </span>
        </label>
      </div>
    </div>
  );
};

interface SwitchRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: () => void;
}

const SwitchRow: React.FC<SwitchRowProps> = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-3 py-1.5">
    <div>
      <span className="text-xs font-medium text-[#1A1325] dark:text-[#EDEDED] block">{label}</span>
      {description && (
        <span className="text-[11px] text-[#897E9C] dark:text-[#71717A] block">{description}</span>
      )}
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onChange}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
        checked ? 'bg-[#7C3AED]' : 'bg-[#E8DEF4] dark:bg-[#27272A]'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition duration-150 ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

export const ChartSettingsModal: React.FC<ChartSettingsModalProps> = ({
  isOpen,
  initialTab = 'candles',
  onClose,
  pair,
  timeframe,
  isDark,
  settings,
  onUpdateSettings,
  onResetDefaults,
  showVertGrid,
  showHorzGrid,
  showCrosshairLines,
  showIndicatorPriceLines,
  showBidAskLines,
  showEMA,
  showOHLCStrip,
  onToggleVertGrid,
  onToggleHorzGrid,
  onToggleCrosshairLines,
  onToggleIndicatorPriceLines,
  onToggleBidAskLines,
  onToggleEMA,
  onToggleOHLCStrip,
  onRemoveAllOverlays,
}) => {
  const [activeTab, setActiveTab] = useState<ChartSettingsTab>(initialTab);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resolvedCanvas = resolveCanvasColors(settings, isDark);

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

  const syncBordersAndWicksToBody = () => {
    onUpdateSettings({
      borderUpColor: settings.upColor,
      borderDownColor: settings.downColor,
      wickUpColor: settings.upColor,
      wickDownColor: settings.downColor,
    });
  };

  const navItems: { id: ChartSettingsTab; label: string; icon: React.ReactNode }[] = [
    { id: 'candles', label: 'Candles', icon: <CandlestickChart className="w-4 h-4" /> },
    { id: 'canvas', label: 'Canvas', icon: <Palette className="w-4 h-4" /> },
    { id: 'overlays', label: 'Overlays & Remove', icon: <Layers className="w-4 h-4" /> },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-[2px] animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Chart Appearance and Candle Settings"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[600px] max-h-[90vh] flex flex-col bg-white dark:bg-[#0A0A0C] border border-[#E8DEF4] dark:border-[#27272A] rounded-lg shadow-2xl overflow-hidden text-[#1A1325] dark:text-[#EDEDED]"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#E8DEF4] dark:border-[#1F1F24] flex items-center justify-between bg-[#FAF7FD] dark:bg-[#0A0A0C]">
          <div>
            <h2 className="text-sm font-semibold text-[#1A1325] dark:text-[#EDEDED]">
              Chart Settings: {pair.symbol} ({timeframe})
            </h2>
            <p className="text-[11px] text-[#897E9C] dark:text-[#71717A]">
              Customize candles, canvas background, grid lines, and chart overlays live
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chart settings"
            className="p-1.5 rounded text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] hover:bg-[#F3EEF9] dark:hover:bg-[#141418] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
          {/* Sidebar Navigation */}
          <nav className="sm:w-44 shrink-0 border-b sm:border-b-0 sm:border-r border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD]/60 dark:bg-[#0A0A0C] p-2 flex sm:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded text-xs font-medium transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'bg-[#7C3AED]/10 dark:bg-[#7C3AED]/20 text-[#7C3AED] dark:text-[#A78BFA]'
                      : 'text-[#5B526D] dark:text-[#A1A1AA] hover:bg-[#F3EEF9] dark:hover:bg-[#141418] hover:text-[#1A1325] dark:hover:text-[#EDEDED]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Content Area */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            {/* Live Preview Strip */}
            <div
              className="rounded-md border p-3 relative overflow-hidden"
              style={{
                backgroundColor: resolvedCanvas.background,
                borderColor: resolvedCanvas.borderColor,
              }}
            >
              {/* Simulated Grid Preview */}
              {(showHorzGrid || showVertGrid) && (
                <div
                  className="absolute inset-0 pointer-events-none opacity-80"
                  style={{
                    backgroundImage: [
                      showHorzGrid
                        ? `linear-gradient(to bottom, ${resolvedCanvas.gridColor} 1px, transparent 1px)`
                        : '',
                      showVertGrid
                        ? `linear-gradient(to right, ${resolvedCanvas.gridColor} 1px, transparent 1px)`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(', '),
                    backgroundSize: '28px 20px',
                  }}
                />
              )}

              <div className="relative z-10 flex items-center justify-between">
                <div>
                  <span
                    className="text-[10px] font-semibold uppercase tracking-wider block"
                    style={{ color: resolvedCanvas.textColor }}
                  >
                    Live Canvas & Candle Preview
                  </span>
                  <span
                    className="text-xs font-bold block mt-0.5"
                    style={{ color: resolvedCanvas.textColor }}
                  >
                    {pair.symbol} {timeframe}
                  </span>
                </div>

                {/* Mini Candlestick Visual */}
                <svg width="96" height="44" viewBox="0 0 96 44" aria-hidden="true">
                  {/* Bearish Candle */}
                  {settings.wickVisible && (
                    <line
                      x1="20"
                      y1="6"
                      x2="20"
                      y2="38"
                      stroke={settings.wickDownColor}
                      strokeWidth="1.5"
                    />
                  )}
                  <rect
                    x="14"
                    y="12"
                    width="12"
                    height="18"
                    rx="1"
                    fill={settings.downColor}
                    stroke={settings.borderVisible ? settings.borderDownColor : 'none'}
                    strokeWidth="1.2"
                  />

                  {/* Bullish Candle 1 */}
                  {settings.wickVisible && (
                    <line
                      x1="48"
                      y1="8"
                      x2="48"
                      y2="36"
                      stroke={settings.wickUpColor}
                      strokeWidth="1.5"
                    />
                  )}
                  <rect
                    x="42"
                    y="14"
                    width="12"
                    height="16"
                    rx="1"
                    fill={settings.upColor}
                    stroke={settings.borderVisible ? settings.borderUpColor : 'none'}
                    strokeWidth="1.2"
                  />

                  {/* Bullish Candle 2 */}
                  {settings.wickVisible && (
                    <line
                      x1="76"
                      y1="4"
                      x2="76"
                      y2="30"
                      stroke={settings.wickUpColor}
                      strokeWidth="1.5"
                    />
                  )}
                  <rect
                    x="70"
                    y="8"
                    width="12"
                    height="14"
                    rx="1"
                    fill={settings.upColor}
                    stroke={settings.borderVisible ? settings.borderUpColor : 'none'}
                    strokeWidth="1.2"
                  />
                </svg>
              </div>
            </div>

            {activeTab === 'candles' && (
              <div className="space-y-4">
                {/* Candle Presets */}
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] block mb-2">
                    Candle Color Presets
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CANDLE_COLOR_PRESETS.map((preset) => {
                      const isSelected =
                        settings.upColor.toLowerCase() === preset.upColor.toLowerCase() &&
                        settings.downColor.toLowerCase() === preset.downColor.toLowerCase();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyCandlePreset(preset)}
                          className={`flex items-center justify-between px-2.5 py-2 rounded border text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#7C3AED] bg-[#7C3AED]/10 dark:bg-[#7C3AED]/15'
                              : 'border-[#E8DEF4] dark:border-[#27272A] bg-[#FAF7FD] dark:bg-[#141418] hover:border-[#7C3AED]/50'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="flex items-center gap-0.5 shrink-0">
                              <span
                                className="w-2.5 h-3.5 rounded-[1px]"
                                style={{ backgroundColor: preset.upColor }}
                              />
                              <span
                                className="w-2.5 h-3.5 rounded-[1px]"
                                style={{ backgroundColor: preset.downColor }}
                              />
                            </span>
                            <span className="text-[11px] font-medium truncate">{preset.name}</span>
                          </div>
                          {isSelected && <Check className="w-3 h-3 text-[#7C3AED] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Body Colors */}
                <div className="border-t border-[#F4EFFB] dark:border-[#1F1F24] pt-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A]">
                      Candle Body
                    </span>
                    <button
                      type="button"
                      onClick={syncBordersAndWicksToBody}
                      className="text-[11px] font-medium text-[#7C3AED] hover:underline cursor-pointer"
                    >
                      Sync Borders & Wicks to Body
                    </button>
                  </div>
                  <ColorControlRow
                    label="Bullish (Up) Body"
                    value={settings.upColor}
                    onChange={(upColor) => onUpdateSettings({ upColor })}
                  />
                  <ColorControlRow
                    label="Bearish (Down) Body"
                    value={settings.downColor}
                    onChange={(downColor) => onUpdateSettings({ downColor })}
                  />
                </div>

                {/* Border Colors */}
                <div className="border-t border-[#F4EFFB] dark:border-[#1F1F24] pt-3">
                  <SwitchRow
                    label="Candle Borders"
                    checked={settings.borderVisible}
                    onChange={() => onUpdateSettings({ borderVisible: !settings.borderVisible })}
                  />
                  {settings.borderVisible && (
                    <div className="pl-2 border-l-2 border-[#E8DEF4] dark:border-[#27272A] mt-1">
                      <ColorControlRow
                        label="Bullish Border"
                        value={settings.borderUpColor}
                        onChange={(borderUpColor) => onUpdateSettings({ borderUpColor })}
                      />
                      <ColorControlRow
                        label="Bearish Border"
                        value={settings.borderDownColor}
                        onChange={(borderDownColor) => onUpdateSettings({ borderDownColor })}
                      />
                    </div>
                  )}
                </div>

                {/* Wick Colors */}
                <div className="border-t border-[#F4EFFB] dark:border-[#1F1F24] pt-3">
                  <SwitchRow
                    label="Candle Wicks"
                    checked={settings.wickVisible}
                    onChange={() => onUpdateSettings({ wickVisible: !settings.wickVisible })}
                  />
                  {settings.wickVisible && (
                    <div className="pl-2 border-l-2 border-[#E8DEF4] dark:border-[#27272A] mt-1">
                      <ColorControlRow
                        label="Bullish Wick"
                        value={settings.wickUpColor}
                        onChange={(wickUpColor) => onUpdateSettings({ wickUpColor })}
                      />
                      <ColorControlRow
                        label="Bearish Wick"
                        value={settings.wickDownColor}
                        onChange={(wickDownColor) => onUpdateSettings({ wickDownColor })}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'canvas' && (
              <div className="space-y-4">
                {/* Canvas Presets */}
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] block mb-2">
                    Canvas Theme Presets
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CANVAS_THEME_PRESETS.map((preset) => {
                      const isSelected = settings.customBackground === preset.background;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applyCanvasPreset(preset)}
                          className={`flex items-center justify-between px-2.5 py-2 rounded border text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-[#7C3AED] bg-[#7C3AED]/10 dark:bg-[#7C3AED]/15'
                              : 'border-[#E8DEF4] dark:border-[#27272A] bg-[#FAF7FD] dark:bg-[#141418] hover:border-[#7C3AED]/50'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full border border-black/20 dark:border-white/25 shrink-0"
                              style={{ backgroundColor: preset.previewBg }}
                            />
                            <span className="text-[11px] font-medium truncate">{preset.name}</span>
                          </div>
                          {isSelected && <Check className="w-3 h-3 text-[#7C3AED] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Background & Scale Colors */}
                <div className="border-t border-[#F4EFFB] dark:border-[#1F1F24] pt-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] block mb-1">
                    Canvas Surface & Scales
                  </span>
                  <ColorControlRow
                    label="Canvas Background"
                    value={resolvedCanvas.background}
                    isAuto={settings.customBackground === null}
                    onChange={(customBackground) => onUpdateSettings({ customBackground })}
                    onClear={() => onUpdateSettings({ customBackground: null })}
                  />
                  <ColorControlRow
                    label="Scale Text Color"
                    value={resolvedCanvas.textColor}
                    isAuto={settings.customTextColor === null}
                    onChange={(customTextColor) => onUpdateSettings({ customTextColor })}
                    onClear={() => onUpdateSettings({ customTextColor: null })}
                  />
                  <ColorControlRow
                    label="Axis Border Color"
                    value={resolvedCanvas.borderColor}
                    isAuto={settings.customBorderColor === null}
                    onChange={(customBorderColor) => onUpdateSettings({ customBorderColor })}
                    onClear={() => onUpdateSettings({ customBorderColor: null })}
                  />
                </div>

                {/* Grid & Crosshair */}
                <div className="border-t border-[#F4EFFB] dark:border-[#1F1F24] pt-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] block mb-1">
                    Grid & Crosshair
                  </span>
                  <SwitchRow
                    label="Vertical Grid Lines"
                    checked={showVertGrid}
                    onChange={onToggleVertGrid}
                  />
                  <SwitchRow
                    label="Horizontal Grid Lines"
                    checked={showHorzGrid}
                    onChange={onToggleHorzGrid}
                  />
                  <ColorControlRow
                    label="Grid Lines Color"
                    value={resolvedCanvas.gridColor}
                    isAuto={settings.customGridColor === null}
                    onChange={(customGridColor) => onUpdateSettings({ customGridColor })}
                    onClear={() => onUpdateSettings({ customGridColor: null })}
                  />
                  <SwitchRow
                    label="Crosshair Guides"
                    checked={showCrosshairLines}
                    onChange={onToggleCrosshairLines}
                  />
                  <ColorControlRow
                    label="Crosshair Color"
                    value={resolvedCanvas.crosshairColor}
                    isAuto={settings.customCrosshairColor === null}
                    onChange={(customCrosshairColor) => onUpdateSettings({ customCrosshairColor })}
                    onClear={() => onUpdateSettings({ customCrosshairColor: null })}
                  />
                  <SwitchRow
                    label="Symbol Watermark"
                    description="Display pair and timeframe behind chart bars"
                    checked={settings.showWatermark}
                    onChange={() => onUpdateSettings({ showWatermark: !settings.showWatermark })}
                  />
                </div>
              </div>
            )}

            {activeTab === 'overlays' && (
              <div className="space-y-4">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] block mb-1">
                    Indicators & Chart Elements
                  </span>
                  <SwitchRow
                    label="EMA 20 & EMA 50 Lines"
                    description="Exponential moving averages plotted on price"
                    checked={showEMA}
                    onChange={onToggleEMA}
                  />
                  {showEMA && (
                    <div className="pl-2 border-l-2 border-[#E8DEF4] dark:border-[#27272A] my-1">
                      <ColorControlRow
                        label="EMA 20 Color"
                        value={settings.ema20Color}
                        onChange={(ema20Color) => onUpdateSettings({ ema20Color })}
                      />
                      <ColorControlRow
                        label="EMA 50 Color"
                        value={settings.ema50Color}
                        onChange={(ema50Color) => onUpdateSettings({ ema50Color })}
                      />
                    </div>
                  )}
                  <SwitchRow
                    label="Volume Histogram"
                    description="Lower bar volume overlay"
                    checked={settings.showVolume}
                    onChange={() => onUpdateSettings({ showVolume: !settings.showVolume })}
                  />
                  <SwitchRow
                    label="OHLC Status Bar"
                    description="Top-left pair and open/high/low/close readout"
                    checked={showOHLCStrip}
                    onChange={onToggleOHLCStrip}
                  />
                  <SwitchRow
                    label="Indicator Price Lines"
                    description="Horizontal markers for EMA values on price scale"
                    checked={showIndicatorPriceLines}
                    onChange={onToggleIndicatorPriceLines}
                  />
                  <SwitchRow
                    label="Bid / Ask Lines"
                    description="Live spread lines on price axis"
                    checked={showBidAskLines}
                    onChange={onToggleBidAskLines}
                  />
                </div>

                <div className="border-t border-[#F4EFFB] dark:border-[#1F1F24] pt-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] block mb-2">
                    Quick Cleanup Actions
                  </span>
                  <button
                    type="button"
                    onClick={onRemoveAllOverlays}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded border border-[#F43F5E]/40 bg-[#F43F5E]/10 hover:bg-[#F43F5E]/20 text-[#F43F5E] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                    <span>Remove All Grid, Indicators & Guides (Clean Price Action)</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#0A0A0C] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#E8DEF4] dark:border-[#27272A] bg-white dark:bg-[#141418] hover:bg-[#F3EEF9] dark:hover:bg-[#1F1F24] text-xs font-medium text-[#5B526D] dark:text-[#A1A1AA] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Defaults</span>
            </button>

            <a
              href={getTradingViewChartUrl(pair.id, timeframe)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#E8DEF4] dark:border-[#27272A] bg-white dark:bg-[#141418] hover:border-[#7C3AED] text-xs font-medium text-[#1A1325] dark:text-[#EDEDED] transition-colors"
            >
              <span>Open in TradingView</span>
              <ExternalLink className="w-3 h-3 text-[#7C3AED]" />
            </a>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
