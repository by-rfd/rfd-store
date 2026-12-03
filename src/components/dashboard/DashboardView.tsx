import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { DashboardStats, Invoice, StoreProfile } from '../../types';
import { api } from '../../services/api';
import { formatRupiah, getProductionStatusLabel, getPaymentStatusLabel } from '../../utils/formatters';
import {
  TrendingUp,
  DollarSign,
  Wallet,
  Plus,
  ArrowDownRight,
  Search,
  Printer,
  Receipt,
  Clock,
  Layers,
  Calendar,
  ChevronRight,
} from 'lucide-react';
import {
  BentoCard,
  AnimatedNumber,
  bentoContainerVariants,
  bentoItemVariants,
} from '../ui/MotionPrimitives';
import {
  CashflowSplineChart,
  StatusDonutChart,
  CategoryBarChart,
} from '../charts/PrintingCharts';

interface Props {
  stats: DashboardStats | null;
  profile: StoreProfile;
  onCreateInvoice: () => void;
  onOpenTracking: (code?: string) => void;
  onSelectInvoice: (inv: Invoice) => void;
  onPrintA5: (inv: Invoice) => void;
  onPrintThermal: (inv: Invoice) => void;
  onNavigate?: (menu: string) => void;
}

const AVATAR_TONES = [
  'bg-sky-100 text-sky-700',
  'bg-violet-100 text-violet-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-700',
  'bg-rose-100 text-rose-700',
];

function getInitials(name: string) {
  const parts = (name || 'PL').trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return (name || 'PL').slice(0, 2).toUpperCase();
}

