import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Customer, StoreProfile, User } from '../../types';
import { api } from '../../services/api';
import { formatRupiah, generateWhatsAppLink } from '../../utils/formatters';
import {
  Search,
  Plus,
  MessageCircle,
  Edit2,
  Trash2,
  X,
  Save,
  FileSpreadsheet,
  Users,
  Wallet,
  AlertCircle,
  AlertTriangle,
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
  customers: Customer[];
  profile: StoreProfile;
  currentUser: User;
  onRefresh: () => void;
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

export const CustomersView: React.FC<Props> = ({ customers, profile, currentUser, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'repeat' | 'debt'>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    company: '',
    address: '',
    notes: '',
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const openAddModal = () => {
    setEditingCustomer(null);
    setFormData({ name: '', phone: '', email: '', company: '', address: '', notes: '' });
    setError(null);
    setShowModal(true);
  };

  const openEditModal = (cust: Customer) => {
    setEditingCustomer(cust);
    setFormData({
      name: cust.name,
      phone: cust.phone,
      email: cust.email || '',
      company: cust.company || '',
      address: cust.address || '',
      notes: cust.notes || '',
    });
    setError(null);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.phone.trim()) {
      setError('Nama dan nomor WhatsApp wajib diisi.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      if (editingCustomer) {
        await api.updateCustomer(editingCustomer.id, formData);
      } else {
        await api.createCustomer(formData);
      }
      setShowModal(false);
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan pelanggan.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteCustomer(deleteTarget.id);
      setDeleteTarget(null);
      onRefresh();
    } catch (err: any) {
      setDeleteError(err.message || 'Gagal menghapus pelanggan.');
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCSV = () => {
    const headers = ['Nama', 'Telepon / WhatsApp', 'Email', 'Perusahaan', 'Alamat', 'Total Pesanan', 'Total Belanja', 'Piutang'];
    const rows = filtered.map((c) => [
      `"${c.name}"`,
      c.phone,
      c.email || '',
      `"${c.company || ''}"`,
      `"${c.address || ''}"`,
      c.totalOrders,
      c.totalSpent,
      c.outstandingBalance,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `data-pelanggan-rfd-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const repeatCustomers = customers.filter((c) => c.totalOrders > 1).length;
  const debtCustomerCount = customers.filter((c) => c.outstandingBalance > 0).length;
  const totalCustomerSpend = customers.reduce((s, c) => s + (c.totalSpent || 0), 0);
  const totalCustomerDebt = customers.reduce((s, c) => s + (c.outstandingBalance || 0), 0);
  const loyalPercent = customers.length > 0 ? Math.round((repeatCustomers / customers.length) * 100) : 0;

  const ringRadius = 19;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (loyalPercent / 100) * ringCircumference;

  const filtered = customers.filter((c) => {
    const matchText =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search) ||
      (c.company && c.company.toLowerCase().includes(search.toLowerCase())) ||
      (c.address && c.address.toLowerCase().includes(search.toLowerCase()));
    const matchMode =
      filterMode === 'all'
        ? true
        : filterMode === 'debt'
        ? c.outstandingBalance > 0
        : c.totalOrders > 1;
    return matchText && matchMode;
  });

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
            Pelanggan
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Semua data pelanggan & instansi di satu tempat — kontak WhatsApp, riwayat belanja, dan piutang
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
            onClick={openAddModal}
            className="neu-btn-primary text-white text-xs font-semibold px-5 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Pelanggan</span>
          </motion.button>
        </div>
      </div>

      {/* 4 Reference KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Total Pelanggan</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={customers.length} />
            </div>
            <div className="text-[11px] text-slate-400">Terdaftar di database</div>
          </div>
        </BentoCard>

        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#E7F8F2] text-emerald-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Akumulasi Belanja</div>
            <div className="font-display text-lg xl:text-xl font-extrabold text-slate-900 mt-0.5 truncate">
              <AnimatedNumber value={totalCustomerSpend} formatter={formatRupiah} />
            </div>
            <div className="text-[11px] text-slate-400">Total transaksi selesai</div>
          </div>
        </BentoCard>

        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FEF5E7] text-amber-600 flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Pelanggan Ada Piutang</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={debtCustomerCount} />
            </div>
            <div className="text-[11px] text-slate-400 font-mono-numbers truncate">
              Total · {formatRupiah(totalCustomerDebt)}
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
              {loyalPercent}%
            </span>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Pelanggan Loyal</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5 flex items-baseline gap-1.5">
              <AnimatedNumber value={repeatCustomers} />
              <span className="text-xs font-sans font-semibold text-slate-500">repeat order</span>
            </div>
            <div className="text-[11px] text-slate-400">Lebih dari 1 transaksi</div>
          </div>
        </BentoCard>
      </div>

      {/* Contacts Table Card (Mirrors Reference Screen Directly) */}
      <BentoCard className="overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 space-y-3.5 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, nomor WhatsApp, instansi..."
                className="w-full bg-[#F4F5F9] border border-transparent focus:border-[#5B4DF4]/40 focus:bg-white rounded-full pl-10 pr-4 py-2 text-slate-900 placeholder-slate-400 focus:outline-none transition-all font-medium"
              />
            </div>

            <div className="bg-[#F4F5F9] p-1 rounded-full inline-flex flex-wrap items-center gap-1">
              {[
                { key: 'all' as const, label: 'Semua', count: customers.length },
                { key: 'repeat' as const, label: 'Repeat Order', count: repeatCustomers },
                { key: 'debt' as const, label: 'Ada Piutang', count: debtCustomerCount },
              ].map((tab) => {
                const active = filterMode === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilterMode(tab.key)}
                    className={`relative px-3.5 py-1.5 rounded-full font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active ? 'text-[#5B4DF4]' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="customersTabPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 bg-white rounded-full shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                    <span className="relative z-10 font-mono-numbers text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 text-[11px] font-semibold bg-[#FAFBFD] border-b border-slate-100">
              <tr>
                <th className="py-3 px-5">Nama Pelanggan</th>
                <th className="py-3 px-4">Instansi / Usaha</th>
                <th className="py-3 px-4">Kontak</th>
                <th className="py-3 px-4">Rasio Lunas</th>
                <th className="py-3 px-4 text-right">Total Belanja</th>
                <th className="py-3 px-4 text-right">Saldo Piutang</th>
                <th className="py-3 px-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-400">
                    Belum ada data pelanggan yang cocok.
                  </td>
                </tr>
              ) : (
                filtered.map((c, idx) => {
                  const avatarTone = AVATAR_TONES[idx % AVATAR_TONES.length];
                  const paidPercent =
                    c.totalSpent > 0 ? Math.min(100, Math.round(((c.totalSpent - c.outstandingBalance) / c.totalSpent) * 100)) : 100;
                  const waLink = generateWhatsAppLink(
                    c.phone,
                    `Halo ${c.name}, terima kasih telah menjadi pelanggan setia ${profile.name}!`
                  );

                  return (
                    <motion.tr
                      key={c.id}
                      variants={bentoItemVariants}
                      transition={{ duration: 0.2, delay: Math.min(idx * 0.02, 0.2) }}
                      className="hover:bg-[#F8F9FC] transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${avatarTone}`}>
                            {getInitials(c.name)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">{c.name}</div>
                            <div className="text-[11px] text-slate-400 font-mono-numbers">{c.totalOrders} pesanan</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-800">{c.company || 'Perorangan'}</div>
                        <div className="text-[11px] text-slate-400 max-w-[180px] truncate">{c.address || '-'}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono-numbers text-slate-700">
                        <div>{c.phone}</div>
                        {c.email && <div className="text-[10px] text-slate-400 font-sans">{c.email}</div>}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden shrink-0">
                            <div
                              style={{ width: `${paidPercent}%` }}
                              className={`h-full rounded-full ${
                                paidPercent >= 100 ? 'bg-emerald-500' : 'bg-amber-400'
                              }`}
                            />
                          </div>
                          <span className="font-mono-numbers text-[11px] font-semibold text-slate-600">{paidPercent}%</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-numbers text-slate-900 font-bold">
                        {formatRupiah(c.totalSpent)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-numbers font-bold">
                        <span className={c.outstandingBalance > 0 ? 'text-rose-600' : 'text-emerald-600'}>
                          {c.outstandingBalance > 0 ? formatRupiah(c.outstandingBalance) : 'Lunas'}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <a
                            href={waLink}
                            target="_blank"
                            rel="noreferrer"
                            className="neu-btn p-1.5 text-emerald-700 rounded-full cursor-pointer"
                            title="Chat WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            className="neu-btn p-1.5 text-[#5B4DF4] rounded-full cursor-pointer"
                            title="Edit Pelanggan"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {currentUser.role === 'admin' && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(c);
                              }}
                              className="neu-btn p-1.5 text-rose-600 hover:bg-rose-50 rounded-full cursor-pointer"
                              title="Hapus Pelanggan"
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

      {/* Modal Add / Edit Customer */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex justify-center p-4"
          >
            <motion.div
              variants={modalPanelVariants}
              className="bento-card relative flex flex-col rounded-2xl max-w-lg w-full my-auto p-6 text-xs text-slate-800"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
                <h2 className="font-display text-base font-extrabold text-slate-900">
                  {editingCustomer ? 'Edit Data Pelanggan' : 'Tambah Pelanggan Baru'}
                </h2>
                <button onClick={() => setShowModal(false)} className="neu-btn p-2 rounded-xl text-slate-500 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 mb-4">{error}</div>
              )}

              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Nama Pelanggan / Usaha *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Contoh: SPPG Malausma / Pak Wahyu"
                    className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">WhatsApp / No. HP *</label>
                    <input
                      type="text"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="089663417979"
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Instansi / Perusahaan</label>
                    <input
                      type="text"
                      value={formData.company}
                      onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                      placeholder="Nama Sekolah / Usaha"
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Email (Opsional)</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="email@pelanggan.com"
                    className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Alamat Lengkap</label>
                  <textarea
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="Alamat penagihan atau pengiriman..."
                    rows={2}
                    className="neu-input w-full rounded-xl p-3 text-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="neu-btn text-slate-700 px-4 py-2 rounded-xl font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="neu-btn-primary text-white font-semibold px-5 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    {saving ? 'Menyimpan...' : 'Simpan Pelanggan'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Customer Confirmation Modal */}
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
                      Hapus Pelanggan "{deleteTarget.name}"?
                    </h3>
                    <p className="text-[11px] text-slate-500 font-mono-numbers">
                      {deleteTarget.phone} · {deleteTarget.totalOrders} pesanan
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
                {deleteTarget.totalOrders > 0
                  ? `Pelanggan ini tercatat memiliki ${deleteTarget.totalOrders} riwayat pesanan. Menghapusnya akan menghapus data pelanggan dari daftar kontak tanpa menghapus invoice yang masih ada.`
                  : 'Data kontak pelanggan ini akan dihapus permanen dari database.'}
              </p>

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
                  <span>{deleting ? 'Menghapus...' : 'Hapus Pelanggan'}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};
