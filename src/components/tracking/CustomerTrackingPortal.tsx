import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from '../../firebase';
import { api } from '../../services/api';
import { StoreProfile } from '../../types';
import {
  formatRupiah,
  formatDateTime,
  getProductionStatusLabel,
  getPaymentStatusLabel,
  generateWhatsAppLink,
} from '../../utils/formatters';
import {
  DOCUMENT_STAGES,
  getEffectiveDocumentStage,
  getDocumentStageIndex,
  getDocumentStageMeta,
  getStageDisplayNumber,
  getTrackingPortalUrl,
} from '../../utils/documentFlow';
import {
  Search,
  UploadCloud,
  CheckCircle2,
  Clock,
  FileText,
  AlertCircle,
  Download,
  MessageCircle,
  ShieldCheck,
  RefreshCw,
  X,
  QrCode,
  Copy,
  Check,
  Printer,
  Layers,
  CreditCard,
  ArrowRight,
  PackageCheck,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AnimatedNumber, BENTO_EASE, bentoContainerVariants } from '../ui/MotionPrimitives';

interface Props {
  initialCode?: string;
  standalone?: boolean;
  onClose?: () => void;
}

const PRODUCTION_STAGES = [
  { key: 'wait_confirm', shortLabel: 'Masuk', label: 'Pesanan Masuk', pct: 16, barHeight: 34 },
  { key: 'queued', shortLabel: 'Antrean', label: 'Antrean Cetak', pct: 33, barHeight: 48 },
  { key: 'in_progress', shortLabel: 'Dicetak', label: 'Sedang Dicetak', pct: 55, barHeight: 68 },
  { key: 'finishing', shortLabel: 'Finishing', label: 'Finishing & QC', pct: 75, barHeight: 82 },
  { key: 'ready_pickup', shortLabel: 'Siap Ambil', label: 'Siap Diambil', pct: 90, barHeight: 92 },
  { key: 'completed', shortLabel: 'Selesai', label: 'Pesanan Selesai', pct: 100, barHeight: 100 },
];

function getStageIndex(status: string): number {
  switch (status) {
    case 'wait_confirm':
    case 'wait_dp':
      return 0;
    case 'queued':
      return 1;
    case 'in_progress':
      return 2;
    case 'finishing':
      return 3;
    case 'ready_pickup':
    case 'delivering':
      return 4;
    case 'completed':
      return 5;
    default:
      return 0;
  }
}