export const DashboardView: React.FC<Props> = ({
  stats,
  profile,
  onCreateInvoice,
  onOpenTracking,
  onSelectInvoice,
  onPrintA5,
  onPrintThermal,
  onNavigate,
}) => {
  const [periodMode, setPeriodMode] = useState<'today' | 'week' | 'month' | 'custom'>('month');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filteredStats, setFilteredStats] = useState<DashboardStats | null>(null);
  const [loadingFilter, setLoadingFilter] = useState(false);
  const [tableTab, setTableTab] = useState<'recent' | 'unfinished'>('recent');
  const [tableSearch, setTableSearch] = useState('');

  useEffect(() => {
    setFilteredStats(null);
  }, [stats]);

  const activeStats = filteredStats || stats;

  const applyCustomFilter = async (fromVal: string, toVal: string) => {
    if (!fromVal && !toVal) {
      setFilteredStats(null);
      return;
    }
    setLoadingFilter(true);
    try {
      const data = await api.getDashboardStats({
        ...(fromVal ? { dateFrom: fromVal } : {}),
        ...(toVal ? { dateTo: toVal } : {}),
      });
      setFilteredStats(data);
    } catch (err) {
      console.error('Failed to filter dashboard:', err);
    } finally {
      setLoadingFilter(false);
    }
  };

  if (!activeStats) {
    return (
      <div className="bento-card rounded-2xl p-14 text-center text-slate-500">
        <div className="animate-spin w-8 h-8 border-2 border-[#5B4DF4] border-t-transparent rounded-full mx-auto mb-3" />
        <p className="text-xs font-medium">Memuat ringkasan operasional {profile.name}...</p>
      </div>
    );
  }

  const periodSales =
    periodMode === 'today'
      ? activeStats.todaySales
      : periodMode === 'week'
      ? activeStats.weekSales || 0
      : activeStats.monthSales;

  const periodCashIn =
    periodMode === 'today'
      ? activeStats.todayCashIn
      : periodMode === 'week'
      ? activeStats.weekCashIn ?? activeStats.todayCashIn
      : activeStats.monthCashIn;

  const periodLabel =
    periodMode === 'today'
      ? 'Hari Ini'
      : periodMode === 'week'
      ? 'Minggu Ini'
      : periodMode === 'custom'
      ? 'Periode Pilihan'
      : 'Bulan Ini';

  const collectionPercent =
    periodSales > 0 ? Math.min(100, Math.round((periodCashIn / periodSales) * 100)) : 100;
  const ringRadius = 19;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (collectionPercent / 100) * ringCircumference;

  const unfinishedInvoices = activeStats.unfinishedInvoices || [];
  const rawTableRows = tableTab === 'unfinished' ? unfinishedInvoices : activeStats.recentInvoices;
  const tableRows = rawTableRows.filter((inv: any) => {
    if (!tableSearch.trim()) return true;
    const q = tableSearch.toLowerCase();
    return (
      (inv.invoiceNumber || '').toLowerCase().includes(q) ||
      (inv.customerName || '').toLowerCase().includes(q) ||
      (inv.trackingCode || '').toLowerCase().includes(q)
    );
  });

  const orderSegments = [
    {
      key: 'pending',
      label: 'Antrean & Proses',
      value: activeStats.pendingProductionCount || 0,
      color: '#5B4DF4',
    },
    {
      key: 'ready',
      label: 'Siap Diambil',
      value: activeStats.readyPickupCount || 0,
      color: '#10B981',
    },
    {
      key: 'completed',
      label: 'Selesai',
      value: activeStats.completedCount || 0,
      color: '#0EA5E9',
    },
    ...(activeStats.canceledCount
      ? [
          {
            key: 'canceled',
            label: 'Dibatalkan',
            value: activeStats.canceledCount,
            color: '#F43F5E',
          },
        ]
      : []),
  ];

  const topProductBars = (activeStats.topProducts || []).map((tp: any) => ({
    label: tp.name,
    value: tp.revenue || 0,
    subLabel: `${tp.qty} unit`,
  }));

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {profile.storePhotoUrl && (
            <div className="hidden sm:block w-12 h-12 rounded-full overflow-hidden border-2 border-white shadow-sm shrink-0">
              <img
                src={profile.storePhotoUrl}
                alt={profile.name}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
          )}
          <div>
            <h1 className="font-display text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight leading-tight">
              Ringkasan Toko
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Pantau omzet, arus kas, piutang & antrean cetak {profile.name} secara real-time
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenTracking()}
            className="neu-btn text-slate-700 text-xs font-semibold px-4.5 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5 text-[#5B4DF4]" />
            <span>Portal Pelanggan</span>
          </button>
          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={onCreateInvoice}
            className="neu-btn-primary text-white text-xs font-semibold px-5 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Invoice</span>
          </motion.button>
        </div>
      </div>

      {/* Floating Pill Segmented Period Switcher & Operational Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="bg-white border border-slate-200/80 p-1 rounded-full inline-flex items-center gap-1 text-xs shadow-2xs">
          {[
            { key: 'today' as const, label: 'Hari Ini' },
            { key: 'week' as const, label: 'Minggu Ini' },
            { key: 'month' as const, label: 'Bulan Ini' },
            { key: 'custom' as const, label: 'Filter Tanggal' },
          ].map((p) => {
            const active = periodMode === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  setPeriodMode(p.key);
                  if (p.key !== 'custom') setFilteredStats(null);
                }}
                className={`relative px-3.5 py-1.5 rounded-full font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  active ? 'text-[#5B4DF4]' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="dashPeriodPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-[#EEF0FF] rounded-full"
                  />
                )}
                <span className="relative z-10">{p.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 font-medium">
          <span>
            Invoice hari ini <strong className="font-mono-numbers text-slate-900">{activeStats.todayInvoiceCount}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Antrean <strong className="font-mono-numbers text-[#5B4DF4]">{activeStats.pendingProductionCount}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Siap diambil <strong className="font-mono-numbers text-emerald-600">{activeStats.readyPickupCount}</strong>
          </span>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <span>
            Selesai <strong className="font-mono-numbers text-slate-700">{activeStats.completedCount}</strong>
          </span>
          {(activeStats.canceledCount || 0) > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span>
                Batal <strong className="font-mono-numbers text-rose-600">{activeStats.canceledCount}</strong>
              </span>
            </>
          )}
        </div>
      </div>

      {periodMode === 'custom' && (
        <div className="bg-white border border-slate-200 rounded-full px-5 py-2.5 inline-flex flex-wrap items-center gap-2.5 text-xs shadow-2xs">
          <Calendar className="w-4 h-4 text-[#5B4DF4]" />
          <span className="font-semibold text-slate-600">Rentang Tanggal:</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              applyCustomFilter(e.target.value, dateTo);
            }}
            className="bg-[#F4F5F9] rounded-full px-3 py-1 text-slate-800 font-mono-numbers focus:outline-none text-xs"
          />
          <span className="text-slate-400">s/d</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              applyCustomFilter(dateFrom, e.target.value);
            }}
            className="bg-[#F4F5F9] rounded-full px-3 py-1 text-slate-800 font-mono-numbers focus:outline-none text-xs"
          />
          {loadingFilter && <span className="text-[11px] text-[#5B4DF4] font-semibold ml-1">Memuat...</span>}
        </div>
      )}

      {/* 4 KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Omzet {periodLabel}</div>
            <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 tracking-tight mt-0.5 truncate">
              <AnimatedNumber value={periodSales} formatter={formatRupiah} />
            </div>
            <div className="text-[11px] text-slate-400 font-mono-numbers mt-0.5 truncate">
              Minggu ini · {formatRupiah(activeStats.weekSales || 0)}
            </div>
          </div>
        </BentoCard>

        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#E7F8F2] text-emerald-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Kas Masuk {periodLabel}</div>
            <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 tracking-tight mt-0.5 truncate">
              <AnimatedNumber value={periodCashIn} formatter={formatRupiah} />
            </div>
            <div className="text-[11px] text-slate-400 font-mono-numbers mt-0.5 truncate">
              Laba kotor · {formatRupiah(activeStats.grossProfit)}
            </div>
          </div>
        </BentoCard>

        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-full bg-[#FEF5E7] text-amber-600 flex items-center justify-center shrink-0">
            <ArrowDownRight className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Pengeluaran Bulan Ini</div>
            <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 tracking-tight mt-0.5 truncate">
              <AnimatedNumber value={activeStats.monthExpenses} formatter={formatRupiah} />
            </div>
            <div className="text-[11px] text-slate-400 font-mono-numbers mt-0.5 truncate">
              Kas masuk bln · {formatRupiah(activeStats.monthCashIn)}
            </div>
          </div>
        </BentoCard>

        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
            <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
              <circle cx="24" cy="24" r={ringRadius} fill="none" stroke="#F1F5F9" strokeWidth="4.5" />
              <circle
                cx="24"
                cy="24"
                r={ringRadius}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
              />
            </svg>
            <span className="absolute font-mono-numbers text-[11px] font-extrabold text-slate-900">
              {collectionPercent}%
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Piutang & Rasio Lunas</div>
            <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 tracking-tight mt-0.5 truncate">
              <AnimatedNumber value={activeStats.totalReceivables} formatter={formatRupiah} />
            </div>
            <div className="text-[11px] text-slate-400 font-mono-numbers mt-0.5 truncate">
              Sisa DP aktif · {formatRupiah(activeStats.activeDpAmount)}
            </div>
          </div>
        </BentoCard>
      </div>

      {/* GRAFIK KEREN ROW 1: Interactive 7-Day Spline Area Chart + Order Status Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <BentoCard className="lg:col-span-8 p-5 sm:p-6">
          <CashflowSplineChart
            data={activeStats.chartData || []}
            title="Grafik Omzet, Kas Masuk & Pengeluaran"
            subtitle="Tren harian 7 hari terakhir · Klik pill seri untuk filter tampilan"
          />
        </BentoCard>

        <BentoCard className="lg:col-span-4 p-5 sm:p-6">
          <StatusDonutChart
            title="Distribusi Status Order"
            subtitle="Proporsi antrean cetak & penyelesaian"
            segments={orderSegments}
            centerLabel="Total Order"
            centerValue={String(
              orderSegments.reduce((sum, s) => sum + (s.value || 0), 0)
            )}
          />
        </BentoCard>
      </div>

      {/* DATA TABLE CARD */}
      <BentoCard className="overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Cari nama pelanggan, faktur, kode lacak..."
                className="w-full bg-[#F4F5F9] border border-transparent focus:border-[#5B4DF4]/40 focus:bg-white rounded-full pl-10 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none transition-all"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onNavigate && (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('production')}
                    className="neu-btn px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-3.5 h-3.5 text-[#5B4DF4]" />
                    <span>Antrean Cetak</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('invoices')}
                    className="neu-btn px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>Semua Faktur</span>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setTableTab('recent')}
              className={`relative px-3.5 py-1.5 rounded-full font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                tableTab === 'recent' ? 'text-[#5B4DF4]' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {tableTab === 'recent' && (
                <motion.span
                  layoutId="dashTableTabPill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 bg-[#EEF0FF] rounded-full"
                />
              )}
              <span className="relative z-10">Transaksi Terbaru</span>
              <span className="relative z-10 font-mono-numbers text-[10px] px-2 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200/70">
                {activeStats.recentInvoices.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTableTab('unfinished')}
              className={`relative px-3.5 py-1.5 rounded-full font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                tableTab === 'unfinished' ? 'text-[#5B4DF4]' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              {tableTab === 'unfinished' && (
                <motion.span
                  layoutId="dashTableTabPill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 bg-[#EEF0FF] rounded-full"
                />
              )}
              <Clock className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">Belum Lunas / Berjalan</span>
              <span className="relative z-10 font-mono-numbers text-[10px] px-2 py-0.5 rounded-full bg-white text-amber-700 border border-slate-200/70">
                {unfinishedInvoices.length}
              </span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 text-[11px] font-semibold bg-[#FAFBFD] border-b border-slate-100">
              <tr>
                <th className="py-3 px-5">Pelanggan</th>
                <th className="py-3 px-4">Faktur & Lacak</th>
                <th className="py-3 px-4">Produksi</th>
                <th className="py-3 px-4">Progress Bayar</th>
                <th className="py-3 px-4 text-right">Total Tagihan</th>
                <th className="py-3 px-4 text-right">Sisa</th>
                <th className="py-3 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-400">
                    Tidak ada transaksi yang sesuai.
                  </td>
                </tr>
              ) : (
                tableRows.slice(0, 8).map((inv: any, idx: number) => {
                  const prod = getProductionStatusLabel(inv.productionStatus);
                  const pay = getPaymentStatusLabel(inv.paymentStatus);
                  const avatarTone = AVATAR_TONES[idx % AVATAR_TONES.length];
                  const paidRatio =
                    inv.grandTotal > 0 ? Math.min(100, Math.round((inv.totalPaid / inv.grandTotal) * 100)) : 100;

                  return (
                    <motion.tr
                      key={inv.id}
                      variants={bentoItemVariants}
                      transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.2) }}
                      onClick={() => onSelectInvoice(inv)}
                      className="hover:bg-[#F8F9FC] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${avatarTone}`}
                          >
                            {getInitials(inv.customerName)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{inv.customerName}</div>
                            <div className="text-[11px] text-slate-400 font-mono-numbers truncate">
                              {inv.customerPhone || '-'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800 font-mono-numbers">{inv.invoiceNumber}</div>
                        <div className="text-[11px] text-slate-400 font-mono-numbers">{inv.trackingCode}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`text-[11px] font-semibold ${prod.color}`}>{prod.label}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden shrink-0">
                            <div
                              style={{ width: `${paidRatio}%` }}
                              className={`h-full rounded-full ${
                                paidRatio >= 100
                                  ? 'bg-emerald-500'
                                  : paidRatio > 0
                                  ? 'bg-[#5B4DF4]'
                                  : 'bg-amber-400'
                              }`}
                            />
                          </div>
                          <span className={`text-[11px] font-bold font-mono-numbers ${pay.color}`}>
                            {paidRatio}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-numbers font-bold text-slate-900">
                        {formatRupiah(inv.grandTotal)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-numbers">
                        <span className={inv.remainingBalance > 0 ? 'text-rose-600 font-bold' : 'text-emerald-600 font-semibold'}>
                          {inv.remainingBalance > 0 ? formatRupiah(inv.remainingBalance) : 'Lunas'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectInvoice(inv)}
                            className="neu-btn px-3 py-1.5 text-slate-700 font-semibold rounded-full text-[11px] cursor-pointer"
                          >
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrintThermal(inv)}
                            className="neu-btn p-1.5 text-emerald-700 rounded-full cursor-pointer"
                            title={`Cetak Struk ${profile.thermalWidth || 58}mm`}
                          >
                            <Receipt className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrintA5(inv)}
                            className="neu-btn p-1.5 text-[#5B4DF4] rounded-full cursor-pointer"
                            title="Cetak Faktur A5"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </BentoCard>

      {/* GRAFIK KEREN ROW 2: Top Products Bar Chart + Accounts Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <BentoCard className="lg:col-span-7 p-5 sm:p-6">
          <CategoryBarChart
            title="Grafik Produk Cetakan Terlaris"
            subtitle="Perbandingan kontribusi pendapatan per jenis produk"
            items={topProductBars}
            accent="violet"
            emptyText="Belum ada data penjualan produk."
          />
        </BentoCard>

        <BentoCard className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">Saldo Kas & Rekening</h2>
                <p className="text-xs text-slate-500 mt-0.5">Aset likuid toko aktif</p>
              </div>
              {onNavigate ? (
                <button
                  type="button"
                  onClick={() => onNavigate('finance')}
                  className="neu-btn px-3.5 py-1.5 rounded-full text-[11px] font-semibold text-[#5B4DF4] flex items-center gap-1 cursor-pointer"
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Kelola</span>
                </button>
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </div>
              )}
            </div>

            <div className="divide-y divide-slate-100">
              {activeStats.accounts.map((acc) => (
                <div key={acc.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">{acc.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono-numbers">
                      {acc.type.toUpperCase()} {acc.accountNumber ? `· ${acc.accountNumber}` : ''}
                    </div>
                  </div>
                  <div className="font-mono-numbers font-bold text-emerald-700 text-sm shrink-0">
                    {formatRupiah(acc.currentBalance)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Total Likuiditas Toko</span>
            <span className="font-display font-extrabold text-slate-900 text-base tabular-nums">
              {formatRupiah(
                activeStats.accounts.reduce((sum, a) => sum + (a.currentBalance || 0), 0)
              )}
            </span>
          </div>
        </BentoCard>
      </div>
    </motion.div>
  );
};
