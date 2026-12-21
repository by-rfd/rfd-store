import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Invoice, StoreProfile, User } from '../../types';
import { api } from '../../services/api';
import { formatRupiah, formatDate, getProductionStatusLabel, getPaymentStatusLabel } from '../../utils/formatters';
import { getEffectiveDocumentStage, getDocumentStageMeta } from '../../utils/documentFlow';
import { SendDocumentModal } from './SendDocumentModal';
import {
  Search,
  Plus,
  Printer,
  Receipt,
  Eye,
  FileSpreadsheet,
  FileText,
  Clock,
  Zap,
  Trash2,
  AlertTriangle,
  X,
  Send,
} from 'lucide-react';
import {
  BentoCard,
  AnimatedNumber,
  bentoContainerVariants,
  bentoItemVariants,
  modalBackdropVariants,
  modalPanelVariants,
} from '../ui/MotionPrimitives';

interface Props {
  invoices: Invoice[];
  profile: StoreProfile;
  currentUser: User;
  onRefresh: () => void;
  onCreateInvoice: () => void;
  onSelectInvoice: (inv: Invoice) => void;
  onPrintA5: (inv: Invoice) => void;
  onPrintThermal: (inv: Invoice) => void;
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

export const InvoicesListView: React.FC<Props> = ({
  invoices,
  profile,
  currentUser,
  onRefresh,
  onCreateInvoice,
  onSelectInvoice,
  onPrintA5,
  onPrintThermal,
}) => {
  const [search, setSearch] = useState('');
  const [filterPayment, setFilterPayment] = useState<string>('all');
  const [filterProduction, setFilterProduction] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [quickPill, setQuickPill] = useState<'all' | 'sales_order' | 'dp_invoice' | 'sales_invoice' | 'urgent'>('all');

  const [sendTarget, setSendTarget] = useState<Invoice | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [adjustBalances, setAdjustBalances] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteInvoice(deleteTarget.id, { adjustBalances });
      setDeleteTarget(null);
      onRefresh();
    } catch (err: any) {
      setDeleteError(err.message || 'Gagal menghapus transaksi invoice.');
    } finally {
      setDeleting(false);
    }
  };

  const activeInvoices = invoices.filter((inv) => !inv.isCanceled);
  const salesOrderCount = activeInvoices.filter((inv) => getEffectiveDocumentStage(inv) === 'sales_order').length;
  const dpInvoiceCount = activeInvoices.filter((inv) => {
    const st = getEffectiveDocumentStage(inv);
    return st === 'down_payment' || st === 'invoice';
  }).length;
  const unpaidGroupCount = activeInvoices.filter((inv) => ['unpaid', 'dp', 'partial'].includes(inv.paymentStatus)).length;
  const paidCount = activeInvoices.filter((inv) => inv.paymentStatus === 'paid').length;
  const urgentCount = activeInvoices.filter((inv) => inv.priority === 'urgent').length;

  const totalBilling = activeInvoices.reduce((s, inv) => s + (inv.grandTotal || 0), 0);
  const totalPaidSum = activeInvoices.reduce((s, inv) => s + (inv.totalPaid || 0), 0);
  const totalReceivableSum = activeInvoices.reduce((s, inv) => s + (inv.remainingBalance || 0), 0);
  const paidRatePercent = activeInvoices.length > 0 ? Math.round((paidCount / activeInvoices.length) * 100) : 100;

  const ringRadius = 19;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (paidRatePercent / 100) * ringCircumference;

  const filtered = invoices.filter((inv) => {
    const s = search.toLowerCase();
    const matchSearch =
      inv.invoiceNumber.toLowerCase().includes(s) ||
      inv.trackingCode.toLowerCase().includes(s) ||
      inv.customerName.toLowerCase().includes(s) ||
      inv.customerPhone.includes(s) ||
      inv.items.some((it) => it.name.toLowerCase().includes(s));

    const matchPayment = filterPayment === 'all' || inv.paymentStatus === filterPayment;
    const matchProduction = filterProduction === 'all' || inv.productionStatus === filterProduction;
    const matchDateFrom = !dateFrom || inv.date >= dateFrom;
    const matchDateTo = !dateTo || inv.date <= dateTo;

    const docStage = getEffectiveDocumentStage(inv);
    const matchQuick =
      quickPill === 'all'
        ? true
        : quickPill === 'sales_order'
        ? !inv.isCanceled && docStage === 'sales_order'
        : quickPill === 'dp_invoice'
        ? !inv.isCanceled && (docStage === 'down_payment' || docStage === 'invoice')
        : quickPill === 'sales_invoice'
        ? !inv.isCanceled && docStage === 'sales_invoice'
        : inv.priority === 'urgent' && !inv.isCanceled;

    return matchSearch && matchPayment && matchProduction && matchDateFrom && matchDateTo && matchQuick;
  });

  const handleExportCSV = () => {
    const headers = ['No Invoice', 'Kode Lacak', 'Tanggal', 'Pelanggan', 'WhatsApp', 'Total', 'Terbayar', 'Sisa', 'Status Bayar', 'Status Produksi'];
    const rows = filtered.map((i) => [
      i.invoiceNumber,
      i.trackingCode,
      i.date,
      `"${i.customerName}"`,
      i.customerPhone,
      i.grandTotal,
      i.totalPaid,
      i.remainingBalance,
      i.paymentStatus,
      i.productionStatus,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `daftar-invoice-rfd-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* Clean Page Header (Matches Reference "Contacts" Header) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight leading-tight">
            Faktur & Pesanan
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Semua transaksi percetakan, status DP/pelunasan & antrean cetak dalam satu tempat
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="neu-btn text-slate-700 text-xs font-semibold px-4.5 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Ekspor CSV</span>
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

      {/* 4 Reference KPI Summary Cards (3 Pastel Icon Wells + Circular Ring Card) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Total Faktur Aktif</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={activeInvoices.length} />
            </div>
            <div className="text-[11px] text-slate-400 font-mono-numbers truncate">
              Nilai · {formatRupiah(totalBilling)}
            </div>
          </div>
        </BentoCard>

        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#E7F8F2] text-emerald-600 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Faktur Lunas</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={paidCount} />
            </div>
            <div className="text-[11px] text-slate-400 font-mono-numbers truncate">
              Masuk · {formatRupiah(totalPaidSum)}
            </div>
          </div>
        </BentoCard>

        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FEF5E7] text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Belum Lunas / DP</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={unpaidGroupCount} />
            </div>
            <div className="text-[11px] text-slate-400 font-mono-numbers truncate">
              Piutang · {formatRupiah(totalReceivableSum)}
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
              {paidRatePercent}%
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Rasio Pelunasan</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5 flex items-baseline gap-1.5">
              <AnimatedNumber value={urgentCount} />
              <span className="text-xs font-sans font-semibold text-slate-500">pesanan kilat</span>
            </div>
            <div className="text-[11px] text-slate-400 truncate">Dari total faktur aktif</div>
          </div>
        </BentoCard>
      </div>

      {/* Main Table Card (Search + Dropdowns + Segmented Status Tabs + Pastel Avatar Rows) */}
      <BentoCard className="overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3.5 text-xs">
          {/* Top toolbar row: Search left, dropdown filters right */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari No. Faktur, Kode Lacak, Pelanggan..."
                className="w-full bg-[#F4F5F9] border border-transparent focus:border-[#5B4DF4]/40 focus:bg-white rounded-full pl-10 pr-4 py-2 text-slate-800 placeholder-slate-400 focus:outline-none transition-all font-medium"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filterPayment}
                onChange={(e) => setFilterPayment(e.target.value)}
                className="neu-btn rounded-full px-3.5 py-2 text-slate-700 font-medium focus:outline-none cursor-pointer"
              >
                <option value="all">Semua Pembayaran</option>
                <option value="unpaid">Belum Bayar</option>
                <option value="dp">DP Terbayar</option>
                <option value="partial">Sebagian</option>
                <option value="paid">Lunas</option>
                <option value="canceled">Dibatalkan</option>
              </select>

              <select
                value={filterProduction}
                onChange={(e) => setFilterProduction(e.target.value)}
                className="neu-btn rounded-full px-3.5 py-2 text-slate-700 font-medium focus:outline-none cursor-pointer"
              >
                <option value="all">Semua Produksi</option>
                <option value="wait_confirm">Menunggu Konfirmasi</option>
                <option value="wait_dp">Menunggu DP</option>
                <option value="queued">Antrean Cetak</option>
                <option value="in_progress">Sedang Dikerjakan</option>
                <option value="finishing">Finishing & QC</option>
                <option value="ready_pickup">Siap Diambil</option>
                <option value="delivering">Dikirim</option>
                <option value="completed">Selesai</option>
              </select>

              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="neu-btn rounded-full px-3 py-1.5 text-slate-700 text-[11px] focus:outline-none"
                title="Tanggal Dari"
              />
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="neu-btn rounded-full px-3 py-1.5 text-slate-700 text-[11px] focus:outline-none"
                title="Tanggal Sampai"
              />
            </div>
          </div>

          {/* Segmented status tabs row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="bg-[#F4F5F9] p-1 rounded-full inline-flex flex-wrap items-center gap-1 text-xs">
              {[
                { key: 'all' as const, label: 'Semua', count: invoices.length },
                { key: 'sales_order' as const, label: 'Sales Order', count: salesOrderCount },
                { key: 'dp_invoice' as const, label: 'DP / Invoice', count: dpInvoiceCount },
                { key: 'sales_invoice' as const, label: 'Faktur Lunas', count: paidCount },
                { key: 'urgent' as const, label: 'Kilat', count: urgentCount, icon: Zap },
              ].map((pill) => {
                const active = quickPill === pill.key;
                const Icon = pill.icon;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setQuickPill(pill.key)}
                    className={`relative px-3.5 py-1.5 rounded-full font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                      active ? 'text-[#5B4DF4]' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="invoiceQuickPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 bg-white rounded-full shadow-xs"
                      />
                    )}
                    {Icon && <Icon className="w-3 h-3 relative z-10" />}
                    <span className="relative z-10">{pill.label}</span>
                    <span className="relative z-10 font-mono-numbers text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {pill.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {(dateFrom || dateTo || filterPayment !== 'all' || filterProduction !== 'all' || search || quickPill !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFilterPayment('all');
                  setFilterProduction('all');
                  setDateFrom('');
                  setDateTo('');
                  setQuickPill('all');
                }}
                className="text-[11px] font-semibold text-[#5B4DF4] hover:underline cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 text-[11px] font-semibold bg-[#FAFBFD] border-b border-slate-100">
              <tr>
                <th className="py-3 px-5">Pelanggan</th>
                <th className="py-3 px-4">Faktur & Tanggal</th>
                <th className="py-3 px-4">Item Cetakan</th>
                <th className="py-3 px-4">Produksi</th>
                <th className="py-3 px-4">Progress Bayar</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4 text-right">Sisa</th>
                <th className="py-3 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-10 text-center text-slate-400">
                    Tidak ada invoice yang sesuai dengan kriteria pencarian.
                  </td>
                </tr>
              ) : (
                filtered.map((inv, idx) => {
                  const prod = getProductionStatusLabel(inv.productionStatus);
                  const pay = getPaymentStatusLabel(inv.paymentStatus);
                  const docStage = getEffectiveDocumentStage(inv);
                  const docMeta = getDocumentStageMeta(docStage);
                  const avatarTone = AVATAR_TONES[idx % AVATAR_TONES.length];
                  const paidRatio =
                    inv.grandTotal > 0 ? Math.min(100, Math.round((inv.totalPaid / inv.grandTotal) * 100)) : 100;

                  return (
                    <motion.tr
                      key={inv.id}
                      variants={bentoItemVariants}
                      transition={{ duration: 0.2, delay: Math.min(idx * 0.02, 0.2) }}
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
                        <div className="font-bold text-slate-900 font-mono-numbers">
                          {inv.invoiceNumber}
                          {inv.priority === 'urgent' && (
                            <span className="text-rose-600 font-bold ml-1.5 text-[10px]">· KILAT</span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-numbers flex flex-wrap items-center gap-1">
                          <span className={`font-sans font-semibold ${docMeta.textColor}`}>{docMeta.shortLabel}</span>
                          <span>·</span>
                          <span>{formatDate(inv.date)}</span>
                          <span>·</span>
                          <span>{inv.trackingCode}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-[220px]">
                        <div className="truncate text-slate-800 font-medium">
                          {inv.items.map((it) => `${it.quantity}x ${it.name}`).join(', ')}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {inv.items.length} item · {inv.orderTakerName}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`text-[11px] font-semibold ${prod.color}`}>{prod.label}</span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden shrink-0">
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
                          <span className={`text-[11px] font-bold ${pay.color}`}>{pay.label}</span>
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
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onSelectInvoice(inv)}
                            className="neu-btn p-1.5 text-slate-700 rounded-full cursor-pointer"
                            title="Lihat Detail & Kelola"
                          >
                            <Eye className="w-3.5 h-3.5" />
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
                          <button
                            type="button"
                            onClick={() => setSendTarget(inv)}
                            className="neu-btn p-1.5 text-emerald-600 rounded-full cursor-pointer"
                            title="Kirim Dokumen via WA / Email"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                          {currentUser.role === 'admin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setAdjustBalances(!inv.isCanceled && (inv.totalPaid || 0) > 0);
                                setDeleteTarget(inv);
                              }}
                              className="neu-btn p-1.5 text-rose-600 hover:bg-rose-50 rounded-full cursor-pointer"
                              title="Hapus Transaksi Invoice"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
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

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              variants={modalPanelVariants}
              className="bento-card rounded-[28px] p-6 max-w-md w-full space-y-4 text-xs text-slate-700"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 text-rose-700">
                  <div className="w-10 h-10 rounded-2xl bg-rose-100 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-base text-slate-900">
                      Hapus Invoice {deleteTarget.invoiceNumber}?
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Pelanggan: {deleteTarget.customerName} · {formatRupiah(deleteTarget.grandTotal)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="neu-btn p-2 rounded-full text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-slate-600 leading-relaxed">
                Transaksi ini beserta halaman pelacakan publiknya (<strong className="font-mono-numbers">{deleteTarget.trackingCode}</strong>) akan dihapus permanen dari database.
              </p>

              {!deleteTarget.isCanceled && (deleteTarget.totalPaid || 0) > 0 && (
                <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={adjustBalances}
                    onChange={(e) => setAdjustBalances(e.target.checked)}
                    className="mt-0.5 rounded border-amber-400 text-[#5B4DF4] focus:ring-[#5B4DF4]"
                  />
                  <span className="text-[11px] text-amber-900 leading-snug">
                    Sekaligus kurangi saldo rekening sebesar <strong>{formatRupiah(deleteTarget.totalPaid)}</strong> dan perbarui statistik belanja pelanggan.
                  </span>
                </label>
              )}

              {deleteError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700">
                  {deleteError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleting}
                  className="neu-btn text-slate-700 px-4 py-2 rounded-full font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className="bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-semibold px-5 py-2 rounded-full flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{deleting ? 'Menghapus...' : 'Hapus Permanen'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Send Document Modal (WA & Email) */}
      <AnimatePresence>
        {sendTarget && (
          <SendDocumentModal
            invoice={sendTarget}
            profile={profile}
            onClose={() => setSendTarget(null)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};
