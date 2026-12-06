import React, { useState, useMemo } from 'react';
import {
  Maximize,
  PlusCircle,
  Layers,
  List,
  NotebookPen,
  Newspaper,
  Wand2,
  X,
  Eye,
  EyeOff,
  Search,
  RefreshCw,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowDownRight,
  Trash2,
  RotateCcw,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import type {
  AccountState,
  ClosedTrade,
  ForexPair,
  OrderSetupPreview,
  OrderType,
  PerformanceMetrics,
  Position,
  Timeframe,
} from '../types/forex';
import type { ForexFactoryNewsEvent, ForexNewsFilter } from '../types/news';
import { FOREX_PAIRS } from '../data/forexPairs';
import { ForexMath } from '../services/forexMath';
import { ForexFactoryNewsService } from '../services/forexFactoryNews';
import type { ChartLayersController } from '../hooks/useChartLayers';
import { OrderConsole } from './OrderConsole';

export type RightDockTab =
  | 'order'
  | 'objects'
  | 'watchlist'
  | 'journal'
  | 'news'
  | 'review'
  | null;

interface RightDockPanelProps {
  activeTab: RightDockTab;
  onSelectTab: (tab: RightDockTab) => void;
  pair: ForexPair;
  timeframe: Timeframe;
  onSelectPair: (pair: ForexPair) => void;
  currentBid: number;
  currentAsk: number;
  account: AccountState;
  positions: Position[];
  closedTrades: ClosedTrade[];
  metrics: PerformanceMetrics;
  onOpenOrder: (type: OrderType, lotSize: number, slPips?: number, tpPips?: number) => void;
  onClosePosition: (id: string) => void;
  onSetBreakeven: (id: string) => void;
  onCloseAll: () => void;
  orderSetup: OrderSetupPreview;
  onUpdateOrderSetup: (setup: Partial<OrderSetupPreview>) => void;
  chartLayers: ChartLayersController;
  newsEvents: ForexFactoryNewsEvent[];
  newsFilter: ForexNewsFilter;
  onChangeNewsFilter: (filter: ForexNewsFilter) => void;
  onRefreshNews: () => void;
  isNewsFetching: boolean;
  onOpenFullNewsDrawer: () => void;
  onOpenAnalyticsDeck: () => void;
  onOpenProgressModal: () => void;
  onResetSession: () => void;
}

const JOURNAL_NOTES_KEY = 'quantfx_journal_notes_v1';

export const RightDockPanel: React.FC<RightDockPanelProps> = ({
  activeTab,
  onSelectTab,
  pair,
  timeframe,
  onSelectPair,
  currentBid,
  currentAsk,
  account,
  positions,
  closedTrades,
  metrics,
  onOpenOrder,
  onClosePosition,
  onSetBreakeven,
  onCloseAll,
  orderSetup,
  onUpdateOrderSetup,
  chartLayers,
  newsEvents,
  newsFilter,
  onChangeNewsFilter,
  onRefreshNews,
  isNewsFetching,
  onOpenFullNewsDrawer,
  onOpenAnalyticsDeck,
  onOpenProgressModal,
  onResetSession,
}) => {
  const [watchlistSearch, setWatchlistSearch] = useState('');
  const [watchlistCategory, setWatchlistCategory] = useState<'ALL' | 'MAJOR' | 'CROSS' | 'EXOTIC'>('ALL');
  const [journalNotes, setJournalNotes] = useState<string>(() => {
    try {
      return localStorage.getItem(JOURNAL_NOTES_KEY) || '';
    } catch {
      return '';
    }
  });
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );

  const handleToggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement
        .requestFullscreen?.()
        .then(() => setIsFullscreen(true))
        .catch(() => {});
    } else {
      document
        .exitFullscreen?.()
        .then(() => setIsFullscreen(false))
        .catch(() => {});
    }
  };

  const handleSaveJournalNotes = (val: string) => {
    setJournalNotes(val);
    try {
      localStorage.setItem(JOURNAL_NOTES_KEY, val);
    } catch {
      // ignore storage failures
    }
  };

  const handleTabClick = (tab: Exclude<RightDockTab, null>) => {
    onSelectTab(activeTab === tab ? null : tab);
  };

  const filteredPairs = useMemo(() => {
    const q = watchlistSearch.trim().toLowerCase();
    return FOREX_PAIRS.filter((p) => {
      if (watchlistCategory !== 'ALL' && p.category !== watchlistCategory) return false;
      if (!q) return true;
      return p.symbol.toLowerCase().includes(q) || p.id.toLowerCase().includes(q);
    });
  }, [watchlistSearch, watchlistCategory]);

  const filteredNews = useMemo(() => {
    return ForexFactoryNewsService.filterEvents(newsEvents, pair, newsFilter).slice(0, 30);
  }, [newsEvents, pair, newsFilter]);

  const pairPositions = useMemo(
    () => positions.filter((p) => p.pairId === pair.id),
    [positions, pair.id]
  );

  const reviewBreakdown = useMemo(() => {
    const longs = closedTrades.filter((t) => t.type === 'BUY');
    const shorts = closedTrades.filter((t) => t.type === 'SELL');
    const longWins = longs.filter((t) => t.realizedPnL > 0).length;
    const shortWins = shorts.filter((t) => t.realizedPnL > 0).length;
    const longPnL = longs.reduce((acc, t) => acc + t.realizedPnL, 0);
    const shortPnL = shorts.reduce((acc, t) => acc + t.realizedPnL, 0);
    return {
      longCount: longs.length,
      shortCount: shorts.length,
      longWinRate: longs.length ? ((longWins / longs.length) * 100).toFixed(0) : '0',
      shortWinRate: shorts.length ? ((shortWins / shorts.length) * 100).toFixed(0) : '0',
      longPnL,
      shortPnL,
    };
  }, [closedTrades]);

  const dockItems: {
    id: Exclude<RightDockTab, null>;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    { id: 'objects', label: 'Object tree', icon: <Layers className="w-[18px] h-[18px]" strokeWidth={1.6} /> },
    { id: 'watchlist', label: 'Watchlist', icon: <List className="w-[18px] h-[18px]" strokeWidth={1.6} /> },
    {
      id: 'journal',
      label: 'Journal',
      icon: <NotebookPen className="w-[18px] h-[18px]" strokeWidth={1.6} />,
      badge: closedTrades.length > 0 ? closedTrades.length : undefined,
    },
    { id: 'news', label: 'News', icon: <Newspaper className="w-[18px] h-[18px]" strokeWidth={1.6} /> },
    { id: 'review', label: 'Review', icon: <Wand2 className="w-[18px] h-[18px]" strokeWidth={1.6} /> },
  ];

  const renderDockDrawerHeader = (title: string, subtitle?: string, action?: React.ReactNode) => (
    <div className="h-9 px-3 border-b border-[#E8DEF4]/80 dark:border-[#1F1F24] flex items-center justify-between bg-[#FAF7FD] dark:bg-[#000000] shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-semibold text-xs text-[#1A1325] dark:text-[#EDEDED] truncate">
          {title}
        </span>
        {subtitle && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F3EEF9] dark:bg-[#141418] text-[#7C3AED] dark:text-[#A78BFA] font-medium shrink-0">
            {subtitle}
          </span>
        )}
      </div>
      <div className="flex items-center gap-1">
        {action}
        <button
          type="button"
          onClick={() => onSelectTab(null)}
          title="Collapse Panel"
          className="text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] p-1 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  const objectLayers: {
    label: string;
    detail: string;
    visible: boolean;
    onToggle: () => void;
    swatches?: string[];
  }[] = [
    {
      label: 'Volume Histogram',
      detail: 'Lower bar volume',
      visible: chartLayers.appearance.showVolume,
      onToggle: () =>
        chartLayers.updateAppearance({ showVolume: !chartLayers.appearance.showVolume }),
    },
    {
      label: 'EMA 20 & EMA 50',
      detail: 'Trend averages',
      visible: chartLayers.showEMA,
      onToggle: chartLayers.toggleEMA,
      swatches: [chartLayers.appearance.ema20Color, chartLayers.appearance.ema50Color],
    },
    {
      label: 'Horizontal Grid',
      detail: 'Price levels',
      visible: chartLayers.showHorzGrid,
      onToggle: chartLayers.toggleHorzGrid,
    },
    {
      label: 'Vertical Grid',
      detail: 'Time intervals',
      visible: chartLayers.showVertGrid,
      onToggle: chartLayers.toggleVertGrid,
    },
    {
      label: 'Crosshair Guides',
      detail: 'Cursor lines',
      visible: chartLayers.showCrosshairLines,
      onToggle: chartLayers.toggleCrosshairLines,
    },
    {
      label: 'Bid / Ask Lines',
      detail: 'Spread lines',
      visible: chartLayers.showBidAskLines,
      onToggle: chartLayers.toggleBidAskLines,
    },
    {
      label: 'Symbol Watermark',
      detail: `${pair.symbol} ${timeframe}`,
      visible: chartLayers.appearance.showWatermark,
      onToggle: () =>
        chartLayers.updateAppearance({ showWatermark: !chartLayers.appearance.showWatermark }),
    },
    {
      label: 'OHLC Info Bar',
      detail: 'Top status strip',
      visible: chartLayers.showOHLCStrip,
      onToggle: chartLayers.toggleOHLCStrip,
    },
  ];

  return (
    <div className="flex h-full shrink-0">
      {/* Expandable Active Drawer Panel */}
      {activeTab !== null && (
        <>
          <div
            className="fixed inset-0 bg-[#1A1325]/30 dark:bg-black/70 backdrop-blur-xs z-30 md:hidden animate-in fade-in duration-100"
            onClick={() => onSelectTab(null)}
          />

          {activeTab === 'order' ? (
            <OrderConsole
              pair={pair}
              currentBid={currentBid}
              currentAsk={currentAsk}
              account={account}
              positions={positions}
              onOpenOrder={onOpenOrder}
              onClosePosition={onClosePosition}
              onSetBreakeven={onSetBreakeven}
              onCloseAll={onCloseAll}
              onClose={() => onSelectTab(null)}
              orderSetup={orderSetup}
              onUpdateOrderSetup={onUpdateOrderSetup}
            />
          ) : (
            <aside className="fixed inset-y-0 right-0 z-40 w-full sm:w-96 md:w-80 md:relative md:inset-auto md:z-auto bg-white dark:bg-[#000000] border-l border-[#E8DEF4] dark:border-[#1F1F24] shadow-2xl md:shadow-none flex flex-col h-full select-none text-xs text-[#1A1325] dark:text-[#EDEDED] overflow-hidden animate-in slide-in-from-right duration-150">
              {/* 1. OBJECT TREE PANEL */}
              {activeTab === 'objects' && (
                <>
                  {renderDockDrawerHeader(
                    'Object tree',
                    `${pair.symbol} ${timeframe}`,
                    <button
                      type="button"
                      onClick={() => chartLayers.openSettings('candles')}
                      title="Edit Canvas & Candles Color"
                      className="text-[11px] font-medium text-[#7C3AED] dark:text-[#A78BFA] hover:bg-[#F3EEF9] dark:hover:bg-[#141418] px-1.5 py-0.5 rounded flex items-center gap-1 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3 h-3" />
                      <span>Colors</span>
                    </button>
                  )}

                  <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
                    {/* Primary Candle Series */}
                    <div className="p-2.5 rounded border border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#0A0A0C] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5">
                          <span
                            className="w-2 h-3.5 rounded-[1px]"
                            style={{ backgroundColor: chartLayers.appearance.upColor }}
                          />
                          <span
                            className="w-2 h-3.5 rounded-[1px]"
                            style={{ backgroundColor: chartLayers.appearance.downColor }}
                          />
                        </div>
                        <div>
                          <span className="font-semibold text-xs block">
                            {pair.symbol} Candles
                          </span>
                          <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                            Primary price series
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => chartLayers.openSettings('candles')}
                        className="text-[11px] font-medium px-2 py-1 rounded border border-[#E8DEF4] dark:border-[#27272A] bg-white dark:bg-[#141418] hover:border-[#7C3AED] transition-colors cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>

                    {/* Chart Overlays & Grid Layers */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] px-1 block">
                        Chart Layers & Guides
                      </span>
                      {objectLayers.map((layer) => (
                        <div
                          key={layer.label}
                          className="flex items-center justify-between px-2 py-1.5 rounded hover:bg-[#FAF7FD] dark:hover:bg-[#141418] transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {layer.swatches && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                {layer.swatches.map((hex, i) => (
                                  <span
                                    key={i}
                                    className="w-2 h-2 rounded-full"
                                    style={{ backgroundColor: hex }}
                                  />
                                ))}
                              </div>
                            )}
                            <div className="min-w-0">
                              <span
                                className={`text-xs font-medium block truncate ${
                                  layer.visible
                                    ? 'text-[#1A1325] dark:text-[#EDEDED]'
                                    : 'text-[#897E9C] dark:text-[#71717A] line-through'
                                }`}
                              >
                                {layer.label}
                              </span>
                              <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                                {layer.detail}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={layer.onToggle}
                            title={layer.visible ? `Hide ${layer.label}` : `Show ${layer.label}`}
                            className="p-1 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#1F1F24] cursor-pointer"
                          >
                            {layer.visible ? (
                              <Eye className="w-3.5 h-3.5 text-[#10B981]" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5 text-[#897E9C] dark:text-[#71717A]" />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Active Positions as Objects */}
                    <div className="space-y-1.5 pt-2 border-t border-[#F4EFFB] dark:border-[#1F1F24]">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] px-1 block">
                        Open Position Objects ({pairPositions.length})
                      </span>
                      {pairPositions.length === 0 ? (
                        <p className="text-[11px] text-[#897E9C] dark:text-[#71717A] px-1 py-2">
                          No active positions on {pair.symbol}.
                        </p>
                      ) : (
                        pairPositions.map((pos) => (
                          <div
                            key={pos.id}
                            className="p-2 rounded border border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#141418] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <span
                                className={`text-[11px] font-bold block ${
                                  pos.type === 'BUY' ? 'text-[#10B981]' : 'text-[#F43F5E]'
                                }`}
                              >
                                {pos.type} {pos.lotSize}L @{' '}
                                {ForexMath.formatPrice(pos.entryPrice, pair.decimals)}
                              </span>
                              <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                                SL: {pos.stopLoss ? ForexMath.formatPrice(pos.stopLoss, pair.decimals) : 'None'} | TP:{' '}
                                {pos.takeProfit ? ForexMath.formatPrice(pos.takeProfit, pair.decimals) : 'None'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onClosePosition(pos.id)}
                              title="Close Position"
                              className="p-1 rounded text-[#F43F5E] hover:bg-[#F43F5E]/10 cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="p-2.5 border-t border-[#E8DEF4] dark:border-[#1F1F24] flex items-center justify-between gap-2 bg-[#FAF7FD] dark:bg-[#0A0A0C]">
                    <button
                      type="button"
                      onClick={chartLayers.removeAllOverlays}
                      className="flex-1 py-1.5 px-2 rounded border border-[#F43F5E]/30 text-[#F43F5E] hover:bg-[#F43F5E]/10 text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <EyeOff className="w-3 h-3" />
                      <span>Hide Overlays</span>
                    </button>
                    <button
                      type="button"
                      onClick={chartLayers.resetDefaults}
                      className="flex-1 py-1.5 px-2 rounded border border-[#E8DEF4] dark:border-[#27272A] bg-white dark:bg-[#141418] hover:border-[#7C3AED] text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset All</span>
                    </button>
                  </div>
                </>
              )}

              {/* 2. WATCHLIST PANEL */}
              {activeTab === 'watchlist' && (
                <>
                  {renderDockDrawerHeader('Watchlist', `${FOREX_PAIRS.length} Pairs`)}
                  <div className="p-2.5 border-b border-[#F4EFFB] dark:border-[#1F1F24] space-y-2 shrink-0">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#897E9C] dark:text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={watchlistSearch}
                        onChange={(e) => setWatchlistSearch(e.target.value)}
                        placeholder="Search Forex pairs..."
                        className="w-full pl-8 pr-2.5 py-1.5 rounded border border-[#E8DEF4] dark:border-[#27272A] bg-[#FAF7FD] dark:bg-[#141418] text-xs text-[#1A1325] dark:text-[#EDEDED] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      {(['ALL', 'MAJOR', 'CROSS', 'EXOTIC'] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setWatchlistCategory(cat)}
                          className={`flex-1 py-1 rounded text-[10px] font-semibold transition-colors cursor-pointer ${
                            watchlistCategory === cat
                              ? 'bg-[#7C3AED] text-white'
                              : 'bg-[#FAF7FD] dark:bg-[#141418] text-[#5B526D] dark:text-[#A1A1AA] hover:bg-[#F3EEF9] dark:hover:bg-[#1F1F24]'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-[#F4EFFB] dark:divide-[#1F1F24]">
                    {filteredPairs.map((item) => {
                      const isCurrent = item.id === pair.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectPair(item)}
                          className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors cursor-pointer ${
                            isCurrent
                              ? 'bg-[#F3EEF9] dark:bg-[#141418] border-l-2 border-l-[#7C3AED]'
                              : 'hover:bg-[#FAF7FD] dark:hover:bg-[#0A0A0C]'
                          }`}
                        >
                          <div>
                            <span className="font-semibold text-xs text-[#1A1325] dark:text-[#EDEDED] block">
                              {item.symbol}
                            </span>
                            <span className="text-[10px] text-[#897E9C] dark:text-[#71717A]">
                              {item.category} | {item.decimals}d
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-[11px] font-mono font-medium text-[#5B526D] dark:text-[#A1A1AA] block">
                              {item.typicalSpreadPips}p spread
                            </span>
                            {isCurrent && (
                              <span className="text-[10px] font-semibold text-[#7C3AED] dark:text-[#A78BFA]">
                                Active
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* 3. JOURNAL PANEL */}
              {activeTab === 'journal' && (
                <>
                  {renderDockDrawerHeader(
                    'Journal',
                    `${closedTrades.length} Closed`,
                    <button
                      type="button"
                      onClick={onOpenAnalyticsDeck}
                      className="text-[11px] font-medium text-[#7C3AED] dark:text-[#A78BFA] hover:underline cursor-pointer"
                    >
                      Full Deck
                    </button>
                  )}

                  <div className="p-2.5 border-b border-[#F4EFFB] dark:border-[#1F1F24] space-y-1.5 shrink-0">
                    <label className="text-[10px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] block">
                      Session Notes ({pair.symbol})
                    </label>
                    <textarea
                      value={journalNotes}
                      onChange={(e) => handleSaveJournalNotes(e.target.value)}
                      rows={3}
                      placeholder="Record setup rules, session bias, or trade execution notes..."
                      className="w-full p-2 rounded border border-[#E8DEF4] dark:border-[#27272A] bg-[#FAF7FD] dark:bg-[#141418] text-xs text-[#1A1325] dark:text-[#EDEDED] resize-none focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] block">
                      Recent Closed Trades
                    </span>

                    {closedTrades.length === 0 ? (
                      <div className="p-4 text-center text-[11px] text-[#897E9C] dark:text-[#71717A] border border-dashed border-[#E8DEF4] dark:border-[#1F1F24] rounded">
                        No closed trades yet. Execute and close orders during replay to log them here.
                      </div>
                    ) : (
                      [...closedTrades].reverse().map((t) => {
                        const isWin = t.realizedPnL >= 0;
                        const tradePair = FOREX_PAIRS.find((p) => p.id === t.pairId);
                        const tradeSymbol = tradePair?.symbol || t.pairId;
                        const decimals = tradePair?.decimals ?? 4;
                        return (
                          <div
                            key={t.id}
                            className="p-2 rounded border border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#0A0A0C] space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="flex items-center gap-1 font-bold text-[11px]">
                                {t.type === 'BUY' ? (
                                  <ArrowUpRight className="w-3.5 h-3.5 text-[#10B981]" />
                                ) : (
                                  <ArrowDownRight className="w-3.5 h-3.5 text-[#F43F5E]" />
                                )}
                                <span>
                                  {tradeSymbol} {t.type} {t.lotSize}L
                                </span>
                              </span>
                              <span
                                className={`font-bold text-[11px] tabular-figures ${
                                  isWin ? 'text-[#10B981]' : 'text-[#F43F5E]'
                                }`}
                              >
                                {isWin ? '+' : ''}${t.realizedPnL.toFixed(2)} ({isWin ? '+' : ''}
                                {t.pips.toFixed(1)}p)
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] text-[#897E9C] dark:text-[#71717A]">
                              <span>
                                {ForexMath.formatPrice(t.entryPrice, decimals)} to{' '}
                                {ForexMath.formatPrice(t.exitPrice, decimals)}
                              </span>
                              <span className="uppercase font-medium">{t.exitReason}</span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              )}

              {/* 4. NEWS PANEL */}
              {activeTab === 'news' && (
                <>
                  {renderDockDrawerHeader(
                    'News',
                    `${filteredNews.length}`,
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={onRefreshNews}
                        title="Refresh Economic Calendar"
                        className="p-1 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] text-[#897E9C] dark:text-[#71717A] hover:text-[#7C3AED] cursor-pointer"
                      >
                        <RefreshCw className={`w-3 h-3 ${isNewsFetching ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={onOpenFullNewsDrawer}
                        title="Open Full Calendar Settings"
                        className="p-1 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] text-[#897E9C] dark:text-[#71717A] hover:text-[#7C3AED] cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  )}

                  <div className="px-2.5 py-2 border-b border-[#F4EFFB] dark:border-[#1F1F24] flex items-center justify-between gap-2 shrink-0">
                    <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newsFilter.currencyFilter === 'PAIR_ONLY'}
                        onChange={(e) =>
                          onChangeNewsFilter({
                            ...newsFilter,
                            currencyFilter: e.target.checked ? 'PAIR_ONLY' : 'ALL',
                          })
                        }
                        className="accent-[#7C3AED] rounded"
                      />
                      <span>{pair.symbol} currencies only</span>
                    </label>

                    <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newsFilter.showOnChart}
                        onChange={(e) =>
                          onChangeNewsFilter({ ...newsFilter, showOnChart: e.target.checked })
                        }
                        className="accent-[#7C3AED] rounded"
                      />
                      <span>On chart</span>
                    </label>
                  </div>

                  <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
                    {filteredNews.length === 0 ? (
                      <div className="p-4 text-center text-[11px] text-[#897E9C] dark:text-[#71717A]">
                        No matching economic releases loaded.
                      </div>
                    ) : (
                      filteredNews.map((ev) => (
                        <div
                          key={ev.id}
                          className="p-2 rounded border border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#0A0A0C] space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="px-1 py-0.5 rounded font-bold text-[9px] text-white"
                                style={{
                                  backgroundColor: ForexFactoryNewsService.getImpactColor(ev.impact),
                                }}
                              >
                                {ForexFactoryNewsService.getImpactBadge(ev.impact)}
                              </span>
                              <span className="font-bold text-[11px]">{ev.country}</span>
                            </div>
                            <span className="text-[10px] text-[#897E9C] dark:text-[#71717A]">
                              {ForexMath.formatPakistaniTime(ev.timestamp, false)}
                            </span>
                          </div>
                          <div className="font-medium text-[11px] leading-snug">{ev.title}</div>
                          {(ev.actual || ev.forecast || ev.previous) && (
                            <div className="flex justify-between text-[10px] text-[#5B526D] dark:text-[#A1A1AA] pt-0.5">
                              <span>Act: {ev.actual || 'N/A'}</span>
                              <span>Fcst: {ev.forecast || 'N/A'}</span>
                              <span>Prev: {ev.previous || 'N/A'}</span>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}

              {/* 5. REVIEW PANEL */}
              {activeTab === 'review' && (
                <>
                  {renderDockDrawerHeader('Review', 'Session Stats')}

                  <div className="flex-1 overflow-y-auto p-2.5 space-y-3">
                    {/* Net Result Banner */}
                    <div className="p-3 rounded border border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#0A0A0C]">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] block">
                        Net Realized Profit
                      </span>
                      <div className="flex items-baseline justify-between mt-1">
                        <span
                          className={`text-lg font-bold tabular-figures ${
                            metrics.netProfit >= 0 ? 'text-[#10B981]' : 'text-[#F43F5E]'
                          }`}
                        >
                          {metrics.netProfit >= 0 ? '+' : ''}${metrics.netProfit.toFixed(2)}
                        </span>
                        <span className="text-[11px] text-[#897E9C] dark:text-[#71717A]">
                          {metrics.winningTrades}W / {metrics.losingTrades}L
                        </span>
                      </div>
                    </div>

                    {/* Core Metrics Grid */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="p-2 rounded border border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#0A0A0C]">
                        <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                          Win Rate
                        </span>
                        <span className="text-sm font-bold tabular-figures">{metrics.winRate}%</span>
                      </div>
                      <div className="p-2 rounded border border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#0A0A0C]">
                        <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                          Profit Factor
                        </span>
                        <span className="text-sm font-bold tabular-figures">
                          {metrics.profitFactor}
                        </span>
                      </div>
                      <div className="p-2 rounded border border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#0A0A0C]">
                        <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                          Max Drawdown
                        </span>
                        <span className="text-sm font-bold text-[#F43F5E] tabular-figures">
                          -{metrics.maxDrawdownPercent}%
                        </span>
                      </div>
                      <div className="p-2 rounded border border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#0A0A0C]">
                        <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                          Expected Payoff
                        </span>
                        <span className="text-sm font-bold tabular-figures">
                          ${metrics.expectedPayoff.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Long vs Short Breakdown */}
                    <div className="p-2.5 rounded border border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#0A0A0C] space-y-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#897E9C] dark:text-[#71717A] block">
                        Direction Breakdown
                      </span>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#10B981]">
                          Longs ({reviewBreakdown.longCount})
                        </span>
                        <span className="tabular-figures">
                          {reviewBreakdown.longWinRate}% WR |{' '}
                          {reviewBreakdown.longPnL >= 0 ? '+' : ''}$
                          {reviewBreakdown.longPnL.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#F43F5E]">
                          Shorts ({reviewBreakdown.shortCount})
                        </span>
                        <span className="tabular-figures">
                          {reviewBreakdown.shortWinRate}% WR |{' '}
                          {reviewBreakdown.shortPnL >= 0 ? '+' : ''}$
                          {reviewBreakdown.shortPnL.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Average Pips */}
                    <div className="p-2.5 rounded border border-[#E8DEF4] dark:border-[#1F1F24] bg-[#FAF7FD] dark:bg-[#0A0A0C] flex items-center justify-between text-[11px]">
                      <div>
                        <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                          Avg Win
                        </span>
                        <span className="font-bold text-[#10B981] tabular-figures">
                          +{metrics.averageWinPips} pips
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                          Avg Loss
                        </span>
                        <span className="font-bold text-[#F43F5E] tabular-figures">
                          -{metrics.averageLossPips} pips
                        </span>
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="space-y-1.5 pt-1">
                      <button
                        type="button"
                        onClick={onOpenAnalyticsDeck}
                        className="w-full py-2 px-3 rounded bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Open Full Analytics & CSV Export</span>
                      </button>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={onOpenProgressModal}
                          className="py-1.5 px-2 rounded border border-[#E8DEF4] dark:border-[#27272A] bg-white dark:bg-[#141418] hover:border-[#7C3AED] text-[11px] font-medium cursor-pointer transition-colors"
                        >
                          Practice Summary
                        </button>
                        <button
                          type="button"
                          onClick={onResetSession}
                          className="py-1.5 px-2 rounded border border-[#F43F5E]/30 text-[#F43F5E] hover:bg-[#F43F5E]/10 text-[11px] font-medium cursor-pointer transition-colors"
                        >
                          Reset Session
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </aside>
          )}
        </>
      )}

      {/* Rightmost Vertical Icon Rail (Desktop & Tablet) */}
      <nav
        aria-label="Right Side Tool Dock"
        className="hidden md:flex w-14 bg-[#F7F6FA] dark:bg-[#0A0A0C] border-l border-[#E8DEF4] dark:border-[#1F1F24] flex-col items-center py-2 px-1 gap-1.5 select-none shrink-0 z-20"
      >
        {/* Top Fullscreen Toggle */}
        <button
          type="button"
          onClick={handleToggleFullscreen}
          title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
          className="w-9 h-8 rounded-lg flex items-center justify-center text-[#64748B] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] hover:bg-white/80 dark:hover:bg-[#141418] transition-colors cursor-pointer"
        >
          <Maximize className="w-4 h-4" strokeWidth={1.6} />
        </button>

        {/* Primary Order Button (matches rounded highlighted card in reference) */}
        <button
          type="button"
          onClick={() => handleTabClick('order')}
          title="Order Execution"
          className={`w-12 py-2 rounded-xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
            activeTab === 'order'
              ? 'bg-white dark:bg-[#141418] text-[#0F172A] dark:text-[#FFFFFF] font-semibold shadow-xs ring-1 ring-black/5 dark:ring-white/10'
              : 'text-[#64748B] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] hover:bg-white/70 dark:hover:bg-[#141418]/70'
          }`}
        >
          <PlusCircle className="w-[19px] h-[19px]" strokeWidth={1.8} />
          <span className="text-[10px] leading-none tracking-tight">Order</span>
        </button>

        {/* Horizontal Divider */}
        <div className="w-6 h-[1px] bg-[#E2E0EC] dark:bg-[#1F1F24] my-0.5" />

        {/* Secondary Tool Tabs */}
        {dockItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabClick(item.id)}
              title={item.label}
              className={`relative w-12 py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                isActive
                  ? 'bg-white dark:bg-[#141418] text-[#0F172A] dark:text-[#FFFFFF] font-semibold shadow-xs ring-1 ring-black/5 dark:ring-white/10'
                  : 'text-[#64748B] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] hover:bg-white/70 dark:hover:bg-[#141418]/70'
              }`}
            >
              {item.icon}
              <span className="text-[10px] leading-none tracking-tight whitespace-nowrap">
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span className="absolute top-1 right-1.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[#7C3AED] text-white text-[8px] font-bold flex items-center justify-center">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
