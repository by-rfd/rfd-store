import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Invoice, ProductionStatus, User } from '../../types';
import { api } from '../../services/api';
import { getProductionStatusLabel } from '../../utils/formatters';
import {
  Clock,
  CheckCircle2,
  Play,
  Download,
  UploadCloud,
  ArrowRight,
  Search,
  Layers,
  Printer,
  Zap,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { BentoCard, AnimatedNumber, bentoContainerVariants } from '../ui/MotionPrimitives';

interface Props {
  invoices: Invoice[];
  currentUser: User;
  onRefresh: () => void;
  onSelectInvoice: (inv: Invoice) => void;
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

export const ProductionQueueView: React.FC<Props> = ({
  invoices,
  currentUser,
  onRefresh,
  onSelectInvoice,
}) => {
  const [activeTab, setActiveTab] = useState<string>('all_active');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'urgent'>('all');
  const [search, setSearch] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const validInvoices = invoices.filter((i) => !i.isCanceled);

  const getFilteredJobs = () => {
    const byTab = (() => {
      switch (activeTab) {
        case 'queued':
          return validInvoices.filter((i) => i.productionStatus === 'queued' || i.productionStatus === 'wait_confirm' || i.productionStatus === 'wait_dp');
        case 'in_progress':
          return validInvoices.filter((i) => i.productionStatus === 'in_progress');
        case 'finishing':
          return validInvoices.filter((i) => i.productionStatus === 'finishing');
        case 'ready_pickup':
          return validInvoices.filter((i) => i.productionStatus === 'ready_pickup' || i.productionStatus === 'delivering');
        case 'completed':
          return validInvoices.filter((i) => i.productionStatus === 'completed');
        default:
          return validInvoices.filter((i) =>
            ['wait_confirm', 'wait_dp', 'queued', 'in_progress', 'finishing', 'ready_pickup', 'delivering'].includes(
              i.productionStatus
            )
          );
      }
    })();

    const q = search.trim().toLowerCase();
    return byTab.filter((inv) => {
      const matchPriority = priorityFilter === 'all' || inv.priority === 'urgent';
      const matchQuery =
        !q ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.trackingCode.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.items.some((it) => it.name.toLowerCase().includes(q));
      return matchPriority && matchQuery;
    });
  };

  const handleAdvanceStatus = async (invoice: Invoice, targetStatus: ProductionStatus, note: string) => {
    setUpdatingId(invoice.id);
    try {
      await api.updateStatus(invoice.id, {
        status: targetStatus,
        operatorName: currentUser.name,
        note,
      });

      if (targetStatus === 'ready_pickup' || targetStatus === 'completed') {
        confetti({ particleCount: 70, spread: 60 });
      }

      onRefresh();
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingId(null);
    }
  };

  const filtered = getFilteredJobs();

  const countQueued = validInvoices.filter((i) => ['queued', 'wait_confirm', 'wait_dp'].includes(i.productionStatus)).length;
  const countProgress = validInvoices.filter((i) => i.productionStatus === 'in_progress').length;
  const countFinishing = validInvoices.filter((i) => i.productionStatus === 'finishing').length;
  const countReady = validInvoices.filter((i) => ['ready_pickup', 'delivering'].includes(i.productionStatus)).length;
  const countCompleted = validInvoices.filter((i) => i.productionStatus === 'completed').length;

  const totalActive = countQueued + countProgress + countFinishing + countReady;
  const completionPercent = validInvoices.length > 0 ? Math.round((countCompleted / validInvoices.length) * 100) : 100;
  const ringRadius = 19;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (completionPercent / 100) * ringCircumference;

  const tabs = [
    { key: 'all_active', label: 'Semua Aktif', count: totalActive },
    { key: 'queued', label: 'Antrean', count: countQueued },
    { key: 'in_progress', label: 'Dicetak', count: countProgress },
    { key: 'finishing', label: 'Finishing', count: countFinishing },
    { key: 'ready_pickup', label: 'Siap Ambil', count: countReady },
    { key: 'completed', label: 'Selesai', count: countCompleted },
  ];

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* Clean Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight leading-tight">
            Antrean Produksi
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Staf Aktif: <strong className="text-slate-700">{currentUser.name}</strong> ({currentUser.role === 'admin' ? 'Owner' : 'Kasir'}) · Perbarui progres cetak secara real-time
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setPriorityFilter(priorityFilter === 'all' ? 'urgent' : 'all')}
            className={`px-4 py-2 rounded-full font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              priorityFilter === 'urgent'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'neu-btn text-rose-600'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{priorityFilter === 'urgent' ? 'Menampilkan Kilat Saja' : 'Filter Kilat'}</span>
          </button>
        </div>
      </div>

      {/* 4 Reference KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Menunggu & Antrean</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={countQueued} />
            </div>
            <div className="text-[11px] text-slate-400">Siap masuk mesin cetak</div>
          </div>
        </BentoCard>

        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FEF5E7] text-amber-600 flex items-center justify-center shrink-0">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Proses Cetak & Finishing</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={countProgress + countFinishing} />
            </div>
            <div className="text-[11px] text-slate-400">{countProgress} cetak · {countFinishing} finishing</div>
          </div>
        </BentoCard>

        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#E7F8F2] text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Siap Diambil / Kirim</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={countReady} />
            </div>
            <div className="text-[11px] text-slate-400">Menunggu serah terima</div>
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
                stroke="#5B4DF4"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
              />
            </svg>
            <span className="absolute font-mono-numbers text-[11px] font-extrabold text-slate-900">
              {completionPercent}%
            </span>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Pesanan Selesai</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={countCompleted} />
            </div>
            <div className="text-[11px] text-slate-400">Tingkat penyelesaian</div>
          </div>
        </BentoCard>
      </div>

      {/* Filter & Search Toolbar Card */}
      <BentoCard className="p-4 sm:p-5 space-y-3.5 text-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative w-full lg:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari faktur, pelanggan, atau nama cetakan..."
              className="w-full bg-[#F4F5F9] border border-transparent focus:border-[#5B4DF4]/40 focus:bg-white rounded-full pl-10 pr-4 py-2 text-slate-800 placeholder-slate-400 focus:outline-none transition-all font-medium"
            />
          </div>

          <div className="bg-[#F4F5F9] p-1 rounded-full inline-flex flex-wrap items-center gap-1">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`relative px-3.5 py-1.5 rounded-full font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    isActive ? 'text-[#5B4DF4]' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="productionQueueTabPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white rounded-full shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  {tab.count !== undefined && (
                    <span className="relative z-10 font-mono-numbers text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </BentoCard>

      {/* Queue Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {filtered.length === 0 ? (
          <BentoCard className="col-span-full p-12 text-center text-slate-400 text-xs">
            Tidak ada pesanan pada antrean ini saat ini.
          </BentoCard>
        ) : (
          filtered.map((inv, idx) => {
            const prod = getProductionStatusLabel(inv.productionStatus);
            const isUpdating = updatingId === inv.id;
            const avatarTone = AVATAR_TONES[idx % AVATAR_TONES.length];

            return (
              <BentoCard key={inv.id} interactive className="p-5 flex flex-col justify-between gap-4">
                <div>
                  {/* Top Meta */}
                  <div className="flex items-start justify-between pb-3.5 border-b border-slate-100 mb-3.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${avatarTone}`}>
                        {getInitials(inv.customerName)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-sm truncate">{inv.customerName}</div>
                        <div className="text-[11px] text-slate-400 font-mono-numbers">
                          {inv.invoiceNumber}
                          {inv.priority === 'urgent' && (
                            <span className="text-rose-600 font-bold ml-1.5">· KILAT</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span className={`text-[11px] font-bold shrink-0 ${prod.color}`}>{prod.label}</span>
                  </div>

                  {/* Estimate */}
                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mb-3">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    <span>Estimasi · {inv.estimatedCompletion || '-'}</span>
                  </div>

                  {/* Items List */}
                  <div className="bg-[#F8F9FC] border border-slate-100 rounded-xl p-3 space-y-2 mb-3">
                    {inv.items.map((it) => (
                      <div key={it.id} className="text-xs">
                        <div className="font-semibold text-slate-900">{it.name}</div>
                        {it.description && <div className="text-slate-500 text-[11px]">{it.description}</div>}
                        <div className="flex flex-wrap gap-x-3 text-[11px] text-slate-500 mt-0.5 font-mono-numbers">
                          <span>Qty <strong className="text-slate-800">{it.quantity} {it.unit}</strong></span>
                          {it.dimensions && <span>{it.dimensions}</span>}
                          {it.finishing && <span className="text-[#5B4DF4] font-sans font-medium">{it.finishing}</span>}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Attached Design Files */}
                  {inv.designFiles?.length > 0 && (
                    <div className="mb-3 space-y-1.5 text-xs">
                      <div className="font-semibold text-[#5B4DF4] text-[11px] flex items-center gap-1.5">
                        <UploadCloud className="w-3.5 h-3.5" />
                        <span>File Desain ({inv.designFiles.length})</span>
                      </div>
                      {inv.designFiles.map((df) => (
                        <div key={df.id} className="flex justify-between items-center text-[11px] text-slate-700 bg-[#F4F5F9] px-3 py-1.5 rounded-lg">
                          <span className="truncate mr-2 font-medium">{df.originalName}</span>
                          <a
                            href={df.url}
                            target="_blank"
                            rel="noreferrer"
                            download
                            className="neu-btn p-1 text-[#5B4DF4] rounded-md shrink-0"
                            title="Unduh Desain"
                          >
                            <Download className="w-3 h-3" />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}

                  {inv.customerNotes && (
                    <div className="text-[11px] text-amber-800 bg-amber-50/85 px-3 py-2 rounded-xl border border-amber-200/70">
                      <strong>Catatan:</strong> {inv.customerNotes}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectInvoice(inv)}
                    className="neu-btn px-3.5 py-1.5 rounded-full text-[11px] text-slate-700 font-semibold cursor-pointer"
                  >
                    Detail
                  </button>

                  <div className="flex items-center gap-1.5">
                    {['wait_confirm', 'wait_dp', 'queued'].includes(inv.productionStatus) && (
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleAdvanceStatus(inv, 'in_progress', 'Proses cetak dimulai')}
                        disabled={isUpdating}
                        className="neu-btn-primary text-white font-semibold text-xs px-4 py-2 rounded-full flex items-center gap-1.5 cursor-pointer"
                      >
                        <Play className="w-3 h-3" />
                        <span>Mulai Cetak</span>
                      </motion.button>
                    )}

                    {inv.productionStatus === 'in_progress' && (
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleAdvanceStatus(inv, 'finishing', 'Pencetakan selesai, masuk tahap finishing')}
                        disabled={isUpdating}
                        className="neu-btn-primary text-white font-semibold text-xs px-4 py-2 rounded-full flex items-center gap-1.5 cursor-pointer"
                      >
                        <ArrowRight className="w-3 h-3" />
                        <span>Finishing</span>
                      </motion.button>
                    )}

                    {inv.productionStatus === 'finishing' && (
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleAdvanceStatus(inv, 'ready_pickup', 'Barang selesai dan siap diambil di toko')}
                        disabled={isUpdating}
                        className="neu-btn-emerald text-white font-semibold text-xs px-4 py-2 rounded-full flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Siap Diambil</span>
                      </motion.button>
                    )}

                    {(inv.productionStatus === 'ready_pickup' || inv.productionStatus === 'delivering') && (
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        onClick={() => handleAdvanceStatus(inv, 'completed', 'Barang telah diserahkan ke pelanggan')}
                        disabled={isUpdating}
                        className="btn-obsidian text-white font-semibold text-xs px-4 py-2 rounded-full flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        <span>Selesai</span>
                      </motion.button>
                    )}
                  </div>
                </div>
              </BentoCard>
            );
          })
        )}
      </div>
    </motion.div>
  );
};
