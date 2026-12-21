import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Invoice, StoreProfile, Account, User, ProductionStatus, DocumentStage } from '../../types';
import { api } from '../../services/api';
import {
  formatRupiah,
  formatDate,
  formatDateTime,
  getProductionStatusLabel,
  getPaymentStatusLabel,
} from '../../utils/formatters';
import {
  DOCUMENT_STAGES,
  getDocumentStageIndex,
  getDocumentStageMeta,
  getEffectiveDocumentStage,
  getStageDisplayNumber,
} from '../../utils/documentFlow';
import {
  X,
  Printer,
  Receipt,
  CreditCard,
  Copy,
  Check,
  UploadCloud,
  Download,
  AlertTriangle,
  RefreshCw,
  FileText,
  Edit2,
  Files,
  CheckCircle2,
  RotateCcw,
  History,
  QrCode,
  Trash2,
  Send,
  ArrowRight,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { modalBackdropVariants, modalPanelVariants } from '../ui/MotionPrimitives';
import { SendDocumentModal } from './SendDocumentModal';

interface Props {
  invoice: Invoice;
  profile: StoreProfile;
  accounts: Account[];
  currentUser: User;
  onClose: () => void;
  onRefresh: () => void;
  onDeleted?: () => void;
  onEditInvoice?: (inv: Invoice) => void;
  onDuplicated?: (dupInv: Invoice) => void;
  onPrintA5: (inv: Invoice) => void;
  onPrintThermal: (inv: Invoice) => void;
}

export const InvoiceDetailModal: React.FC<Props> = ({
  invoice,
  profile,
  accounts,
  currentUser,
  onClose,
  onRefresh,
  onDeleted,
  onEditInvoice,
  onDuplicated,
  onPrintA5,
  onPrintThermal,
}) => {
  const [copied, setCopied] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState<number>(invoice.remainingBalance);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer' | 'qris' | 'edc'>('cash');
  const [paymentAccountId, setPaymentAccountId] = useState(accounts[0]?.id || '');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [paying, setPaying] = useState(false);

  const [showStatusForm, setShowStatusForm] = useState(false);
  const [newStatus, setNewStatus] = useState<ProductionStatus>(invoice.productionStatus);
  const [statusNote, setStatusNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [canceling, setCanceling] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [adjustBalancesOnDelete, setAdjustBalancesOnDelete] = useState(true);
  const [deletingInvoice, setDeletingInvoice] = useState(false);

  const [historyTab, setHistoryTab] = useState<'status' | 'audit'>('status');
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [sendModalStage, setSendModalStage] = useState<DocumentStage | null>(null);
  const [transitioningStage, setTransitioningStage] = useState(false);

  const prodStatus = getProductionStatusLabel(invoice.productionStatus);
  const payStatus = getPaymentStatusLabel(invoice.paymentStatus);
  const currentDocStage = getEffectiveDocumentStage(invoice);
  const currentDocStageIdx = getDocumentStageIndex(currentDocStage);
  const currentDocMeta = getDocumentStageMeta(currentDocStage);

  const handleTransitionStage = async (target: DocumentStage) => {
    setTransitioningStage(true);
    setMessage(null);
    try {
      await api.transitionDocumentStage(invoice.id, target, currentUser.name);
      if (target === 'sales_invoice') {
        confetti({ particleCount: 70, spread: 70 });
      }
      setMessage({
        text: `Dokumen berhasil diperbarui ke tahap ${getDocumentStageMeta(target).label}.`,
        type: 'success',
      });
      onRefresh();
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal memperbarui tahap dokumen.', type: 'error' });
    } finally {
      setTransitioningStage(false);
    }
  };

  const openPaymentFor = (amount: number, note: string) => {
    setPaymentAmount(Math.max(0, Math.min(amount, invoice.remainingBalance)));
    setPaymentNote(note);
    setShowPaymentForm(true);
  };

  const copyTracking = () => {
    navigator.clipboard.writeText(invoice.trackingCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDuplicate = async () => {
    setDuplicating(true);
    setMessage(null);
    try {
      const res = await api.duplicateInvoice(invoice.id, currentUser.name);
      if (onDuplicated) {
        onDuplicated(res.invoice);
      } else {
        onRefresh();
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal menduplikasi faktur.', type: 'error' });
    } finally {
      setDuplicating(false);
    }
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (paymentAmount <= 0) {
      setMessage({ text: 'Nominal pembayaran harus lebih dari 0.', type: 'error' });
      return;
    }

    setPaying(true);
    setMessage(null);

    try {
      await api.addPayment(invoice.id, {
        amount: paymentAmount,
        method: paymentMethod,
        accountId: paymentAccountId,
        cashierId: currentUser.id,
        cashierName: currentUser.name,
        referenceNo: paymentReference,
        note: paymentNote,
      });

      confetti({ particleCount: 50, spread: 60 });
      setMessage({ text: 'Pembayaran berhasil dicatat & saldo rekening diperbarui!', type: 'success' });
      setShowPaymentForm(false);
      onRefresh();
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal mencatat pembayaran.', type: 'error' });
    } finally {
      setPaying(false);
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingStatus(true);
    setMessage(null);

    try {
      await api.updateStatus(invoice.id, {
        status: newStatus,
        operatorName: currentUser.name,
        note: statusNote,
      });

      if (newStatus === 'ready_pickup' || newStatus === 'completed') {
        confetti({ particleCount: 60, spread: 70 });
      }

      setMessage({ text: 'Status produksi berhasil diperbarui!', type: 'success' });
      setShowStatusForm(false);
      onRefresh();
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal mengubah status.', type: 'error' });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleUploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;

    setUploading(true);
    try {
      await api.uploadDesignFile(
        invoice.trackingCode,
        uploadFile,
        uploadNotes,
        currentUser.name,
        true
      );
      setMessage({ text: 'File desain berhasil dilampirkan.', type: 'success' });
      setUploadFile(null);
      setUploadNotes('');
      onRefresh();
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal mengunggah file.', type: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handleReviewDesign = async (
    fileId: string,
    status: 'approved' | 'revision_needed'
  ) => {
    const reviewNote =
      status === 'revision_needed'
        ? window.prompt('Masukkan catatan revisi untuk pelanggan (misal: Resolusi kurang tinggi):') || 'Mohon perbaiki ukuran/resolusi file.'
        : 'File desain telah diperiksa & siap naik cetak.';

    try {
      await api.updateDesignFileStatus(invoice.id, fileId, {
        status,
        reviewNote,
        operatorName: currentUser.name,
      });
      setMessage({
        text: status === 'approved' ? 'File desain disetujui siap cetak.' : 'Permintaan revisi desain dikirim ke portal.',
        type: 'success',
      });
      onRefresh();
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal memperbarui status desain.', type: 'error' });
    }
  };

  const handleCancelInvoice = async () => {
    if (!cancelReason.trim()) {
      setMessage({ text: 'Alasan pembatalan harus diisi.', type: 'error' });
      return;
    }

    setCanceling(true);
    try {
      await api.cancelInvoice(invoice.id, {
        reason: cancelReason,
        operatorName: currentUser.name,
      });
      setMessage({ text: 'Invoice telah dibatalkan.', type: 'success' });
      setShowCancelModal(false);
      onRefresh();
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal membatalkan invoice.', type: 'error' });
    } finally {
      setCanceling(false);
    }
  };

  const handleDeleteInvoice = async () => {
    setDeletingInvoice(true);
    setMessage(null);
    try {
      await api.deleteInvoice(invoice.id, { adjustBalances: adjustBalancesOnDelete });
      setShowDeleteModal(false);
      if (onDeleted) {
        onDeleted();
      } else {
        onClose();
        onRefresh();
      }
    } catch (err: any) {
      setMessage({ text: err.message || 'Gagal menghapus invoice.', type: 'error' });
      setShowDeleteModal(false);
    } finally {
      setDeletingInvoice(false);
    }
  };

  return (
    <motion.div
      variants={modalBackdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex justify-center p-3 sm:p-5"
    >
      <motion.div
        variants={modalPanelVariants}
        className="relative flex flex-col bg-[#F8F9FC] border border-white/90 rounded-2xl max-w-4xl w-full my-auto shadow-2xl overflow-hidden text-slate-800 max-h-[92vh]"
      >
        {/* Header */}
        <div className="bg-white px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#EEF0FF] text-[#5B4DF4] rounded-xl flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-extrabold text-slate-900 tabular-nums tracking-tight">
                  {invoice.invoiceNumber}
                </h2>
                <button
                  onClick={copyTracking}
                  className="neu-btn text-[#5B4DF4] font-mono-numbers text-[11px] px-3 py-1 rounded-lg flex items-center gap-1 cursor-pointer font-bold"
                  title="Salin Kode Lacak"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {invoice.trackingCode}
                </button>
              </div>
              <p className="text-xs text-slate-500">
                {formatDateTime(invoice.date)} · {invoice.orderTakerName}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => onPrintThermal(invoice)}
              className="neu-btn text-emerald-700 text-xs px-3 py-2 rounded-xl flex items-center gap-1.5 font-semibold cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Struk {profile.thermalWidth || 58}mm</span>
            </button>
            <button
              onClick={() => onPrintA5(invoice)}
              className="neu-btn text-[#5B4DF4] text-xs px-3 py-2 rounded-xl flex items-center gap-1.5 font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Faktur A5</span>
            </button>
            <button
              type="button"
              onClick={() => setSendModalStage(currentDocStage)}
              className="neu-btn-emerald text-white text-xs px-3.5 py-2 rounded-xl flex items-center gap-1.5 font-semibold cursor-pointer whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Kirim WA / Email</span>
            </button>
            <button
              onClick={onClose}
              className="neu-btn p-2 rounded-xl text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Message Banner */}
        <AnimatePresence>
          {message && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className={`px-6 py-2.5 text-xs flex items-center justify-between font-medium ${
                message.type === 'success'
                  ? 'bg-emerald-50 border-b border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-b border-rose-200 text-rose-800'
              }`}
            >
              <span>{message.text}</span>
              <button onClick={() => setMessage(null)} className="cursor-pointer">
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scrollable Bento Content */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5 flex-1 text-xs">
          {/* Paper.id 4-Stage Document Workflow Stepper */}
          {!invoice.isCanceled && (
            <div className="bento-card p-4 sm:p-5 rounded-2xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-display font-bold text-slate-900 text-sm">
                    Alur Dokumen Penjualan · {currentDocMeta.label}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono-numbers">
                    No. {getStageDisplayNumber(invoice, currentDocStage)} · {currentDocMeta.description}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {currentDocStage === 'sales_order' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          openPaymentFor(Math.round(invoice.grandTotal * 0.5), 'Pembayaran Uang Muka (DP 50%)')
                        }
                        className="neu-btn px-3 py-1.5 rounded-xl text-amber-700 font-semibold cursor-pointer flex items-center gap-1"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Bayar DP</span>
                      </button>
                      <button
                        type="button"
                        disabled={transitioningStage}
                        onClick={() => handleTransitionStage('invoice')}
                        className="neu-btn-primary text-white px-3 py-1.5 rounded-xl font-semibold cursor-pointer flex items-center gap-1 disabled:opacity-50"
                      >
                        <span>Terbitkan Invoice</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  {currentDocStage === 'down_payment' && (
                    <>
                      <button
                        type="button"
                        disabled={transitioningStage}
                        onClick={() => handleTransitionStage('invoice')}
                        className="neu-btn px-3 py-1.5 rounded-xl text-[#5B4DF4] font-semibold cursor-pointer flex items-center gap-1 disabled:opacity-50"
                      >
                        <span>Terbitkan Invoice</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openPaymentFor(invoice.remainingBalance, 'Pelunasan sisa tagihan')}
                        className="neu-btn-emerald text-white px-3 py-1.5 rounded-xl font-semibold cursor-pointer flex items-center gap-1"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Lunasi Tagihan</span>
                      </button>
                    </>
                  )}
                  {currentDocStage === 'invoice' && invoice.remainingBalance > 0 && (
                    <button
                      type="button"
                      onClick={() => openPaymentFor(invoice.remainingBalance, 'Pelunasan Invoice')}
                      className="neu-btn-emerald text-white px-3 py-1.5 rounded-xl font-semibold cursor-pointer flex items-center gap-1"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Catat Pelunasan</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSendModalStage(currentDocStage)}
                    className="neu-btn px-3 py-1.5 rounded-xl text-emerald-700 font-semibold cursor-pointer flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Kirim {currentDocMeta.shortLabel}</span>
                  </button>
                </div>
              </div>

              <div className="relative">
                <div className="hidden sm:block absolute top-4 left-8 right-8 h-1.5 bg-slate-100 rounded-full" />
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: currentDocStageIdx / (DOCUMENT_STAGES.length - 1) }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  style={{ originX: 0 }}
                  className="hidden sm:block absolute top-4 left-8 right-8 h-1.5 bg-gradient-to-r from-slate-800 via-[#5B4DF4] to-emerald-500 rounded-full"
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10">
                  {DOCUMENT_STAGES.map((st, idx) => {
                    const isDone = idx < currentDocStageIdx || (currentDocStage === 'sales_invoice' && idx === 3);
                    const isCurrent = idx === currentDocStageIdx;
                    return (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => setSendModalStage(st.key)}
                        title={`Kirim dokumen ${st.label} via WA / Email`}
                        className="flex flex-col items-start sm:items-center text-left sm:text-center group cursor-pointer"
                      >
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mb-1.5 transition-transform group-hover:scale-105 ${
                            isDone
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : isCurrent
                              ? 'bg-[#5B4DF4] text-white ring-4 ring-indigo-100 shadow-sm'
                              : 'bg-white border border-slate-200 text-slate-400'
                          }`}
                        >
                          {isDone ? <Check className="w-4 h-4" /> : st.step}
                        </div>
                        <div
                          className={`text-xs font-bold leading-tight ${
                            isCurrent ? 'text-[#5B4DF4]' : isDone ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {st.shortLabel}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono-numbers mt-0.5 truncate max-w-full">
                          {getStageDisplayNumber(invoice, st.key)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Status & Action Bar */}
          <div className="bento-card p-4 sm:p-5 rounded-2xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs">
              <span className={`font-bold ${prodStatus.color}`}>{prodStatus.label}</span>
              <span className="text-slate-300">·</span>
              <span className={`font-bold ${payStatus.color}`}>{payStatus.label}</span>
              {invoice.priority === 'urgent' && (
                <>
                  <span className="text-slate-300">·</span>
                  <span className="text-rose-600 font-extrabold">KILAT</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!invoice.isCanceled && (
                <>
                  <button
                    onClick={() => setShowStatusForm(!showStatusForm)}
                    className="neu-btn-primary text-white font-semibold px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Ubah Status</span>
                  </button>

                  {invoice.remainingBalance > 0 && (
                    <button
                      onClick={() => setShowPaymentForm(!showPaymentForm)}
                      className="neu-btn-emerald text-white font-semibold px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Catat Pembayaran</span>
                    </button>
                  )}

                  {onEditInvoice && (
                    <button
                      onClick={() => onEditInvoice(invoice)}
                      className="neu-btn text-[#5B4DF4] font-semibold px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                  )}

                  <button
                    onClick={handleDuplicate}
                    disabled={duplicating}
                    className="neu-btn text-slate-700 font-semibold px-3.5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
                    title="Duplikasi Faktur untuk Repeat Order"
                  >
                    <Files className="w-3.5 h-3.5 text-sky-600" />
                    <span>{duplicating ? 'Menduplikasi...' : 'Duplikat'}</span>
                  </button>

                  <button
                    onClick={() => setShowCancelModal(true)}
                    className="neu-btn text-amber-700 font-semibold px-3.5 py-2 rounded-xl text-xs cursor-pointer"
                  >
                    Batalkan
                  </button>
                </>
              )}
              {currentUser.role === 'admin' && (
                <button
                  type="button"
                  onClick={() => {
                    setAdjustBalancesOnDelete(!invoice.isCanceled && (invoice.totalPaid || 0) > 0);
                    setShowDeleteModal(true);
                  }}
                  className="neu-btn text-rose-600 hover:bg-rose-50 font-semibold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Permanen</span>
                </button>
              )}
            </div>
          </div>

          {/* Collapsible Form: Add Payment */}
          <AnimatePresence>
            {showPaymentForm && (
              <motion.form
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                onSubmit={handleAddPayment}
                className="bento-card p-5 rounded-[26px] space-y-3 ring-2 ring-teal-500/25"
              >
                <div className="font-display font-bold text-teal-800 text-sm flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-teal-600" />
                  <span>Catat Pembayaran Baru (Sisa: {formatRupiah(invoice.remainingBalance)})</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1 font-semibold">Nominal (Rp)</label>
                    <input
                      type="number"
                      min="1000"
                      max={invoice.remainingBalance}
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(Number(e.target.value) || 0)}
                      className="neu-input w-full rounded-2xl px-3.5 py-2 text-slate-900 font-mono-numbers font-bold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1 font-semibold">Metode</label>
                    <select
                      value={paymentMethod}
                      onChange={(e: any) => setPaymentMethod(e.target.value)}
                      className="neu-input w-full rounded-2xl px-3 py-2 text-slate-800 focus:outline-none"
                    >
                      <option value="cash">Tunai / Cash</option>
                      <option value="transfer">Transfer Bank</option>
                      <option value="qris">QRIS</option>
                      <option value="edc">EDC / Kartu</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1 font-semibold">Masuk ke Rekening</label>
                    <select
                      value={paymentAccountId}
                      onChange={(e) => setPaymentAccountId(e.target.value)}
                      className="neu-input w-full rounded-2xl px-3 py-2 text-slate-800 focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.type.toUpperCase()})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1 font-semibold">No. Bukti / Ref</label>
                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="Kode transfer / struk"
                      className="neu-input w-full rounded-2xl px-3.5 py-2 text-slate-900 font-mono-numbers focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-600 mb-1 font-semibold">Catatan Pembayaran (Opsional)</label>
                  <input
                    type="text"
                    value={paymentNote}
                    onChange={(e) => setPaymentNote(e.target.value)}
                    placeholder="Pelunasan saat ambil barang..."
                    className="neu-input w-full rounded-2xl px-3.5 py-2 text-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowPaymentForm(false)}
                    className="neu-btn text-slate-600 px-4 py-2 rounded-full font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={paying}
                    className="neu-btn-emerald text-white font-semibold px-5 py-2 rounded-full cursor-pointer"
                  >
                    {paying ? 'Menyimpan...' : 'Simpan Pembayaran'}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Collapsible Form: Update Status */}
          <AnimatePresence>
            {showStatusForm && (
              <motion.form
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                onSubmit={handleUpdateStatus}
                className="bento-card p-5 rounded-[26px] space-y-3 ring-2 ring-indigo-500/25"
              >
                <div className="font-display font-bold text-indigo-800 text-sm flex items-center gap-2">
                  <RefreshCw className="w-4 h-4 text-indigo-600" />
                  <span>Ubah Status Pengerjaan Pesanan</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1 font-semibold">Status Produksi Baru</label>
                    <select
                      value={newStatus}
                      onChange={(e: any) => setNewStatus(e.target.value)}
                      className="neu-input w-full rounded-2xl px-3 py-2 text-slate-900 focus:outline-none"
                    >
                      <option value="wait_confirm">Menunggu Konfirmasi</option>
                      <option value="wait_dp">Menunggu DP</option>
                      <option value="queued">Antrean Produksi</option>
                      <option value="in_progress">Sedang Dikerjakan / Dicetak</option>
                      <option value="finishing">Proses Finishing & QC</option>
                      <option value="ready_pickup">Siap Diambil di Toko</option>
                      <option value="delivering">Sedang Dikirim</option>
                      <option value="completed">Selesai</option>
                      <option value="canceled">Dibatalkan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1 font-semibold">Catatan Pengerjaan (Opsional)</label>
                    <input
                      type="text"
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="Contoh: Selesai cetak, sedang dipotong"
                      className="neu-input w-full rounded-2xl px-3.5 py-2 text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowStatusForm(false)}
                    className="neu-btn text-slate-600 px-4 py-2 rounded-full font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={updatingStatus}
                    className="neu-btn-primary text-white font-semibold px-5 py-2 rounded-full cursor-pointer"
                  >
                    {updatingStatus ? 'Menyimpan...' : 'Perbarui Status'}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* Customer & Order Metadata Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bento-card p-5 rounded-[26px] space-y-2">
              <div className="font-display font-bold text-slate-900 text-sm mb-1">Informasi Pemesan</div>
              <div>
                Nama: <strong className="text-slate-900">{invoice.customerName}</strong>
              </div>
              <div>
                WhatsApp: <strong className="text-slate-900 font-mono-numbers">{invoice.customerPhone}</strong>
              </div>
              {invoice.customerEmail && (
                <div>
                  Email: <strong className="text-slate-900">{invoice.customerEmail}</strong>
                </div>
              )}
              {invoice.customerAddress && (
                <div>
                  Alamat: <span className="text-slate-700">{invoice.customerAddress}</span>
                </div>
              )}
              {invoice.recipientName && (
                <div>
                  Pengambil: <span className="text-slate-700">{invoice.recipientName}</span>
                </div>
              )}
              <div>
                Pengambilan: <span className="text-indigo-700 uppercase font-semibold">{invoice.deliveryType}</span>
              </div>
            </div>

            <div className="bento-card p-5 rounded-[26px] space-y-2">
              <div className="font-display font-bold text-slate-900 text-sm mb-1">Jadwal & Catatan</div>
              <div>
                Tgl Invoice: <span className="text-slate-800">{formatDate(invoice.date)}</span>
              </div>
              <div>
                Estimasi Selesai: <span className="text-amber-700 font-semibold">{invoice.estimatedCompletion || '-'}</span>
              </div>
              <div>
                Catatan Pelanggan: <span className="text-slate-700">{invoice.customerNotes || '-'}</span>
              </div>
              <div>
                Catatan Internal: <span className="text-slate-500">{invoice.internalNotes || '-'}</span>
              </div>
            </div>
          </div>

          {/* Items Table Bento Card */}
          <div className="bento-card rounded-[26px] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200/70 font-display font-bold text-slate-900 text-sm">
              Item Pesanan ({invoice.items.length})
            </div>
            <table className="w-full text-left text-xs">
              <thead className="text-slate-500 text-[11px] font-semibold border-b border-slate-200/70">
                <tr>
                  <th className="py-3 px-5">Nama & Spesifikasi</th>
                  <th className="py-3 px-4 text-center">Qty</th>
                  <th className="py-3 px-4 text-right">Harga</th>
                  <th className="py-3 px-5 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/55">
                {invoice.items.map((it) => (
                  <tr key={it.id} className="hover:bg-white/60">
                    <td className="py-3 px-5">
                      <div className="font-bold text-slate-900 text-sm">{it.name}</div>
                      {it.description && <div className="text-slate-600 mt-0.5">{it.description}</div>}
                      {(it.dimensions || it.material || it.finishing) && (
                        <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap gap-2">
                          {it.dimensions && <span>Ukuran: {it.dimensions}</span>}
                          {it.material && <span>Bahan: {it.material}</span>}
                          {it.finishing && <span>Finishing: {it.finishing}</span>}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-mono-numbers font-bold text-slate-900">
                      {it.quantity} {it.unit}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-numbers text-slate-700">
                      {formatRupiah(it.unitPrice)}
                    </td>
                    <td className="py-3 px-5 text-right font-mono-numbers font-bold text-slate-900">
                      {formatRupiah(it.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Payment History & Financial Balance Bento Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bento-card p-5 rounded-[26px] space-y-3">
              <div className="font-display font-bold text-slate-900 text-sm">Riwayat Pembayaran Diterima</div>
              {invoice.payments?.length === 0 ? (
                <div className="text-slate-400 py-4 text-center">Belum ada pembayaran masuk.</div>
              ) : (
                <div className="space-y-2">
                  {invoice.payments.map((p) => (
                    <div key={p.id} className="neu-inset p-3 rounded-2xl text-xs">
                      <div className="flex justify-between items-center">
                        <span className="font-mono-numbers text-indigo-700 font-bold">{p.paymentNumber}</span>
                        <span className="font-mono-numbers font-extrabold text-teal-700">{formatRupiah(p.amount)}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        {p.method.toUpperCase()} · {p.accountName}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5 font-mono-numbers">
                        {formatDateTime(p.date)} · {p.cashierName}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {invoice.remainingBalance > 0 && profile.qrisUrl && (
                <div className="neu-inset rounded-2xl p-3 flex items-center gap-3">
                  <img
                    src={profile.qrisUrl}
                    alt="QRIS Pembayaran"
                    className="w-16 h-16 rounded-xl object-contain bg-white p-1 border border-slate-200 shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="text-[11px] text-slate-600">
                    <div className="font-bold text-slate-800 flex items-center gap-1">
                      <QrCode className="w-3.5 h-3.5 text-indigo-600" />
                      <span>QRIS Resmi Toko</span>
                    </div>
                    Scan kode QRIS ini untuk pelunasan cepat di meja kasir.
                  </div>
                </div>
              )}
            </div>

            <div className="bento-card p-5 rounded-[26px] space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Item</span>
                <span className="font-mono-numbers font-semibold">{formatRupiah(invoice.subtotal)}</span>
              </div>
              {invoice.globalDiscountAmount > 0 && (
                <div className="flex justify-between text-rose-600">
                  <span>Diskon Global</span>
                  <span className="font-mono-numbers">-{formatRupiah(invoice.globalDiscountAmount)}</span>
                </div>
              )}
              {invoice.designFee > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Biaya Desain</span>
                  <span className="font-mono-numbers">+{formatRupiah(invoice.designFee)}</span>
                </div>
              )}
              {invoice.finishingFee > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Biaya Finishing</span>
                  <span className="font-mono-numbers">+{formatRupiah(invoice.finishingFee)}</span>
                </div>
              )}
              {invoice.shippingFee > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Ongkos Kirim</span>
                  <span className="font-mono-numbers">+{formatRupiah(invoice.shippingFee)}</span>
                </div>
              )}
              {invoice.taxEnabled && (
                <div className="flex justify-between text-slate-600">
                  <span>PPN ({invoice.taxRate}%)</span>
                  <span className="font-mono-numbers">+{formatRupiah(invoice.taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between font-extrabold text-slate-900 text-sm pt-2 border-t border-slate-200/70">
                <span>TOTAL AKHIR</span>
                <span className="font-display font-extrabold text-indigo-700 tabular-nums">
                  {formatRupiah(invoice.grandTotal)}
                </span>
              </div>
              <div className="flex justify-between text-teal-700 font-bold">
                <span>Total Terbayar</span>
                <span className="font-mono-numbers">{formatRupiah(invoice.totalPaid)}</span>
              </div>
              <div className="flex justify-between font-bold text-sm pt-2 border-t border-slate-200/70 text-rose-700">
                <span>SISA TAGIHAN</span>
                <span className="font-mono-numbers">{formatRupiah(invoice.remainingBalance)}</span>
              </div>
            </div>
          </div>

          {/* Design Files Management Bento Card */}
          <div className="bento-card p-5 rounded-[26px] space-y-3">
            <div className="font-display font-bold text-slate-900 text-sm flex items-center gap-1.5">
              <UploadCloud className="w-4 h-4 text-indigo-600" />
              <span>File Desain Pelanggan ({invoice.designFiles?.length || 0})</span>
            </div>

            {invoice.designFiles?.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {invoice.designFiles.map((df) => {
                  const statusColor =
                    df.status === 'approved'
                      ? 'text-teal-700'
                      : df.status === 'revision_needed'
                      ? 'text-rose-600'
                      : 'text-indigo-600';
                  const statusLabel =
                    df.status === 'approved'
                      ? 'Siap Cetak'
                      : df.status === 'revision_needed'
                      ? 'Perlu Revisi'
                      : 'Menunggu Cek';

                  return (
                    <div key={df.id} className="p-3.5 neu-inset rounded-2xl space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{df.originalName}</div>
                          <div className="text-[10px] text-slate-500 font-mono-numbers mt-0.5">
                            {(df.size / 1024 / 1024).toFixed(2)} MB · {df.uploaderName} ·{' '}
                            <span className={`font-sans font-bold ${statusColor}`}>{statusLabel}</span>
                          </div>
                          {df.notes && <div className="text-[10px] text-amber-800 mt-0.5">Catatan: {df.notes}</div>}
                          {df.reviewNote && (
                            <div className="text-[10px] text-indigo-700 mt-0.5">Review: {df.reviewNote}</div>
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
                            className="neu-btn p-2 text-indigo-700 rounded-full shrink-0 cursor-pointer"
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
                            className="neu-btn p-2 text-indigo-700 rounded-full shrink-0"
                            title="Unduh File"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleReviewDesign(df.id, 'approved')}
                          className="neu-btn px-2.5 py-1 rounded-full text-[10px] font-semibold text-teal-700 flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>ACC Cetak</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewDesign(df.id, 'revision_needed')}
                          className="neu-btn px-2.5 py-1 rounded-full text-[10px] font-semibold text-rose-600 flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Minta Revisi</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-slate-400 text-xs">Belum ada file desain terlampir.</p>
            )}

            <form onSubmit={handleUploadFile} className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-200/70">
              <input
                type="file"
                onChange={(e) => setUploadFile(e.target.files ? e.target.files[0] : null)}
                className="text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3.5 file:rounded-full file:border-0 file:bg-white file:text-slate-800 file:text-xs file:font-semibold file:shadow-xs cursor-pointer"
              />
              <input
                type="text"
                value={uploadNotes}
                onChange={(e) => setUploadNotes(e.target.value)}
                placeholder="Catatan file (opsional)"
                className="neu-input flex-1 rounded-full px-3.5 py-2 text-xs text-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={uploading || !uploadFile}
                className="neu-btn-primary disabled:opacity-50 text-white font-semibold text-xs px-4 py-2 rounded-full cursor-pointer"
              >
                {uploading ? 'Mengunggah...' : 'Upload File'}
              </button>
            </form>
          </div>

          {/* Audit Trail & Status History */}
          <div className="bento-card p-5 rounded-[26px] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display font-bold text-slate-900 text-sm flex items-center gap-1.5">
                <History className="w-4 h-4 text-indigo-600" />
                <span>Riwayat Status & Audit Perubahan</span>
              </div>
              <div className="neu-inset p-1 rounded-full inline-flex gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setHistoryTab('status')}
                  className={`px-3 py-1 rounded-full font-semibold cursor-pointer ${
                    historyTab === 'status' ? 'neu-btn-primary text-white' : 'text-slate-600'
                  }`}
                >
                  Produksi ({invoice.statusHistory?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryTab('audit')}
                  className={`px-3 py-1 rounded-full font-semibold cursor-pointer ${
                    historyTab === 'audit' ? 'neu-btn-primary text-white' : 'text-slate-600'
                  }`}
                >
                  Log Audit ({invoice.auditLogs?.length || 0})
                </button>
              </div>
            </div>

            {historyTab === 'status' ? (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {(invoice.statusHistory || []).map((h, i) => (
                  <div key={i} className="neu-inset rounded-2xl px-3.5 py-2.5 flex justify-between items-start gap-2">
                    <div>
                      <div className="font-semibold text-slate-800">{getProductionStatusLabel(h.status).label}</div>
                      {h.note && <div className="text-[11px] text-slate-500">{h.note}</div>}
                    </div>
                    <div className="text-right text-[10px] text-slate-400 font-mono-numbers shrink-0">
                      <div>{formatDateTime(h.timestamp)}</div>
                      <div>{h.userName}</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {(invoice.auditLogs || []).map((log, i) => (
                  <div key={i} className="neu-inset rounded-2xl px-3.5 py-2.5 flex justify-between items-start gap-2">
                    <div>
                      <div className="font-semibold text-slate-800">{log.action}</div>
                      <div className="text-[11px] text-slate-500">{log.details}</div>
                    </div>
                    <div className="text-right text-[10px] text-slate-400 font-mono-numbers shrink-0">
                      <div>{formatDateTime(log.timestamp)}</div>
                      <div>{log.userName}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Cancel Confirmation Dialog */}
        <AnimatePresence>
          {showCancelModal && (
            <motion.div
              variants={modalBackdropVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="fixed inset-0 z-60 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
            >
              <motion.div
                variants={modalPanelVariants}
                className="bento-card rounded-[28px] p-6 max-w-md w-full space-y-3"
              >
                <div className="flex items-center gap-2 text-rose-700 font-display font-bold text-base">
                  <AlertTriangle className="w-5 h-5" />
                  <span>Batalkan Invoice {invoice.invoiceNumber}?</span>
                </div>
                <p className="text-xs text-slate-600">
                  Tindakan ini akan membatalkan invoice dan mencatat alasan pembatalan ke dalam audit trail.
                </p>
                <textarea
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Masukkan alasan pembatalan..."
                  rows={3}
                  className="neu-input w-full rounded-2xl p-3 text-xs text-slate-900 focus:outline-none"
                />
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    onClick={() => setShowCancelModal(false)}
                    className="neu-btn text-slate-700 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    onClick={handleCancelInvoice}
                    disabled={canceling}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-semibold px-4 py-2 rounded-full text-xs cursor-pointer shadow-sm"
                  >
                    {canceling ? 'Membatalkan...' : 'Konfirmasi Batalkan'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Send Document Modal (WA & Email) */}
        <AnimatePresence>
          {sendModalStage && (
            <SendDocumentModal
              invoice={invoice}
              profile={profile}
              initialStage={sendModalStage}
              onClose={() => setSendModalStage(null)}
            />
          )}
        </AnimatePresence>

        {/* Delete Confirmation Dialog */}
        <AnimatePresence>
          {showDeleteModal && (
            <motion.div
              variants={modalBackdropVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="fixed inset-0 z-60 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
            >
              <motion.div
                variants={modalPanelVariants}
                className="bento-card rounded-[28px] p-6 max-w-md w-full space-y-4"
              >
                <div className="flex items-center gap-2 text-rose-700 font-display font-bold text-base">
                  <Trash2 className="w-5 h-5" />
                  <span>Hapus Invoice {invoice.invoiceNumber}?</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Invoice ini beserta data tracking publik (<strong className="font-mono-numbers">{invoice.trackingCode}</strong>) akan dihapus permanen dari database.
                </p>
                {!invoice.isCanceled && (invoice.totalPaid || 0) > 0 && (
                  <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50 border border-amber-200 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={adjustBalancesOnDelete}
                      onChange={(e) => setAdjustBalancesOnDelete(e.target.checked)}
                      className="mt-0.5 rounded border-amber-400 text-[#5B4DF4] focus:ring-[#5B4DF4]"
                    />
                    <span className="text-[11px] text-amber-900">
                      Kurangi saldo rekening terkait sebesar <strong>{formatRupiah(invoice.totalPaid)}</strong> dan perbarui statistik belanja pelanggan.
                    </span>
                  </label>
                )}
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowDeleteModal(false)}
                    disabled={deletingInvoice}
                    className="neu-btn text-slate-700 px-4 py-2 rounded-full text-xs font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteInvoice}
                    disabled={deletingInvoice}
                    className="bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-semibold px-4 py-2 rounded-full text-xs cursor-pointer shadow-sm"
                  >
                    {deletingInvoice ? 'Menghapus...' : 'Ya, Hapus Permanen'}
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
};
