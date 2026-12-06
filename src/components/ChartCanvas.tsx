import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  ColorType,
  createSeriesMarkers,
} from 'lightweight-charts';
import type { IChartApi, ISeriesApi } from 'lightweight-charts';
import type { Candle, ForexPair, Position, Timeframe, OrderSetupPreview } from '../types/forex';
import type { ForexFactoryNewsEvent, ForexNewsFilter } from '../types/news';
import { ForexFactoryNewsService } from '../services/forexFactoryNews';
import { ForexMath } from '../services/forexMath';
import {
  MousePointer,
  TrendingUp,
  Minus,
  Ruler,
  Maximize2,
  Eye,
  EyeOff,
  Clock,
  X,
  Newspaper,
  GripVertical,
  Plus,
  Grid3X3,
  Grid3X3Off,
  Settings,
} from 'lucide-react';
import { ChartContextMenu, type ChartContextMenuState } from './ChartContextMenu';
import { ChartSettingsModal, type ChartSettingsTab } from './ChartSettingsModal';
import {
  DEFAULT_CHART_APPEARANCE,
  loadChartAppearance,
  saveChartAppearance,
  resolveCanvasColors,
  hexToRgba,
  type ChartAppearanceSettings,
} from './chartSettingsConfig';

export interface ChartCanvasProps {
  pair: ForexPair;
  timeframe: Timeframe;
  visibleCandles: Candle[];
  currentCandle: Candle | null;
  positions: Position[];
  onUpdatePositionSLTP?: (posId: string, sl?: number, tp?: number) => void;
  orderSetup?: OrderSetupPreview;
  onUpdateOrderSetupSLTP?: (slPips: number, tpPips: number) => void;
  newsEvents?: ForexFactoryNewsEvent[];
  newsFilter?: ForexNewsFilter;
  onOpenNewsDeck?: () => void;
  isDark?: boolean;
}

interface ClickedBarInfo {
  startTime: string;
  endTime: string;
  duration: string;
  open: number;
  high: number;
  low: number;
  close: number;
  rangePips: string;
  x: number;
  y: number;
  newsAtBar?: ForexFactoryNewsEvent[];
}

interface DraggingTarget {
  type: 'POS_SL' | 'POS_TP' | 'SETUP_SL' | 'SETUP_TP';
  posId?: string;
  currentPrice: number;
  pips: number;
  dollarVal: number;
  mouseY: number;
  tooltipY: number;
}

const tfSecondsMap: Record<Timeframe, number> = {
  M1: 60,
  M5: 300,
  M15: 900,
  M30: 1800,
  H1: 3600,
  H4: 14400,
  D1: 86400,
};

