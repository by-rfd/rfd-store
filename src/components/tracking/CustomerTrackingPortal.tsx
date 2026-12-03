import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from '../../firebase';
import { api } from '../../services/api';
import { StoreProfile } from '../../types';
import { formatRupiah, formatDateTime, getProductionStatusLabel, getPaymentStatusLabel, generateWhatsAppLink } from '../../utils/formatters';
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
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { BentoCard, BENTO_EASE, bentoContainerVariants } from '../ui/MotionPrimitives';

interface Props {
  initialCode?: string;
  onClose?: () => void;
}

export const CustomerTrackingPortal: React.FC<Props> = ({ initialCode = '', onClose }) => {
  const [searchCode, setSearchCode] = useState(initialCode);
  const [order, setOrder] = useState<any>(null);
  const [shopProfile, setShopProfile] = useState<Partial<StoreProfile> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploaderName, setUploaderName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(() => auth.currentUser);
  const [signingInCustomer, setSigningInCustomer] = useState(false);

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
      handleSearch(initialCode);
    }
  }, [initialCode]);

  const handleSearch = async (codeToSearch?: string) => {
    const code = (codeToSearch || searchCode).trim();
    if (!code) {
      setError('Masukkan Nomor Invoice atau Kode Lacak.');
      return;
    }

    setLoading(true);
    setError(null);
    setUploadSuccess(null);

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
          spread: 60,
          origin: { y: 0.6 },
        });
      }
    } catch (err: any) {
      setError(err.message || 'Pesanan tidak ditemukan.');
      setOrder(null);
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

      confetti({ particleCount: 50, spread: 70 });
    } catch (err: any) {
      setError(err.message || 'Gagal mengunggah file.');
    } finally {
      setUploading(false);
    }
  };

  const stages = [
    { key: 'wait_confirm', label: 'Masuk' },
    { key: 'queued', label: 'Antrean' },
    { key: 'in_progress', label: 'Dicetak' },
    { key: 'finishing', label: 'Finishing' },
    { key: 'ready_pickup', label: 'Siap Ambil' },
    { key: 'completed', label: 'Selesai' },
  ];

  const getStageIndex = (status: string) => {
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
  };

  const currentStageIdx = order ? getStageIndex(order.productionStatus) : 0;
  const prodStatus = order ? getProductionStatusLabel(order.productionStatus) : null;
  const payStatus = order ? getPaymentStatusLabel(order.paymentStatus) : null;
  const activeShop = order?.shopProfile || shopProfile;

  return (
    <div className="min-h-screen text-slate-800 p-3 sm:p-5 lg:p-6 flex flex-col items-center">
      <div className="app-shell max-w-5xl w-full rounded-[28px] border border-white/90 overflow-hidden">
        {/* Clean White SaaS Topbar */}
        <header className="bg-white border-b border-slate-100 px-5 sm:px-7 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {activeShop?.logoUrl ? (
              <div className="w-10 h-10 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                <img
                  src={activeShop.logoUrl}
                  alt={activeShop.name || 'Logo Toko'}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#5B4DF4] text-white font-display font-extrabold text-base flex items-center justify-center shrink-0">
                {(activeShop?.name || 'R').charAt(0).toUpperCase()}.
              </div>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
                {activeShop?.name || 'RFD STORE'} · Portal Lacak & Upload Desain
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {activeShop?.operatingHours || 'Pemantauan proses cetak real-time · Sinkronisasi langsung dengan kasir'}
              </p>
            </div>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="neu-btn px-4 py-2 rounded-full text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer shrink-0 flex items-center gap-1.5"
              title="Tutup Portal"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tutup</span>
            </button>
          )}
        </header>

        <div className="bg-[#F8F9FC] p-4 sm:p-6 space-y-5">
          {/* Store Banner Photo if configured */}
          {activeShop?.storePhotoUrl && !order && (
            <div className="bento-card rounded-2xl overflow-hidden relative h-40 sm:h-52">
              <img
                src={activeShop.storePhotoUrl}
                alt={activeShop.name || 'Workshop Percetakan'}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900/75 via-slate-900/20 to-transparent flex items-end p-5 sm:p-6">
                <div className="text-white">
                  <div className="font-display font-extrabold text-lg sm:text-xl">{activeShop.name}</div>
                  <div className="text-xs text-slate-200">{activeShop.address}</div>
                </div>
              </div>
            </div>
          )}

          {/* Search Card */}
          <div className="bento-card rounded-2xl p-5 sm:p-6">
            <label className="block text-xs font-semibold text-slate-600 mb-2.5">
              Nomor Invoice atau Kode Lacak Pesanan
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchCode}
                  onChange={(e) => setSearchCode(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="Contoh: 002/RFD/UTM/0759 atau RFD-4192"
                  className="w-full bg-[#F4F5F9] border border-transparent focus:border-[#5B4DF4]/40 focus:bg-white rounded-full pl-10 pr-4 py-3 text-sm text-slate-800 placeholder-slate-400 focus:outline-none font-mono-numbers transition-all"
                />
              </div>
              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={() => handleSearch()}
                disabled={loading}
                className="neu-btn-primary disabled:opacity-50 text-white font-semibold text-xs sm:text-sm px-6 py-3 rounded-full flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Mencari...
                  </>
                ) : (
                  <>
                    <Search className="w-4 h-4" />
                    Lacak Pesanan
                  </>
                )}
              </motion.button>
            </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-2 text-rose-700 text-xs font-medium"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bento Order Grid */}
        {order && (
          <motion.div
            variants={bentoContainerVariants}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 md:grid-cols-12 gap-5"
          >
            {/* Status Hero Tile (12 cols) */}
            <BentoCard hero className="md:col-span-12 p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200/70">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-slate-900 tracking-tight">
                      {order.invoiceNumber}
                    </span>
                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-sm font-mono-numbers font-bold text-indigo-600">
                      {order.trackingCode}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    {order.customerName} <span aria-hidden="true">·</span> {formatDateTime(order.date)}
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  {prodStatus && <span className={`font-bold ${prodStatus.color}`}>{prodStatus.label}</span>}
                  <span className="text-slate-300">·</span>
                  {payStatus && <span className={`font-bold ${payStatus.color}`}>{payStatus.label}</span>}
                  <button
                    onClick={() => handleSearch(order.trackingCode)}
                    className="neu-btn p-2 rounded-full text-slate-600 cursor-pointer ml-1"
                    title="Perbarui Status"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Real-time Animated Progress Rail */}
              <div className="pt-6">
                <div className="text-xs font-semibold text-slate-600 mb-5">
                  Tahapan Pengerjaan Saat Ini
                </div>
                <div className="relative">
                  <div className="hidden sm:block absolute top-4 left-6 right-6 h-2 neu-inset rounded-full z-0" />
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `calc(${(currentStageIdx / (stages.length - 1)) * 100}% - 12px)` }}
                    transition={{ duration: 0.7, ease: BENTO_EASE }}
                    className="hidden sm:block absolute top-4 left-6 h-2 bg-gradient-to-r from-indigo-500 via-sky-500 to-teal-500 rounded-full z-0"
                  />

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-4 relative z-10">
                    {stages.map((st, idx) => {
                      const isPast = idx < currentStageIdx;
                      const isCurrent = idx === currentStageIdx;
                      return (
                        <div key={st.key} className="flex flex-col items-center text-center">
                          <motion.div
                            initial={{ scale: 0.85 }}
                            animate={{ scale: isCurrent ? 1.1 : 1 }}
                            transition={{ type: 'spring', stiffness: 320, damping: 20 }}
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mb-2 ${
                              isCurrent
                                ? 'neu-btn-primary text-white ring-4 ring-indigo-500/20'
                                : isPast
                                ? 'neu-btn-emerald text-white'
                                : 'neu-surface text-slate-400'
                            }`}
                          >
                            {isPast ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                          </motion.div>
                          <span
                            className={`text-[11px] leading-tight font-medium ${
                              isCurrent ? 'text-indigo-700 font-bold' : isPast ? 'text-slate-800' : 'text-slate-500'
                            }`}
                          >
                            {st.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {order.estimatedCompletion && (
                  <div className="mt-6 bg-white/80 rounded-2xl px-4 py-3 flex items-center gap-2.5 text-xs text-slate-700 font-medium">
                    <Clock className="w-4 h-4 shrink-0 text-amber-600" />
                    <span>
                      Estimasi Pesanan Selesai: <strong className="text-slate-900">{order.estimatedCompletion}</strong>
                    </span>
                  </div>
                )}
              </div>
            </BentoCard>

            {/* Items Bento Tile (7 cols) */}
            <BentoCard className="md:col-span-7 p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-display font-bold text-slate-900 text-base">Rincian Item Pesanan</h3>
                <div className="neu-icon-well w-9 h-9 rounded-full flex items-center justify-center text-indigo-600">
                  <FileText className="w-4 h-4" />
                </div>
              </div>
              <div className="divide-y divide-slate-200/70">
                {order.items.map((it: any, idx: number) => (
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
            </BentoCard>

            {/* Financial & Payment Bento Tile (5 cols) */}
            <BentoCard className="md:col-span-5 p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-display font-bold text-slate-900 text-base">Ringkasan Pembayaran</h3>
                  <div className="neu-icon-well w-9 h-9 rounded-full flex items-center justify-center text-teal-600">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                </div>
                <div className="space-y-2.5 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-slate-200/70 text-slate-600">
                    <span>Total Tagihan</span>
                    <span className="font-bold font-mono-numbers text-slate-900 text-sm">{formatRupiah(order.grandTotal)}</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-slate-200/70 text-teal-700">
                    <span>Sudah Dibayar</span>
                    <span className="font-bold font-mono-numbers">{formatRupiah(order.totalPaid)}</span>
                  </div>
                  <div className="flex justify-between py-1.5 text-rose-600">
                    <span>Sisa Tagihan</span>
                    <span className="font-bold font-mono-numbers text-sm">{formatRupiah(order.remainingBalance)}</span>
                  </div>
                </div>

                {order.remainingBalance > 0 && activeShop?.bankAccounts && activeShop.bankAccounts.length > 0 && (
                  <div className="mt-4 p-3.5 neu-inset rounded-2xl text-xs space-y-2">
                    <div className="font-semibold text-slate-700 text-[11px]">
                      Rekening Transfer Resmi
                    </div>
                    {activeShop.bankAccounts.map((b: any) => (
                      <div key={b.id} className="font-mono-numbers text-slate-800 text-xs">
                        <strong className="text-indigo-700">{b.bank}</strong> · {b.accountNumber}
                        <div className="text-[11px] text-slate-500 font-sans">a.n {b.holderName}</div>
                      </div>
                    ))}
                  </div>
                )}

                {order.remainingBalance > 0 && activeShop?.qrisUrl && (
                  <div className="mt-3 p-3.5 neu-inset rounded-2xl flex items-center gap-3">
                    <img
                      src={activeShop.qrisUrl}
                      alt="QRIS Toko"
                      className="w-20 h-20 rounded-xl bg-white p-1 border border-slate-200 object-contain shrink-0"
                      referrerPolicy="no-referrer"
                    />
                    <div className="text-[11px] text-slate-600">
                      <div className="font-bold text-slate-900 flex items-center gap-1">
                        <QrCode className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Bayar via QRIS</span>
                      </div>
                      Scan kode di samping, lalu kirim bukti pembayaran ke WhatsApp kasir.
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
                className="neu-btn w-full text-teal-700 font-semibold text-xs py-3 px-4 rounded-full flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                Hubungi Kasir via WhatsApp
              </a>
            </BentoCard>

            {/* Upload File Desain Bento Tile (7 cols) */}
            <BentoCard className="md:col-span-7 p-6">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="font-display font-bold text-slate-900 text-base">Unggah File Desain Siap Cetak</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    PDF, CDR, AI, PSD, TIFF, PNG, JPG · Maksimal 50 MB
                  </p>
                </div>
                <div className="neu-icon-well w-9 h-9 rounded-full flex items-center justify-center text-indigo-600">
                  <UploadCloud className="w-4 h-4" />
                </div>
              </div>

              {uploadSuccess && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="my-3 p-3 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2 text-emerald-800 text-xs font-medium"
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{uploadSuccess}</span>
                </motion.div>
              )}

              {!firebaseUser || !firebaseUser.emailVerified ? (
                <div className="mt-4 neu-inset rounded-3xl p-6 text-center space-y-3">
                  <div className="font-display font-bold text-slate-900 text-sm">
                    Verifikasi Akun Google untuk Unggah File
                  </div>
                  <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                    Untuk menjaga keamanan file desain pesanan Anda, silakan masuk sebentar menggunakan akun Google sebelum mengirim file ke bagian produksi.
                  </p>
                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={handleCustomerGoogleSignIn}
                    disabled={signingInCustomer}
                    className="neu-btn-primary disabled:opacity-50 text-white font-semibold text-xs px-6 py-2.5 rounded-full inline-flex items-center justify-center gap-2.5 cursor-pointer"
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
                        <span>Masuk dengan Google untuk Unggah File</span>
                      </>
                    )}
                  </motion.button>
                </div>
              ) : (
                <form onSubmit={handleFileUpload} className="space-y-4 mt-4">
                  <div className="flex items-center justify-between text-[11px] bg-indigo-50/70 text-indigo-800 px-3.5 py-2 rounded-2xl">
                    <span>
                      Terverifikasi sebagai <strong>{firebaseUser.email}</strong>
                    </span>
                  </div>

                  <div className="neu-inset rounded-3xl p-6 text-center transition-all hover:ring-2 hover:ring-indigo-400/35">
                    <input
                      type="file"
                      id="designFileInput"
                      onChange={(e) => setUploadFile(e.target.files ? e.target.files[0] : null)}
                      className="hidden"
                    />
                    <label htmlFor="designFileInput" className="cursor-pointer flex flex-col items-center">
                      <UploadCloud className="w-9 h-9 text-indigo-600 mb-2" />
                      {uploadFile ? (
                        <span className="font-semibold text-indigo-700 text-xs">
                          {uploadFile.name} ({(uploadFile.size / 1024 / 1024).toFixed(2)} MB)
                        </span>
                      ) : (
                        <>
                          <span className="font-semibold text-slate-700 text-xs">
                            Klik untuk memilih file desain dari perangkat
                          </span>
                          <span className="text-[11px] text-slate-400 mt-1">
                            File langsung diterima oleh bagian produksi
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
                        className="neu-input w-full rounded-full px-4 py-2.5 text-slate-800 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Instruksi Tambahan (Opsional)
                      </label>
                      <input
                        type="text"
                        value={uploadNotes}
                        onChange={(e) => setUploadNotes(e.target.value)}
                        placeholder="Misal: Tambah mata ayam 4 sudut"
                        className="neu-input w-full rounded-full px-4 py-2.5 text-slate-800 focus:outline-none"
                      />
                    </div>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={uploading || !uploadFile}
                    className="neu-btn-primary disabled:opacity-50 text-white font-semibold text-xs px-6 py-2.5 rounded-full flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {uploading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        Mengunggah...
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-4 h-4" />
                        Kirim File Desain
                      </>
                    )}
                  </motion.button>
                </form>
              )}

              {order.designFiles && order.designFiles.length > 0 && (
                <div className="mt-6 pt-4 border-t border-slate-200/70">
                  <div className="text-xs font-bold text-slate-700 mb-2.5">
                    File Terlampir ({order.designFiles.length})
                  </div>
                  <div className="space-y-2">
                    {order.designFiles.map((df: any) => {
                      const reviewColor =
                        df.status === 'approved'
                          ? 'text-teal-700'
                          : df.status === 'revision_needed'
                          ? 'text-rose-600'
                          : 'text-indigo-600';
                      const reviewText =
                        df.status === 'approved'
                          ? 'Disetujui Siap Cetak'
                          : df.status === 'revision_needed'
                          ? 'Perlu Revisi'
                          : 'Menunggu Pemeriksaan';

                      return (
                        <div
                          key={df.id}
                          className="p-3 neu-inset rounded-2xl flex items-center justify-between text-xs gap-2"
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
                              className="neu-btn p-2 text-indigo-600 rounded-full shrink-0 cursor-pointer"
                              title="Unduh File"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <a
                              href={df.url}
                              target="_blank"
                              rel="noreferrer"
                              download
                              className="neu-btn p-2 text-indigo-600 rounded-full shrink-0"
                              title="Unduh File"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </BentoCard>

            {/* Production History Bento Tile (5 cols) */}
            <BentoCard className="md:col-span-5 p-6">
              <h3 className="font-display font-bold text-slate-900 text-base mb-4">Riwayat Status Produksi</h3>
              {order.statusHistory && order.statusHistory.length > 0 ? (
                <div className="space-y-4">
                  {order.statusHistory.map((h: any, idx: number) => (
                    <div key={idx} className="flex items-start gap-3 text-xs">
                      <div className="w-2.5 h-2.5 rounded-full bg-indigo-600 mt-1 shrink-0 ring-4 ring-indigo-100" />
                      <div className="flex-1">
                        <div className="font-semibold text-slate-800">
                          {getProductionStatusLabel(h.status).label}
                        </div>
                        {h.note && <div className="text-slate-500 mt-0.5">{h.note}</div>}
                        <div className="text-[11px] text-slate-400 mt-0.5 font-mono-numbers">
                          {formatDateTime(h.timestamp)} · {h.userName}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 py-6 text-center">Belum ada riwayat perubahan status.</p>
              )}
            </BentoCard>
          </motion.div>
        )}
        </div>
      </div>
    </div>
  );
};
