import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { Invoice, Expense, Income, StoreProfile, Account } from '../../types';
import { formatRupiah, formatDate } from '../../utils/formatters';
import { Calendar, Printer, FileSpreadsheet, TrendingUp, DollarSign, ArrowDownRight } from 'lucide-react';
import { BentoCard, AnimatedNumber, bentoContainerVariants } from '../ui/MotionPrimitives';
import {
  CashflowSplineChart,
  StatusDonutChart,
  CategoryBarChart,
  CashflowPoint,
} from '../charts/PrintingCharts';

interface Props {
  invoices: Invoice[];
  expenses: Expense[];
  incomes: Income[];
  accounts: Account[];
  profile: StoreProfile;
}

const METHOD_COLORS: Record<string, string> = {
  CASH: '#10B981',
  QRIS: '#5B4DF4',
  TRANSFER: '#0EA5E9',
  EDC: '#F59E0B',
  OTHER: '#8B5CF6',
};

export const ReportsView: React.FC<Props> = ({
  invoices,
  expenses,
  incomes,
  profile,
}) => {
  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const today = now.toISOString().split('T')[0];

  const [dateFrom, setDateFrom] = useState(firstDayOfMonth);
  const [dateTo, setDateTo] = useState(today);
  const [preset, setPreset] = useState<'today' | '7d' | 'month' | 'custom'>('month');

  const applyPreset = (p: 'today' | '7d' | 'month') => {
    setPreset(p);
    if (p === 'today') {
      setDateFrom(today);
      setDateTo(today);
    } else if (p === '7d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      setDateFrom(d.toISOString().split('T')[0]);
      setDateTo(today);
    } else {
      setDateFrom(firstDayOfMonth);
      setDateTo(today);
    }
  };

  const validInvoices = invoices.filter(
    (inv) => !inv.isCanceled && inv.date >= dateFrom && inv.date <= dateTo
  );

  const filteredExpenses = expenses.filter(
    (exp) => exp.date >= dateFrom && exp.date <= dateTo
  );

  const filteredIncomes = incomes.filter(
    (inc) => inc.date >= dateFrom && inc.date <= dateTo
  );

  const totalSalesOmzet = validInvoices.reduce((sum, inv) => sum + (inv.grandTotal || 0), 0);

  let totalCashReceived = 0;
  const methodTotals: Record<string, number> = {};
  validInvoices.forEach((inv) => {
    (inv.payments || []).forEach((p) => {
      if (p.status !== 'canceled') {
        const pDate = p.date.split('T')[0];
        if (pDate >= dateFrom && pDate <= dateTo) {
          totalCashReceived += p.amount;
          const mKey = (p.method || 'cash').toUpperCase();
          methodTotals[mKey] = (methodTotals[mKey] || 0) + p.amount;
        }
      }
    });
  });

  const productStats: Record<string, { qty: number; revenue: number }> = {};
  validInvoices.forEach((inv) => {
    inv.items.forEach((it) => {
      const name = it.name || 'Produk Cetak';
      if (!productStats[name]) productStats[name] = { qty: 0, revenue: 0 };
      productStats[name].qty += Number(it.quantity) || 0;
      productStats[name].revenue += Number(it.subtotal) || 0;
    });
  });
  const topProductsInPeriod = Object.entries(productStats)
    .map(([name, val]) => ({ name, ...val }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 6);

  const expenseCategories = useMemo(() => {
    const map: Record<string, { amount: number; count: number }> = {};
    filteredExpenses.forEach((e) => {
      const cat = e.category || 'Lainnya';
      if (!map[cat]) map[cat] = { amount: 0, count: 0 };
      map[cat].amount += e.amount || 0;
      map[cat].count += 1;
    });
    return Object.entries(map)
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses]);

  // Daily spline series computed from filtered transactions
  const periodChartData = useMemo<CashflowPoint[]>(() => {
    const bucket: Record<string, { sales: number; cashIn: number; expense: number }> = {};
    const ensure = (dStr: string) => {
      if (!bucket[dStr]) bucket[dStr] = { sales: 0, cashIn: 0, expense: 0 };
      return bucket[dStr];
    };

    validInvoices.forEach((inv) => {
      const d = (inv.date || '').split('T')[0];
      if (d) ensure(d).sales += inv.grandTotal || 0;
      (inv.payments || []).forEach((p) => {
        if (p.status !== 'canceled') {
          const pd = (p.date || '').split('T')[0];
          if (pd >= dateFrom && pd <= dateTo) {
            ensure(pd).cashIn += p.amount || 0;
          }
        }
      });
    });

    filteredIncomes.forEach((inc) => {
      const d = (inc.date || '').split('T')[0];
      if (d) ensure(d).cashIn += inc.amount || 0;
    });

    filteredExpenses.forEach((exp) => {
      const d = (exp.date || '').split('T')[0];
      if (d) ensure(d).expense += exp.amount || 0;
    });

    // Ensure at least a 7-day baseline or sorted dates in range
    const start = new Date(dateFrom);
    const end = new Date(dateTo);
    const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    if (!isNaN(diffDays) && diffDays >= 0 && diffDays <= 14) {
      for (let i = 0; i <= diffDays; i++) {
        const dt = new Date(start);
        dt.setDate(start.getDate() + i);
        ensure(dt.toISOString().split('T')[0]);
      }
    }

    return Object.keys(bucket)
      .sort()
      .map((dateStr) => {
        const dt = new Date(dateStr);
        const dayLabel = isNaN(dt.getTime())
          ? dateStr
          : dt.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
        return {
          date: dateStr,
          day: dayLabel,
          ...bucket[dateStr],
        };
      });
  }, [validInvoices, filteredExpenses, filteredIncomes, dateFrom, dateTo]);

  const totalNonInvoiceIncome = filteredIncomes.reduce((sum, inc) => sum + (inc.amount || 0), 0);
  const totalActualCashIn = totalCashReceived + totalNonInvoiceIncome;
  const totalExpenseAmount = filteredExpenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
  const netOperatingProfit = totalActualCashIn - totalExpenseAmount;
  const totalReceivablesInPeriod = validInvoices.reduce((sum, inv) => sum + (inv.remainingBalance || 0), 0);

  const marginPercent =
    totalActualCashIn > 0
      ? Math.max(0, Math.min(100, Math.round((netOperatingProfit / totalActualCashIn) * 100)))
      : 0;
  const ringRadius = 19;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (marginPercent / 100) * ringCircumference;

  const paymentMethodSegments = Object.entries(methodTotals).map(([method, amt]) => ({
    key: method,
    label: method,
    value: amt,
    color: METHOD_COLORS[method] || '#64748B',
    formattedValue: formatRupiah(amt),
  }));

  const handleExportCSV = () => {
    const lines = [
      `LAPORAN KEUANGAN & PENJUALAN - ${profile.name}`,
      `Periode: ${formatDate(dateFrom)} s/d ${formatDate(dateTo)}`,
      '',
      'RINGKASAN METRIK',
      `Total Omzet Penjualan (Invoice),${totalSalesOmzet}`,
      `Total Uang Kas Diterima (DP & Pelunasan),${totalCashReceived}`,
      `Total Pemasukan Non-Invoice,${totalNonInvoiceIncome}`,
      `Total Arus Kas Masuk Bersih,${totalActualCashIn}`,
      `Total Pengeluaran Kas,${totalExpenseAmount}`,
      `Laba Bersih Operasional,${netOperatingProfit}`,
      `Sisa Piutang Berjalan,${totalReceivablesInPeriod}`,
      '',
      'RINCIAN INVOICE DALAM PERIODE',
      'No Invoice,Kode Lacak,Tanggal,Pelanggan,Total Tagihan,Total Dibayar,Sisa,Status Bayar',
    ];

    validInvoices.forEach((inv) => {
      lines.push(
        `${inv.invoiceNumber},${inv.trackingCode},${inv.date},"${inv.customerName}",${inv.grandTotal},${inv.totalPaid},${inv.remainingBalance},${inv.paymentStatus}`
      );
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + lines.join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `laporan-keuangan-rfd-${dateFrom}-sd-${dateTo}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5"
    >
      {/* Page Header with Floating Pill Controls */}
      <div className="lg:col-span-12 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight leading-tight">
            Laporan & Analisis
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Laba rugi operasional, grafik tren kas, metode pembayaran & produk terlaris
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
          <div className="bg-white border border-slate-200/80 p-1 rounded-full inline-flex gap-1 text-xs shadow-2xs">
            {[
              { key: 'today' as const, label: 'Hari Ini' },
              { key: '7d' as const, label: '7 Hari' },
              { key: 'month' as const, label: 'Bulan Ini' },
            ].map((p) => {
              const active = preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => applyPreset(p.key)}
                  className={`relative px-3.5 py-1.5 rounded-full font-semibold cursor-pointer transition-colors ${
                    active ? 'text-[#5B4DF4]' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="reportPresetPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-[#EEF0FF] rounded-full"
                    />
                  )}
                  <span className="relative z-10">{p.label}</span>
                </button>
              );
            })}
          </div>

          <div className="bg-white border border-slate-200 flex items-center gap-1.5 px-3.5 py-2 rounded-full shadow-2xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setPreset('custom');
                setDateFrom(e.target.value);
              }}
              className="bg-transparent text-slate-900 text-xs focus:outline-none font-mono-numbers"
            />
            <span className="text-slate-300">-</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setPreset('custom');
                setDateTo(e.target.value);
              }}
              className="bg-transparent text-slate-900 text-xs focus:outline-none font-mono-numbers"
            />
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="neu-btn text-slate-700 px-4 py-2 rounded-full flex items-center gap-1.5 font-semibold cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#5B4DF4]" />
            <span>Cetak</span>
          </button>

          <motion.button
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={handleExportCSV}
            className="neu-btn-primary text-white font-semibold px-4.5 py-2 rounded-full flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Ekspor CSV</span>
          </motion.button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <BentoCard interactive className="lg:col-span-3 p-5 flex items-center gap-4">
        <div className="w-11 h-11 rounded-full bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center shrink-0">
          <TrendingUp className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">Omzet Penjualan</div>
          <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 mt-0.5 truncate">
            <AnimatedNumber value={totalSalesOmzet} formatter={formatRupiah} />
          </div>
          <div className="text-[11px] text-slate-400 font-mono-numbers">{validInvoices.length} faktur terbit</div>
        </div>
      </BentoCard>

      <BentoCard interactive className="lg:col-span-3 p-5 flex items-center gap-4">
        <div className="w-11 h-11 rounded-full bg-[#E7F8F2] text-emerald-600 flex items-center justify-center shrink-0">
          <DollarSign className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">Kas Nyata Diterima</div>
          <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 mt-0.5 truncate">
            <AnimatedNumber value={totalActualCashIn} formatter={formatRupiah} />
          </div>
          <div className="text-[11px] text-slate-400">DP & pelunasan kas/bank</div>
        </div>
      </BentoCard>

      <BentoCard interactive className="lg:col-span-3 p-5 flex items-center gap-4">
        <div className="w-11 h-11 rounded-full bg-[#FEF5E7] text-amber-600 flex items-center justify-center shrink-0">
          <ArrowDownRight className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">Total Pengeluaran Kas</div>
          <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 mt-0.5 truncate">
            <AnimatedNumber value={totalExpenseAmount} formatter={formatRupiah} />
          </div>
          <div className="text-[11px] text-slate-400 font-mono-numbers">{filteredExpenses.length} transaksi biaya</div>
        </div>
      </BentoCard>

      <BentoCard interactive className="lg:col-span-3 p-5 flex items-center gap-4">
        <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
          <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
            <circle cx="24" cy="24" r={ringRadius} fill="none" stroke="#F1F5F9" strokeWidth="4.5" />
            <circle
              cx="24"
              cy="24"
              r={ringRadius}
              fill="none"
              stroke="#5B4DF4"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
            />
          </svg>
          <span className="absolute font-mono-numbers text-[11px] font-extrabold text-slate-900">
            {marginPercent}%
          </span>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">Laba Bersih Operasional</div>
          <div className={`font-display text-lg xl:text-xl font-extrabold mt-0.5 truncate ${netOperatingProfit >= 0 ? 'text-[#5B4DF4]' : 'text-rose-600'}`}>
            <AnimatedNumber value={netOperatingProfit} formatter={formatRupiah} />
          </div>
          <div className="text-[11px] text-slate-400 truncate">Margin operasional</div>
        </div>
      </BentoCard>

      {/* GRAFIK KEREN ROW 1: Period Cashflow Spline + Payment Method Donut */}
      <BentoCard className="lg:col-span-8 p-6">
        <CashflowSplineChart
          data={periodChartData}
          title="Grafik Tren Omzet, Kas Masuk & Biaya"
          subtitle={`Periode ${formatDate(dateFrom)} s/d ${formatDate(dateTo)}`}
        />
      </BentoCard>

      <BentoCard className="lg:col-span-4 p-6">
        <StatusDonutChart
          title="Komposisi Metode Pembayaran"
          subtitle="Total penerimaan kas terverifikasi"
          segments={paymentMethodSegments}
          centerLabel="Kas Masuk"
          centerValue={formatRupiah(totalCashReceived)}
          emptyText="Belum ada pembayaran diterima pada periode ini."
        />
      </BentoCard>

      {/* GRAFIK KEREN ROW 2: Expense Category Bar Chart + Top Products Bar Chart */}
      <BentoCard className="lg:col-span-6 p-6">
        <CategoryBarChart
          title="Grafik Pengeluaran per Kategori"
          subtitle="Distribusi biaya operasional toko dalam periode terpilih"
          items={expenseCategories.map((c) => ({
            label: c.name,
            value: c.amount,
            subLabel: `${c.count} transaksi`,
          }))}
          accent="rose"
          emptyText="Tidak ada pengeluaran pada periode ini."
        />
      </BentoCard>

      <BentoCard className="lg:col-span-6 p-6">
        <CategoryBarChart
          title="Grafik Produk Terlaris"
          subtitle="Performa pendapatan per layanan cetak dalam periode"
          items={topProductsInPeriod.map((p) => ({
            label: p.name,
            value: p.revenue,
            subLabel: `${p.qty} unit`,
          }))}
          accent="violet"
          emptyText="Belum ada item terjual pada periode ini."
        />
      </BentoCard>

      {/* Staff Sales Performance */}
      <BentoCard className="lg:col-span-12 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">Performa Penjualan Staf (Owner & Kasir)</h2>
            <p className="text-xs text-slate-500 mt-0.5">Rekap faktur yang ditangani oleh masing-masing petugas</p>
          </div>
          <span className="font-mono-numbers text-xs font-semibold text-amber-700 bg-amber-50 px-3.5 py-1.5 rounded-full">
            Sisa Piutang Periode: {formatRupiah(totalReceivablesInPeriod)}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {validInvoices.length === 0 ? (
            <p className="col-span-full text-slate-400 py-6 text-center">Belum ada transaksi.</p>
          ) : (
            (() => {
              const map: Record<string, { count: number; total: number }> = {};
              validInvoices.forEach((inv) => {
                const name = inv.orderTakerName || 'Kasir';
                if (!map[name]) map[name] = { count: 0, total: 0 };
                map[name].count += 1;
                map[name].total += inv.grandTotal;
              });
              return Object.entries(map).map(([staff, data]) => (
                <div
                  key={staff}
                  className="bg-[#F8F9FC] border border-slate-100 rounded-2xl p-4 flex justify-between items-center gap-3"
                >
                  <div>
                    <div className="font-bold text-slate-900 text-sm">{staff}</div>
                    <div className="text-[11px] text-slate-500 font-mono-numbers">{data.count} faktur terbit</div>
                  </div>
                  <div className="font-mono-numbers text-emerald-700 font-bold text-sm">
                    {formatRupiah(data.total)}
                  </div>
                </div>
              ));
            })()
          )}
        </div>
      </BentoCard>
    </motion.div>
  );
};
