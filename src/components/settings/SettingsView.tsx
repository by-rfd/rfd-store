import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { StoreProfile, User, BankAccountInfo } from '../../types';
import { api } from '../../services/api';
import {
  Building2,
  Users,
  Database,
  Save,
  Printer,
  Plus,
  Trash2,
  Check,
  Upload,
  Download,
  X,
  Camera,
  QrCode,
  Edit2,
  ShieldCheck,
  Image as ImageIcon,
  Globe,
  Copy,
  ExternalLink,
} from 'lucide-react';
import { getTrackingPortalUrl } from '../../utils/documentFlow';
import confetti from 'canvas-confetti';
import {
  BentoCard,
  bentoContainerVariants,
  modalBackdropVariants,
  modalPanelVariants,
} from '../ui/MotionPrimitives';

interface Props {
  profile: StoreProfile;
  currentUser: User;
  users: User[];
  statsSummary?: {
    invoicesCount: number;
    customersCount: number;
    catalogCount: number;
    materialsCount: number;
  };
  onRefresh: () => void;
}

export const SettingsView: React.FC<Props> = ({
  profile,
  currentUser,
  users,
  statsSummary,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'print' | 'users' | 'backup'>('profile');

  const [formData, setFormData] = useState<StoreProfile>({ ...profile });
  useEffect(() => {
    setFormData({ ...profile });
  }, [profile]);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [copiedTrackingDomain, setCopiedTrackingDomain] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);

  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userForm, setUserForm] = useState({
    email: '',
    name: '',
    role: 'cashier' as 'admin' | 'cashier',
    phone: '',
    active: true,
  });
  const [savingUser, setSavingUser] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileSuccess(false);

    try {
      await api.updateProfile(formData);
      setProfileSuccess(true);
      confetti({ particleCount: 40, spread: 50 });
      setTimeout(() => setProfileSuccess(false), 3000);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Gagal menyimpan profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleImageUpload = async (field: 'logoUrl' | 'storePhotoUrl' | 'qrisUrl', file?: File) => {
    if (!file) return;
    setUploadingField(field);
    try {
      const res = await api.uploadStoreImage(field, file);
      setFormData((prev) => ({ ...prev, [field]: res.url }));
      confetti({ particleCount: 30, spread: 45 });
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Gagal mengunggah gambar.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleImageDelete = async (field: 'logoUrl' | 'storePhotoUrl' | 'qrisUrl') => {
    setUploadingField(field);
    try {
      await api.deleteStoreImage(field);
      setFormData((prev) => ({ ...prev, [field]: '' }));
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Gagal menghapus foto.');
    } finally {
      setUploadingField(null);
    }
  };

  const addBankAccount = () => {
    setFormData({
      ...formData,
      bankAccounts: [
        ...(formData.bankAccounts || []),
        {
          id: `bank-${Date.now()}`,
          bank: 'Seabank',
          accountNumber: '',
          holderName: formData.ownerName || 'Muhamad Rifaldi',
        },
      ],
    });
  };

  const removeBankAccount = (index: number) => {
    setFormData({
      ...formData,
      bankAccounts: formData.bankAccounts.filter((_, idx) => idx !== index),
    });
  };

  const updateBankAccount = (index: number, field: keyof BankAccountInfo, val: string) => {
    const updated = [...formData.bankAccounts];
    (updated[index] as any)[field] = val;
    setFormData({ ...formData, bankAccounts: updated });
  };

  const openAddUserModal = () => {
    setEditingUser(null);
    setUserForm({ email: '', name: '', role: 'cashier', phone: '', active: true });
    setUserError(null);
    setShowUserModal(true);
  };

  const openEditUserModal = (u: User) => {
    setEditingUser(u);
    setUserForm({
      email: u.email || u.username,
      name: u.name,
      role: u.role === 'admin' ? 'admin' : 'cashier',
      phone: u.phone || '',
      active: u.active,
    });
    setUserError(null);
    setShowUserModal(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userForm.name || (!editingUser && (!userForm.email || !userForm.email.includes('@')))) {
      setUserError('Lengkapi nama staf dan alamat email Google yang valid.');
      return;
    }

    setSavingUser(true);
    setUserError(null);

    try {
      if (editingUser) {
        await api.updateUser(editingUser.id, {
          name: userForm.name,
          role: userForm.role,
          phone: userForm.phone,
          active: userForm.active,
        });
      } else {
        await api.createUser({
          email: userForm.email.trim().toLowerCase(),
          name: userForm.name.trim(),
          role: userForm.role,
          phone: userForm.phone.trim(),
        });
      }
      setShowUserModal(false);
      onRefresh();
    } catch (err: any) {
      setUserError(err.message || 'Gagal menyimpan data pengguna.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async (u: User) => {
    if (u.id === currentUser.id) {
      alert('Tidak dapat menghapus akun yang sedang aktif digunakan.');
      return;
    }
    if (!window.confirm(`Hapus akses akun "${u.name}" (${u.email || u.username})?`)) return;
    try {
      await api.deleteUser(u.id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Gagal menghapus pengguna.');
    }
  };

  const handleExportBackup = async () => {
    setExporting(true);
    try {
      await api.exportBackup();
    } catch (err: any) {
      alert(err?.message || 'Gagal mengekspor cadangan database.');
    } finally {
      setExporting(false);
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (!window.confirm('Pulihkan database dari file ini? Data yang ada akan diperbarui.')) return;
        setImporting(true);
        await api.importBackup(json);
        alert('Database berhasil dipulihkan!');
        window.location.reload();
      } catch {
        alert('File backup rusak atau tidak valid.');
      } finally {
        setImporting(false);
      }
    };
    reader.readAsText(file);
  };

  const previewInvoiceNumber = (formData.invoiceNumberFormat || '{000}/RFD/UTM/{0000}')
    .replace('{YYYY}', String(new Date().getFullYear()))
    .replace('{YY}', String(new Date().getFullYear()).slice(-2))
    .replace('{MM}', String(new Date().getMonth() + 1).padStart(2, '0'))
    .replace('{000}', '001')
    .replace('{0000}', (formData.invoiceNumberFormat || '').includes('{000}') ? String(new Date().getFullYear()) : '0001');

  const settingsTabs = [
    { key: 'profile' as const, label: 'Foto & Identitas Toko', icon: Building2 },
    { key: 'print' as const, label: 'Faktur, Pajak & Cetak', icon: Printer },
    { key: 'users' as const, label: `Pengguna (${users.length})`, icon: Users },
    { key: 'backup' as const, label: 'Backup & Data', icon: Database },
  ];

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* Clean Reference Page Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[28px] font-extrabold text-slate-900 tracking-tight leading-tight">
            Pengaturan Toko & Staf
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Ubah foto & logo toko · identitas usaha · QRIS · format faktur & akun Owner/Kasir
          </p>
        </div>

        {/* Floating Pill Segmented Tabs */}
        <div className="bg-white border border-slate-200/80 p-1 rounded-full inline-flex flex-wrap gap-1 text-xs shadow-2xs self-start xl:self-auto">
          {settingsTabs.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`relative px-4 py-2 rounded-full font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                  isActive ? 'text-[#5B4DF4]' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="settingsTabPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-[#EEF0FF] rounded-full"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: FOTO & IDENTITAS TOKO */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* Foto & Visual Toko Bento Card */}
          <BentoCard className="lg:col-span-5 p-6 space-y-5 text-xs">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">Foto & Visual Toko</h2>
              <p className="text-slate-500 mt-0.5">
                Tampil di header aplikasi, login, faktur A5, dan portal pelanggan
              </p>
            </div>

            {/* Logo / Avatar Toko */}
            <div className="neu-inset rounded-3xl p-4 flex items-center gap-4">
              <div className="w-20 h-20 rounded-full neu-surface p-1 flex items-center justify-center overflow-hidden shrink-0">
                {formData.logoUrl ? (
                  <img
                    src={formData.logoUrl}
                    alt="Logo Toko"
                    className="w-full h-full object-cover rounded-full"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="flex flex-col items-center">
                    <span className="font-display text-xl text-indigo-600 font-black italic leading-none">rfd</span>
                    <span className="text-[9px] text-rose-600 font-extrabold uppercase">store</span>
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div className="font-bold text-slate-900 text-sm">Logo / Foto Profil Toko</div>
                <p className="text-[11px] text-slate-500">Format PNG/JPG persegi 1:1</p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="neu-btn text-indigo-700 font-semibold px-3.5 py-1.5 rounded-full inline-flex items-center gap-1.5 cursor-pointer">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{uploadingField === 'logoUrl' ? 'Mengunggah...' : 'Ganti Logo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload('logoUrl', e.target.files?.[0])}
                    />
                  </label>
                  {formData.logoUrl && (
                    <button
                      type="button"
                      onClick={() => handleImageDelete('logoUrl')}
                      className="neu-btn text-rose-600 px-3 py-1.5 rounded-full font-semibold cursor-pointer"
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Foto Etalase / Workshop Toko */}
            <div className="neu-inset rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-900 text-sm">Foto Workshop / Etalase Toko</div>
                  <p className="text-[11px] text-slate-500">Ditampilkan di sidebar, halaman login & portal lacak</p>
                </div>
                {formData.storePhotoUrl && (
                  <button
                    type="button"
                    onClick={() => handleImageDelete('storePhotoUrl')}
                    className="neu-btn text-rose-600 p-2 rounded-full cursor-pointer"
                    title="Hapus Foto Toko"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="h-40 w-full rounded-2xl overflow-hidden bg-gradient-to-br from-indigo-50 via-sky-50 to-emerald-50 border border-white/90 flex items-center justify-center relative group">
                {formData.storePhotoUrl ? (
                  <img
                    src={formData.storePhotoUrl}
                    alt="Foto Toko"
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="text-center text-slate-400 space-y-1.5 px-4">
                    <ImageIcon className="w-8 h-8 mx-auto text-indigo-400" />
                    <div className="font-semibold text-slate-600">Belum ada foto etalase toko</div>
                    <div className="text-[11px]">Unggah foto depan toko atau mesin cetak Anda</div>
                  </div>
                )}
              </div>

              <label className="neu-btn-primary text-white font-semibold px-4 py-2.5 rounded-full flex items-center justify-center gap-2 cursor-pointer w-full">
                <Upload className="w-4 h-4" />
                <span>{uploadingField === 'storePhotoUrl' ? 'Mengunggah Foto...' : 'Unggah / Edit Foto Toko'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageUpload('storePhotoUrl', e.target.files?.[0])}
                />
              </label>
            </div>

            {/* Upload Gambar QRIS Toko */}
            <div className="neu-inset rounded-3xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl neu-surface flex items-center justify-center overflow-hidden shrink-0">
                  {formData.qrisUrl ? (
                    <img
                      src={formData.qrisUrl}
                      alt="QRIS Toko"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <QrCode className="w-5 h-5 text-teal-600" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-slate-900">Gambar QRIS Toko</div>
                  <div className="text-[11px] text-slate-500 truncate">Muncul saat pelanggan bayar via portal</div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <label className="neu-btn text-teal-700 font-semibold px-3 py-1.5 rounded-full cursor-pointer">
                  <span>{uploadingField === 'qrisUrl' ? '...' : formData.qrisUrl ? 'Ubah' : 'Unggah'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload('qrisUrl', e.target.files?.[0])}
                  />
                </label>
                {formData.qrisUrl && (
                  <button
                    type="button"
                    onClick={() => handleImageDelete('qrisUrl')}
                    className="neu-btn text-rose-600 p-1.5 rounded-full cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </BentoCard>

          {/* Detail Informasi Toko & Rekening */}
          <BentoCard className="lg:col-span-7 p-6">
            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">Informasi Usaha & Kontak</h2>
                <p className="text-slate-500 mt-0.5">Detail bisnis percetakan yang tercetak pada faktur & portal</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Nama Usaha / Toko *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 font-bold text-sm focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Slogan / Tagline</label>
                  <input
                    type="text"
                    value={formData.tagline}
                    onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                    className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Nama Pemilik / Penanggung Jawab</label>
                  <input
                    type="text"
                    value={formData.ownerName || ''}
                    onChange={(e) => setFormData({ ...formData, ownerName: e.target.value })}
                    placeholder="Muhamad Rifaldi"
                    className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Jam Operasional Toko</label>
                  <input
                    type="text"
                    value={formData.operatingHours || ''}
                    onChange={(e) => setFormData({ ...formData, operatingHours: e.target.value })}
                    placeholder="Senin - Sabtu · 08.00 - 20.00 WIB"
                    className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Telepon Toko</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">WhatsApp Resmi</label>
                  <input
                    type="text"
                    value={formData.whatsapp}
                    onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                    className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Instagram / Sosmed</label>
                  <input
                    type="text"
                    value={formData.instagram || ''}
                    onChange={(e) => setFormData({ ...formData, instagram: e.target.value })}
                    placeholder="@rfdstore.official"
                    className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Email Toko</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Website Toko</label>
                  <input
                    type="text"
                    value={formData.website}
                    onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                    className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 mb-1 font-semibold">Alamat Lengkap Workshop</label>
                <textarea
                  rows={2}
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="neu-input w-full rounded-2xl p-3.5 text-slate-900 focus:outline-none"
                />
              </div>

              {/* Link / Domain Portal Lacak */}
              <div className="neu-inset rounded-2xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <Globe className="w-4 h-4 text-[#5B4DF4]" />
                    <span>Link Portal Lacak Pelanggan (Cukup Pakai ?lacak)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const url = getTrackingPortalUrl('', formData);
                        navigator.clipboard.writeText(url).then(() => {
                          setCopiedTrackingDomain(true);
                          setTimeout(() => setCopiedTrackingDomain(false), 2000);
                        });
                      }}
                      className="neu-btn px-3 py-1.5 rounded-xl text-[11px] font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedTrackingDomain ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedTrackingDomain ? 'Tersalin' : 'Salin Link'}</span>
                    </button>
                    <a
                      href={getTrackingPortalUrl('', formData)}
                      target="_blank"
                      rel="noreferrer"
                      className="neu-btn px-3 py-1.5 rounded-xl text-[11px] font-semibold text-[#5B4DF4] flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Buka</span>
                    </a>
                  </div>
                </div>
                <input
                  type="url"
                  value={formData.trackingPortalUrl || ''}
                  onChange={(e) => setFormData({ ...formData, trackingPortalUrl: e.target.value })}
                  placeholder="Kosongkan untuk pakai /?lacak otomatis (atau isi domain khusus)"
                  className="bg-white/95 border border-slate-200 w-full rounded-xl px-3.5 py-2.5 text-slate-900 font-mono-numbers focus:outline-none focus:border-[#5B4DF4]"
                />
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Biarkan kosong supaya cukup memakai <strong className="font-mono-numbers text-slate-700">/?lacak</strong> (contoh: <strong className="font-mono-numbers text-slate-700">https://aplikasianda.vercel.app/?lacak</strong>) atau langsung dengan kode <strong className="font-mono-numbers text-slate-700">/?lacak=RFD-1234</strong>. Isi kolom ini hanya jika nanti ingin memakai alamat domain berbeda.
                </p>
              </div>

              {/* Bank Accounts */}
              <div className="pt-4 border-t border-slate-200/70 space-y-3">
                <div className="flex justify-between items-center gap-2">
                  <div>
                    <h3 className="font-display font-bold text-slate-900 text-sm">Rekening Bank (Faktur A5 & Portal)</h3>
                    <p className="text-slate-500 text-[11px]">Rekening tujuan transfer untuk pembayaran DP dan pelunasan</p>
                  </div>
                  <button
                    type="button"
                    onClick={addBankAccount}
                    className="neu-btn text-indigo-700 text-xs px-3.5 py-2 rounded-full flex items-center gap-1 cursor-pointer font-semibold shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(formData.bankAccounts || []).map((b, idx) => (
                    <div key={b.id || idx} className="neu-inset grid grid-cols-1 sm:grid-cols-4 gap-2.5 p-3 rounded-2xl items-center">
                      <input
                        type="text"
                        value={b.bank}
                        onChange={(e) => updateBankAccount(idx, 'bank', e.target.value)}
                        placeholder="Nama Bank"
                        className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none"
                      />
                      <input
                        type="text"
                        value={b.accountNumber}
                        onChange={(e) => updateBankAccount(idx, 'accountNumber', e.target.value)}
                        placeholder="Nomor Rekening"
                        className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-mono-numbers focus:outline-none"
                      />
                      <input
                        type="text"
                        value={b.holderName}
                        onChange={(e) => updateBankAccount(idx, 'holderName', e.target.value)}
                        placeholder="Atas Nama"
                        className="bg-white/90 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 focus:outline-none"
                      />
                      <div className="text-right">
                        <button
                          type="button"
                          onClick={() => removeBankAccount(idx)}
                          className="neu-btn text-rose-600 p-2 rounded-full cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200/70">
                {profileSuccess && (
                  <span className="text-teal-700 flex items-center gap-1 font-semibold">
                    <Check className="w-4 h-4" /> Perubahan Disimpan!
                  </span>
                )}
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  disabled={savingProfile}
                  className="neu-btn-primary text-white font-semibold px-6 py-2.5 rounded-full flex items-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingProfile ? 'Menyimpan...' : 'Simpan Profil Toko'}</span>
                </motion.button>
              </div>
            </form>
          </BentoCard>
        </div>
      )}

      {/* TAB 2: FAKTUR, PAJAK & CETAK */}
      {activeTab === 'print' && (
        <BentoCard className="p-6">
          <form onSubmit={handleSaveProfile} className="space-y-5 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-4">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Format Penomoran Faktur Otomatis</label>
                  <input
                    type="text"
                    value={formData.invoiceNumberFormat}
                    onChange={(e) => setFormData({ ...formData, invoiceNumberFormat: e.target.value })}
                    className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 font-code focus:outline-none"
                    placeholder="{000}/RFD/UTM/{0000}"
                  />
                  <p className="text-[11px] text-slate-500 mt-1.5">
                    Contoh hasil: <strong className="font-code text-indigo-700">{previewInvoiceNumber}</strong> · Token: {'{000}'}, {'{0000}'}, {'{YYYY}'}, {'{MM}'}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Orientasi Faktur A5</label>
                    <select
                      value={formData.a5Orientation || 'portrait'}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          a5Orientation: e.target.value as 'portrait' | 'landscape',
                        })
                      }
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 font-semibold focus:outline-none"
                    >
                      <option value="portrait">Portrait (148 × 210 mm)</option>
                      <option value="landscape">Landscape (210 × 148 mm)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Lebar Kertas Thermal</label>
                    <select
                      value={formData.thermalWidth}
                      onChange={(e) => setFormData({ ...formData, thermalWidth: Number(e.target.value) })}
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 font-semibold focus:outline-none"
                    >
                      <option value={58}>58 mm (Mini Thermal)</option>
                      <option value={80}>80 mm (Lebar Kasir)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Tarif PPN Default (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={formData.defaultTaxRate}
                      onChange={(e) => setFormData({ ...formData, defaultTaxRate: Number(e.target.value) || 0 })}
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 font-mono-numbers font-bold focus:outline-none"
                    />
                  </div>
                </div>

                <div className="neu-inset rounded-2xl p-4 space-y-2.5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-semibold text-slate-800">Aktifkan Pajak PPN Otomatis di Faktur Baru</span>
                    <input
                      type="checkbox"
                      checked={formData.taxEnabled}
                      onChange={(e) => setFormData({ ...formData, taxEnabled: e.target.checked })}
                      className="rounded text-indigo-600"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-semibold text-slate-800">Lacak Pemakaian Stok Bahan Baku</span>
                    <input
                      type="checkbox"
                      checked={formData.enableStockTracking}
                      onChange={(e) => setFormData({ ...formData, enableStockTracking: e.target.checked })}
                      className="rounded text-indigo-600"
                    />
                  </label>
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="font-semibold text-slate-800">Siapkan Auto-Cetak Struk Setelah Simpan</span>
                    <input
                      type="checkbox"
                      checked={formData.cashierAutoPrint}
                      onChange={(e) => setFormData({ ...formData, cashierAutoPrint: e.target.checked })}
                      className="rounded text-indigo-600"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    Pemberitahuan Pembatalan (Kotak Merah Faktur A5)
                  </label>
                  <textarea
                    value={formData.termsA5}
                    onChange={(e) => setFormData({ ...formData, termsA5: e.target.value })}
                    rows={3}
                    className="neu-input w-full rounded-2xl p-3.5 text-slate-900 text-xs focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">
                    Ucapan Terima Kasih (Footer Faktur A5 & Struk 58mm)
                  </label>
                  <textarea
                    value={formData.footerReceipt}
                    onChange={(e) => setFormData({ ...formData, footerReceipt: e.target.value })}
                    rows={2}
                    className="neu-input w-full rounded-2xl p-3.5 text-slate-900 text-xs focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200/70">
              {profileSuccess && (
                <span className="text-teal-700 flex items-center gap-1 font-semibold">
                  <Check className="w-4 h-4" /> Pengaturan Cetak Disimpan!
                </span>
              )}
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={savingProfile}
                className="neu-btn-primary text-white font-semibold px-6 py-2.5 rounded-full flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Pengaturan Cetak</span>
              </motion.button>
            </div>
          </form>
        </BentoCard>
      )}

      {/* TAB 3: USER & STAFF (Strictly 2 Roles: Owner & Kasir) */}
      {activeTab === 'users' && (
        <div className="space-y-4 sm:space-y-5">
          <BentoCard className="p-5 flex flex-wrap justify-between items-center gap-3 text-xs">
            <div>
              <h2 className="font-display font-bold text-slate-900 text-base">Daftar Pengguna (Owner & Kasir)</h2>
              <p className="text-slate-500 mt-0.5">
                Hanya 2 peran: Owner memiliki kendali penuh · Kasir bertugas mengelola transaksi & cetak
              </p>
            </div>
            {currentUser.role === 'admin' && (
              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={openAddUserModal}
                className="neu-btn-primary text-white font-semibold px-5 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Akun</span>
              </motion.button>
            )}
          </BentoCard>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            {users.map((u) => {
              const isOwner = u.role === 'admin';
              return (
                <BentoCard key={u.id} interactive className="p-5 text-xs space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className={`neu-icon-well w-10 h-10 rounded-full flex items-center justify-center font-display font-bold text-sm ${
                          isOwner ? 'text-indigo-600' : 'text-teal-600'
                        }`}
                      >
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-display font-bold text-slate-900 text-base flex flex-wrap items-center gap-2">
                          <span>{u.name}</span>
                          {u.isInviteOnly && (
                            <span className="text-[10px] font-sans font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                              Menunggu Login Google
                            </span>
                          )}
                        </div>
                        <div className={`text-[11px] font-bold ${isOwner ? 'text-indigo-700' : 'text-teal-700'}`}>
                          {isOwner ? 'Owner / Admin' : 'Kasir POS'}
                        </div>
                      </div>
                    </div>

                    {currentUser.role === 'admin' && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => openEditUserModal(u)}
                          className="neu-btn p-2 rounded-full text-indigo-600 cursor-pointer"
                          title="Edit Pengguna"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {u.id !== currentUser.id && (
                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="neu-btn p-2 rounded-full text-rose-600 cursor-pointer"
                            title="Hapus Pengguna"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="neu-inset rounded-2xl p-3 space-y-1 text-slate-600 font-mono-numbers">
                    <div className="truncate">
                      Email Google · <strong className="text-slate-900">{u.email || u.username}</strong>
                    </div>
                    <div>WhatsApp · {u.phone || '-'}</div>
                  </div>

                  <div className="text-[11px] text-slate-400 flex justify-between items-center">
                    <span className={`font-semibold ${u.active ? 'text-teal-700' : 'text-rose-600'}`}>
                      {u.active ? 'Status: Aktif' : 'Status: Nonaktif'}
                    </span>
                    <span>{isOwner ? 'Akses Penuh Toko' : 'Kasir & Cetak Faktur'}</span>
                  </div>
                </BentoCard>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: BACKUP & RESTORE */}
      {activeTab === 'backup' && (
        <div className="space-y-4 sm:space-y-5">
          {statsSummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <BentoCard className="p-4">
                <div className="text-xs text-slate-500 font-medium">Total Faktur</div>
                <div className="font-display text-2xl font-extrabold text-slate-900 mt-1">{statsSummary.invoicesCount}</div>
              </BentoCard>
              <BentoCard className="p-4">
                <div className="text-xs text-slate-500 font-medium">Data Pelanggan</div>
                <div className="font-display text-2xl font-extrabold text-indigo-700 mt-1">{statsSummary.customersCount}</div>
              </BentoCard>
              <BentoCard className="p-4">
                <div className="text-xs text-slate-500 font-medium">Item Katalog</div>
                <div className="font-display text-2xl font-extrabold text-teal-700 mt-1">{statsSummary.catalogCount}</div>
              </BentoCard>
              <BentoCard className="p-4">
                <div className="text-xs text-slate-500 font-medium">Bahan Baku</div>
                <div className="font-display text-2xl font-extrabold text-amber-700 mt-1">{statsSummary.materialsCount}</div>
              </BentoCard>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5 text-xs">
            <BentoCard className="p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-slate-900 font-display font-bold text-base">
                <div className="neu-icon-well w-9 h-9 rounded-full flex items-center justify-center text-indigo-600">
                  <Download className="w-4 h-4" />
                </div>
                <span>Unduh Cadangan Database</span>
              </div>
              <p className="text-slate-500 leading-relaxed">
                Simpan seluruh data operasional (faktur, pelanggan, transaksi keuangan, produk, dan foto pengaturan toko) ke dalam file JSON yang aman.
              </p>
              <button
                type="button"
                onClick={handleExportBackup}
                disabled={exporting}
                className="neu-btn-primary inline-flex items-center gap-2 text-white font-semibold px-5 py-2.5 rounded-full cursor-pointer disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                <span>{exporting ? 'Menyiapkan Backup...' : 'Unduh File Backup (.json)'}</span>
              </button>
            </BentoCard>

            <BentoCard className="p-6 space-y-3">
              <div className="flex items-center gap-2.5 text-slate-900 font-display font-bold text-base">
                <div className="neu-icon-well w-9 h-9 rounded-full flex items-center justify-center text-teal-600">
                  <Upload className="w-4 h-4" />
                </div>
                <span>Pulihkan Database (Restore)</span>
              </div>
              <p className="text-slate-500 leading-relaxed">
                Pilih file JSON backup yang pernah diunduh sebelumnya untuk memulihkan seluruh data aplikasi toko.
              </p>
              <div className="neu-inset p-3 rounded-2xl">
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileImport}
                  disabled={importing}
                  className="text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:bg-white file:text-slate-800 file:font-semibold file:shadow-xs cursor-pointer"
                />
              </div>
              {importing && <p className="text-indigo-600 font-semibold">Memulihkan database...</p>}
            </BentoCard>
          </div>
        </div>
      )}

      {/* Modal Add / Edit User */}
      <AnimatePresence>
        {showUserModal && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex justify-center p-4"
          >
            <motion.div
              variants={modalPanelVariants}
              className="bento-card relative flex flex-col rounded-[30px] max-w-md w-full my-auto p-6 text-xs text-slate-800"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200/70 mb-4">
                <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-600" />
                  {editingUser ? 'Edit Akun Staf' : 'Tambah Akun Staf Baru'}
                </h2>
                <button
                  onClick={() => setShowUserModal(false)}
                  className="neu-btn p-2 rounded-full text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {userError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 mb-4">{userError}</div>
              )}

              <form onSubmit={handleSaveUser} className="space-y-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Nama Lengkap *</label>
                  <input
                    type="text"
                    value={userForm.name}
                    onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                    placeholder="Nama staf"
                    className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>

                {!editingUser ? (
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Email Akun Google Staf *</label>
                    <input
                      type="email"
                      value={userForm.email}
                      onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                      placeholder="contoh: kasir.rfd@gmail.com"
                      className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Staf cukup menekan &quot;Masuk dengan Google&quot; di halaman login menggunakan alamat email ini.
                    </p>
                  </div>
                ) : (
                  <div className="neu-inset rounded-2xl px-4 py-2.5 text-slate-600 font-mono-numbers">
                    Email Google: <strong className="text-slate-900">{userForm.email}</strong>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Nomor WhatsApp</label>
                    <input
                      type="text"
                      value={userForm.phone}
                      onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                      placeholder="0896..."
                      className="neu-input w-full rounded-2xl px-4 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Peran *</label>
                    <select
                      value={userForm.role}
                      onChange={(e) => setUserForm({ ...userForm, role: e.target.value as 'admin' | 'cashier' })}
                      className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 font-semibold focus:outline-none"
                    >
                      <option value="cashier">Kasir POS</option>
                      <option value="admin">Owner / Admin</option>
                    </select>
                  </div>
                </div>

                {editingUser && (
                  <label className="flex items-center gap-2 pt-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={userForm.active}
                      onChange={(e) => setUserForm({ ...userForm, active: e.target.checked })}
                      className="rounded text-indigo-600"
                    />
                    <span className="font-semibold text-slate-700">Akun Aktif (Diizinkan Login)</span>
                  </label>
                )}

                <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-200/70">
                  <button
                    type="button"
                    onClick={() => setShowUserModal(false)}
                    className="neu-btn text-slate-700 px-4 py-2 rounded-full font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingUser}
                    className="neu-btn-primary text-white font-semibold px-5 py-2 rounded-full cursor-pointer"
                  >
                    {savingUser ? 'Menyimpan...' : editingUser ? 'Simpan Perubahan' : 'Undang & Simpan Staf'}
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
