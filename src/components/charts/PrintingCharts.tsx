import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { formatRupiah, formatDate } from '../../utils/formatters';
import { BENTO_EASE } from '../ui/MotionPrimitives';

/* ---------- Helpers ---------- */

function formatShortRupiah(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`;
  if (abs >= 1_000) return `${Math.round(value / 1_000)}rb`;
  return String(Math.round(value));
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const midX = (p0.x + p1.x) / 2;
    path += ` C ${midX.toFixed(2)} ${p0.y.toFixed(2)}, ${midX.toFixed(2)} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return path;
}

function buildAreaPath(points: Array<{ x: number; y: number }>, baselineY: number): string {
  if (points.length === 0) return '';
  const line = buildSmoothPath(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
}

/* ============================================================================
   1. INTERACTIVE CASHFLOW SPLINE AREA CHART
   ============================================================================ */

export interface CashflowPoint {
  date: string;
  day: string;
  sales: number;
  cashIn: number;
  expense: number;
}

interface CashflowSplineChartProps {
  data: CashflowPoint[];
  title?: string;
  subtitle?: string;
}

type SeriesKey = 'sales' | 'cashIn' | 'expense';

const SERIES_META: Array<{
  key: SeriesKey;
  label: string;
  stroke: string;
  dotBg: string;
  pillText: string;
  gradientId: string;
}> = [
  {
    key: 'sales',
    label: 'Omzet',
    stroke: '#5B4DF4',
    dotBg: 'bg-[#5B4DF4]',
    pillText: 'text-[#5B4DF4]',
    gradientId: 'gradSalesSpline',
  },
  {
    key: 'cashIn',
    label: 'Kas Masuk',
    stroke: '#10B981',
    dotBg: 'bg-emerald-500',
    pillText: 'text-emerald-700',
    gradientId: 'gradCashInSpline',
  },
  {
    key: 'expense',
    label: 'Pengeluaran',
    stroke: '#F43F5E',
    dotBg: 'bg-rose-500',
    pillText: 'text-rose-600',
    gradientId: 'gradExpenseSpline',
  },
];

export const CashflowSplineChart: React.FC<CashflowSplineChartProps> = ({
  data,
  title = 'Tren Omzet & Arus Kas',
  subtitle = 'Arahkan kursor pada grafik untuk rincian harian',
}) => {
  const [visibleSeries, setVisibleSeries] = useState<Record<SeriesKey, boolean>>({
    sales: true,
    cashIn: true,
    expense: true,
  });
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const safeData = data && data.length > 0 ? data : [];

  const toggleSeries = (key: SeriesKey) => {
    setVisibleSeries((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.sales && !next.cashIn && !next.expense) return prev;
      return next;
    });
  };

  // SVG coordinate system
  const width = 680;
  const height = 248;
  const padLeft = 50;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const baselineY = padTop + plotH;

  const maxVal = useMemo(() => {
    let m = 0;
    safeData.forEach((d) => {
      if (visibleSeries.sales) m = Math.max(m, d.sales || 0);
      if (visibleSeries.cashIn) m = Math.max(m, d.cashIn || 0);
      if (visibleSeries.expense) m = Math.max(m, d.expense || 0);
    });
    return m > 0 ? m * 1.15 : 100_000;
  }, [safeData, visibleSeries]);

  const coordsBySeries = useMemo(() => {
    const count = safeData.length;
    const xAt = (idx: number) =>
      count <= 1 ? padLeft + plotW / 2 : padLeft + (idx / (count - 1)) * plotW;
    const yAt = (val: number) => padTop + plotH - (Math.max(0, val) / maxVal) * plotH;

    return {
      sales: safeData.map((d, i) => ({ x: xAt(i), y: yAt(d.sales || 0) })),
      cashIn: safeData.map((d, i) => ({ x: xAt(i), y: yAt(d.cashIn || 0) })),
      expense: safeData.map((d, i) => ({ x: xAt(i), y: yAt(d.expense || 0) })),
    };
  }, [safeData, maxVal, plotW, plotH]);

  const totals = useMemo(() => {
    return safeData.reduce(
      (acc, d) => {
        acc.sales += d.sales || 0;
        acc.cashIn += d.cashIn || 0;
        acc.expense += d.expense || 0;
        return acc;
      },
      { sales: 0, cashIn: 0, expense: 0 }
    );
  }, [safeData]);

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const activeHoverIdx = hoverIdx !== null && hoverIdx < safeData.length ? hoverIdx : null;
  const hoveredPoint = activeHoverIdx !== null ? safeData[activeHoverIdx] : null;
  const hoveredX =
    activeHoverIdx !== null
      ? safeData.length <= 1
        ? padLeft + plotW / 2
        : padLeft + (activeHoverIdx / (safeData.length - 1)) * plotW
      : 0;

  return (
    <div className="flex flex-col h-full justify-between">
      {/* Header & Interactive Floating Pill Toggles */}
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>

        <div className="bg-[#F4F5F9] p-1 rounded-full inline-flex flex-wrap items-center gap-1 border border-slate-200/70">
          {SERIES_META.map((s) => {
            const active = visibleSeries[s.key];
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => toggleSeries(s.key)}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? `bg-white ${s.pillText} shadow-xs`
                    : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${active ? s.dotBg : 'bg-slate-300'}`} />
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2.5 mb-3">
        <div className="bg-[#F8F9FC] border border-slate-100 rounded-2xl px-3.5 py-2">
          <div className="text-[10px] font-semibold text-slate-500">Total Omzet</div>
          <div className="font-mono-numbers text-xs sm:text-sm font-extrabold text-[#5B4DF4] truncate mt-0.5">
            {formatRupiah(totals.sales)}
          </div>
        </div>
        <div className="bg-[#F8F9FC] border border-slate-100 rounded-2xl px-3.5 py-2">
          <div className="text-[10px] font-semibold text-slate-500">Kas Masuk</div>
          <div className="font-mono-numbers text-xs sm:text-sm font-extrabold text-emerald-600 truncate mt-0.5">
            {formatRupiah(totals.cashIn)}
          </div>
        </div>
        <div className="bg-[#F8F9FC] border border-slate-100 rounded-2xl px-3.5 py-2">
          <div className="text-[10px] font-semibold text-slate-500">Pengeluaran</div>
          <div className="font-mono-numbers text-xs sm:text-sm font-extrabold text-rose-600 truncate mt-0.5">
            {formatRupiah(totals.expense)}
          </div>
        </div>
      </div>

      {/* Interactive SVG Area/Line Plot */}
      {safeData.length === 0 ? (
        <div className="h-56 flex items-center justify-center text-xs text-slate-400 bg-[#F8F9FC] rounded-2xl border border-slate-100">
          Belum ada data grafik untuk periode ini.
        </div>
      ) : (
        <div className="relative w-full select-none">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-56 sm:h-60 overflow-visible"
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id="gradSalesSpline" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5B4DF4" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#5B4DF4" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="gradCashInSpline" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.2" />
                <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="gradExpenseSpline" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid Lines + Y Labels */}
            {yTicks.map((t, i) => {
              const y = padTop + plotH - t * plotH;
              const tickVal = maxVal * t;
              return (
                <g key={i}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke={i === 0 ? '#E2E8F0' : '#F1F5F9'}
                    strokeDasharray={i === 0 ? undefined : '4 4'}
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono-numbers"
                  >
                    {formatShortRupiah(tickVal)}
                  </text>
                </g>
              );
            })}

            {/* Area Fills + Smooth Lines */}
            {SERIES_META.map((s) => {
              if (!visibleSeries[s.key]) return null;
              const pts = coordsBySeries[s.key];
              const linePath = buildSmoothPath(pts);
              const areaPath = buildAreaPath(pts, baselineY);
              return (
                <g key={s.key}>
                  <motion.path
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.45, ease: BENTO_EASE }}
                    d={areaPath}
                    fill={`url(#${s.gradientId})`}
                  />
                  <motion.path
                    initial={{ pathLength: 0, opacity: 0.4 }}
                    animate={{ pathLength: 1, opacity: 1 }}
                    transition={{ duration: 0.75, ease: BENTO_EASE }}
                    d={linePath}
                    fill="none"
                    stroke={s.stroke}
                    strokeWidth="2.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}

            {/* Vertical Hover Crosshair */}
            {activeHoverIdx !== null && (
              <line
                x1={hoveredX}
                y1={padTop}
                x2={hoveredX}
                y2={baselineY}
                stroke="#5B4DF4"
                strokeOpacity="0.35"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
            )}

            {/* Data Dots */}
            {SERIES_META.map((s) => {
              if (!visibleSeries[s.key]) return null;
              return coordsBySeries[s.key].map((pt, idx) => {
                const isHot = activeHoverIdx === idx;
                return (
                  <g key={`${s.key}-${idx}`}>
                    {isHot && (
                      <circle cx={pt.x} cy={pt.y} r="7.5" fill={s.stroke} fillOpacity="0.18" />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isHot ? 4.5 : 2.8}
                      fill="#FFFFFF"
                      stroke={s.stroke}
                      strokeWidth={isHot ? 2.5 : 2}
                    />
                  </g>
                );
              });
            })}

            {/* X-Axis Day Labels */}
            {safeData.map((d, idx) => {
              const x =
                safeData.length <= 1
                  ? padLeft + plotW / 2
                  : padLeft + (idx / (safeData.length - 1)) * plotW;
              const isHot = activeHoverIdx === idx;
              return (
                <text
                  key={d.date || idx}
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  className={`text-[10.5px] font-semibold transition-colors ${
                    isHot ? 'fill-[#5B4DF4]' : 'fill-slate-400'
                  }`}
                >
                  {d.day}
                </text>
              );
            })}

            {/* Invisible Wide Hover Columns for Smooth Scrubbing */}
            {safeData.map((d, idx) => {
              const colW = safeData.length > 1 ? plotW / (safeData.length - 1) : plotW;
              const centerX =
                safeData.length <= 1
                  ? padLeft + plotW / 2
                  : padLeft + (idx / (safeData.length - 1)) * plotW;
              return (
                <rect
                  key={`hit-${d.date || idx}`}
                  x={Math.max(padLeft - 10, centerX - colW / 2)}
                  y={padTop}
                  width={colW}
                  height={plotH + padBottom}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(idx)}
                  onFocus={() => setHoverIdx(idx)}
                />
              );
            })}
          </svg>

          {/* Interactive Floating Tooltip */}
          {hoveredPoint && activeHoverIdx !== null && (
            <motion.div
              initial={{ opacity: 0, y: 4, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.14 }}
              style={{
                left: `${Math.min(72, Math.max(8, (activeHoverIdx / Math.max(1, safeData.length - 1)) * 78))}%`,
              }}
              className="pointer-events-none absolute top-1 z-20 bg-[#11121A]/95 backdrop-blur-md text-white rounded-2xl px-3.5 py-2.5 shadow-xl border border-white/10 text-[11px] min-w-[178px]"
            >
              <div className="font-bold text-indigo-200 mb-1.5 flex items-center justify-between gap-2">
                <span>{hoveredPoint.day}</span>
                <span className="font-mono-numbers text-[10px] text-slate-300">
                  {formatDate(hoveredPoint.date)}
                </span>
              </div>
              <div className="space-y-1 font-mono-numbers">
                {visibleSeries.sales && (
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-300 flex items-center gap-1.5 font-sans">
                      <span className="w-2 h-2 rounded-full bg-[#5B4DF4]" /> Omzet
                    </span>
                    <span className="font-bold text-white">{formatRupiah(hoveredPoint.sales)}</span>
                  </div>
                )}
                {visibleSeries.cashIn && (
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-300 flex items-center gap-1.5 font-sans">
                      <span className="w-2 h-2 rounded-full bg-emerald-400" /> Kas Masuk
                    </span>
                    <span className="font-bold text-emerald-300">{formatRupiah(hoveredPoint.cashIn)}</span>
                  </div>
                )}
                {visibleSeries.expense && (
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-300 flex items-center gap-1.5 font-sans">
                      <span className="w-2 h-2 rounded-full bg-rose-400" /> Keluar
                    </span>
                    <span className="font-bold text-rose-300">{formatRupiah(hoveredPoint.expense)}</span>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   2. INTERACTIVE ANIMATED DONUT CHART
   ============================================================================ */

export interface DonutSegment {
  key: string;
  label: string;
  value: number;
  color: string;
  formattedValue?: string;
}

interface StatusDonutChartProps {
  title: string;
  subtitle?: string;
  segments: DonutSegment[];
  centerLabel: string;
  centerValue?: string;
  emptyText?: string;
}

export const StatusDonutChart: React.FC<StatusDonutChartProps> = ({
  title,
  subtitle,
  segments,
  centerLabel,
  centerValue,
  emptyText = 'Belum ada data.',
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const nonZero = segments.filter((s) => s.value > 0);
  const total = segments.reduce((sum, s) => sum + (s.value || 0), 0);

  const size = 160;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let cumulativePercent = 0;
  const arcs = nonZero.map((seg) => {
    const pct = total > 0 ? seg.value / total : 0;
    const dashLength = pct * circumference;
    const dashOffset = -cumulativePercent * circumference;
    cumulativePercent += pct;
    return { ...seg, pct, dashLength, dashOffset };
  });

  const activeSegment = segments.find((s) => s.key === hoveredKey) || null;

  return (
    <div className="flex flex-col h-full justify-between">
      <div className="mb-3">
        <h2 className="font-display text-base font-bold text-slate-900">{title}</h2>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      {total === 0 ? (
        <div className="flex-1 flex items-center justify-center py-8 text-xs text-slate-400 bg-[#F8F9FC] rounded-2xl border border-slate-100">
          {emptyText}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-4 my-auto">
          <div className="relative w-40 h-40 flex items-center justify-center">
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
              <circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke="#F1F5F9"
                strokeWidth={strokeWidth}
              />
              {arcs.map((arc, idx) => {
                const isHot = hoveredKey === arc.key;
                const dimmed = hoveredKey !== null && !isHot;
                return (
                  <motion.circle
                    key={arc.key}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={isHot ? strokeWidth + 4 : strokeWidth}
                    strokeDasharray={`${Math.max(0, arc.dashLength - (arcs.length > 1 ? 3 : 0))} ${circumference}`}
                    strokeDashoffset={arc.dashOffset}
                    strokeLinecap="round"
                    initial={{ opacity: 0, strokeDasharray: `0 ${circumference}` }}
                    animate={{
                      opacity: dimmed ? 0.35 : 1,
                      strokeDasharray: `${Math.max(0, arc.dashLength - (arcs.length > 1 ? 3 : 0))} ${circumference}`,
                    }}
                    transition={{ duration: 0.65, delay: idx * 0.06, ease: BENTO_EASE }}
                    onMouseEnter={() => setHoveredKey(arc.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    className="cursor-pointer transition-all"
                  />
                );
              })}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <span className="text-[10px] font-semibold text-slate-400 truncate max-w-[96px]">
                {activeSegment ? activeSegment.label : centerLabel}
              </span>
              <span className="font-display text-lg font-extrabold text-slate-900 tabular-nums leading-tight mt-0.5 truncate max-w-[100px]">
                {activeSegment
                  ? activeSegment.formattedValue || activeSegment.value
                  : centerValue ?? total}
              </span>
              {activeSegment && (
                <span className="text-[10px] font-mono-numbers font-bold text-[#5B4DF4]">
                  {Math.round((activeSegment.value / (total || 1)) * 100)}%
                </span>
              )}
            </div>
          </div>

          {/* Interactive Legend List */}
          <div className="w-full space-y-1.5 text-xs">
            {segments.map((seg) => {
              const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
              const isHot = hoveredKey === seg.key;
              return (
                <div
                  key={seg.key}
                  onMouseEnter={() => setHoveredKey(seg.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-full transition-colors cursor-pointer ${
                    isHot ? 'bg-[#EEF0FF]' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="font-semibold text-slate-700 truncate">{seg.label}</span>
                  </div>
                  <div className="font-mono-numbers font-bold text-slate-900 shrink-0">
                    {seg.formattedValue || seg.value}{' '}
                    <span className="text-[10px] font-normal text-slate-400">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   3. INTERACTIVE GRADIENT COLUMN BAR CHART
   ============================================================================ */

export interface CategoryBarItem {
  label: string;
  value: number;
  subLabel?: string;
}

interface CategoryBarChartProps {
  title: string;
  subtitle?: string;
  items: CategoryBarItem[];
  accent?: 'violet' | 'rose' | 'emerald';
  emptyText?: string;
}

export const CategoryBarChart: React.FC<CategoryBarChartProps> = ({
  title,
  subtitle,
  items,
  accent = 'violet',
  emptyText = 'Belum ada data transaksi.',
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const slice = items.slice(0, 6);
  const maxVal = Math.max(...slice.map((i) => i.value || 0), 1);

  const barColors =
    accent === 'rose'
      ? 'from-rose-500 to-amber-400'
      : accent === 'emerald'
      ? 'from-emerald-500 to-teal-400'
      : 'from-[#5B4DF4] to-indigo-400';

  return (
    <div className="flex flex-col h-full justify-between">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">{title}</h2>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {slice.length > 0 && (
          <span className="font-mono-numbers text-[11px] font-semibold text-[#5B4DF4] bg-[#EEF0FF] px-3 py-1 rounded-full shrink-0">
            Top {slice.length}
          </span>
        )}
      </div>

      {slice.length === 0 ? (
        <div className="h-52 flex items-center justify-center text-xs text-slate-400 bg-[#F8F9FC] rounded-2xl border border-slate-100">
          {emptyText}
        </div>
      ) : (
        <div className="relative pt-7">
          {/* Background horizontal guides */}
          <div className="relative h-44 flex items-end justify-around gap-2 sm:gap-3 px-2 border-b border-slate-200">
            <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-slate-100" />
            <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-slate-100" />

            {slice.map((item, idx) => {
              const ratio = Math.max(8, Math.round(((item.value || 0) / maxVal) * 100));
              const isHot = hoverIdx === idx;
              return (
                <div
                  key={`${item.label}-${idx}`}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="relative flex-1 max-w-[68px] h-full flex flex-col justify-end items-center group cursor-pointer"
                >
                  {/* Floating dark tooltip pill on hover */}
                  {isHot && (
                    <motion.div
                      initial={{ opacity: 0, y: 4, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.14 }}
                      className="pointer-events-none absolute -top-8 z-20 whitespace-nowrap bg-[#11121A] text-white text-[10.5px] font-mono-numbers font-bold px-2.5 py-1 rounded-full shadow-lg"
                    >
                      {formatRupiah(item.value)}
                    </motion.div>
                  )}

                  <motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ duration: 0.5, delay: idx * 0.06, ease: BENTO_EASE }}
                    style={{ height: `${ratio}%`, transformOrigin: 'bottom' }}
                    className={`w-full max-w-[38px] rounded-t-full rounded-b-md bg-gradient-to-t ${barColors} transition-all duration-150 ${
                      isHot ? 'brightness-110 shadow-md scale-x-105' : 'opacity-90'
                    }`}
                  />
                </div>
              );
            })}
          </div>

          {/* Labels Row */}
          <div className="flex justify-around gap-2 sm:gap-3 px-2 mt-2.5">
            {slice.map((item, idx) => {
              const isHot = hoverIdx === idx;
              return (
                <div
                  key={`lbl-${item.label}-${idx}`}
                  onMouseEnter={() => setHoverIdx(idx)}
                  onMouseLeave={() => setHoverIdx(null)}
                  className="flex-1 max-w-[78px] text-center cursor-pointer"
                >
                  <div
                    className={`text-[11px] font-semibold truncate transition-colors ${
                      isHot ? 'text-[#5B4DF4]' : 'text-slate-700'
                    }`}
                    title={item.label}
                  >
                    {item.label}
                  </div>
                  {item.subLabel && (
                    <div className="text-[10px] font-mono-numbers text-slate-400 truncate">
                      {item.subLabel}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