export const CustomerTrackingPortal: React.FC<Props> = ({
  initialCode = '',
  standalone = false,
  onClose,
}) => {
  const [searchCode, setSearchCode] = useState(initialCode);
  const [order, setOrder] = useState<any>(null);
  const [shopProfile, setShopProfile] = useState<Partial<StoreProfile> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploaderName, setUploaderName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [signingInCustomer, setSigningInCustomer] = useState(false);

  const [copiedLink, setCopiedLink] = useState(false);
  const [activeChartBar, setActiveChartBar] = useState<number | null>(null);
  const [paymentFocus, setPaymentFocus] = useState<'paid' | 'remaining' | null>(null);

  useEffect(() => {
    api.getProfile().then((p) => setShopProfile(p)).catch(() => {});
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser?.displayName && !uploaderName) {
        setUploaderName(fbUser.displayName);
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (initialCode) {
      setSearchCode(initialCode);
      handleSearch(initialCode);
    }
  }, [initialCode]);

  const handleSearch = async (codeToSearch?: string) => {
    const code = (codeToSearch || searchCode).trim();
    if (!code) {
      setError('Masukkan Nomor Invoice atau Kode Lacak terlebih dahulu.');
      setShakeKey((k) => k + 1);
      return;
    }

    setLoading(true);
    setError(null);
    setUploadSuccess(null);
    setActiveChartBar(null);

    try {
      const data = await api.getTracking(code);
      setOrder(data);
      if (data.shopProfile) setShopProfile(data.shopProfile);
      if (data.customerName && !uploaderName) {
        setUploaderName(data.customerName);
      }
      if (data.productionStatus === 'ready_pickup' || data.productionStatus === 'completed') {
        confetti({
          particleCount: 70,
          spread: 65,
          origin: { y: 0.6 },
        });
      }
    } catch (err: any) {
      setError(err.message || 'Pesanan tidak ditemukan. Periksa kembali kode lacak Anda.');
      setOrder(null);
      setShakeKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  const handleCustomerGoogleSignIn = async () => {
    setSigningInCustomer(true);
    setError(null);
    try {
      const fbUser = await api.signInCustomerWithGoogle();
      setFirebaseUser(fbUser);
      if (fbUser.displayName && !uploaderName) {
        setUploaderName(fbUser.displayName);
      }
      if (order?.trackingCode) {
        const refreshed = await api.getTracking(order.trackingCode);
        setOrder(refreshed);
      }
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user') {
        setError('Login Google dibatalkan.');
      } else {
        setError(err?.message || 'Gagal masuk dengan akun Google.');
      }
    } finally {
      setSigningInCustomer(false);
    }
  };

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) {
      setError('Pilih file desain terlebih dahulu.');
      return;
    }

    setUploading(true);
    setError(null);

    try {
      await api.uploadDesignFile(
        order.trackingCode,
        uploadFile,
        uploadNotes,
        uploaderName || order.customerName,
        false
      );

      setUploadSuccess(`File "${uploadFile.name}" berhasil dikirim ke bagian produksi.`);
      setUploadFile(null);
      setUploadNotes('');

      const refreshed = await api.getTracking(order.trackingCode);
      setOrder(refreshed);

      confetti({ particleCount: 55, spread: 70 });
    } catch (err: any) {
      setError(err.message || 'Gagal mengunggah file.');
    } finally {
      setUploading(false);
    }
  };

  const activeShop = order?.shopProfile || shopProfile;
  const currentStageIdx = order ? getStageIndex(order.productionStatus) : 0;
  const progressPercent = order ? (order.isCanceled ? 0 : PRODUCTION_STAGES[currentStageIdx]?.pct || 0) : 0;
  const prodStatus = order ? getProductionStatusLabel(order.productionStatus) : null;
  const payStatus = order ? getPaymentStatusLabel(order.paymentStatus) : null;
  const docStage = order ? getEffectiveDocumentStage(order) : 'sales_order';
  const docStageIdx = getDocumentStageIndex(docStage);
  const docMeta = getDocumentStageMeta(docStage);

  const shareUrl = getTrackingPortalUrl(order?.trackingCode || '', activeShop);

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  // Payment Donut calculations
  const grandTotal = Number(order?.grandTotal) || 0;
  const totalPaid = Number(order?.totalPaid) || 0;
  const remaining = Number(order?.remainingBalance) || 0;
  const paidPct = grandTotal > 0 ? Math.min(100, Math.round((totalPaid / grandTotal) * 100)) : 0;
  const remainingPct = Math.max(0, 100 - paidPct);

  const ringRadius = 46;
  const ringCirc = 2 * Math.PI * ringRadius;
  const progressDashOffset = ringCirc - (progressPercent / 100) * ringCirc;

  const donutRadius = 44;
  const donutCirc = 2 * Math.PI * donutRadius;
  const paidArcLength = (paidPct / 100) * donutCirc;
  const remainArcLength = (remainingPct / 100) * donutCirc;

  // Map statusHistory entries to each stage bar index
  const stageHistoryMap = useMemo(() => {
    const map: Record<number, any> = {};
    if (order?.statusHistory) {
      for (const h of order.statusHistory) {
        const idx = getStageIndex(h.status);
        map[idx] = h;
      }
    }
    return map;
  }, [order?.statusHistory]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen relative overflow-x-clip bg-[#F4F6FB] text-slate-800">
        {/* Ambient Floating Gradient Orbs (transform-only GPU animation) */}
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0" aria-hidden="true">
          <motion.div
            animate={{ x: [0, 28, -12, 0], y: [0, -24, 16, 0], scale: [1, 1.06, 0.96, 1] }}
            transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -top-24 -left-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-indigo-300/25 blur-3xl"
          />
          <motion.div
            animate={{ x: [0, -30, 18, 0], y: [0, 22, -16, 0], scale: [1, 0.94, 1.08, 1] }}
            transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute top-1/3 -right-24 w-72 h-72 sm:w-[420px] sm:h-[420px] rounded-full bg-sky-300/25 blur-3xl"
          />
          <motion.div
            animate={{ x: [0, 20, -18, 0], y: [0, -18, 22, 0] }}
            transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -bottom-24 left-1/4 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-emerald-300/20 blur-3xl"
          />
        </div>

        {/* Sticky Minimal Header */}
        <header className="sticky top-0 z-40 bg-white/88 backdrop-blur-md border-b border-slate-200/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {activeShop?.logoUrl ? (
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-hidden border border-slate-200 bg-white shrink-0 shadow-xs">
                  <img
                    src={activeShop.logoUrl}
                    alt={activeShop.name || 'Logo Toko'}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : (
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#5B4DF4] text-white font-display font-extrabold text-base flex items-center justify-center shrink-0 shadow-sm shadow-indigo-500/25">
                  {(activeShop?.name || 'R').charAt(0).toUpperCase()}.
                </div>
              )}
              <div className="min-w-0">
                <div className="font-display text-sm sm:text-base font-extrabold text-slate-900 tracking-tight truncate leading-tight">
                  {activeShop?.name || 'RFD STORE'}
                </div>
                <div className="text-[11px] text-slate-500 truncate">
                  Portal Lacak Pesanan
                  {activeShop?.operatingHours ? ` · ${activeShop.operatingHours}` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {order && (
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="neu-btn px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer whitespace-nowrap min-h-[40px]"
                  title="Salin link portal lacak ini"
                >
                  {copiedLink ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#5B4DF4]" />
                  )}
                  <span className="hidden sm:inline">{copiedLink ? 'Link Tersalin' : 'Salin Link'}</span>
                </button>
              )}

              {!standalone && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="neu-btn px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer flex items-center gap-1.5 whitespace-nowrap min-h-[40px]"
                  title="Kembali ke Aplikasi"
                >
                  <X className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Tutup</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-9 space-y-6">
          {/* Hero & Search Section */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: BENTO_EASE }}
            className={order ? '' : 'pt-2 sm:pt-6 text-center'}
          >
            {!order && (
              <div className="max-w-2xl mx-auto mb-6 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#5B4DF4]">
                  Live Order Tracker · {activeShop?.name || 'RFD STORE'}
                </div>
                <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.1]">
                  Lacak Progres Cetak Secara Langsung
                </h1>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl mx-auto">
                  Pantau grafik tahapan produksi, status dokumen Sales Order hingga Faktur Penjualan, serta unggah file desain kapan saja dari ponsel Anda.
                </p>
              </div>
            )}

            {/* Animated Search Bar Card */}
            <motion.div
              key={shakeKey}
              animate={error ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
              transition={{ duration: 0.35 }}
              className={`bg-white/95 backdrop-blur-md border border-white rounded-2xl shadow-lg shadow-slate-200/60 p-3 sm:p-4 ${
                order ? 'w-full' : 'max-w-2xl mx-auto'
              }`}
            >
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchCode}
                    onChange={(e) => setSearchCode(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder="Masukkan Nomor Invoice atau Kode Lacak (mis: RFD-4192)"
                    className="w-full bg-[#F4F5F9] border border-transparent focus:border-[#5B4DF4]/45 focus:bg-white rounded-xl pl-11 pr-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:outline-none font-mono-numbers transition-all min-h-[48px]"
                  />
                </div>
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  whileHover={{ scale: 1.01 }}
                  type="button"
                  onClick={() => handleSearch()}
                  disabled={loading}
                  className="neu-btn-primary disabled:opacity-60 text-white font-semibold text-sm px-6 py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 min-h-[48px]"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Mencari...</span>
                    </>
                  ) : (
                    <>
                      <span>Lacak Pesanan</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </motion.button>
              </div>

              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-rose-700 text-xs font-medium text-left"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{error}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>

            {/* Empty State Feature Preview Strip */}
            {!order && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.15, ease: BENTO_EASE }}
                className="max-w-4xl mx-auto mt-8 sm:mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left"
              >
                {[
                  {
                    icon: Search,
                    step: '01',
                    title: 'Masukkan Kode Lacak',
                    desc: 'Gunakan kode di struk, WhatsApp, atau email dari kasir kami.',
                    tone: 'bg-[#EEF0FF] text-[#5B4DF4]',
                  },
                  {
                    icon: Layers,
                    step: '02',
                    title: 'Grafik Produksi Live',
                    desc: 'Lihat persentase cetak, tahap dokumen & rincian pembayaran real-time.',
                    tone: 'bg-[#E7F8F2] text-emerald-600',
                  },
                  {
                    icon: UploadCloud,
                    step: '03',
                    title: 'Unggah Desain & Bayar',
                    desc: 'Kirim file siap cetak langsung dan cek rekening / QRIS resmi.',
                    tone: 'bg-sky-50 text-sky-600',
                  },
                ].map((card, i) => {
                  const Icon = card.icon;
                  return (
                    <motion.div
                      key={card.step}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: 0.2 + i * 0.08, ease: BENTO_EASE }}
                      whileHover={{ y: -3 }}
                      className="bg-white/90 backdrop-blur-sm border border-white rounded-2xl p-5 shadow-sm shadow-slate-200/50 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.tone}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="font-mono-numbers text-xs font-bold text-slate-300">
                          {card.step}
                        </span>
                      </div>
                      <h3 className="font-display font-bold text-slate-900 text-sm">{card.title}</h3>
                      <p className="text-xs text-slate-500 leading-relaxed">{card.desc}</p>
                    </motion.div>
                  );
                })}
              </motion.div>
            )}
          </motion.section>

          {/* Store Photo Banner on empty state */}
          {!order && activeShop?.storePhotoUrl && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="max-w-4xl mx-auto rounded-2xl overflow-hidden relative h-44 sm:h-56 shadow-md border border-white"
            >
              <img
                src={activeShop.storePhotoUrl}
                alt={activeShop.name || 'Workshop Percetakan'}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent flex items-end p-5 sm:p-6">
                <div className="text-white">
                  <div className="font-display font-extrabold text-lg sm:text-xl">{activeShop.name}</div>
                  <div className="text-xs text-slate-200 mt-0.5">{activeShop.address}</div>
                </div>
              </div>
            </motion.div>
          )}

          {/* LOADED ORDER DASHBOARD */}
          <AnimatePresence mode="wait">
            {order && (
              <motion.div
                key={order.trackingCode}
                variants={bentoContainerVariants}
                initial="hidden"
                animate="visible"
                exit={{ opacity: 0, y: 12 }}
                className="space-y-5"
              >
                {/* HERO SUMMARY CARD */}
                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, ease: BENTO_EASE }}
                  className="bg-white/95 backdrop-blur-md border border-white rounded-2xl p-5 sm:p-6 shadow-md shadow-slate-200/50 space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-slate-900 tracking-tight">
                          {order.invoiceNumber}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-sm font-mono-numbers font-bold text-[#5B4DF4]">
                          {order.trackingCode}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-slate-700">{order.customerName}</span>
                        <span>·</span>
                        <span>{formatDateTime(order.date)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 text-xs">
                      {prodStatus && <span className={`font-bold ${prodStatus.color}`}>{prodStatus.label}</span>}
                      <span className="text-slate-300">·</span>
                      {payStatus && <span className={`font-bold ${payStatus.color}`}>{payStatus.label}</span>}
                      <button
                        type="button"
                        onClick={() => handleSearch(order.trackingCode)}
                        className="neu-btn p-2.5 rounded-xl text-slate-600 hover:text-slate-900 cursor-pointer ml-1"
                        title="Segarkan Status"
                        aria-label="Segarkan Status"
                      >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                  </div>

                  {/* Paper.id Document Journey Strip */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-600">
                        Tahap Dokumen · <strong className={docMeta.textColor}>{docMeta.label}</strong>
                      </span>
                      <span className="font-mono-numbers text-[11px] text-slate-500">
                        No. {getStageDisplayNumber(order, docStage)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {DOCUMENT_STAGES.map((st, idx) => {
                        const isDone = idx < docStageIdx || (docStage === 'sales_invoice' && idx === 3);
                        const isCurrent = idx === docStageIdx;
                        return (
                          <motion.div
                            key={st.key}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: idx * 0.06 }}
                            className={`rounded-xl px-3 py-2.5 border transition-colors ${
                              isDone
                                ? 'bg-emerald-50/70 border-emerald-200'
                                : isCurrent
                                ? 'bg-[#EEF0FF] border-indigo-200'
                                : 'bg-slate-50 border-slate-100'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px] font-semibold">
                              <span
                                className={
                                  isDone ? 'text-emerald-700' : isCurrent ? 'text-[#5B4DF4]' : 'text-slate-400'
                                }
                              >
                                {st.step}. {st.prefix}
                              </span>
                              {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                            </div>
                            <div
                              className={`text-xs font-bold mt-0.5 truncate ${
                                isDone ? 'text-emerald-800' : isCurrent ? 'text-[#5B4DF4]' : 'text-slate-500'
                              }`}
                            >
                              {st.shortLabel}
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>

                {/* INTERACTIVE ANIMATED CHARTS ROW (3 Responsive Cards) */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
                  {/* Chart 1: Animated Production Progress Ring Gauge */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.08, ease: BENTO_EASE }}
                    className="md:col-span-4 bg-white/95 border border-white rounded-2xl p-5 shadow-sm shadow-slate-200/50 flex flex-col items-center text-center justify-between"
                  >
                    <div className="w-full flex items-center justify-between text-left mb-2">
                      <div>
                        <h3 className="font-display font-bold text-slate-900 text-sm">Progres Cetak</h3>
                        <p className="text-[11px] text-slate-500">Status pengerjaan real-time</p>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center shrink-0">
                        <Printer className="w-4 h-4" />
                      </div>
                    </div>

                    <div className="relative w-36 h-36 my-2 flex items-center justify-center">
                      <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120" aria-label={`Progres produksi ${progressPercent}%`}>
                        <defs>
                          <linearGradient id="progressRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#5B4DF4" />
                            <stop offset="55%" stopColor="#0EA5E9" />
                            <stop offset="100%" stopColor="#10B981" />
                          </linearGradient>
                        </defs>
                        <circle
                          cx="60"
                          cy="60"
                          r={ringRadius}
                          fill="none"
                          stroke="#EEF2F6"
                          strokeWidth="11"
                        />
                        <motion.circle
                          cx="60"
                          cy="60"
                          r={ringRadius}
                          fill="none"
                          stroke="url(#progressRingGrad)"
                          strokeWidth="11"
                          strokeLinecap="round"
                          strokeDasharray={ringCirc}
                          initial={{ strokeDashoffset: ringCirc }}
                          animate={{ strokeDashoffset: progressDashOffset }}
                          transition={{ duration: 1.0, ease: BENTO_EASE }}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="font-display text-3xl font-extrabold text-slate-900 tabular-nums leading-none">
                          <AnimatedNumber value={progressPercent} />%
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500 mt-1">
                          Tahap {currentStageIdx + 1}/{PRODUCTION_STAGES.length}
                        </span>
                      </div>
                    </div>

                    <div className="w-full bg-[#F4F6FB] rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-center gap-2 text-slate-700 font-semibold">
                      {progressPercent >= 100 ? (
                        <PackageCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                      <span className="truncate">
                        {order.estimatedCompletion
                          ? `Estimasi: ${order.estimatedCompletion}`
                          : PRODUCTION_STAGES[currentStageIdx]?.label}
                      </span>
                    </div>
                  </motion.div>

                  {/* Chart 2: Animated Payment Breakdown Donut */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.14, ease: BENTO_EASE }}
                    className="md:col-span-4 bg-white/95 border border-white rounded-2xl p-5 shadow-sm shadow-slate-200/50 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <h3 className="font-display font-bold text-slate-900 text-sm">Rasio Pembayaran</h3>
                        <p className="text-[11px] text-slate-500">Perbandingan terbayar & sisa</p>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-[#E7F8F2] text-emerald-600 flex items-center justify-center shrink-0">
                        <CreditCard className="w-4 h-4" />
                      </div>
                    </div>

                    <div className="flex items-center justify-center my-2">
                      <div className="relative w-32 h-32 flex items-center justify-center">
                        <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120" aria-label={`Pembayaran ${paidPct}% lunas`}>
                          <circle cx="60" cy="60" r={donutRadius} fill="none" stroke="#F1F5F9" strokeWidth="14" />
                          {/* Remaining slice */}
                          {remainingPct > 0 && (
                            <motion.circle
                              cx="60"
                              cy="60"
                              r={donutRadius}
                              fill="none"
                              stroke={paymentFocus === 'paid' ? '#E2E8F0' : '#F43F5E'}
                              strokeWidth={paymentFocus === 'remaining' ? '16' : '13'}
                              strokeLinecap="butt"
                              strokeDasharray={`${remainArcLength} ${donutCirc}`}
                              strokeDashoffset={-paidArcLength}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ duration: 0.7, delay: 0.25 }}
                              className="transition-all duration-200 cursor-pointer"
                              onMouseEnter={() => setPaymentFocus('remaining')}
                              onMouseLeave={() => setPaymentFocus(null)}
                            />
                          )}
                          {/* Paid slice */}
                          {paidPct > 0 && (
                            <motion.circle
                              cx="60"
                              cy="60"
                              r={donutRadius}
                              fill="none"
                              stroke={paymentFocus === 'remaining' ? '#CBD5E1' : '#10B981'}
                              strokeWidth={paymentFocus === 'paid' ? '16' : '13'}
                              strokeLinecap="butt"
                              initial={{ strokeDasharray: `0 ${donutCirc}` }}
                              animate={{ strokeDasharray: `${paidArcLength} ${donutCirc}` }}
                              transition={{ duration: 0.9, ease: BENTO_EASE }}
                              className="transition-all duration-200 cursor-pointer"
                              onMouseEnter={() => setPaymentFocus('paid')}
                              onMouseLeave={() => setPaymentFocus(null)}
                            />
                          )}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                          <span className="font-display text-2xl font-extrabold text-slate-900 tabular-nums leading-none">
                            {paymentFocus === 'remaining' ? `${remainingPct}%` : `${paidPct}%`}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 mt-1">
                            {paymentFocus === 'remaining' ? 'Sisa' : 'Terbayar'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <button
                        type="button"
                        onMouseEnter={() => setPaymentFocus('paid')}
                        onMouseLeave={() => setPaymentFocus(null)}
                        onClick={() => setPaymentFocus(paymentFocus === 'paid' ? null : 'paid')}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                          paymentFocus === 'paid' ? 'bg-emerald-50' : 'bg-[#F8F9FC] hover:bg-emerald-50/60'
                        }`}
                      >
                        <span className="flex items-center gap-2 text-slate-700 font-medium">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                          Sudah Dibayar
                        </span>
                        <span className="font-mono-numbers font-bold text-emerald-700">
                          {formatRupiah(totalPaid)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onMouseEnter={() => setPaymentFocus('remaining')}
                        onMouseLeave={() => setPaymentFocus(null)}
                        onClick={() => setPaymentFocus(paymentFocus === 'remaining' ? null : 'remaining')}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-colors cursor-pointer ${
                          paymentFocus === 'remaining' ? 'bg-rose-50' : 'bg-[#F8F9FC] hover:bg-rose-50/60'
                        }`}
                      >
                        <span className="flex items-center gap-2 text-slate-700 font-medium">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                          Sisa Tagihan
                        </span>
                        <span className={`font-mono-numbers font-bold ${remaining > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {remaining > 0 ? formatRupiah(remaining) : 'Lunas'}
                        </span>
                      </button>
                    </div>
                  </motion.div>

                  {/* Chart 3: Interactive Stage Progression Bar Chart */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.2, ease: BENTO_EASE }}
                    className="md:col-span-4 bg-white/95 border border-white rounded-2xl p-5 shadow-sm shadow-slate-200/50 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h3 className="font-display font-bold text-slate-900 text-sm">Grafik Tahapan</h3>
                        <p className="text-[11px] text-slate-500">Ketuk batang untuk detail waktu</p>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                        <Layers className="w-4 h-4" />
                      </div>
                    </div>

                    <div className="h-36 flex items-end justify-between gap-2 px-1 pt-4 pb-2 border-b border-slate-100">
                      {PRODUCTION_STAGES.map((st, idx) => {
                        const isDone = idx < currentStageIdx;
                        const isCurrent = idx === currentStageIdx;
                        const isSelected = activeChartBar === idx;
                        return (
                          <button
                            key={st.key}
                            type="button"
                            onClick={() => setActiveChartBar(activeChartBar === idx ? null : idx)}
                            onMouseEnter={() => setActiveChartBar(idx)}
                            className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer focus:outline-none"
                            aria-label={`${st.label} ${isDone ? 'selesai' : isCurrent ? 'aktif' : 'menunggu'}`}
                          >
                            <motion.div
                              initial={{ scaleY: 0 }}
                              animate={{ scaleY: 1 }}
                              transition={{ duration: 0.55, delay: 0.1 + idx * 0.07, ease: BENTO_EASE }}
                              style={{ height: `${st.barHeight}%`, originY: 1 }}
                              className={`w-full max-w-[30px] rounded-t-lg transition-all ${
                                isCurrent
                                  ? 'bg-gradient-to-t from-[#5B4DF4] to-sky-400 shadow-md shadow-indigo-500/25'
                                  : isDone
                                  ? 'bg-gradient-to-t from-emerald-500 to-teal-400'
                                  : 'bg-slate-100 group-hover:bg-slate-200'
                              } ${isSelected ? 'ring-2 ring-indigo-300 ring-offset-1' : ''}`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-6 gap-1 pt-2 text-center">
                      {PRODUCTION_STAGES.map((st, idx) => (
                        <span
                          key={st.key}
                          className={`text-[10px] leading-tight truncate ${
                            idx === currentStageIdx
                              ? 'font-bold text-[#5B4DF4]'
                              : idx < currentStageIdx
                              ? 'font-semibold text-emerald-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {st.shortLabel}
                        </span>
                      ))}
                    </div>

                    <div className="mt-3 bg-[#F4F6FB] rounded-xl px-3.5 py-2.5 text-[11px] min-h-[44px] flex items-center justify-between gap-2">
                      {(() => {
                        const focusIdx = activeChartBar !== null ? activeChartBar : currentStageIdx;
                        const focusStage = PRODUCTION_STAGES[focusIdx];
                        const hist = stageHistoryMap[focusIdx];
                        return (
                          <>
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 truncate">{focusStage.label}</div>
                              <div className="text-slate-500 truncate">
                                {hist?.note || (focusIdx < currentStageIdx ? 'Tahap telah diselesaikan' : focusIdx === currentStageIdx ? 'Sedang berlangsung' : 'Menunggu antrean')}
                              </div>
                            </div>
                            <span className="font-mono-numbers font-bold text-[#5B4DF4] shrink-0">
                              {hist?.timestamp ? formatDateTime(hist.timestamp).split(' ')[0] : `${focusStage.pct}%`}
                            </span>
                          </>
                        );
                      })()}
                    </div>
                  </motion.div>
                </div>

                {/* RESPONSIVE ANIMATED PRODUCTION TIMELINE */}
                <motion.div
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.24, ease: BENTO_EASE }}
                  className="bg-white/95 border border-white rounded-2xl p-5 sm:p-6 shadow-sm shadow-slate-200/50"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                    <h3 className="font-display font-bold text-slate-900 text-base">
                      Linimasa Pengerjaan Pesanan
                    </h3>
                    <span className="text-xs font-mono-numbers font-semibold text-[#5B4DF4]">
                      {progressPercent}% Selesai
                    </span>
                  </div>

                  {/* Desktop Horizontal Rail */}
                  <div className="hidden sm:block relative pt-1">
                    <div className="absolute top-5 left-8 right-8 h-1.5 bg-slate-100 rounded-full" />
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: currentStageIdx / (PRODUCTION_STAGES.length - 1) }}
                      transition={{ duration: 0.9, ease: BENTO_EASE }}
                      style={{ originX: 0 }}
                      className="absolute top-5 left-8 right-8 h-1.5 bg-gradient-to-r from-[#5B4DF4] via-sky-500 to-emerald-500 rounded-full"
                    />
                    <div className="grid grid-cols-6 gap-2 relative z-10">
                      {PRODUCTION_STAGES.map((st, idx) => {
                        const isPast = idx < currentStageIdx;
                        const isCurrent = idx === currentStageIdx;
                        return (
                          <div key={st.key} className="flex flex-col items-center text-center">
                            <motion.div
                              initial={{ scale: 0.7, opacity: 0 }}
                              animate={{ scale: isCurrent ? 1.12 : 1, opacity: 1 }}
                              transition={{ type: 'spring', stiffness: 320, damping: 22, delay: idx * 0.06 }}
                              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold mb-2 ${
                                isCurrent
                                  ? 'bg-[#5B4DF4] text-white ring-4 ring-indigo-100 shadow-md'
                                  : isPast
                                  ? 'bg-emerald-500 text-white shadow-sm'
                                  : 'bg-white border-2 border-slate-200 text-slate-400'
                              }`}
                            >
                              {isPast ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                            </motion.div>
                            <span
                              className={`text-xs font-semibold leading-tight ${
                                isCurrent ? 'text-[#5B4DF4]' : isPast ? 'text-slate-800' : 'text-slate-400'
                              }`}
                            >
                              {st.shortLabel}
                            </span>
                            {stageHistoryMap[idx]?.timestamp && (
                              <span className="text-[10px] text-slate-400 font-mono-numbers mt-0.5">
                                {formatDateTime(stageHistoryMap[idx].timestamp).slice(0, 12)}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Mobile Vertical Connected Timeline */}
                  <div className="sm:hidden space-y-0">
                    {PRODUCTION_STAGES.map((st, idx) => {
                      const isPast = idx < currentStageIdx;
                      const isCurrent = idx === currentStageIdx;
                      const isLast = idx === PRODUCTION_STAGES.length - 1;
                      const hist = stageHistoryMap[idx];
                      return (
                        <div key={st.key} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <motion.div
                              initial={{ scale: 0.75 }}
                              animate={{ scale: isCurrent ? 1.08 : 1 }}
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                isCurrent
                                  ? 'bg-[#5B4DF4] text-white ring-4 ring-indigo-100'
                                  : isPast
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-slate-100 text-slate-400'
                              }`}
                            >
                              {isPast ? <CheckCircle2 className="w-3.5 h-3.5" /> : idx + 1}
                            </motion.div>
                            {!isLast && (
                              <div
                                className={`w-0.5 flex-1 min-h-[24px] my-1 rounded-full ${
                                  isPast ? 'bg-emerald-400' : 'bg-slate-200'
                                }`}
                              />
                            )}
                          </div>
                          <div className="pb-4 min-w-0 flex-1">
                            <div
                              className={`text-sm font-bold leading-snug ${
                                isCurrent ? 'text-[#5B4DF4]' : isPast ? 'text-slate-800' : 'text-slate-400'
                              }`}
                            >
                              {st.label}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {hist?.note || (isCurrent ? 'Tahap aktif saat ini' : isPast ? 'Selesai' : 'Menunggu')}
                            </div>
                            {hist?.timestamp && (
                              <div className="text-[10px] text-slate-400 font-mono-numbers mt-0.5">
                                {formatDateTime(hist.timestamp)}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>

                {/* DETAILS GRID: Items + Payment Info */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  {/* Items List */}
                  <div className="md:col-span-7 bg-white/95 border border-white rounded-2xl p-5 sm:p-6 shadow-sm shadow-slate-200/50">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-display font-bold text-slate-900 text-base">
                        Rincian Item Pesanan
                      </h3>
                      <div className="w-9 h-9 rounded-xl bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center">
                        <FileText className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {(order.items || []).map((it: any, idx: number) => (
                        <div key={idx} className="py-3 first:pt-0 last:pb-0 text-xs">
                          <div className="font-bold text-slate-900 text-sm">{it.name}</div>
                          {it.description && <div className="text-slate-500 mt-0.5">{it.description}</div>}
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-slate-500 text-[11px] font-mono-numbers">
                            <span>
                              Qty <strong className="text-slate-800">{it.quantity} {it.unit}</strong>
                            </span>
                            {it.dimensions && (
                              <span>
                                Ukuran <strong className="text-slate-800">{it.dimensions}</strong>
                              </span>
                            )}
                            {it.finishing && (
                              <span>
                                Finishing <strong className="text-slate-800">{it.finishing}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Bank / QRIS / WhatsApp */}
                  <div className="md:col-span-5 bg-white/95 border border-white rounded-2xl p-5 sm:p-6 shadow-sm shadow-slate-200/50 flex flex-col justify-between gap-4">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display font-bold text-slate-900 text-base">Pembayaran Resmi</h3>
                        <div className="w-9 h-9 rounded-xl bg-[#E7F8F2] text-emerald-600 flex items-center justify-center">
                          <ShieldCheck className="w-4 h-4" />
                        </div>
                      </div>

                      <div className="space-y-2 text-xs">
                        <div className="flex justify-between py-1.5 border-b border-slate-100 text-slate-600">
                          <span>Total Tagihan</span>
                          <span className="font-bold font-mono-numbers text-slate-900 text-sm">
                            {formatRupiah(grandTotal)}
                          </span>
                        </div>
                        <div className="flex justify-between py-1.5 border-b border-slate-100 text-emerald-700">
                          <span>Sudah Dibayar</span>
                          <span className="font-bold font-mono-numbers">{formatRupiah(totalPaid)}</span>
                        </div>
                        <div className="flex justify-between py-1.5 text-rose-600">
                          <span>Sisa Tagihan</span>
                          <span className="font-bold font-mono-numbers text-sm">
                            {remaining > 0 ? formatRupiah(remaining) : 'LUNAS'}
                          </span>
                        </div>
                      </div>

                      {remaining > 0 && activeShop?.bankAccounts && activeShop.bankAccounts.length > 0 && (
                        <div className="p-3.5 bg-[#F8F9FC] border border-slate-100 rounded-xl text-xs space-y-2">
                          <div className="font-semibold text-slate-700 text-[11px]">
                            Rekening Transfer Resmi
                          </div>
                          {activeShop.bankAccounts.map((b: any) => (
                            <div key={b.id} className="font-mono-numbers text-slate-800">
                              <strong className="text-[#5B4DF4]">{b.bank}</strong> · {b.accountNumber}
                              <div className="text-[11px] text-slate-500 font-sans">a.n {b.holderName}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      {remaining > 0 && activeShop?.qrisUrl && (
                        <div className="p-3.5 bg-[#F8F9FC] border border-slate-100 rounded-xl flex items-center gap-3">
                          <img
                            src={activeShop.qrisUrl}
                            alt="QRIS Toko"
                            className="w-20 h-20 rounded-xl bg-white p-1 border border-slate-200 object-contain shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="text-[11px] text-slate-600 leading-relaxed">
                            <div className="font-bold text-slate-900 flex items-center gap-1 mb-0.5">
                              <QrCode className="w-3.5 h-3.5 text-[#5B4DF4]" />
                              <span>Bayar via QRIS</span>
                            </div>
                            Scan QRIS ini, lalu kirim bukti pembayaran ke WhatsApp kasir kami.
                          </div>
                        </div>
                      )}
                    </div>

                    <a
                      href={generateWhatsAppLink(
                        activeShop?.whatsapp || '089663417979',
                        `Halo ${activeShop?.name || 'RFD STORE'}, saya ingin konfirmasi pesanan ${order.invoiceNumber} (Kode Lacak: ${order.trackingCode}) an. ${order.customerName}.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="neu-btn-emerald w-full text-white font-semibold text-xs py-3 px-4 rounded-xl flex items-center justify-center gap-2 min-h-[44px]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Hubungi Kasir via WhatsApp</span>
                    </a>
                  </div>
                </div>

                {/* DESIGN UPLOAD & STATUS HISTORY ROW */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  {/* Upload Design Files */}
                  <div className="md:col-span-7 bg-white/95 border border-white rounded-2xl p-5 sm:p-6 shadow-sm shadow-slate-200/50">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h3 className="font-display font-bold text-slate-900 text-base">
                          Unggah File Desain Siap Cetak
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          PDF, CDR, AI, PSD, TIFF, PNG, JPG · Maksimal 50 MB
                        </p>
                      </div>
                      <div className="w-9 h-9 rounded-xl bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center shrink-0">
                        <UploadCloud className="w-4 h-4" />
                      </div>
                    </div>

                    {uploadSuccess && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="my-3 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-emerald-800 text-xs font-medium"
                      >
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                        <span>{uploadSuccess}</span>
                      </motion.div>
                    )}

                    {!firebaseUser || !firebaseUser.emailVerified ? (
                      <div className="mt-3 bg-[#F8F9FC] border border-slate-200/70 rounded-2xl p-5 text-center space-y-3">
                        <div className="font-display font-bold text-slate-900 text-sm">
                          Verifikasi Akun Google untuk Unggah File
                        </div>
                        <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                          Masuk singkat menggunakan akun Google agar file desain Anda terhubung aman ke pesanan ini.
                        </p>
                        <motion.button
                          whileTap={{ scale: 0.98 }}
                          type="button"
                          onClick={handleCustomerGoogleSignIn}
                          disabled={signingInCustomer}
                          className="neu-btn-primary disabled:opacity-50 text-white font-semibold text-xs px-5 py-2.5 rounded-xl inline-flex items-center justify-center gap-2.5 cursor-pointer min-h-[44px]"
                        >
                          {signingInCustomer ? (
                            <>
                              <RefreshCw className="w-4 h-4 animate-spin" />
                              <span>Menghubungkan Google...</span>
                            </>
                          ) : (
                            <>
                              <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
                                <svg className="w-3 h-3" viewBox="0 0 24 24" aria-hidden="true">
                                  <path
                                    fill="#4285F4"
                                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                                  />
                                  <path
                                    fill="#34A853"
                                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z"
                                  />
                                  <path
                                    fill="#FBBC05"
                                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                                  />
                                  <path
                                    fill="#EA4335"
                                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                                  />
                                </svg>
                              </span>
                              <span>Masuk dengan Google</span>
                            </>
                          )}
                        </motion.button>
                      </div>
                    ) : (
                      <form onSubmit={handleFileUpload} className="space-y-3.5 mt-3">
                        <div className="text-[11px] bg-indigo-50 text-indigo-800 px-3.5 py-2 rounded-xl">
                          Terverifikasi sebagai <strong>{firebaseUser.email}</strong>
                        </div>

                        <div className="bg-[#F8F9FC] border border-dashed border-slate-300 hover:border-[#5B4DF4] rounded-2xl p-5 text-center transition-colors">
                          <input
                            type="file"
                            id="designFileInput"
                            onChange={(e) => setUploadFile(e.target.files ? e.target.files[0] : null)}
                            className="hidden"
                          />
                          <label htmlFor="designFileInput" className="cursor-pointer flex flex-col items-center">
                            <UploadCloud className="w-8 h-8 text-[#5B4DF4] mb-1.5" />
                            {uploadFile ? (
                              <span className="font-semibold text-[#5B4DF4] text-xs break-all">
                                {uploadFile.name} ({(uploadFile.size / 1024 / 1024).toFixed(2)} MB)
                              </span>
                            ) : (
                              <>
                                <span className="font-semibold text-slate-700 text-xs">
                                  Ketuk untuk memilih file desain
                                </span>
                                <span className="text-[11px] text-slate-400 mt-0.5">
                                  Langsung masuk ke tim produksi
                                </span>
                              </>
                            )}
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Nama Pengirim
                            </label>
                            <input
                              type="text"
                              value={uploaderName}
                              onChange={(e) => setUploaderName(e.target.value)}
                              placeholder="Nama Anda"
                              className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Catatan Tambahan (Opsional)
                            </label>
                            <input
                              type="text"
                              value={uploadNotes}
                              onChange={(e) => setUploadNotes(e.target.value)}
                              placeholder="Misal: Mata ayam 4 sudut"
                              className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-800 focus:outline-none"
                            />
                          </div>
                        </div>

                        <motion.button
                          whileTap={{ scale: 0.98 }}
                          type="submit"
                          disabled={uploading || !uploadFile}
                          className="neu-btn-primary disabled:opacity-50 text-white font-semibold text-xs px-5 py-3 rounded-xl flex items-center justify-center gap-2 cursor-pointer min-h-[44px] w-full sm:w-auto"
                        >
                          {uploading ? (
                            <>
                              <RefreshCw className="w-4 h-4 animate-spin" />
                              <span>Mengunggah...</span>
                            </>
                          ) : (
                            <>
                              <UploadCloud className="w-4 h-4" />
                              <span>Kirim File Desain</span>
                            </>
                          )}
                        </motion.button>
                      </form>
                    )}

                    {order.designFiles && order.designFiles.length > 0 && (
                      <div className="mt-5 pt-4 border-t border-slate-100">
                        <div className="text-xs font-bold text-slate-700 mb-2.5">
                          File Terlampir ({order.designFiles.length})
                        </div>
                        <div className="space-y-2">
                          {order.designFiles.map((df: any) => {
                            const reviewColor =
                              df.status === 'approved'
                                ? 'text-emerald-700'
                                : df.status === 'revision_needed'
                                ? 'text-rose-600'
                                : 'text-[#5B4DF4]';
                            const reviewText =
                              df.status === 'approved'
                                ? 'Siap Cetak'
                                : df.status === 'revision_needed'
                                ? 'Perlu Revisi'
                                : 'Menunggu Cek';

                            return (
                              <div
                                key={df.id}
                                className="p-3 bg-[#F8F9FC] border border-slate-100 rounded-xl flex items-center justify-between text-xs gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-800 truncate">{df.originalName}</div>
                                  <div className="text-[10px] text-slate-500 font-mono-numbers mt-0.5">
                                    {(df.size / 1024 / 1024).toFixed(2)} MB · {formatDateTime(df.uploadedAt)} ·{' '}
                                    <span className={`font-sans font-bold ${reviewColor}`}>{reviewText}</span>
                                  </div>
                                  {df.reviewNote && (
                                    <div className="text-[11px] text-slate-600 mt-0.5">Catatan Tim: {df.reviewNote}</div>
                                  )}
                                </div>
                                {df.blobId || (df.url && df.url.startsWith('#blob:')) ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      api.downloadDesignBlob(
                                        df.blobId || df.url.replace('#blob:', ''),
                                        df.originalName
                                      )
                                    }
                                    className="neu-btn p-2.5 text-[#5B4DF4] rounded-xl shrink-0 cursor-pointer"
                                    title="Unduh File"
                                  >
                                    <Download className="w-4 h-4" />
                                  </button>
                                ) : (
                                  <a
                                    href={df.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    download
                                    className="neu-btn p-2.5 text-[#5B4DF4] rounded-xl shrink-0"
                                    title="Unduh File"
                                  >
                                    <Download className="w-4 h-4" />
                                  </a>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Production History Log */}
                  <div className="md:col-span-5 bg-white/95 border border-white rounded-2xl p-5 sm:p-6 shadow-sm shadow-slate-200/50">
                    <h3 className="font-display font-bold text-slate-900 text-base mb-4">
                      Riwayat Update Produksi
                    </h3>
                    {order.statusHistory && order.statusHistory.length > 0 ? (
                      <div className="space-y-4">
                        {order.statusHistory.map((h: any, idx: number) => (
                          <div key={idx} className="flex items-start gap-3 text-xs">
                            <div className="w-2.5 h-2.5 rounded-full bg-[#5B4DF4] mt-1.5 shrink-0 ring-4 ring-indigo-50" />
                            <div className="flex-1 min-w-0">
                              <div className="font-semibold text-slate-800">
                                {getProductionStatusLabel(h.status).label}
                              </div>
                              {h.note && <div className="text-slate-500 mt-0.5 leading-relaxed">{h.note}</div>}
                              <div className="text-[11px] text-slate-400 mt-0.5 font-mono-numbers">
                                {formatDateTime(h.timestamp)} · {h.userName}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400 py-8 text-center">
                        Belum ada riwayat perubahan status.
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Subtle Footer */}
        <footer className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pb-8 pt-2 text-center text-[11px] text-slate-400">
          {activeShop?.name || 'RFD STORE'}
          {activeShop?.phone ? ` · ${activeShop.phone}` : ''}
          {activeShop?.address ? ` · ${activeShop.address}` : ''}
        </footer>
      </div>
    </MotionConfig>
  );
};
