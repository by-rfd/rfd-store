import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Expense, Income, Account, AccountTransfer, Invoice, User, StoreProfile } from '../../types';
import { api } from '../../services/api';
import {
  formatRupiah,
  formatDate,
  formatDateTime,
  getPaymentStatusLabel,
  generateWhatsAppLink,
} from '../../utils/formatters';
import {
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  Repeat,
  X,
  Save,
  MessageCircle,
  Trash2,
  Plus,
  Clock,
} from 'lucide-react';
import {
  BentoCard,
  AnimatedNumber,
  bentoContainerVariants,
  modalBackdropVariants,
  modalPanelVariants,
} from '../ui/MotionPrimitives';

interface Props {
  expenses: Expense[];
  incomes: Income[];
  accounts: Account[];
  transfers: AccountTransfer[];
  shifts: any[];
  invoices: Invoice[];
  currentUser: User;
  profile: StoreProfile;
  onRefresh: () => void;
  onSelectInvoice: (inv: Invoice) => void;
}

export const FinanceView: React.FC<Props> = ({
  expenses,
  incomes,
  accounts,
  transfers,
  shifts,
  invoices,
  currentUser,
  profile,
  onRefresh,
  onSelectInvoice,
}) => {
  const [activeTab, setActiveTab] = useState<'transactions' | 'accounts' | 'receivables' | 'shifts'>('transactions');

  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    category: 'Pembelian Bahan Baku',
    amount: '',
    paymentMethod: 'cash',
    accountId: accounts[0]?.id || '',
    recipient: '',
    description: '',
    referenceNo: '',
    date: new Date().toISOString().split('T')[0],
  });

  const [showIncomeModal, setShowIncomeModal] = useState(false);
  const [incomeForm, setIncomeForm] = useState({
    category: 'Jasa Desain Grafis Khusus',
    amount: '',
    paymentMethod: 'cash',
    accountId: accounts[0]?.id || '',
    payerName: '',
    description: '',
    referenceNo: '',
    date: new Date().toISOString().split('T')[0],
  });

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferForm, setTransferForm] = useState({
    fromAccountId: accounts[0]?.id || '',
    toAccountId: accounts[1]?.id || accounts[0]?.id || '',
    amount: '',
    note: '',
  });

  const [showAccountModal, setShowAccountModal] = useState(false);
  const [accountForm, setAccountForm] = useState({
    name: '',
    type: 'bank' as 'cash' | 'bank' | 'qris' | 'other',
    accountNumber: '',
    bankName: '',
    initialBalance: '',
  });

  const [showShiftOpenModal, setShowShiftOpenModal] = useState(false);
  const [openingBalance, setOpeningBalance] = useState('');

  const [showShiftCloseModal, setShowShiftCloseModal] = useState(false);
  const [physicalCash, setPhysicalCash] = useState('');
  const [shiftNotes, setShiftNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openShift = shifts.find((s) => s.status === 'open');

  const handleExpenseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseForm.amount || Number(expenseForm.amount) <= 0) {
      setError('Nominal pengeluaran harus diisi.');
      return;
    }

    setSaving(true);
    try {
      await api.createExpense({
        ...expenseForm,
        amount: Number(expenseForm.amount),
        cashierId: currentUser.id,
        cashierName: currentUser.name,
      } as any);

      setShowExpenseModal(false);
      setExpenseForm({
        category: 'Pembelian Bahan Baku',
        amount: '',
        paymentMethod: 'cash',
        accountId: accounts[0]?.id || '',
        recipient: '',
        description: '',
        referenceNo: '',
        date: new Date().toISOString().split('T')[0],
      });
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan pengeluaran.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExpense = async (id: string) => {
    if (!window.confirm('Hapus catatan pengeluaran ini? Saldo rekening akan dikembalikan otomatis.')) return;
    try {
      await api.deleteExpense(id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Gagal menghapus pengeluaran.');
    }
  };

  const handleIncomeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incomeForm.amount || Number(incomeForm.amount) <= 0) {
      setError('Nominal pemasukan harus diisi.');
      return;
    }

    setSaving(true);
    try {
      await api.createIncome({
        ...incomeForm,
        amount: Number(incomeForm.amount),
        cashierId: currentUser.id,
        cashierName: currentUser.name,
      } as any);

      setShowIncomeModal(false);
      setIncomeForm({
        category: 'Jasa Desain Grafis Khusus',
        amount: '',
        paymentMethod: 'cash',
        accountId: accounts[0]?.id || '',
        payerName: '',
        description: '',
        referenceNo: '',
        date: new Date().toISOString().split('T')[0],
      });
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan pemasukan.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteIncome = async (id: string) => {
    if (!window.confirm('Hapus catatan pemasukan ini? Saldo rekening akan disesuaikan otomatis.')) return;
    try {
      await api.deleteIncome(id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Gagal menghapus pemasukan.');
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferForm.amount || Number(transferForm.amount) <= 0) {
      setError('Nominal transfer harus diisi.');
      return;
    }

    if (transferForm.fromAccountId === transferForm.toAccountId) {
      setError('Akun asal dan akun tujuan harus berbeda.');
      return;
    }

    setSaving(true);
    try {
      await api.transferBalance({
        fromAccountId: transferForm.fromAccountId,
        toAccountId: transferForm.toAccountId,
        amount: Number(transferForm.amount),
        note: transferForm.note,
        cashierName: currentUser.name,
      });

      setShowTransferModal(false);
      setTransferForm({
        fromAccountId: accounts[0]?.id || '',
        toAccountId: accounts[1]?.id || accounts[0]?.id || '',
        amount: '',
        note: '',
      });
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Gagal transfer saldo.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountForm.name.trim()) {
      setError('Nama rekening / dompet kas wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await api.createAccount({
        name: accountForm.name.trim(),
        type: accountForm.type,
        accountNumber: accountForm.accountNumber.trim(),
        bankName: accountForm.bankName.trim(),
        initialBalance: Number(accountForm.initialBalance) || 0,
      });
      setShowAccountModal(false);
      setAccountForm({ name: '', type: 'bank', accountNumber: '', bankName: '', initialBalance: '' });
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Gagal menambah rekening.');
    } finally {
      setSaving(false);
    }
  };

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.openShift({
        cashierId: currentUser.id,
        cashierName: currentUser.name,
        openingBalance: Number(openingBalance) || 0,
      });
      setShowShiftOpenModal(false);
      setOpeningBalance('');
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Gagal membuka shift kasir.');
    } finally {
      setSaving(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.closeShift({
        shiftId: openShift?.id,
        physicalCashAmount: Number(physicalCash) || 0,
        notes: shiftNotes,
      });
      setShowShiftCloseModal(false);
      setPhysicalCash('');
      setShiftNotes('');
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Gagal menutup sesi kasir.');
    } finally {
      setSaving(false);
    }
  };

  const receivables = invoices.filter(
    (inv) =>
      !inv.isCanceled &&
      (inv.paymentStatus === 'unpaid' || inv.paymentStatus === 'dp' || inv.paymentStatus === 'partial') &&
      inv.remainingBalance > 0
  );
  const totalReceivables = receivables.reduce((sum, inv) => sum + (inv.remainingBalance || 0), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const totalNonInvoiceIncomes = incomes.reduce((sum, inc) => sum + (inc.amount || 0), 0);
  const totalLiquidAssets = accounts.reduce((sum, a) => sum + (a.currentBalance || 0), 0);

  const totalInvoicesBilling = invoices.filter((i) => !i.isCanceled).reduce((s, i) => s + (i.grandTotal || 0), 0);
  const collectionRatio =
    totalInvoicesBilling > 0
      ? Math.max(0, Math.min(100, Math.round(((totalInvoicesBilling - totalReceivables) / totalInvoicesBilling) * 100)))
      : 100;
  const ringRadius = 19;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (collectionRatio / 100) * ringCircumference;

  const financeTabs = [
    { key: 'transactions' as const, label: 'Jurnal Kas', count: expenses.length + incomes.length },
    { key: 'accounts' as const, label: 'Rekening & Kas', count: accounts.length },
    { key: 'receivables' as const, label: 'Piutang', count: receivables.length },
    { key: 'shifts' as const, label: 'Shift Kasir', count: shifts.length },
  ];

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5"
    >
      {/* Clean Reference Page Header */}
      <div className="lg:col-span-12 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight leading-tight">
            Keuangan & Kas
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Arus kas masuk & keluar · Saldo rekening toko · Rekonsiliasi shift & penagihan piutang
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowTransferModal(true);
            }}
            className="neu-btn text-slate-700 text-xs font-semibold px-4 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer"
          >
            <Repeat className="w-4 h-4 text-[#5B4DF4]" />
            <span>Transfer</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowIncomeModal(true);
            }}
            className="neu-btn text-emerald-700 text-xs font-semibold px-4 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4" />
            <span>Pemasukan</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setShowExpenseModal(true);
            }}
            className="neu-btn-primary text-white text-xs font-semibold px-4.5 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowDownRight className="w-4 h-4" />
            <span>Catat Pengeluaran</span>
          </button>
        </div>
      </div>

      {/* 4 Reference KPI Cards */}
      <BentoCard interactive className="lg:col-span-3 p-5 flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-[#E7F8F2] text-emerald-600 flex items-center justify-center shrink-0">
          <Wallet className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">Total Saldo Likuid</div>
          <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 mt-0.5 truncate">
            <AnimatedNumber value={totalLiquidAssets} formatter={formatRupiah} />
          </div>
          <div className="text-[11px] text-slate-400 font-mono-numbers">{accounts.length} akun aktif</div>
        </div>
      </BentoCard>

      <BentoCard interactive className="lg:col-span-3 p-5 flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center shrink-0">
          <ArrowUpRight className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">Pemasukan Non-Faktur</div>
          <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 mt-0.5 truncate">
            <AnimatedNumber value={totalNonInvoiceIncomes} formatter={formatRupiah} />
          </div>
          <div className="text-[11px] text-slate-400 font-mono-numbers">{incomes.length} catatan masuk</div>
        </div>
      </BentoCard>

      <BentoCard interactive className="lg:col-span-3 p-5 flex items-center gap-4">
        <div className="w-11 h-11 rounded-xl bg-[#FEF5E7] text-amber-600 flex items-center justify-center shrink-0">
          <ArrowDownRight className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">Total Pengeluaran</div>
          <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 mt-0.5 truncate">
            <AnimatedNumber value={totalExpenses} formatter={formatRupiah} />
          </div>
          <div className="text-[11px] text-slate-400 font-mono-numbers">{expenses.length} transaksi biaya</div>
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
              stroke="#F59E0B"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
            />
          </svg>
          <span className="absolute font-mono-numbers text-[11px] font-extrabold text-slate-900">
            {collectionRatio}%
          </span>
        </div>
        <div className="min-w-0">
          <div className="text-xs font-medium text-slate-500">Piutang Belum Lunas</div>
          <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 mt-0.5 truncate">
            <AnimatedNumber value={totalReceivables} formatter={formatRupiah} />
          </div>
          <div className="text-[11px] text-slate-400 font-mono-numbers">{receivables.length} invoice tertunda</div>
        </div>
      </BentoCard>

      {/* Floating Pill Segmented Tabs Bar */}
      <div className="lg:col-span-12 flex">
        <div className="bg-white border border-slate-200/80 p-1 rounded-full inline-flex flex-wrap gap-1 text-xs shadow-2xs">
          {financeTabs.map((t) => {
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`relative px-4 py-1.5 rounded-full font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  isActive ? 'text-[#5B4DF4]' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="financeTabPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-[#EEF0FF] rounded-full"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
                <span className="relative z-10 font-mono-numbers text-[10px] px-1.5 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200/70">
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: JURNAL PENGELUARAN & PEMASUKAN */}
      {activeTab === 'transactions' && (
        <>
          <BentoCard className="lg:col-span-6 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/70 flex justify-between items-center text-xs">
              <span className="font-display font-bold text-slate-900 flex items-center gap-2 text-sm">
                <ArrowDownRight className="w-4 h-4 text-rose-600" />
                Pengeluaran Operasional ({expenses.length})
              </span>
              <span className="font-mono-numbers text-rose-700 font-extrabold">{formatRupiah(totalExpenses)}</span>
            </div>
            <div className="divide-y divide-slate-200/55 max-h-96 overflow-y-auto text-xs">
              {expenses.length === 0 ? (
                <div className="p-8 text-center text-slate-400">Belum ada pengeluaran tercatat.</div>
              ) : (
                expenses.map((exp) => (
                  <div key={exp.id} className="px-5 py-3.5 hover:bg-white/60 flex justify-between items-start gap-3">
                    <div>
                      <div className="font-bold text-slate-900">{exp.category}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{exp.description || '-'}</div>
                      <div className="text-[11px] text-slate-400 mt-1 font-mono-numbers">
                        {formatDate(exp.date)} · {exp.recipient || '-'} · {exp.accountName}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-numbers font-bold text-rose-700">-{formatRupiah(exp.amount)}</span>
                      <button
                        onClick={() => handleDeleteExpense(exp.id)}
                        className="neu-btn p-1.5 rounded-full text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Hapus Pengeluaran"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </BentoCard>

          <BentoCard className="lg:col-span-6 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/70 flex justify-between items-center text-xs">
              <span className="font-display font-bold text-slate-900 flex items-center gap-2 text-sm">
                <ArrowUpRight className="w-4 h-4 text-teal-600" />
                Pemasukan Non-Invoice ({incomes.length})
              </span>
              <span className="font-mono-numbers text-teal-700 font-extrabold">{formatRupiah(totalNonInvoiceIncomes)}</span>
            </div>
            <div className="divide-y divide-slate-200/55 max-h-96 overflow-y-auto text-xs">
              {incomes.length === 0 ? (
                <div className="p-8 text-center text-slate-400">Belum ada pemasukan non-invoice.</div>
              ) : (
                incomes.map((inc) => (
                  <div key={inc.id} className="px-5 py-3.5 hover:bg-white/60 flex justify-between items-start gap-3">
                    <div>
                      <div className="font-bold text-slate-900">{inc.category}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{inc.description || '-'}</div>
                      <div className="text-[11px] text-slate-400 mt-1 font-mono-numbers">
                        {formatDate(inc.date)} · {inc.payerName || '-'} · {inc.accountName}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-numbers font-bold text-teal-700">+{formatRupiah(inc.amount)}</span>
                      <button
                        onClick={() => handleDeleteIncome(inc.id)}
                        className="neu-btn p-1.5 rounded-full text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Hapus Pemasukan"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </BentoCard>
        </>
      )}

      {/* TAB 2: REKENING, KAS & RIWAYAT TRANSFER */}
      {activeTab === 'accounts' && (
        <div className="lg:col-span-12 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-slate-900 text-base">Daftar Akun Kas & Bank</h2>
            <button
              onClick={() => {
                setError(null);
                setShowAccountModal(true);
              }}
              className="neu-btn-primary text-white text-xs font-semibold px-4 py-2 rounded-full flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Rekening</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {accounts.map((acc) => (
              <BentoCard key={acc.id} interactive className="p-5">
                <div className="flex justify-between items-center text-xs text-slate-500 mb-2">
                  <span className="font-display font-bold text-slate-900 text-sm">{acc.name}</span>
                  <span className="uppercase text-[11px] font-mono-numbers font-semibold text-indigo-600">
                    {acc.type}
                  </span>
                </div>
                <div className="font-display text-2xl font-extrabold tabular-nums text-teal-700 mt-2">
                  {formatRupiah(acc.currentBalance)}
                </div>
                {acc.accountNumber && (
                  <div className="text-xs text-slate-500 font-mono-numbers mt-1">
                    No · {acc.accountNumber}
                  </div>
                )}
                <div className="text-[11px] text-slate-400 mt-4 pt-3 border-t border-slate-200/70 flex justify-between font-mono-numbers">
                  <span>Awal: {formatRupiah(acc.initialBalance)}</span>
                  <span>{acc.isDefault ? 'Kasir Utama' : 'Aktif'}</span>
                </div>
              </BentoCard>
            ))}
          </div>

          {/* Transfer History */}
          <BentoCard className="overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200/70 flex items-center justify-between text-xs">
              <span className="font-display font-bold text-slate-900 text-sm flex items-center gap-2">
                <Repeat className="w-4 h-4 text-indigo-600" />
                Riwayat Mutasi Transfer ({transfers.length})
              </span>
            </div>
            <div className="divide-y divide-slate-200/55 max-h-72 overflow-y-auto text-xs">
              {transfers.length === 0 ? (
                <div className="p-8 text-center text-slate-400">Belum ada riwayat transfer antar rekening.</div>
              ) : (
                transfers.map((trf) => (
                  <div key={trf.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-slate-900">
                        {trf.fromAccountName} → {trf.toAccountName}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {trf.note || 'Transfer saldo internal'} · {formatDateTime(trf.date)} · {trf.cashierName}
                      </div>
                    </div>
                    <div className="font-mono-numbers font-bold text-indigo-700 shrink-0">
                      {formatRupiah(trf.amount)}
                    </div>
                  </div>
                ))
              )}
            </div>
          </BentoCard>
        </div>
      )}

      {/* TAB 3: DAFTAR PIUTANG PELANGGAN */}
      {activeTab === 'receivables' && (
        <BentoCard className="lg:col-span-12 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between text-xs">
            <span className="font-display font-bold text-slate-900 text-sm">Invoice Belum Lunas ({receivables.length})</span>
            <span className="font-mono-numbers text-amber-700 font-bold">
              Total Piutang · {formatRupiah(totalReceivables)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 text-[11px] font-semibold bg-[#FAFBFD] border-b border-slate-100">
                <tr>
                  <th className="py-3 px-5">Pelanggan</th>
                  <th className="py-3 px-4">Faktur & Tanggal</th>
                  <th className="py-3 px-4">Progress Bayar</th>
                  <th className="py-3 px-4 text-right">Total Tagihan</th>
                  <th className="py-3 px-4 text-right">Sisa Piutang</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {receivables.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-slate-400">
                      Semua invoice telah lunas! Tidak ada saldo piutang berjalan.
                    </td>
                  </tr>
                ) : (
                  receivables.map((inv, idx) => {
                    const pay = getPaymentStatusLabel(inv.paymentStatus);
                    const paidRatio =
                      inv.grandTotal > 0 ? Math.min(100, Math.round((inv.totalPaid / inv.grandTotal) * 100)) : 0;
                    const initials = (inv.customerName || 'PL')
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join('')
                      .toUpperCase();
                    const tone = [
                      'bg-sky-100 text-sky-700',
                      'bg-violet-100 text-violet-700',
                      'bg-emerald-100 text-emerald-700',
                      'bg-amber-100 text-amber-700',
                    ][idx % 4];
                    const waReminder = `Halo ${inv.customerName}, kami dari ${profile.name} mengingatkan perihal sisa tagihan untuk pesanan ${inv.invoiceNumber} sebesar ${formatRupiah(inv.remainingBalance)}. Pembayaran dapat ditransfer ke rekening kami. Terima kasih.`;

                    return (
                      <tr key={inv.id} className="hover:bg-[#F8F9FC] transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${tone}`}>
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-slate-900 truncate">{inv.customerName}</div>
                              <div className="text-[11px] text-slate-400 font-mono-numbers">{inv.customerPhone}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono-numbers">
                          <div className="font-bold text-slate-900">{inv.invoiceNumber}</div>
                          <div className="text-[11px] text-slate-400">{formatDate(inv.date)}</div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                style={{ width: `${paidRatio}%` }}
                                className={`h-full rounded-full ${paidRatio > 0 ? 'bg-[#5B4DF4]' : 'bg-amber-400'}`}
                              />
                            </div>
                            <span className="font-mono-numbers text-[11px] font-semibold text-slate-600">{paidRatio}%</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono-numbers text-slate-700">{formatRupiah(inv.grandTotal)}</td>
                        <td className="py-3.5 px-4 text-right font-mono-numbers font-bold text-rose-700">
                          {formatRupiah(inv.remainingBalance)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`text-[11px] font-bold ${pay.color}`}>{pay.label}</span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onSelectInvoice(inv)}
                              className="neu-btn-primary text-white font-semibold px-3.5 py-1.5 rounded-full text-xs cursor-pointer"
                            >
                              Bayar
                            </button>
                            <a
                              href={generateWhatsAppLink(inv.customerPhone, waReminder)}
                              target="_blank"
                              rel="noreferrer"
                              className="neu-btn p-1.5 text-emerald-700 rounded-full cursor-pointer"
                              title="Kirim Pengingat Tagihan via WhatsApp"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </BentoCard>
      )}

      {/* TAB 4: SHIFT KASIR & REKONSILIASI */}
      {activeTab === 'shifts' && (
        <div className="lg:col-span-12 space-y-5">
          <BentoCard className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-bold text-slate-900 text-base">
                {openShift ? `Shift Aktif · ${openShift.cashierName}` : 'Belum Ada Shift Kasir Dibuka'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {openShift
                  ? `Dibuka ${formatDateTime(openShift.openedAt)} · Modal Awal ${formatRupiah(openShift.openingBalance)}`
                  : 'Buka shift sebelum menerima pembayaran tunai harian, lalu tutup shift untuk rekonsiliasi laci.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!openShift ? (
                <button
                  onClick={() => {
                    setError(null);
                    setShowShiftOpenModal(true);
                  }}
                  className="neu-btn-primary text-white text-xs font-semibold px-5 py-2.5 rounded-full cursor-pointer"
                >
                  Buka Shift Kasir
                </button>
              ) : (
                <button
                  onClick={() => {
                    setError(null);
                    setShowShiftCloseModal(true);
                  }}
                  className="bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold px-5 py-2.5 rounded-full cursor-pointer shadow-sm"
                >
                  Tutup & Rekonsiliasi Shift
                </button>
              )}
            </div>
          </BentoCard>

          <BentoCard className="overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200/70 flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              <span className="font-display font-bold text-slate-900 text-sm">Riwayat Shift Kasir ({shifts.length})</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-500 text-[11px] font-semibold border-b border-slate-200/70">
                  <tr>
                    <th className="py-3 px-5">Kasir</th>
                    <th className="py-3 px-4">Waktu Buka / Tutup</th>
                    <th className="py-3 px-4 text-right">Modal Awal</th>
                    <th className="py-3 px-4 text-right">Kas Sistem</th>
                    <th className="py-3 px-4 text-right">Kas Fisik</th>
                    <th className="py-3 px-4 text-right">Selisih</th>
                    <th className="py-3 px-5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/55">
                  {shifts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-400">
                        Belum ada riwayat shift kasir.
                      </td>
                    </tr>
                  ) : (
                    shifts.map((s) => (
                      <tr key={s.id} className="hover:bg-white/60">
                        <td className="py-3 px-5 font-bold text-slate-900">{s.cashierName}</td>
                        <td className="py-3 px-4 font-mono-numbers text-[11px] text-slate-600">
                          <div>Buka: {formatDateTime(s.openedAt)}</div>
                          {s.closedAt && <div>Tutup: {formatDateTime(s.closedAt)}</div>}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-numbers">{formatRupiah(s.openingBalance)}</td>
                        <td className="py-3 px-4 text-right font-mono-numbers">{formatRupiah(s.systemCashAmount)}</td>
                        <td className="py-3 px-4 text-right font-mono-numbers font-bold">
                          {s.physicalCashAmount !== undefined ? formatRupiah(s.physicalCashAmount) : '-'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-numbers font-bold">
                          {s.variance !== undefined ? (
                            <span className={s.variance === 0 ? 'text-teal-700' : 'text-rose-600'}>
                              {formatRupiah(s.variance)}
                            </span>
                          ) : (
                            '-'
                          )}
                        </td>
                        <td className="py-3 px-5">
                          <span className={`font-bold text-[11px] ${s.status === 'open' ? 'text-teal-600' : 'text-slate-500'}`}>
                            {s.status === 'open' ? 'Aktif' : 'Selesai'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </BentoCard>
        </div>
      )}

      {/* Modal Catat Pengeluaran */}
      <AnimatePresence>
        {showExpenseModal && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex justify-center p-4"
          >
            <motion.div
              variants={modalPanelVariants}
              className="bento-card relative flex flex-col rounded-[28px] max-w-lg w-full my-auto p-6 text-xs text-slate-800"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200/70 mb-4">
                <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <ArrowDownRight className="w-5 h-5 text-rose-600" />
                  Catat Pengeluaran Kas
                </h2>
                <button onClick={() => setShowExpenseModal(false)} className="neu-btn p-2 rounded-full text-slate-500 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {error && <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 mb-4">{error}</div>}

              <form onSubmit={handleExpenseSubmit} className="space-y-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Kategori Pengeluaran *</label>
                  <select
                    value={expenseForm.category}
                    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                    className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                  >
                    <option value="Pembelian Bahan Baku">Pembelian Bahan Baku (Banner, Kertas, Stiker)</option>
                    <option value="Tinta & Sparepart Mesin">Tinta & Sparepart Mesin</option>
                    <option value="Listrik & Utilitas">Listrik & Internet Workshop</option>
                    <option value="Gaji & Uang Makan">Gaji & Uang Makan Staf</option>
                    <option value="Transportasi & Ongkir">Transportasi & Pengiriman</option>
                    <option value="ATK & Perlengkapan">ATK & Perlengkapan Finishing</option>
                    <option value="Biaya Operasional Lainnya">Biaya Operasional Lainnya</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Nominal (Rp) *</label>
                    <input
                      type="number"
                      min="100"
                      value={expenseForm.amount}
                      onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                      placeholder="150000"
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 font-mono-numbers font-bold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Sumber Akun Kas / Bank *</label>
                    <select
                      value={expenseForm.accountId}
                      onChange={(e) => setExpenseForm({ ...expenseForm, accountId: e.target.value })}
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({formatRupiah(a.currentBalance)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Penerima Uang (Opsional)</label>
                  <input
                    type="text"
                    value={expenseForm.recipient}
                    onChange={(e) => setExpenseForm({ ...expenseForm, recipient: e.target.value })}
                    placeholder="Contoh: Toko Kertas / PLN"
                    className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Keterangan / Rincian</label>
                  <textarea
                    value={expenseForm.description}
                    onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                    placeholder="Keterangan pengeluaran..."
                    rows={2}
                    className="neu-input w-full rounded-2xl p-3 text-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setShowExpenseModal(false)}
                    className="neu-btn text-slate-700 px-4 py-2 rounded-full font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-semibold px-5 py-2 rounded-full flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Menyimpan...' : 'Simpan Pengeluaran'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Pemasukan Non-Invoice */}
      <AnimatePresence>
        {showIncomeModal && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex justify-center p-4"
          >
            <motion.div
              variants={modalPanelVariants}
              className="bento-card relative flex flex-col rounded-[28px] max-w-lg w-full my-auto p-6 text-xs text-slate-800"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200/70 mb-4">
                <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <ArrowUpRight className="w-5 h-5 text-teal-600" />
                  Catat Pemasukan Non-Invoice
                </h2>
                <button onClick={() => setShowIncomeModal(false)} className="neu-btn p-2 rounded-full text-slate-500 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {error && <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 mb-4">{error}</div>}

              <form onSubmit={handleIncomeSubmit} className="space-y-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Kategori Pemasukan *</label>
                  <select
                    value={incomeForm.category}
                    onChange={(e) => setIncomeForm({ ...incomeForm, category: e.target.value })}
                    className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                  >
                    <option value="Jasa Desain Grafis Khusus">Jasa Desain Grafis Khusus</option>
                    <option value="Penjualan Sisa Bahan / Limbah Kertas">Penjualan Sisa Bahan / Limbah Kertas</option>
                    <option value="Pemasukan Lain-Lain">Pemasukan Operasional Lainnya</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Nominal (Rp) *</label>
                    <input
                      type="number"
                      min="100"
                      value={incomeForm.amount}
                      onChange={(e) => setIncomeForm({ ...incomeForm, amount: e.target.value })}
                      placeholder="100000"
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 font-mono-numbers font-bold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Masuk ke Rekening *</label>
                    <select
                      value={incomeForm.accountId}
                      onChange={(e) => setIncomeForm({ ...incomeForm, accountId: e.target.value })}
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Nama Penyetor / Pelanggan</label>
                  <input
                    type="text"
                    value={incomeForm.payerName}
                    onChange={(e) => setIncomeForm({ ...incomeForm, payerName: e.target.value })}
                    placeholder="Nama orang / perusahaan"
                    className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Keterangan</label>
                  <textarea
                    value={incomeForm.description}
                    onChange={(e) => setIncomeForm({ ...incomeForm, description: e.target.value })}
                    placeholder="Keterangan pemasukan..."
                    rows={2}
                    className="neu-input w-full rounded-2xl p-3 text-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setShowIncomeModal(false)}
                    className="neu-btn text-slate-700 px-4 py-2 rounded-full font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="neu-btn-emerald text-white font-semibold px-5 py-2 rounded-full flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Menyimpan...' : 'Simpan Pemasukan'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Transfer Rekening */}
      <AnimatePresence>
        {showTransferModal && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex justify-center p-4"
          >
            <motion.div
              variants={modalPanelVariants}
              className="bento-card relative flex flex-col rounded-[28px] max-w-lg w-full my-auto p-6 text-xs text-slate-800"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200/70 mb-4">
                <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Repeat className="w-5 h-5 text-indigo-600" />
                  Transfer Saldo Antar Kas & Bank
                </h2>
                <button onClick={() => setShowTransferModal(false)} className="neu-btn p-2 rounded-full text-slate-500 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {error && <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 mb-4">{error}</div>}

              <form onSubmit={handleTransferSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Dari Akun Asal *</label>
                    <select
                      value={transferForm.fromAccountId}
                      onChange={(e) => setTransferForm({ ...transferForm, fromAccountId: e.target.value })}
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({formatRupiah(a.currentBalance)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Ke Akun Tujuan *</label>
                    <select
                      value={transferForm.toAccountId}
                      onChange={(e) => setTransferForm({ ...transferForm, toAccountId: e.target.value })}
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                    >
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({formatRupiah(a.currentBalance)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Nominal Transfer (Rp) *</label>
                  <input
                    type="number"
                    min="1000"
                    value={transferForm.amount}
                    onChange={(e) => setTransferForm({ ...transferForm, amount: e.target.value })}
                    placeholder="1000000"
                    className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 font-mono-numbers font-bold focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Catatan Transfer</label>
                  <input
                    type="text"
                    value={transferForm.note}
                    onChange={(e) => setTransferForm({ ...transferForm, note: e.target.value })}
                    placeholder="Misal: Setor kas harian ke rekening Seabank"
                    className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setShowTransferModal(false)}
                    className="neu-btn text-slate-700 px-4 py-2 rounded-full font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="neu-btn-primary text-white font-semibold px-5 py-2 rounded-full flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Memproses...' : 'Proses Transfer'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Tambah Rekening */}
      <AnimatePresence>
        {showAccountModal && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex justify-center p-4"
          >
            <motion.div
              variants={modalPanelVariants}
              className="bento-card relative flex flex-col rounded-[28px] max-w-md w-full my-auto p-6 text-xs text-slate-800"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200/70 mb-4">
                <h2 className="font-display text-base font-extrabold text-slate-900">Tambah Akun Kas / Rekening</h2>
                <button onClick={() => setShowAccountModal(false)} className="neu-btn p-2 rounded-full text-slate-500 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleCreateAccount} className="space-y-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Nama Akun *</label>
                  <input
                    type="text"
                    value={accountForm.name}
                    onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
                    placeholder="Contoh: Bank BCA / Dompet QRIS"
                    className="neu-input w-full rounded-2xl px-3.5 py-2.5 focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Tipe</label>
                    <select
                      value={accountForm.type}
                      onChange={(e: any) => setAccountForm({ ...accountForm, type: e.target.value })}
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 focus:outline-none"
                    >
                      <option value="cash">Kas Tunai</option>
                      <option value="bank">Bank Transfer</option>
                      <option value="qris">QRIS</option>
                      <option value="other">Lainnya</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Saldo Awal (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={accountForm.initialBalance}
                      onChange={(e) => setAccountForm({ ...accountForm, initialBalance: e.target.value })}
                      placeholder="0"
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 font-mono-numbers focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Nomor Rekening (Opsional)</label>
                  <input
                    type="text"
                    value={accountForm.accountNumber}
                    onChange={(e) => setAccountForm({ ...accountForm, accountNumber: e.target.value })}
                    className="neu-input w-full rounded-2xl px-3.5 py-2.5 font-mono-numbers focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setShowAccountModal(false)}
                    className="neu-btn px-4 py-2 rounded-full font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="neu-btn-primary text-white px-5 py-2 rounded-full font-semibold cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Akun'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Buka Shift Kasir */}
      <AnimatePresence>
        {showShiftOpenModal && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex justify-center p-4"
          >
            <motion.div
              variants={modalPanelVariants}
              className="bento-card relative flex flex-col rounded-[28px] max-w-md w-full my-auto p-6 text-xs text-slate-800"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200/70 mb-4">
                <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-indigo-600" />
                  Buka Shift Kasir Baru
                </h2>
                <button onClick={() => setShowShiftOpenModal(false)} className="neu-btn p-2 rounded-full text-slate-500 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleOpenShift} className="space-y-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Modal Awal Uang Kembalian (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(e.target.value)}
                    placeholder="Contoh: 200000"
                    className="neu-input w-full rounded-2xl px-3.5 py-2.5 font-mono-numbers font-bold text-base focus:outline-none"
                    autoFocus
                  />
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setShowShiftOpenModal(false)}
                    className="neu-btn px-4 py-2 rounded-full font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="neu-btn-primary text-white px-5 py-2 rounded-full font-semibold cursor-pointer"
                  >
                    {saving ? 'Membuka...' : 'Mulai Shift Sekarang'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Tutup Shift Kasir */}
      <AnimatePresence>
        {showShiftCloseModal && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex justify-center p-4"
          >
            <motion.div
              variants={modalPanelVariants}
              className="bento-card relative flex flex-col rounded-[28px] max-w-md w-full my-auto p-6 text-xs text-slate-800"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200/70 mb-4">
                <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Wallet className="w-5 h-5 text-amber-600" />
                  Rekonsiliasi & Tutup Shift Kasir
                </h2>
                <button onClick={() => setShowShiftCloseModal(false)} className="neu-btn p-2 rounded-full text-slate-500 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCloseShift} className="space-y-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Uang Tunai Fisik di Laci (Rp) *</label>
                  <input
                    type="number"
                    min="0"
                    value={physicalCash}
                    onChange={(e) => setPhysicalCash(e.target.value)}
                    placeholder="Jumlah uang tunai riil"
                    className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 font-mono-numbers text-base font-bold focus:outline-none"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Catatan Serah Terima</label>
                  <textarea
                    value={shiftNotes}
                    onChange={(e) => setShiftNotes(e.target.value)}
                    placeholder="Catatan jika ada selisih kas..."
                    rows={2}
                    className="neu-input w-full rounded-2xl p-3 text-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setShowShiftCloseModal(false)}
                    className="neu-btn text-slate-700 px-4 py-2 rounded-full font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="bg-amber-600 hover:bg-amber-700 text-white font-semibold px-5 py-2 rounded-full shadow-sm cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : 'Tutup Shift Sekarang'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