export const ChartCanvas: React.FC<ChartCanvasProps> = ({
  pair,
  timeframe,
  visibleCandles,
  currentCandle,
  positions,
  onUpdatePositionSLTP,
  orderSetup,
  onUpdateOrderSetupSLTP,
  newsEvents = [],
  newsFilter,
  onOpenNewsDeck: _onOpenNewsDeck,
  isDark = false,
}) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartAreaRef = useRef<HTMLDivElement>(null);
  const chartInstanceRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const ema20SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const ema50SeriesRef = useRef<ISeriesApi<'Line'> | null>(null);
  const seriesMarkersRef = useRef<any>(null);

  const [hoverData, setHoverData] = useState<Candle | null>(null);
  const [clickedBar, setClickedBar] = useState<ClickedBarInfo | null>(null);
  const [showEMA, setShowEMA] = useState<boolean>(true);
  const [showOHLCStrip, setShowOHLCStrip] = useState<boolean>(true);
  const [activeTool, setActiveTool] = useState<string>('cursor');

  // Custom Canvas & Candle Appearance (persisted in localStorage)
  const [appearance, setAppearance] = useState<ChartAppearanceSettings>(() => loadChartAppearance());
  const appearanceRef = useRef<ChartAppearanceSettings>(appearance);
  appearanceRef.current = appearance;

  const visibleCandlesRef = useRef<Candle[]>(visibleCandles);
  visibleCandlesRef.current = visibleCandles;

  // Right-click Context Menu & Settings Modal state
  const [contextMenu, setContextMenu] = useState<ChartContextMenuState | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [settingsTab, setSettingsTab] = useState<ChartSettingsTab>('candles');

  // Chart Grid & Guide Lines visibility (persisted in localStorage)
  const [showVertGrid, setShowVertGrid] = useState<boolean>(() => {
    const saved = localStorage.getItem('quantfx_show_vert_grid');
    return saved !== null ? saved === 'true' : true;
  });
  const [showHorzGrid, setShowHorzGrid] = useState<boolean>(() => {
    const saved = localStorage.getItem('quantfx_show_horz_grid');
    return saved !== null ? saved === 'true' : true;
  });
  const [showCrosshairLines, setShowCrosshairLines] = useState<boolean>(() => {
    const saved = localStorage.getItem('quantfx_show_crosshair_lines');
    return saved !== null ? saved === 'true' : true;
  });
  const [showIndicatorPriceLines, setShowIndicatorPriceLines] = useState<boolean>(() => {
    const saved = localStorage.getItem('quantfx_show_indicator_lines');
    return saved !== null ? saved === 'true' : true;
  });
  const [showBidAskLines, setShowBidAskLines] = useState<boolean>(() => {
    const saved = localStorage.getItem('quantfx_show_bidask_lines');
    return saved !== null ? saved === 'true' : true;
  });

  const [isGridMenuOpen, setIsGridMenuOpen] = useState<boolean>(false);
  const gridMenuRef = useRef<HTMLDivElement>(null);

  const showVertGridRef = useRef(showVertGrid);
  showVertGridRef.current = showVertGrid;
  const showHorzGridRef = useRef(showHorzGrid);
  showHorzGridRef.current = showHorzGrid;
  const showCrosshairLinesRef = useRef(showCrosshairLines);
  showCrosshairLinesRef.current = showCrosshairLines;
  const showIndicatorPriceLinesRef = useRef(showIndicatorPriceLines);
  showIndicatorPriceLinesRef.current = showIndicatorPriceLines;
  const showBidAskLinesRef = useRef(showBidAskLines);
  showBidAskLinesRef.current = showBidAskLines;

  const handleToggleVertGrid = () => {
    setShowVertGrid((prev) => {
      const next = !prev;
      localStorage.setItem('quantfx_show_vert_grid', String(next));
      return next;
    });
  };

  const handleToggleHorzGrid = () => {
    setShowHorzGrid((prev) => {
      const next = !prev;
      localStorage.setItem('quantfx_show_horz_grid', String(next));
      return next;
    });
  };

  const handleToggleCrosshairLines = () => {
    setShowCrosshairLines((prev) => {
      const next = !prev;
      localStorage.setItem('quantfx_show_crosshair_lines', String(next));
      return next;
    });
  };

  const handleToggleIndicatorPriceLines = () => {
    setShowIndicatorPriceLines((prev) => {
      const next = !prev;
      localStorage.setItem('quantfx_show_indicator_lines', String(next));
      return next;
    });
  };

  const handleToggleBidAskLines = () => {
    setShowBidAskLines((prev) => {
      const next = !prev;
      localStorage.setItem('quantfx_show_bidask_lines', String(next));
      return next;
    });
  };

  const isAnyLineActive = showVertGrid || showHorzGrid || showCrosshairLines || showIndicatorPriceLines || showBidAskLines;

  const handleToggleAllGrid = (enable?: boolean) => {
    const target = typeof enable === 'boolean' ? enable : !isAnyLineActive;
    setShowVertGrid(target);
    setShowHorzGrid(target);
    setShowCrosshairLines(target);
    setShowIndicatorPriceLines(target);
    setShowBidAskLines(target);
    localStorage.setItem('quantfx_show_vert_grid', String(target));
    localStorage.setItem('quantfx_show_horz_grid', String(target));
    localStorage.setItem('quantfx_show_crosshair_lines', String(target));
    localStorage.setItem('quantfx_show_indicator_lines', String(target));
    localStorage.setItem('quantfx_show_bidask_lines', String(target));
  };

  const handleToggleGridOnly = useCallback(() => {
    const target = !(showVertGridRef.current || showHorzGridRef.current);
    setShowVertGrid(target);
    setShowHorzGrid(target);
    localStorage.setItem('quantfx_show_vert_grid', String(target));
    localStorage.setItem('quantfx_show_horz_grid', String(target));
  }, []);

  const handleUpdateAppearance = useCallback((patch: Partial<ChartAppearanceSettings>) => {
    setAppearance((prev) => {
      const next = { ...prev, ...patch };
      saveChartAppearance(next);
      return next;
    });
  }, []);

  const handleResetAppearanceDefaults = useCallback(() => {
    setAppearance(DEFAULT_CHART_APPEARANCE);
    saveChartAppearance(DEFAULT_CHART_APPEARANCE);
    setShowEMA(true);
    setShowOHLCStrip(true);
    setShowVertGrid(true);
    setShowHorzGrid(true);
    setShowCrosshairLines(true);
    setShowIndicatorPriceLines(true);
    setShowBidAskLines(true);
    localStorage.setItem('quantfx_show_vert_grid', 'true');
    localStorage.setItem('quantfx_show_horz_grid', 'true');
    localStorage.setItem('quantfx_show_crosshair_lines', 'true');
    localStorage.setItem('quantfx_show_indicator_lines', 'true');
    localStorage.setItem('quantfx_show_bidask_lines', 'true');
  }, []);

  const handleRemoveAllOverlays = useCallback(() => {
    setShowEMA(false);
    handleUpdateAppearance({ showVolume: false, showWatermark: false });
    handleToggleAllGrid(false);
  }, [handleUpdateAppearance]);

  const handleOpenSettings = useCallback((tab: ChartSettingsTab = 'candles') => {
    setSettingsTab(tab);
    setIsSettingsOpen(true);
  }, []);

  const handleChartContextMenu = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setClickedBar(null);
    setIsGridMenuOpen(false);

    const areaRect = chartAreaRef.current?.getBoundingClientRect();
    const canvasRect = chartContainerRef.current?.getBoundingClientRect();

    const menuX = areaRect ? e.clientX - areaRect.left : 16;
    const menuY = areaRect ? e.clientY - areaRect.top : 16;

    let price: number | null = null;
    let matchedCandle: Candle | null = null;

    if (canvasRect && candleSeriesRef.current) {
      const relY = e.clientY - canvasRect.top;
      const rawPrice = candleSeriesRef.current.coordinateToPrice(relY);
      if (rawPrice !== null && !Number.isNaN(rawPrice)) {
        price = rawPrice;
      }
    }

    if (canvasRect && chartInstanceRef.current) {
      const relX = e.clientX - canvasRect.left;
      const rawTime = chartInstanceRef.current.timeScale().coordinateToTime(relX);
      if (typeof rawTime === 'number') {
        matchedCandle = visibleCandlesRef.current.find((c) => c.time === rawTime) ?? null;
      }
    }

    setContextMenu({
      x: menuX,
      y: menuY,
      containerWidth: areaRect?.width || 800,
      containerHeight: areaRect?.height || 600,
      price,
      candle: matchedCandle,
    });
  }, []);

  // Close grid options menu on click outside or Escape
  useEffect(() => {
    if (!isGridMenuOpen) return;

    const handleOutsideClick = (e: MouseEvent | TouchEvent) => {
      if (gridMenuRef.current && !gridMenuRef.current.contains(e.target as Node)) {
        setIsGridMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsGridMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('touchstart', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('touchstart', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isGridMenuOpen]);

  // Trigger re-render of draggable lines when chart scales or scrolls
  const [, setCoordTick] = useState(0);

  // Active dragging state
  const [dragState, setDragState] = useState<DraggingTarget | null>(null);
  const isDraggingRef = useRef<boolean>(false);

  // Prev trackers to fix the chart jumping bug
  const prevCandlesCountRef = useRef<number>(0);
  const prevPairIdRef = useRef<string>(pair.id);
  const prevTimeframeRef = useRef<string>(timeframe);

  const priceLinesRef = useRef<any[]>([]);

  const calculateEMA = (candles: Candle[], period: number) => {
    if (candles.length < period) return [];
    const k = 2 / (period + 1);
    const emaData: { time: any; value: number }[] = [];

    let sum = 0;
    for (let i = 0; i < period; i++) {
      sum += candles[i].close;
    }
    let prevEma = sum / period;
    emaData.push({ time: candles[period - 1].time as any, value: prevEma });

    for (let i = period; i < candles.length; i++) {
      const currentEma = candles[i].close * k + prevEma * (1 - k);
      emaData.push({ time: candles[i].time as any, value: currentEma });
      prevEma = currentEma;
    }

    return emaData;
  };

  // Map news events to visible candles
  const filteredNews = useMemo(() => {
    if (!newsFilter || !newsEvents.length) return [];
    return ForexFactoryNewsService.filterEvents(newsEvents, pair, newsFilter);
  }, [newsEvents, pair, newsFilter]);

  const mappedNews = useMemo(() => {
    return ForexFactoryNewsService.mapEventsToCandles(
      filteredNews,
      visibleCandles,
      tfSecondsMap[timeframe] || 900
    );
  }, [filteredNews, visibleCandles, timeframe]);

  const mappedNewsRef = useRef(mappedNews);
  mappedNewsRef.current = mappedNews;

  // Initialize Light Mode Chart
  useEffect(() => {
    if (!chartContainerRef.current) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.remove();
      chartInstanceRef.current = null;
    }

    const currentApp = appearanceRef.current;
    const canvasColors = resolveCanvasColors(currentApp, isDark);

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: canvasColors.background },
        textColor: canvasColors.textColor,
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        fontSize: 11,
      },
      grid: {
        vertLines: {
          color: canvasColors.gridColor,
          visible: showVertGridRef.current,
        },
        horzLines: {
          color: canvasColors.gridColor,
          visible: showHorzGridRef.current,
        },
      },
      crosshair: {
        mode: 1,
        vertLine: {
          color: canvasColors.crosshairColor,
          width: 1,
          style: 3,
          visible: showCrosshairLinesRef.current,
          labelVisible: showCrosshairLinesRef.current,
          labelBackgroundColor: isDark ? '#1F1F24' : '#1A1325',
        },
        horzLine: {
          color: canvasColors.crosshairColor,
          width: 1,
          style: 3,
          visible: showCrosshairLinesRef.current,
          labelVisible: showCrosshairLinesRef.current,
          labelBackgroundColor: isDark ? '#1F1F24' : '#1A1325',
        },
      },
      rightPriceScale: {
        borderColor: canvasColors.borderColor,
        scaleMargins: {
          top: 0.1,
          bottom: 0.2,
        },
        autoScale: true,
      },
      timeScale: {
        borderColor: canvasColors.borderColor,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 12,
        barSpacing: 8,
      },
      handleScroll: true,
      handleScale: true,
    });

    const candlestickSeries = chart.addSeries(CandlestickSeries, {
      upColor: currentApp.upColor,
      downColor: currentApp.downColor,
      borderVisible: currentApp.borderVisible,
      borderUpColor: currentApp.borderUpColor,
      borderDownColor: currentApp.borderDownColor,
      wickVisible: currentApp.wickVisible,
      wickUpColor: currentApp.wickUpColor,
      wickDownColor: currentApp.wickDownColor,
      priceFormat: {
        type: 'price',
        precision: pair.decimals,
        minMove: pair.pipSize / pair.pipetteMultiplier,
      },
      priceLineVisible: showBidAskLinesRef.current,
    });

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
      visible: currentApp.showVolume,
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: {
        top: 0.85,
        bottom: 0,
      },
    });

    const ema20Series = chart.addSeries(LineSeries, {
      color: currentApp.ema20Color,
      lineWidth: 1,
      priceScaleId: 'right',
      priceLineVisible: showIndicatorPriceLinesRef.current,
      crosshairMarkerVisible: showCrosshairLinesRef.current,
    });

    const ema50Series = chart.addSeries(LineSeries, {
      color: currentApp.ema50Color,
      lineWidth: 1,
      priceScaleId: 'right',
      priceLineVisible: showIndicatorPriceLinesRef.current,
      crosshairMarkerVisible: showCrosshairLinesRef.current,
    });

    // Create markers plugin instance
    const markersPlugin = createSeriesMarkers(candlestickSeries, []);
    seriesMarkersRef.current = markersPlugin;

    chartInstanceRef.current = chart;
    candleSeriesRef.current = candlestickSeries;
    volumeSeriesRef.current = volumeSeries;
    ema20SeriesRef.current = ema20Series;
    ema50SeriesRef.current = ema50Series;

    // Reset tracking refs on chart creation
    prevCandlesCountRef.current = 0;
    prevPairIdRef.current = pair.id;
    prevTimeframeRef.current = timeframe;

    // Subscribe to time scale visible range change so drag overlays update coordinates smoothly
    chart.timeScale().subscribeVisibleLogicalRangeChange(() => {
      setCoordTick((t) => t + 1);
    });

    // Crosshair hover inspection
    chart.subscribeCrosshairMove((param) => {
      setCoordTick((t) => t + 1);
      if (!param || !param.time || !param.seriesData) {
        setHoverData(null);
        return;
      }
      const data = param.seriesData.get(candlestickSeries) as any;
      if (data) {
        setHoverData({
          time: param.time as number,
          open: data.open,
          high: data.high,
          low: data.low,
          close: data.close,
          volume: 0,
        });
      }
    });

    // Click on timeline/candle -> Show Pakistani Time & News popup
    chart.subscribeClick((param) => {
      if (!param || !param.time || !param.seriesData) {
        setClickedBar(null);
        return;
      }
      const data = param.seriesData.get(candlestickSeries) as any;
      if (data) {
        const timeSec = param.time as number;
        const durationSec = tfSecondsMap[timeframe] || 900;
        const startTime = timeSec;
        const endTime = timeSec + durationSec;

        const containerW = chartContainerRef.current?.clientWidth || 360;
        const containerH = chartContainerRef.current?.clientHeight || 400;
        const rawX = param.point?.x ?? 220;
        const rawY = param.point?.y ?? 120;

        // Check if there are news events at this candle
        const newsHere = mappedNewsRef.current
          .filter((m) => m.candleTime === timeSec)
          .map((m) => m.event);

        setClickedBar({
          startTime: ForexMath.formatPakistaniTime(startTime, false),
          endTime: ForexMath.formatPakistaniTime(endTime, false),
          duration: timeframe,
          open: data.open,
          high: data.high,
          low: data.low,
          close: data.close,
          rangePips: ((data.high - data.low) / pair.pipSize).toFixed(1),
          x: Math.min(Math.max(8, rawX - 128), containerW - 280),
          y: Math.max(8, Math.min(rawY - 140, containerH - 240)),
          newsAtBar: newsHere.length > 0 ? newsHere : undefined,
        });
      }
    });

    const handleResize = () => {
      if (chartContainerRef.current && chartInstanceRef.current) {
        chartInstanceRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
          height: chartContainerRef.current.clientHeight,
        });
        setCoordTick((t) => t + 1);
      }
    };

    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(chartContainerRef.current);

    return () => {
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      if (chartInstanceRef.current) {
        chartInstanceRef.current.remove();
        chartInstanceRef.current = null;
      }
      seriesMarkersRef.current = null;
    };
  }, [pair.id, pair.decimals, pair.pipSize, pair.pipetteMultiplier, timeframe]);

  // Apply dynamic theme, canvas colors, candle colors, and visibility options without resetting chart zoom or scroll
  useEffect(() => {
    if (!chartInstanceRef.current) return;
    const canvasColors = resolveCanvasColors(appearance, isDark);

    chartInstanceRef.current.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: canvasColors.background },
        textColor: canvasColors.textColor,
      },
      grid: {
        vertLines: {
          color: canvasColors.gridColor,
          visible: showVertGrid,
        },
        horzLines: {
          color: canvasColors.gridColor,
          visible: showHorzGrid,
        },
      },
      crosshair: {
        vertLine: {
          color: canvasColors.crosshairColor,
          visible: showCrosshairLines,
          labelVisible: showCrosshairLines,
          labelBackgroundColor: isDark ? '#1F1F24' : '#1A1325',
        },
        horzLine: {
          color: canvasColors.crosshairColor,
          visible: showCrosshairLines,
          labelVisible: showCrosshairLines,
          labelBackgroundColor: isDark ? '#1F1F24' : '#1A1325',
        },
      },
      rightPriceScale: {
        borderColor: canvasColors.borderColor,
      },
      timeScale: {
        borderColor: canvasColors.borderColor,
      },
    });

    if (candleSeriesRef.current) {
      candleSeriesRef.current.applyOptions({
        upColor: appearance.upColor,
        downColor: appearance.downColor,
        borderVisible: appearance.borderVisible,
        borderUpColor: appearance.borderUpColor,
        borderDownColor: appearance.borderDownColor,
        wickVisible: appearance.wickVisible,
        wickUpColor: appearance.wickUpColor,
        wickDownColor: appearance.wickDownColor,
        priceLineVisible: showBidAskLines,
      });
    }

    if (ema20SeriesRef.current) {
      ema20SeriesRef.current.applyOptions({
        color: appearance.ema20Color,
        visible: showEMA,
        priceLineVisible: showIndicatorPriceLines,
        crosshairMarkerVisible: showCrosshairLines,
      });
    }

    if (ema50SeriesRef.current) {
      ema50SeriesRef.current.applyOptions({
        color: appearance.ema50Color,
        visible: showEMA,
        priceLineVisible: showIndicatorPriceLines,
        crosshairMarkerVisible: showCrosshairLines,
      });
    }

    if (volumeSeriesRef.current) {
      volumeSeriesRef.current.applyOptions({
        visible: appearance.showVolume,
      });
      if (appearance.showVolume && visibleCandlesRef.current.length > 0) {
        const volUp = hexToRgba(appearance.upColor, 0.25);
        const volDown = hexToRgba(appearance.downColor, 0.25);
        volumeSeriesRef.current.setData(
          visibleCandlesRef.current.map((c) => ({
            time: c.time as any,
            value: c.volume,
            color: c.close >= c.open ? volUp : volDown,
          }))
        );
      }
    }
  }, [
    appearance,
    showVertGrid,
    showHorzGrid,
    showCrosshairLines,
    showIndicatorPriceLines,
    showBidAskLines,
    showEMA,
    isDark,
  ]);

  // Update News Markers on Chart
  useEffect(() => {
    if (!seriesMarkersRef.current) return;

    if (!newsFilter?.showOnChart || mappedNews.length === 0) {
      seriesMarkersRef.current.setMarkers([]);
      return;
    }

    const markers = mappedNews.map(({ event, candleTime }) => {
      const color = ForexFactoryNewsService.getImpactColor(event.impact);
      const isHigh = event.impact === 'High';
      const shape = isHigh ? 'square' : 'circle';
      const prefix = isHigh ? '[H]' : event.impact === 'Medium' ? '[M]' : '[L]';

      return {
        id: event.id,
        time: candleTime as any,
        position: 'aboveBar' as const,
        color,
        shape,
        text: `${prefix} ${event.country} ${event.title.slice(0, 14)}`,
      };
    });

    seriesMarkersRef.current.setMarkers(markers);
  }, [mappedNews, newsFilter?.showOnChart]);

  // Candle Data Update: Fixed candle forwarding without chart jumping
  useEffect(() => {
    if (!candleSeriesRef.current || visibleCandles.length === 0) return;

    const currentCount = visibleCandles.length;
    const prevCount = prevCandlesCountRef.current;
    const isPairOrTfChange =
      prevPairIdRef.current !== pair.id || prevTimeframeRef.current !== timeframe;
    const volUp = hexToRgba(appearanceRef.current.upColor, 0.25);
    const volDown = hexToRgba(appearanceRef.current.downColor, 0.25);

    // Condition 1: Initial load, pair/timeframe switch, or backward step/reset
    if (isPairOrTfChange || currentCount < prevCount || prevCount === 0) {
      const candleFormatted = visibleCandles.map((c) => ({
        time: c.time as any,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }));
      candleSeriesRef.current.setData(candleFormatted);

      if (volumeSeriesRef.current) {
        const volumeFormatted = visibleCandles.map((c) => ({
          time: c.time as any,
          value: c.volume,
          color: c.close >= c.open ? volUp : volDown,
        }));
        volumeSeriesRef.current.setData(volumeFormatted);
      }

      if (ema20SeriesRef.current && ema50SeriesRef.current) {
        ema20SeriesRef.current.setData(calculateEMA(visibleCandles, 20));
        ema50SeriesRef.current.setData(calculateEMA(visibleCandles, 50));
      }

      // ONLY on initial load or pair switch do we scroll/fit to real time
      if (prevCount === 0 || isPairOrTfChange) {
        chartInstanceRef.current?.timeScale().scrollToRealTime();
      }

      prevCandlesCountRef.current = currentCount;
      prevPairIdRef.current = pair.id;
      prevTimeframeRef.current = timeframe;
      setCoordTick((t) => t + 1);
      return;
    }

    // Condition 2: Forwarding ONE candle (Smooth step without resetting viewport)
    if (currentCount === prevCount + 1) {
      const lastCandle = visibleCandles[currentCount - 1];

      candleSeriesRef.current.update({
        time: lastCandle.time as any,
        open: lastCandle.open,
        high: lastCandle.high,
        low: lastCandle.low,
        close: lastCandle.close,
      });

      if (volumeSeriesRef.current) {
        volumeSeriesRef.current.update({
          time: lastCandle.time as any,
          value: lastCandle.volume,
          color: lastCandle.close >= lastCandle.open ? volUp : volDown,
        });
      }

      if (ema20SeriesRef.current) {
        const ema20 = calculateEMA(visibleCandles, 20);
        if (ema20.length > 0) ema20SeriesRef.current.update(ema20[ema20.length - 1]);
      }

      if (ema50SeriesRef.current) {
        const ema50 = calculateEMA(visibleCandles, 50);
        if (ema50.length > 0) ema50SeriesRef.current.update(ema50[ema50.length - 1]);
      }

      // IMPORTANT: DO NOT call scrollToRealTime() here!
      // lightweight-charts will naturally advance the time scale by 1 bar spacing smoothly without jumping.
      prevCandlesCountRef.current = currentCount;
      setCoordTick((t) => t + 1);
      return;
    }

    // Condition 3: Multi-bar step / bulk replay forward
    if (currentCount > prevCount + 1) {
      const candleFormatted = visibleCandles.map((c) => ({
        time: c.time as any,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      }));
      candleSeriesRef.current.setData(candleFormatted);

      if (volumeSeriesRef.current) {
        const volumeFormatted = visibleCandles.map((c) => ({
          time: c.time as any,
          value: c.volume,
          color: c.close >= c.open ? volUp : volDown,
        }));
        volumeSeriesRef.current.setData(volumeFormatted);
      }

      if (ema20SeriesRef.current && ema50SeriesRef.current) {
        ema20SeriesRef.current.setData(calculateEMA(visibleCandles, 20));
        ema50SeriesRef.current.setData(calculateEMA(visibleCandles, 50));
      }

      prevCandlesCountRef.current = currentCount;
      setCoordTick((t) => t + 1);
    }
  }, [visibleCandles, pair.id, timeframe]);

  // Update Price Lines on the Lightweight Charts canvas (Bid / Ask lines; entry and SL/TP are managed by interactive overlay)
  useEffect(() => {
    if (!candleSeriesRef.current) return;

    priceLinesRef.current.forEach((line) => {
      try {
        candleSeriesRef.current?.removePriceLine(line);
      } catch {
        // ignore
      }
    });
    priceLinesRef.current = [];

    if (showBidAskLines && currentCandle && currentCandle.askClose && currentCandle.bidClose) {
      const askLine = candleSeriesRef.current?.createPriceLine({
        price: currentCandle.askClose,
        color: '#F43F5E',
        lineWidth: 1,
        lineStyle: 3,
        axisLabelVisible: false,
        title: 'Ask',
      });
      const bidLine = candleSeriesRef.current?.createPriceLine({
        price: currentCandle.bidClose,
        color: '#7C3AED',
        lineWidth: 1,
        lineStyle: 3,
        axisLabelVisible: false,
        title: 'Bid',
      });
      if (askLine) priceLinesRef.current.push(askLine);
      if (bidLine) priceLinesRef.current.push(bidLine);
    }

    setCoordTick((t) => t + 1);
  }, [positions, currentCandle, pair, showBidAskLines]);

  // Current Bid / Ask
  const currentBid = currentCandle?.bidClose || currentCandle?.close || 1.085;
  const currentAsk = currentCandle?.askClose || currentBid + pair.typicalSpreadPips * pair.pipSize;

  // Compute Coordinates for Open Positions (incorporating real-time drag movements)
  const activePositionsWithCoords = useMemo(() => {
    if (!candleSeriesRef.current) return [];

    return positions
      .filter((p) => p.pairId === pair.id)
      .map((pos) => {
        const isDraggingThisSL = dragState?.type === 'POS_SL' && dragState?.posId === pos.id;
        const isDraggingThisTP = dragState?.type === 'POS_TP' && dragState?.posId === pos.id;

        const effectiveSLPrice = isDraggingThisSL ? dragState.currentPrice : pos.stopLoss;
        const effectiveTPPrice = isDraggingThisTP ? dragState.currentPrice : pos.takeProfit;

        const yEntry = candleSeriesRef.current?.priceToCoordinate(pos.entryPrice) ?? null;
        const ySL = effectiveSLPrice ? (candleSeriesRef.current?.priceToCoordinate(effectiveSLPrice) ?? null) : null;
        const yTP = effectiveTPPrice ? (candleSeriesRef.current?.priceToCoordinate(effectiveTPPrice) ?? null) : null;

        const pipVal = ForexMath.getPipValuePerStandardLot(pair, pos.entryPrice) * pos.lotSize;
        const slPips = effectiveSLPrice
          ? Math.abs(effectiveSLPrice - pos.entryPrice) / pair.pipSize
          : 0;
        const slDollar = slPips * pipVal;

        const tpPips = effectiveTPPrice
          ? Math.abs(effectiveTPPrice - pos.entryPrice) / pair.pipSize
          : 0;
        const tpDollar = tpPips * pipVal;

        return {
          pos,
          yEntry,
          ySL,
          yTP,
          effectiveSLPrice,
          effectiveTPPrice,
          slPips,
          slDollar,
          tpPips,
          tpDollar,
          isDraggingThisSL,
          isDraggingThisTP,
        };
      });
  }, [positions, pair, dragState]);

  // Compute Coordinates for Order Setup Preview (When Opening an Order, incorporating real-time drag movements)
  const orderSetupCoords = useMemo(() => {
    if (!orderSetup || !orderSetup.isOpen || !candleSeriesRef.current) return null;

    const entryPrice = orderSetup.type === 'BUY' ? currentAsk : currentBid;
    const isDraggingSetupSL = dragState?.type === 'SETUP_SL';
    const isDraggingSetupTP = dragState?.type === 'SETUP_TP';

    const currentSlPips = isDraggingSetupSL ? dragState.pips : orderSetup.slPips;
    const currentTpPips = isDraggingSetupTP ? dragState.pips : orderSetup.tpPips;

    const slDist = currentSlPips * pair.pipSize;
    const tpDist = currentTpPips * pair.pipSize;

    const slPrice = isDraggingSetupSL
      ? dragState.currentPrice
      : Number((orderSetup.type === 'BUY' ? entryPrice - slDist : entryPrice + slDist).toFixed(pair.decimals));

    const tpPrice = isDraggingSetupTP
      ? dragState.currentPrice
      : Number((orderSetup.type === 'BUY' ? entryPrice + tpDist : entryPrice - tpDist).toFixed(pair.decimals));

    const yEntry = candleSeriesRef.current?.priceToCoordinate(entryPrice) ?? null;
    const ySL = candleSeriesRef.current?.priceToCoordinate(slPrice) ?? null;
    const yTP = candleSeriesRef.current?.priceToCoordinate(tpPrice) ?? null;

    const pipVal = ForexMath.getPipValuePerStandardLot(pair, entryPrice) * orderSetup.lotSize;
    const slDollar = currentSlPips * pipVal;
    const tpDollar = currentTpPips * pipVal;

    return {
      type: orderSetup.type,
      lotSize: orderSetup.lotSize,
      entryPrice,
      slPrice,
      tpPrice,
      yEntry,
      ySL,
      yTP,
      slPips: currentSlPips,
      tpPips: currentTpPips,
      slDollar,
      tpDollar,
      isDraggingSetupSL,
      isDraggingSetupTP,
    };
  }, [orderSetup, pair, currentAsk, currentBid, dragState]);

  // Mid Market Live Calculations for Active Positions
  const openPositions = useMemo(() => positions.filter((p) => p.pairId === pair.id), [positions, pair.id]);
  const totalUnrealizedPnL = openPositions.reduce((acc, p) => acc + p.unrealizedPnL, 0);
  const totalPips = openPositions.reduce((acc, p) => acc + p.pips, 0);
  const isOverallProfit = totalUnrealizedPnL >= 0;

  const yMidMarket = currentCandle && candleSeriesRef.current
    ? candleSeriesRef.current.priceToCoordinate(currentCandle.close)
    : null;

  const xLiveCandle = currentCandle && chartInstanceRef.current
    ? chartInstanceRef.current.timeScale().timeToCoordinate(currentCandle.time as any)
    : null;

  // DRAG & DROP HANDLERS FOR SL AND TP
  const handleStartDrag = useCallback(
    (
      e: React.PointerEvent,
      type: DraggingTarget['type'],
      posId?: string,
      initialPrice?: number,
      initialPips: number = 20,
      initialDollar: number = 0
    ) => {
      e.stopPropagation();
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

      const rect = chartContainerRef.current?.getBoundingClientRect();
      const containerTop = rect?.top || 0;
      const initialTooltipY = Math.max(12, Math.min(e.clientY - containerTop - 36, (rect?.height || 400) - 40));

      isDraggingRef.current = true;
      setDragState({
        type,
        posId,
        currentPrice: initialPrice || 0,
        pips: initialPips,
        dollarVal: initialDollar,
        mouseY: e.clientY,
        tooltipY: initialTooltipY,
      });
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDraggingRef.current || !dragState || !candleSeriesRef.current || !chartContainerRef.current) {
        return;
      }

      const rect = chartContainerRef.current.getBoundingClientRect();
      const relativeY = Math.max(0, Math.min(e.clientY - rect.top, rect.height));
      const rawPrice = candleSeriesRef.current.coordinateToPrice(relativeY);
      if (rawPrice === null || isNaN(rawPrice)) return;

      const newPrice = Number(rawPrice.toFixed(pair.decimals));
      const tooltipY = Math.max(12, Math.min(e.clientY - rect.top - 36, rect.height - 40));

      if (dragState.type === 'POS_SL' || dragState.type === 'POS_TP') {
        const targetPos = positions.find((p) => p.id === dragState.posId);
        if (!targetPos) return;

        const pipsDiff = Math.abs(newPrice - targetPos.entryPrice) / pair.pipSize;
        const pipVal = ForexMath.getPipValuePerStandardLot(pair, targetPos.entryPrice) * targetPos.lotSize;
        const dollarVal = pipsDiff * pipVal;

        setDragState((prev) =>
          prev
            ? {
                ...prev,
                currentPrice: newPrice,
                pips: pipsDiff,
                dollarVal,
                mouseY: e.clientY,
                tooltipY,
              }
            : null
        );
      } else if (dragState.type === 'SETUP_SL' || dragState.type === 'SETUP_TP') {
        const entryPrice = orderSetup?.type === 'BUY' ? currentAsk : currentBid;
        const pipsDiff = Math.max(1, Math.round(Math.abs(newPrice - entryPrice) / pair.pipSize));
        const pipVal = ForexMath.getPipValuePerStandardLot(pair, entryPrice) * (orderSetup?.lotSize || 1);
        const dollarVal = pipsDiff * pipVal;

        setDragState((prev) =>
          prev
            ? {
                ...prev,
                currentPrice: newPrice,
                pips: pipsDiff,
                dollarVal,
                mouseY: e.clientY,
                tooltipY,
              }
            : null
        );

        // Update setup SL/TP live so Order Execution console inputs reflect the drag in real time
        if (dragState.type === 'SETUP_SL') {
          onUpdateOrderSetupSLTP?.(pipsDiff, orderSetup?.tpPips || 40);
        } else if (dragState.type === 'SETUP_TP') {
          onUpdateOrderSetupSLTP?.(orderSetup?.slPips || 20, pipsDiff);
        }
      }
    },
    [dragState, pair, positions, orderSetup, currentAsk, currentBid, onUpdateOrderSetupSLTP]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!isDraggingRef.current || !dragState) return;

      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }

      isDraggingRef.current = false;

      // Apply modifications
      if (dragState.type === 'POS_SL' && dragState.posId) {
        const pos = positions.find((p) => p.id === dragState.posId);
        if (pos) {
          onUpdatePositionSLTP?.(pos.id, dragState.currentPrice, pos.takeProfit);
        }
      } else if (dragState.type === 'POS_TP' && dragState.posId) {
        const pos = positions.find((p) => p.id === dragState.posId);
        if (pos) {
          onUpdatePositionSLTP?.(pos.id, pos.stopLoss, dragState.currentPrice);
        }
      } else if (dragState.type === 'SETUP_SL') {
        onUpdateOrderSetupSLTP?.(Math.round(dragState.pips), orderSetup?.tpPips || 40);
      } else if (dragState.type === 'SETUP_TP') {
        onUpdateOrderSetupSLTP?.(orderSetup?.slPips || 20, Math.round(dragState.pips));
      }

      setDragState(null);
      setCoordTick((t) => t + 1);
    },
    [dragState, positions, onUpdatePositionSLTP, orderSetup, onUpdateOrderSetupSLTP]
  );

  const activeCandle = hoverData || currentCandle;
  const priceChange = activeCandle ? activeCandle.close - activeCandle.open : 0;
  const priceChangePips = activeCandle ? (priceChange / pair.pipSize).toFixed(1) : '0.0';
  const priceChangePercent =
    activeCandle && activeCandle.open > 0 ? ((priceChange / activeCandle.open) * 100).toFixed(2) : '0.00';


  return (
    <div className="relative w-full h-full flex bg-white dark:bg-[#000000] select-none overflow-hidden">
      {/* Left Toolbar */}
      <div className="hidden sm:flex w-8 bg-white dark:bg-[#000000] border-r border-[#E8DEF4]/80 dark:border-[#1F1F24] flex-col items-center py-1.5 space-y-1.5 z-10 shrink-0">
        <button
          onClick={() => setActiveTool('cursor')}
          title="Cursor"
          className={`w-6.5 h-6.5 rounded-[3px] flex items-center justify-center transition-colors cursor-pointer ${
            activeTool === 'cursor'
              ? 'bg-[#F3EEF9] dark:bg-[#141418] text-[#7C3AED]'
              : 'text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] hover:bg-[#FAF7FD] dark:hover:bg-[#141418]'
          }`}
        >
          <MousePointer className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setActiveTool('trendline')}
          title="Trend Line"
          className={`w-6.5 h-6.5 rounded-[3px] flex items-center justify-center transition-colors cursor-pointer ${
            activeTool === 'trendline'
              ? 'bg-[#F3EEF9] dark:bg-[#141418] text-[#7C3AED]'
              : 'text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] hover:bg-[#FAF7FD] dark:hover:bg-[#141418]'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setActiveTool('horizontal')}
          title="Horizontal Level"
          className={`w-6.5 h-6.5 rounded-[3px] flex items-center justify-center transition-colors cursor-pointer ${
            activeTool === 'horizontal'
              ? 'bg-[#F3EEF9] dark:bg-[#141418] text-[#7C3AED]'
              : 'text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] hover:bg-[#FAF7FD] dark:hover:bg-[#141418]'
          }`}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => setActiveTool('ruler')}
          title="Measure Pips"
          className={`w-6.5 h-6.5 rounded-[3px] flex items-center justify-center transition-colors cursor-pointer ${
            activeTool === 'ruler'
              ? 'bg-[#F3EEF9] dark:bg-[#141418] text-[#7C3AED]'
              : 'text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] hover:bg-[#FAF7FD] dark:hover:bg-[#141418]'
          }`}
        >
          <Ruler className="w-3.5 h-3.5" />
        </button>

        <div className="w-4 h-[1px] bg-[#E8DEF4] dark:bg-[#1F1F24] my-0.5" />

        <button
          onClick={() => setShowEMA(!showEMA)}
          title="Toggle EMAs"
          className={`w-6.5 h-6.5 rounded-[3px] flex items-center justify-center transition-colors cursor-pointer ${
            showEMA
              ? 'text-[#7C3AED] bg-[#F3EEF9] dark:bg-[#141418]'
              : 'text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] hover:bg-[#FAF7FD] dark:hover:bg-[#141418]'
          }`}
        >
          {showEMA ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
        </button>

        {/* Chart Grid Lines Options */}
        <div className="relative" ref={gridMenuRef}>
          <button
            onClick={() => setIsGridMenuOpen((prev) => !prev)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              handleToggleAllGrid();
            }}
            title={
              isAnyLineActive
                ? 'Grid & Guide Lines: Active (Click for options, double-click to toggle all)'
                : 'Grid & Guide Lines: Off (Click for options, double-click to toggle all)'
            }
            className={`w-6.5 h-6.5 rounded-[3px] flex items-center justify-center transition-colors cursor-pointer relative ${
              isAnyLineActive
                ? 'text-[#7C3AED] bg-[#F3EEF9] dark:bg-[#141418]'
                : 'text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] hover:bg-[#FAF7FD] dark:hover:bg-[#141418]'
            }`}
          >
            {isAnyLineActive ? (
              <Grid3X3 className="w-3.5 h-3.5" />
            ) : (
              <Grid3X3Off className="w-3.5 h-3.5" />
            )}
            {isAnyLineActive && (
              <span className="absolute top-0.5 right-0.5 w-1 h-1 rounded-full bg-[#7C3AED]" />
            )}
          </button>

          {/* Grid Options Flyout */}
          {isGridMenuOpen && (
            <div
              className="absolute left-10 top-0 z-50 w-64 bg-white dark:bg-[#0A0A0C] border border-[#E8DEF4] dark:border-[#1F1F24] rounded-[6px] shadow-xl p-3 text-xs text-[#1A1325] dark:text-[#EDEDED] select-none"
              style={{ minWidth: '220px' }}
            >
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#F4EFFB] dark:border-[#1F1F24]">
                <div className="flex items-center space-x-1.5 font-semibold text-[#1A1325] dark:text-[#EDEDED]">
                  <Grid3X3 className="w-3.5 h-3.5 text-[#7C3AED]" />
                  <span>Chart Lines & Grid</span>
                </div>
                <button
                  onClick={() => setIsGridMenuOpen(false)}
                  className="text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] p-0.5 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] transition-colors cursor-pointer"
                  title="Close"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Master All Grid Toggle */}
              <div className="flex items-center justify-between py-1.5 px-2 rounded-[4px] bg-[#FAF7FD] dark:bg-[#141418] border border-[#E8DEF4] dark:border-[#1F1F24] mb-2.5">
                <div>
                  <span className="font-semibold text-[#1A1325] dark:text-[#EDEDED] block text-[11px]">
                    All Grid & Guides
                  </span>
                  <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                    {isAnyLineActive ? 'Lines are visible' : 'All lines hidden'}
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isAnyLineActive}
                  onClick={() => handleToggleAllGrid()}
                  className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ease-in-out focus:outline-none ${
                    isAnyLineActive ? 'bg-[#7C3AED]' : 'bg-[#E8DEF4] dark:bg-[#27272A]'
                  }`}
                  title="Toggle all grid & guide lines"
                >
                  <span
                    className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition duration-150 ease-in-out ${
                      isAnyLineActive ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Granular Toggles */}
              <div className="space-y-2">
                {/* Horizontal Grid */}
                <div className="flex items-center justify-between py-1 px-1 rounded hover:bg-[#FAF7FD] dark:hover:bg-[#141418] transition-colors">
                  <div>
                    <span className="font-medium text-[#1A1325] dark:text-[#EDEDED] block text-[11px]">
                      Horizontal Grid
                    </span>
                    <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                      Price levels
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showHorzGrid}
                    onClick={handleToggleHorzGrid}
                    className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ease-in-out focus:outline-none ${
                      showHorzGrid ? 'bg-[#7C3AED]' : 'bg-[#E8DEF4] dark:bg-[#27272A]'
                    }`}
                    title="Toggle horizontal grid lines"
                  >
                    <span
                      className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition duration-150 ease-in-out ${
                        showHorzGrid ? 'translate-x-3' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Vertical Grid */}
                <div className="flex items-center justify-between py-1 px-1 rounded hover:bg-[#FAF7FD] dark:hover:bg-[#141418] transition-colors">
                  <div>
                    <span className="font-medium text-[#1A1325] dark:text-[#EDEDED] block text-[11px]">
                      Vertical Grid
                    </span>
                    <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                      Time intervals
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showVertGrid}
                    onClick={handleToggleVertGrid}
                    className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ease-in-out focus:outline-none ${
                      showVertGrid ? 'bg-[#7C3AED]' : 'bg-[#E8DEF4] dark:bg-[#27272A]'
                    }`}
                    title="Toggle vertical grid lines"
                  >
                    <span
                      className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition duration-150 ease-in-out ${
                        showVertGrid ? 'translate-x-3' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Crosshair Lines */}
                <div className="flex items-center justify-between py-1 px-1 rounded hover:bg-[#FAF7FD] dark:hover:bg-[#141418] transition-colors">
                  <div>
                    <span className="font-medium text-[#1A1325] dark:text-[#EDEDED] block text-[11px]">
                      Crosshair Lines
                    </span>
                    <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                      Dotted cursor guides
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showCrosshairLines}
                    onClick={handleToggleCrosshairLines}
                    className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ease-in-out focus:outline-none ${
                      showCrosshairLines ? 'bg-[#7C3AED]' : 'bg-[#E8DEF4] dark:bg-[#27272A]'
                    }`}
                    title="Toggle crosshair guides"
                  >
                    <span
                      className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition duration-150 ease-in-out ${
                        showCrosshairLines ? 'translate-x-3' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Indicator Price Lines */}
                <div className="flex items-center justify-between py-1 px-1 rounded hover:bg-[#FAF7FD] dark:hover:bg-[#141418] transition-colors">
                  <div>
                    <span className="font-medium text-[#1A1325] dark:text-[#EDEDED] block text-[11px]">
                      Indicator Price Lines
                    </span>
                    <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                      EMA level lines on scale
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showIndicatorPriceLines}
                    onClick={handleToggleIndicatorPriceLines}
                    className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ease-in-out focus:outline-none ${
                      showIndicatorPriceLines ? 'bg-[#7C3AED]' : 'bg-[#E8DEF4] dark:bg-[#27272A]'
                    }`}
                    title="Toggle indicator price lines"
                  >
                    <span
                      className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition duration-150 ease-in-out ${
                        showIndicatorPriceLines ? 'translate-x-3' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* Bid/Ask Price Lines */}
                <div className="flex items-center justify-between py-1 px-1 rounded hover:bg-[#FAF7FD] dark:hover:bg-[#141418] transition-colors">
                  <div>
                    <span className="font-medium text-[#1A1325] dark:text-[#EDEDED] block text-[11px]">
                      Bid / Ask Lines
                    </span>
                    <span className="text-[10px] text-[#897E9C] dark:text-[#71717A] block">
                      Current market spread
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showBidAskLines}
                    onClick={handleToggleBidAskLines}
                    className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ease-in-out focus:outline-none ${
                      showBidAskLines ? 'bg-[#7C3AED]' : 'bg-[#E8DEF4] dark:bg-[#27272A]'
                    }`}
                    title="Toggle bid/ask price lines"
                  >
                    <span
                      className={`pointer-events-none inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition duration-150 ease-in-out ${
                        showBidAskLines ? 'translate-x-3' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Presets / Quick Actions */}
              <div className="mt-3 pt-2 border-t border-[#F4EFFB] dark:border-[#1F1F24] flex items-center justify-between text-[11px]">
                <button
                  type="button"
                  onClick={() => handleToggleAllGrid(false)}
                  className="text-[#897E9C] dark:text-[#71717A] hover:text-[#F43F5E] dark:hover:text-[#F43F5E] transition-colors cursor-pointer font-medium active:scale-95"
                >
                  Turn off all
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleAllGrid(true)}
                  className="text-[#7C3AED] hover:text-[#6D28D9] dark:hover:text-[#A78BFA] transition-colors cursor-pointer font-semibold active:scale-95"
                >
                  Turn on both
                </button>
              </div>
            </div>
          )}
        </div>

        <button
          onClick={() => {
            chartInstanceRef.current?.timeScale().fitContent();
          }}
          title="Reset Zoom"
          className="w-6.5 h-6.5 rounded-[3px] flex items-center justify-center text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] hover:bg-[#FAF7FD] dark:hover:bg-[#141418] transition-colors cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => handleOpenSettings('candles')}
          title="Canvas & Candle Color Settings (or Right-Click Chart)"
          className="w-6.5 h-6.5 rounded-[3px] flex items-center justify-center text-[#897E9C] dark:text-[#71717A] hover:text-[#7C3AED] dark:hover:text-[#A78BFA] hover:bg-[#FAF7FD] dark:hover:bg-[#141418] transition-colors cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Chart Area */}
      <div
        ref={chartAreaRef}
        onContextMenu={handleChartContextMenu}
        className="flex-1 relative flex flex-col h-full overflow-hidden bg-white dark:bg-[#000000]"
      >
        {/* Subtle TradingView-style Symbol & Timeframe Watermark */}
        {appearance.showWatermark && (
          <div className="pointer-events-none absolute inset-0 z-[1] flex flex-col items-center justify-center select-none opacity-[0.06] dark:opacity-[0.06]">
            <span
              className="text-3xl sm:text-5xl font-bold tracking-tight"
              style={{ color: resolveCanvasColors(appearance, isDark).textColor }}
            >
              {pair.symbol}
            </span>
            <span
              className="text-sm sm:text-lg font-semibold tracking-widest uppercase mt-1"
              style={{ color: resolveCanvasColors(appearance, isDark).textColor }}
            >
              {timeframe}
            </span>
          </div>
        )}

        {/* Top Controls Strip */}
        {showOHLCStrip ? (
          <div className="absolute top-1.5 left-1.5 sm:left-2 z-10 flex items-center space-x-1.5 max-w-[calc(100%-80px)] sm:max-w-none">
            <div className="h-6 bg-white/95 dark:bg-[#0A0A0C]/90 border border-[#E8DEF4]/80 dark:border-[#1F1F24] shadow-xs rounded-[4px] px-2 backdrop-blur-md flex items-center space-x-1.5 sm:space-x-2 text-[11px] text-[#1A1325] dark:text-[#EDEDED] truncate">
              <span className="font-bold text-[#1A1325] dark:text-[#EDEDED] shrink-0">{pair.symbol}</span>

              {activeCandle && (
                <div className="hidden sm:flex items-center space-x-1.5 text-[10px] tabular-figures">
                  <span className="text-[#897E9C] dark:text-[#71717A]">O</span>
                  <span>{ForexMath.formatPrice(activeCandle.open, pair.decimals)}</span>
                  <span className="text-[#897E9C] dark:text-[#71717A]">H</span>
                  <span style={{ color: appearance.upColor }}>
                    {ForexMath.formatPrice(activeCandle.high, pair.decimals)}
                  </span>
                  <span className="text-[#897E9C] dark:text-[#71717A]">L</span>
                  <span style={{ color: appearance.downColor }}>
                    {ForexMath.formatPrice(activeCandle.low, pair.decimals)}
                  </span>
                  <span className="text-[#897E9C] dark:text-[#71717A]">C</span>
                  <span
                    className="font-semibold"
                    style={{
                      color: activeCandle.close >= activeCandle.open ? appearance.upColor : appearance.downColor,
                    }}
                  >
                    {ForexMath.formatPrice(activeCandle.close, pair.decimals)}
                  </span>
                  <span
                    className="text-[9px] font-semibold"
                    style={{
                      color: priceChange >= 0 ? appearance.upColor : appearance.downColor,
                    }}
                  >
                    {priceChange >= 0 ? '+' : ''}
                    {priceChangePips}p ({priceChangePercent}%)
                  </span>
                </div>
              )}

              {/* Hide Button */}
              <button
                onClick={() => setShowOHLCStrip(false)}
                title="Hide Info Bar"
                className="text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] w-4 h-4 p-0 flex items-center justify-center rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] transition-colors cursor-pointer ml-1 shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            {/* Mobile Grid Lines Quick Toggle */}
            <button
              onClick={() => handleToggleAllGrid()}
              title={
                isAnyLineActive
                  ? 'Grid & Guides: Active (Tap to hide all)'
                  : 'Grid & Guides: Hidden (Tap to show)'
              }
              className={`sm:hidden h-6 border border-[#E8DEF4]/80 dark:border-[#1F1F24] shadow-xs px-2 rounded-[4px] flex items-center space-x-1 cursor-pointer transition-colors ${
                isAnyLineActive
                  ? 'bg-[#F3EEF9] dark:bg-[#141418] text-[#7C3AED]'
                  : 'bg-white/95 dark:bg-[#000000]/90 text-[#897E9C] dark:text-[#71717A]'
              }`}
            >
              {isAnyLineActive ? (
                <Grid3X3 className="w-3 h-3 text-[#7C3AED]" />
              ) : (
                <Grid3X3Off className="w-3 h-3 text-[#897E9C] dark:text-[#71717A]" />
              )}
              <span className="text-[10px] font-medium">Grid</span>
            </button>
          </div>
        ) : (
          /* Reopen Info Bar Button */
          <div className="absolute top-1.5 left-1.5 sm:left-2 z-10 flex items-center space-x-1.5">
            <button
              onClick={() => setShowOHLCStrip(true)}
              title="Show OHLC Bar"
              className="h-6 bg-white/95 dark:bg-[#0A0A0C]/90 border border-[#E8DEF4]/80 dark:border-[#1F1F24] shadow-xs hover:bg-[#F3EEF9] dark:hover:bg-[#141418] text-[#1A1325] dark:text-[#EDEDED] text-[11px] font-medium px-2 rounded-[4px] flex items-center space-x-1.5 cursor-pointer transition-colors active:scale-95"
            >
              <span>{pair.symbol}</span>
              <Eye className="w-3 h-3 text-[#7C3AED]" />
            </button>

            {/* Mobile Grid Lines Quick Toggle */}
            <button
              onClick={() => handleToggleAllGrid()}
              title={
                isAnyLineActive
                  ? 'Grid & Guides: Active (Tap to hide all)'
                  : 'Grid & Guides: Hidden (Tap to show)'
              }
              className={`sm:hidden h-6 border border-[#E8DEF4]/80 dark:border-[#1F1F24] shadow-xs px-2 rounded-[4px] flex items-center space-x-1 cursor-pointer transition-colors ${
                isAnyLineActive
                  ? 'bg-[#F3EEF9] dark:bg-[#141418] text-[#7C3AED]'
                  : 'bg-white/95 dark:bg-[#000000]/90 text-[#897E9C] dark:text-[#71717A]'
              }`}
            >
              {isAnyLineActive ? (
                <Grid3X3 className="w-3 h-3 text-[#7C3AED]" />
              ) : (
                <Grid3X3Off className="w-3 h-3 text-[#897E9C] dark:text-[#71717A]" />
              )}
              <span className="text-[10px] font-medium">Grid</span>
            </button>
          </div>
        )}

        {/* Bar & News Details Popup */}
        {clickedBar && (
          <div
            className="absolute z-30 bg-white dark:bg-[#0A0A0C] border border-[#E8DEF4] dark:border-[#1F1F24] shadow-xl rounded-[6px] p-3 text-xs text-[#1A1325] dark:text-[#EDEDED] w-72 max-w-[calc(100vw-24px)] select-none animate-in fade-in zoom-in-95 duration-100"
            style={{
              left: Math.max(8, Math.min(clickedBar.x, (chartContainerRef.current?.clientWidth || 320) - 296)),
              top: Math.max(8, clickedBar.y),
            }}
          >
            <div className="flex items-center justify-between border-b border-[#F4EFFB] dark:border-[#1F1F24] pb-1.5 mb-2">
              <div className="flex items-center space-x-1.5 font-semibold text-[#1A1325] dark:text-[#EDEDED]">
                <Clock className="w-3.5 h-3.5 text-[#7C3AED]" />
                <span>Bar Interval ({clickedBar.duration})</span>
              </div>
              <button
                onClick={() => setClickedBar(null)}
                className="text-[#897E9C] dark:text-[#71717A] hover:text-[#1A1325] dark:hover:text-[#EDEDED] p-0.5 rounded hover:bg-[#F3EEF9] dark:hover:bg-[#141418] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1.5 text-[11px]">
              <div>
                <span className="text-[#897E9C] dark:text-[#71717A] block text-[10px]">Start Time (Pakistani Time PKT)</span>
                <span className="font-semibold text-[#1A1325] dark:text-[#EDEDED]">{clickedBar.startTime}</span>
              </div>
              <div>
                <span className="text-[#897E9C] dark:text-[#71717A] block text-[10px]">End Time (Pakistani Time PKT)</span>
                <span className="font-semibold text-[#1A1325] dark:text-[#EDEDED]">{clickedBar.endTime}</span>
              </div>
              <div className="border-t border-[#F4EFFB] dark:border-[#1F1F24] pt-1.5 flex justify-between text-[#5B526D] dark:text-[#A1A1AA]">
                <span>
                  Range: <strong className="text-[#1A1325] dark:text-[#EDEDED]">{clickedBar.rangePips} pips</strong>
                </span>
                <span>
                  Close: <strong className="text-[#1A1325] dark:text-[#EDEDED]">{ForexMath.formatPrice(clickedBar.close, pair.decimals)}</strong>
                </span>
              </div>

              {/* News Events at this exact candle */}
              {clickedBar.newsAtBar && clickedBar.newsAtBar.length > 0 && (
                <div className="mt-2 pt-2 border-t border-[#F4EFFB] dark:border-[#1F1F24] space-y-1.5">
                  <span className="text-[10px] font-bold text-[#7C3AED] uppercase tracking-wider flex items-center space-x-1">
                    <Newspaper className="w-3 h-3" />
                    <span>Forex Factory Release</span>
                  </span>

                  {clickedBar.newsAtBar.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-1.5 bg-[#FAF7FD] dark:bg-[#141418] rounded-[4px] border border-[#E8DEF4] dark:border-[#1F1F24] space-y-1 text-[10px]"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-1">
                          <span
                            className="px-1 py-0.2 rounded font-bold text-[9px] text-white"
                            style={{ backgroundColor: ForexFactoryNewsService.getImpactColor(ev.impact) }}
                          >
                            {ForexFactoryNewsService.getImpactBadge(ev.impact)}
                          </span>
                          <span className="font-bold text-[#1A1325] dark:text-[#EDEDED]">{ev.country}</span>
                        </div>
                        <span className="text-[#897E9C] dark:text-[#71717A]">
                          {ForexMath.formatPakistaniTime(ev.timestamp, false)}
                        </span>
                      </div>
                      <div className="font-semibold text-[#1A1325] dark:text-[#EDEDED]">{ev.title}</div>
                      {(ev.actual || ev.forecast || ev.previous) && (
                        <div className="flex justify-between text-[#5B526D] dark:text-[#A1A1AA] pt-0.5">
                          <span>Act: {ev.actual || '—'}</span>
                          <span>Frcst: {ev.forecast || '—'}</span>
                          <span>Prev: {ev.previous || '—'}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Lightweight Charts Canvas Root */}
        <div ref={chartContainerRef} className="w-full flex-1 relative" />

        {/* DRAGGABLE SL / TP INTERACTIVE OVERLAY */}
        <div
          className="absolute inset-0 pointer-events-none overflow-hidden z-20"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
        >
          {/* 1. Drag & Drop for Active Open Positions */}
          {activePositionsWithCoords.map(
            ({ pos, yEntry, ySL, yTP, slPips, slDollar, tpPips, tpDollar }) => {
              const pipVal = ForexMath.getPipValuePerStandardLot(pair, pos.entryPrice) * pos.lotSize;

              return (
                <React.Fragment key={pos.id}>
                  {/* Entry Line Tag */}
                  {yEntry !== null && yEntry >= 0 && (
                    <div
                      className="absolute right-12 flex items-center space-x-1 pointer-events-auto"
                      style={{ top: `${yEntry - 12}px` }}
                    >
                      <div className="bg-[#7C3AED] text-white text-[10px] font-bold px-2 py-0.5 rounded-[4px] shadow-sm flex items-center space-x-1">
                        <span>
                          {pos.type} {pos.lotSize}L
                        </span>
                        <span>@{ForexMath.formatPrice(pos.entryPrice, pair.decimals)}</span>
                      </div>

                      {/* If no SL set: Allow adding SL via drag */}
                      {!pos.stopLoss && (
                        <button
                          onPointerDown={(e) => {
                            const defaultSl =
                              pos.type === 'BUY'
                                ? pos.entryPrice - 20 * pair.pipSize
                                : pos.entryPrice + 20 * pair.pipSize;
                            handleStartDrag(e, 'POS_SL', pos.id, defaultSl, 20, 20 * pipVal);
                          }}
                          className="bg-[#F43F5E]/10 border border-[#F43F5E]/40 hover:bg-[#F43F5E] hover:text-white text-[#F43F5E] text-[10px] font-bold px-1.5 py-0.5 rounded-[4px] transition-colors cursor-ns-resize flex items-center space-x-0.5"
                          title="Drag to add Stop Loss"
                        >
                          <Plus className="w-2.5 h-2.5" />
                          <span>SL</span>
                        </button>
                      )}

                      {/* If no TP set: Allow adding TP via drag */}
                      {!pos.takeProfit && (
                        <button
                          onPointerDown={(e) => {
                            const defaultTp =
                              pos.type === 'BUY'
                                ? pos.entryPrice + 40 * pair.pipSize
                                : pos.entryPrice - 40 * pair.pipSize;
                            handleStartDrag(e, 'POS_TP', pos.id, defaultTp, 40, 40 * pipVal);
                          }}
                          className="bg-[#10B981]/10 border border-[#10B981]/40 hover:bg-[#10B981] hover:text-white text-[#059669] text-[10px] font-bold px-1.5 py-0.5 rounded-[4px] transition-colors cursor-ns-resize flex items-center space-x-0.5"
                          title="Drag to add Take Profit"
                        >
                          <Plus className="w-2.5 h-2.5" />
                          <span>TP</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* STOP LOSS DRAGGABLE LINE & BADGE (Follows Drag Live) */}
                  {pos.stopLoss && ySL !== null && ySL >= 0 && (
                    <div
                      className="absolute left-0 right-0 flex items-center pointer-events-none"
                      style={{ top: `${ySL}px` }}
                    >
                      {/* Visual Line */}
                      <div className="w-full border-b border-dashed border-[#F43F5E]" />

                      {/* Draggable Handle Badge */}
                      <div
                        onPointerDown={(e) =>
                          handleStartDrag(
                            e,
                            'POS_SL',
                            pos.id,
                            pos.stopLoss,
                            slPips,
                            slDollar
                          )
                        }
                        className="absolute right-12 -translate-y-1/2 pointer-events-auto bg-[#F43F5E] hover:bg-[#E11D48] text-white text-[10px] font-bold px-2.5 py-1 rounded-[4px] shadow-lg flex items-center space-x-1.5 cursor-ns-resize active:scale-95 transition-transform"
                        title="Click & Drag to adjust Stop Loss"
                      >
                        <GripVertical className="w-3 h-3 opacity-80" />
                        <span>SL {ForexMath.formatPrice(pos.stopLoss, pair.decimals)}</span>
                        <span className="bg-black/30 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tight">
                          Loss: -${slDollar.toFixed(2)} (-{slPips.toFixed(1)}p)
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdatePositionSLTP?.(pos.id, undefined, pos.takeProfit);
                          }}
                          title="Remove Stop Loss"
                          className="hover:text-black/60 ml-0.5 cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* TAKE PROFIT DRAGGABLE LINE & BADGE (Follows Drag Live) */}
                  {pos.takeProfit && yTP !== null && yTP >= 0 && (
                    <div
                      className="absolute left-0 right-0 flex items-center pointer-events-none"
                      style={{ top: `${yTP}px` }}
                    >
                      {/* Visual Line */}
                      <div className="w-full border-b border-dashed border-[#10B981]" />

                      {/* Draggable Handle Badge */}
                      <div
                        onPointerDown={(e) =>
                          handleStartDrag(
                            e,
                            'POS_TP',
                            pos.id,
                            pos.takeProfit,
                            tpPips,
                            tpDollar
                          )
                        }
                        className="absolute right-12 -translate-y-1/2 pointer-events-auto bg-[#10B981] hover:bg-[#059669] text-white text-[10px] font-bold px-2.5 py-1 rounded-[4px] shadow-lg flex items-center space-x-1.5 cursor-ns-resize active:scale-95 transition-transform"
                        title="Click & Drag to adjust Take Profit"
                      >
                        <GripVertical className="w-3 h-3 opacity-80" />
                        <span>TP {ForexMath.formatPrice(pos.takeProfit, pair.decimals)}</span>
                        <span className="bg-black/30 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tight">
                          Profit: +${tpDollar.toFixed(2)} (+{tpPips.toFixed(1)}p)
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdatePositionSLTP?.(pos.id, pos.stopLoss, undefined);
                          }}
                          title="Remove Take Profit"
                          className="hover:text-black/60 ml-0.5 cursor-pointer"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </React.Fragment>
              );
            }
          )}

          {/* 2. Drag & Drop for Order Setup (Only when actively setting up an order) */}
          {orderSetupCoords && orderSetup?.isOpen && (
            <>
              {/* Setup Entry Preview Line */}
              {orderSetupCoords.yEntry !== null && orderSetupCoords.yEntry >= 0 && (
                <div
                  className="absolute left-0 right-0 flex items-center pointer-events-none"
                  style={{ top: `${orderSetupCoords.yEntry}px` }}
                >
                  <div className="w-full border-b border-dotted border-[#7C3AED]/70" />
                  <div className="absolute right-12 -translate-y-1/2 bg-[#7C3AED]/20 border border-[#7C3AED] text-[#7C3AED] text-[10px] font-bold px-2 py-0.5 rounded-[4px] shadow-xs">
                    Order Setup: {orderSetupCoords.type} {orderSetupCoords.lotSize}L @{' '}
                    {ForexMath.formatPrice(orderSetupCoords.entryPrice, pair.decimals)}
                  </div>
                </div>
              )}

              {/* Setup SL Preview Line & Draggable Badge */}
              {orderSetupCoords.ySL !== null && orderSetupCoords.ySL >= 0 && (
                <div
                  className="absolute left-0 right-0 flex items-center pointer-events-none"
                  style={{ top: `${orderSetupCoords.ySL}px` }}
                >
                  <div className="w-full border-b border-dashed border-[#F43F5E]" />
                  <div
                    onPointerDown={(e) =>
                      handleStartDrag(
                        e,
                        'SETUP_SL',
                        undefined,
                        orderSetupCoords.slPrice,
                        orderSetupCoords.slPips,
                        orderSetupCoords.slDollar
                      )
                    }
                    className="absolute right-12 -translate-y-1/2 pointer-events-auto bg-[#F43F5E] hover:bg-[#E11D48] text-white text-[10px] font-bold px-2.5 py-1 rounded-[4px] shadow-lg flex items-center space-x-1.5 cursor-ns-resize active:scale-95 transition-transform"
                    title="Drag to adjust Setup SL"
                  >
                    <GripVertical className="w-3 h-3 opacity-80" />
                    <span>Setup SL {ForexMath.formatPrice(orderSetupCoords.slPrice, pair.decimals)}</span>
                    <span className="bg-black/30 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tight">
                      Loss: -${orderSetupCoords.slDollar.toFixed(2)} (-{orderSetupCoords.slPips.toFixed(1)}p)
                    </span>
                  </div>
                </div>
              )}

              {/* Setup TP Preview Line & Draggable Badge */}
              {orderSetupCoords.yTP !== null && orderSetupCoords.yTP >= 0 && (
                <div
                  className="absolute left-0 right-0 flex items-center pointer-events-none"
                  style={{ top: `${orderSetupCoords.yTP}px` }}
                >
                  <div className="w-full border-b border-dashed border-[#10B981]" />
                  <div
                    onPointerDown={(e) =>
                      handleStartDrag(
                        e,
                        'SETUP_TP',
                        undefined,
                        orderSetupCoords.tpPrice,
                        orderSetupCoords.tpPips,
                        orderSetupCoords.tpDollar
                      )
                    }
                    className="absolute right-12 -translate-y-1/2 pointer-events-auto bg-[#10B981] hover:bg-[#059669] text-white text-[10px] font-bold px-2.5 py-1 rounded-[4px] shadow-lg flex items-center space-x-1.5 cursor-ns-resize active:scale-95 transition-transform"
                    title="Drag to adjust Setup TP"
                  >
                    <GripVertical className="w-3 h-3 opacity-80" />
                    <span>Setup TP {ForexMath.formatPrice(orderSetupCoords.tpPrice, pair.decimals)}</span>
                    <span className="bg-black/30 px-1.5 py-0.5 rounded text-[10px] font-black tracking-tight">
                      Profit: +${orderSetupCoords.tpDollar.toFixed(2)} (+{orderSetupCoords.tpPips.toFixed(1)}p)
                    </span>
                  </div>
                </div>
              )}
            </>
          )}

          {/* 3. MID-MARKET LIVE CANDLE & LIVE PNL */}
          {openPositions.length > 0 && currentCandle && yMidMarket !== null && yMidMarket >= 0 && (
            <>
              {/* Mid-Market Price Level Line */}
              <div
                className="absolute left-0 right-0 flex items-center pointer-events-none z-10"
                style={{ top: `${yMidMarket}px` }}
              >
                <div
                  className={`w-full border-b ${
                    isOverallProfit ? 'border-[#10B981]/50 border-dashed' : 'border-[#F43F5E]/50 border-dashed'
                  }`}
                />
                <div
                  className={`absolute right-12 -translate-y-1/2 flex items-center space-x-1.5 px-2 py-0.5 rounded-[4px] text-[10px] font-bold shadow-sm ${
                    isOverallProfit
                      ? 'bg-[#10B981]/20 border border-[#10B981] text-[#10B981]'
                      : 'bg-[#F43F5E]/20 border border-[#F43F5E] text-[#F43F5E]'
                  }`}
                >
                  <span>Mid {ForexMath.formatPrice(currentCandle.close, pair.decimals)}</span>
                  <span className="font-extrabold">
                    {isOverallProfit ? '+' : ''}${totalUnrealizedPnL.toFixed(2)} ({isOverallProfit ? '+' : ''}
                    {totalPips.toFixed(1)}p)
                  </span>
                </div>
              </div>

              {/* Floating Live Profit/Loss Badge Attached Directly to the Live Candle */}
              {xLiveCandle !== null && xLiveCandle >= 0 && (
                <div
                  className={`absolute -translate-y-1/2 z-25 pointer-events-none flex items-center space-x-1.5 px-2 py-1 rounded-[4px] font-bold text-[11px] shadow-xl border backdrop-blur-md transition-all ${
                    isOverallProfit
                      ? 'bg-[#10B981] border-[#059669] text-white'
                      : 'bg-[#F43F5E] border-[#E11D48] text-white'
                  }`}
                  style={{
                    left: `${Math.min(
                      Math.max(12, xLiveCandle + 12),
                      (chartContainerRef.current?.clientWidth || 400) - 150
                    )}px`,
                    top: `${yMidMarket}px`,
                  }}
                >
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse shrink-0" />
                  <span>{isOverallProfit ? 'Profit' : 'Loss'}:</span>
                  <span className="font-black">
                    {isOverallProfit ? '+' : ''}${totalUnrealizedPnL.toFixed(2)}
                  </span>
                  <span className="text-[10px] opacity-90">
                    ({isOverallProfit ? '+' : ''}{totalPips.toFixed(1)}p)
                  </span>
                </div>
              )}
            </>
          )}

          {/* ACTIVE DRAGGING LIVE FLOATING TOOLTIP */}
          {dragState && (
            <div
              className={`absolute left-1/2 -translate-x-1/2 z-40 text-white text-xs font-semibold px-3 py-1.5 rounded-[6px] shadow-2xl flex items-center space-x-2 pointer-events-none border animate-in fade-in zoom-in-95 duration-75 ${
                dragState.type.includes('SL')
                  ? 'bg-[#180A0E] border-[#F43F5E]'
                  : 'bg-[#0A1812] border-[#10B981]'
              }`}
              style={{
                top: `${dragState.tooltipY}px`,
              }}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  dragState.type.includes('SL') ? 'bg-[#F43F5E]' : 'bg-[#10B981]'
                }`}
              />
              <span>
                {dragState.type.includes('SL') ? 'Stop Loss' : 'Take Profit'}:{' '}
                {ForexMath.formatPrice(dragState.currentPrice, pair.decimals)}
              </span>
              <span
                className={`font-black ${
                  dragState.type.includes('SL') ? 'text-[#F43F5E]' : 'text-[#10B981]'
                }`}
              >
                {dragState.type.includes('SL')
                  ? `Loss: -$${dragState.dollarVal.toFixed(2)} (-${dragState.pips.toFixed(1)}p)`
                  : `Profit: +$${dragState.dollarVal.toFixed(2)} (+${dragState.pips.toFixed(1)}p)`}
              </span>
            </div>
          )}
        </div>

        {/* Right-Click Context Menu on Chart Panel */}
        <ChartContextMenu
          menuState={contextMenu}
          pair={pair}
          timeframe={timeframe}
          isDark={isDark}
          settings={appearance}
          showGrid={showVertGrid || showHorzGrid}
          showCrosshairLines={showCrosshairLines}
          showBidAskLines={showBidAskLines}
          showEMA={showEMA}
          showOHLCStrip={showOHLCStrip}
          onClose={() => setContextMenu(null)}
          onOpenSettings={handleOpenSettings}
          onUpdateSettings={handleUpdateAppearance}
          onResetDefaults={handleResetAppearanceDefaults}
          onResetZoom={() => chartInstanceRef.current?.timeScale().fitContent()}
          onToggleGrid={handleToggleGridOnly}
          onToggleCrosshairLines={handleToggleCrosshairLines}
          onToggleBidAskLines={handleToggleBidAskLines}
          onToggleEMA={() => setShowEMA((prev) => !prev)}
          onToggleOHLCStrip={() => setShowOHLCStrip((prev) => !prev)}
          onRemoveAllOverlays={handleRemoveAllOverlays}
        />
      </div>

      {/* TradingView-style Chart Settings Modal */}
      {isSettingsOpen && (
        <ChartSettingsModal
          key={settingsTab}
          isOpen={isSettingsOpen}
          initialTab={settingsTab}
          onClose={() => setIsSettingsOpen(false)}
          pair={pair}
          timeframe={timeframe}
          isDark={isDark}
          settings={appearance}
          onUpdateSettings={handleUpdateAppearance}
          onResetDefaults={handleResetAppearanceDefaults}
          showVertGrid={showVertGrid}
          showHorzGrid={showHorzGrid}
          showCrosshairLines={showCrosshairLines}
          showIndicatorPriceLines={showIndicatorPriceLines}
          showBidAskLines={showBidAskLines}
          showEMA={showEMA}
          showOHLCStrip={showOHLCStrip}
          onToggleVertGrid={handleToggleVertGrid}
          onToggleHorzGrid={handleToggleHorzGrid}
          onToggleCrosshairLines={handleToggleCrosshairLines}
          onToggleIndicatorPriceLines={handleToggleIndicatorPriceLines}
          onToggleBidAskLines={handleToggleBidAskLines}
          onToggleEMA={() => setShowEMA((prev) => !prev)}
          onToggleOHLCStrip={() => setShowOHLCStrip((prev) => !prev)}
          onRemoveAllOverlays={handleRemoveAllOverlays}
        />
      )}
    </div>
  );
};
