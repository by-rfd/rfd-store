import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CatalogItem, RawMaterial, StockMovement, StoreProfile, User } from '../../types';
import { api } from '../../services/api';
import { formatRupiah, formatDateTime } from '../../utils/formatters';
import {
  Package,
  Layers,
  Plus,
  Search,
  AlertTriangle,
  X,
  Save,
  Edit2,
  Star,
  Trash2,
  History,
} from 'lucide-react';
import {
  BentoCard,
  AnimatedNumber,
  bentoContainerVariants,
  modalBackdropVariants,
  modalPanelVariants,
} from '../ui/MotionPrimitives';

interface Props {
  catalog: CatalogItem[];
  materials: RawMaterial[];
  stockMovements: StockMovement[];
  currentUser: User;
  profile: StoreProfile;
  onRefresh: () => void;
}

export const InventoryCatalogView: React.FC<Props> = ({
  catalog,
  materials,
  stockMovements,
  currentUser,
  onRefresh,
}) => {
  const [activeTab, setActiveTab] = useState<'catalog' | 'materials' | 'movements'>('catalog');
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [showCatModal, setShowCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState<CatalogItem | null>(null);
  const [catForm, setCatForm] = useState({
    code: '',
    name: '',
    category: 'Banner Outdoor',
    unit: 'meter',
    defaultPrice: '',
    costPrice: '',
    defaultDescription: '',
    isFavorite: false,
  });

  const [showMatModal, setShowMatModal] = useState(false);
  const [editingMat, setEditingMat] = useState<RawMaterial | null>(null);
  const [matForm, setMatForm] = useState({
    code: '',
    name: '',
    category: 'Bahan Banner',
    unit: 'meter',
    currentStock: '',
    minStock: '',
    costPerUnit: '',
    supplier: '',
  });

  const [showMovementModal, setShowMovementModal] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState<RawMaterial | null>(null);
  const [movementType, setMovementType] = useState<'in' | 'out' | 'adjust'>('in');
  const [movementQty, setMovementQty] = useState('');
  const [movementNote, setMovementNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catForm.name || !catForm.defaultPrice) {
      setError('Nama dan harga jual wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      if (editingCat) {
        await api.updateCatalogItem(editingCat.id, {
          ...catForm,
          defaultPrice: Number(catForm.defaultPrice),
          costPrice: Number(catForm.costPrice) || 0,
        });
      } else {
        await api.createCatalogItem({
          ...catForm,
          defaultPrice: Number(catForm.defaultPrice),
          costPrice: Number(catForm.costPrice) || 0,
        });
      }
      setShowCatModal(false);
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan item katalog.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCat = async (id: string, name: string) => {
    if (!window.confirm(`Hapus item katalog "${name}"?`)) return;
    try {
      await api.deleteCatalogItem(id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Gagal menghapus item katalog.');
    }
  };

  const handleMatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matForm.name) {
      setError('Nama bahan baku wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...matForm,
        currentStock: Number(matForm.currentStock) || 0,
        minStock: Number(matForm.minStock) || 0,
        costPerUnit: Number(matForm.costPerUnit) || 0,
      };
      if (editingMat) {
        await api.updateMaterial(editingMat.id, payload);
      } else {
        await api.createMaterial(payload);
      }
      setShowMatModal(false);
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan bahan baku.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMat = async (id: string, name: string) => {
    if (!window.confirm(`Hapus bahan baku "${name}"?`)) return;
    try {
      await api.deleteMaterial(id);
      onRefresh();
    } catch (err: any) {
      alert(err.message || 'Gagal menghapus bahan baku.');
    }
  };

  const handleMovementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMaterial || !movementQty || Number(movementQty) <= 0) {
      setError('Jumlah stok harus lebih dari 0.');
      return;
    }

    setSaving(true);
    try {
      await api.recordMaterialMovement(selectedMaterial.id, {
        type: movementType,
        quantity: Number(movementQty),
        note: movementNote,
        operatorName: currentUser.name,
      });
      setShowMovementModal(false);
      onRefresh();
    } catch (err: any) {
      setError(err.message || 'Gagal memperbarui stok.');
    } finally {
      setSaving(false);
    }
  };

  const filteredCatalog = catalog.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.category.toLowerCase().includes(search.toLowerCase())
  );

  const filteredMaterials = materials.filter((m) => {
    const matchText =
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.category.toLowerCase().includes(search.toLowerCase());
    const matchLow = !lowStockOnly || m.currentStock <= m.minStock;
    return matchText && matchLow;
  });

  const filteredMovements = stockMovements.filter(
    (mv) =>
      mv.materialName.toLowerCase().includes(search.toLowerCase()) ||
      mv.note?.toLowerCase().includes(search.toLowerCase()) ||
      mv.operatorName.toLowerCase().includes(search.toLowerCase())
  );

  const lowStockCount = materials.filter((m) => m.currentStock <= m.minStock).length;
  const healthyStockPercent =
    materials.length > 0 ? Math.round(((materials.length - lowStockCount) / materials.length) * 100) : 100;
  const ringRadius = 19;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference - (healthyStockPercent / 100) * ringCircumference;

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
            Katalog & Stok Bahan
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Preset harga jual jasa cetak · Kontrol bahan baku ({lowStockCount} menipis) · Riwayat mutasi stok
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeTab === 'catalog' ? (
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setEditingCat(null);
                setCatForm({
                  code: '',
                  name: '',
                  category: 'Banner Outdoor',
                  unit: 'meter',
                  defaultPrice: '',
                  costPrice: '',
                  defaultDescription: '',
                  isFavorite: false,
                });
                setError(null);
                setShowCatModal(true);
              }}
              className="neu-btn-primary text-white text-xs font-semibold px-5 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Produk / Jasa</span>
            </motion.button>
          ) : (
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={() => {
                setEditingMat(null);
                setMatForm({
                  code: '',
                  name: '',
                  category: 'Bahan Banner',
                  unit: 'meter',
                  currentStock: '',
                  minStock: '',
                  costPerUnit: '',
                  supplier: '',
                });
                setError(null);
                setShowMatModal(true);
              }}
              className="neu-btn-primary text-white text-xs font-semibold px-5 py-2.5 rounded-full flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Bahan Baku</span>
            </motion.button>
          )}
        </div>
      </div>

      {/* 4 Reference KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Item Katalog Jasa</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={catalog.length} />
            </div>
            <div className="text-[11px] text-slate-400">
              {catalog.filter((c) => c.isFavorite).length} favorit kasir
            </div>
          </div>
        </BentoCard>

        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#E7F8F2] text-emerald-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Jenis Bahan Baku</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={materials.length} />
            </div>
            <div className="text-[11px] text-slate-400">Terpantau di gudang</div>
          </div>
        </BentoCard>

        <BentoCard interactive className="p-5 flex items-center gap-4">
          <div className="w-11 h-11 rounded-xl bg-[#FEF5E7] text-amber-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Stok Menipis</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={lowStockCount} />
            </div>
            <div className="text-[11px] text-slate-400">Perlu restock segera</div>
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
                stroke="#10B981"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringDashOffset}
              />
            </svg>
            <span className="absolute font-mono-numbers text-[11px] font-extrabold text-slate-900">
              {healthyStockPercent}%
            </span>
          </div>
          <div>
            <div className="text-xs font-medium text-slate-500">Kesehatan Stok</div>
            <div className="font-display text-2xl font-extrabold text-slate-900 mt-0.5">
              <AnimatedNumber value={stockMovements.length} />
            </div>
            <div className="text-[11px] text-slate-400">Mutasi stok tercatat</div>
          </div>
        </BentoCard>
      </div>

      {/* Filter & Segmented Tab Bar */}
      <BentoCard className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari produk, kategori, atau bahan..."
            className="w-full bg-[#F4F5F9] border border-transparent focus:border-[#5B4DF4]/40 focus:bg-white rounded-full pl-10 pr-4 py-2 text-slate-900 placeholder-slate-400 focus:outline-none transition-all font-medium"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-[#F4F5F9] p-1 rounded-full inline-flex flex-wrap gap-1">
            {[
              { key: 'catalog' as const, label: 'Katalog', count: catalog.length, icon: Package },
              { key: 'materials' as const, label: 'Bahan Baku', count: materials.length, icon: Layers },
              { key: 'movements' as const, label: 'Riwayat Stok', count: stockMovements.length, icon: History },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`relative px-3.5 py-1.5 rounded-full font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    active ? 'text-[#5B4DF4]' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="inventoryTabPill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 bg-white rounded-full shadow-xs"
                    />
                  )}
                  <Icon className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">{t.label}</span>
                  <span className="relative z-10 font-mono-numbers text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                    {t.count}
                  </span>
                </button>
              );
            })}
          </div>

          {activeTab === 'materials' && (
            <button
              type="button"
              onClick={() => setLowStockOnly(!lowStockOnly)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                lowStockOnly ? 'bg-rose-600 text-white' : 'neu-btn text-rose-700'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Menipis ({lowStockCount})</span>
            </button>
          )}
        </div>
      </BentoCard>

      {/* TAB 1: KATALOG */}
      {activeTab === 'catalog' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredCatalog.map((item) => (
            <BentoCard key={item.id} interactive className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[11px] font-semibold text-[#5B4DF4]">{item.category}</span>
                  {item.isFavorite && (
                    <span className="text-amber-500" title="Item Favorit Kasir">
                      <Star className="w-4 h-4 fill-amber-400" />
                    </span>
                  )}
                </div>

                <h3 className="font-display font-bold text-slate-900 text-base">{item.name}</h3>
                {item.defaultDescription && (
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.defaultDescription}</p>
                )}
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-400">Harga Standar</div>
                  <div className="font-display text-base font-extrabold tabular-nums text-slate-900">
                    {formatRupiah(item.defaultPrice)}
                    <span className="text-xs font-sans font-normal text-slate-400"> / {item.unit}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setEditingCat(item);
                      setCatForm({
                        code: item.code,
                        name: item.name,
                        category: item.category,
                        unit: item.unit,
                        defaultPrice: String(item.defaultPrice),
                        costPrice: String(item.costPrice || ''),
                        defaultDescription: item.defaultDescription || '',
                        isFavorite: item.isFavorite,
                      });
                      setError(null);
                      setShowCatModal(true);
                    }}
                    className="neu-btn p-1.5 text-[#5B4DF4] rounded-full cursor-pointer"
                    title="Edit Produk"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDeleteCat(item.id, item.name)}
                    className="neu-btn p-1.5 text-rose-600 rounded-full cursor-pointer"
                    title="Hapus Produk"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </BentoCard>
          ))}
        </div>
      )}

      {/* TAB 2: BAHAN BAKU */}
      {activeTab === 'materials' && (
        <BentoCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 text-[11px] font-semibold bg-[#FAFBFD] border-b border-slate-100">
                <tr>
                  <th className="py-3 px-5">Kode & Nama Bahan</th>
                  <th className="py-3 px-4">Kategori</th>
                  <th className="py-3 px-4 text-right">Stok Fisik</th>
                  <th className="py-3 px-4 text-right">Batas Min.</th>
                  <th className="py-3 px-4 text-right">Biaya / Unit</th>
                  <th className="py-3 px-4">Pemasok</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMaterials.map((mat) => {
                  const isLow = mat.currentStock <= mat.minStock;

                  return (
                    <tr key={mat.id} className="hover:bg-[#F8F9FC] transition-colors">
                      <td className="py-3.5 px-5 font-bold text-slate-900">
                        {mat.name}
                        <div className="text-[11px] text-slate-400 font-mono-numbers font-normal">{mat.code}</div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">{mat.category}</td>
                      <td className="py-3.5 px-4 text-right font-mono-numbers font-bold text-sm">
                        <span className={isLow ? 'text-rose-600 inline-flex items-center justify-end gap-1 font-extrabold' : 'text-emerald-700'}>
                          {isLow && <AlertTriangle className="w-3.5 h-3.5" />}
                          {mat.currentStock} {mat.unit}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-numbers text-slate-500">
                        {mat.minStock} {mat.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-numbers text-slate-800">
                        {formatRupiah(mat.costPerUnit)}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{mat.supplier || '-'}</td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedMaterial(mat);
                              setMovementType('in');
                              setMovementQty('');
                              setMovementNote('');
                              setError(null);
                              setShowMovementModal(true);
                            }}
                            className="neu-btn px-3.5 py-1.5 text-[#5B4DF4] font-semibold rounded-full text-xs cursor-pointer"
                          >
                            Mutasi
                          </button>
                          <button
                            onClick={() => {
                              setEditingMat(mat);
                              setMatForm({
                                code: mat.code,
                                name: mat.name,
                                category: mat.category,
                                unit: mat.unit,
                                currentStock: String(mat.currentStock),
                                minStock: String(mat.minStock),
                                costPerUnit: String(mat.costPerUnit),
                                supplier: mat.supplier || '',
                              });
                              setError(null);
                              setShowMatModal(true);
                            }}
                            className="neu-btn p-1.5 text-slate-600 rounded-full cursor-pointer"
                            title="Edit Bahan"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteMat(mat.id, mat.name)}
                            className="neu-btn p-1.5 text-rose-600 rounded-full cursor-pointer"
                            title="Hapus Bahan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </BentoCard>
      )}

      {/* TAB 3: RIWAYAT MUTASI STOK */}
      {activeTab === 'movements' && (
        <BentoCard className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 text-[11px] font-semibold bg-[#FAFBFD] border-b border-slate-100">
                <tr>
                  <th className="py-3 px-5">Waktu</th>
                  <th className="py-3 px-4">Nama Bahan</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4 text-right">Jumlah</th>
                  <th className="py-3 px-4">Operator</th>
                  <th className="py-3 px-5">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMovements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-slate-400">
                      Belum ada catatan pergerakan stok.
                    </td>
                  </tr>
                ) : (
                  filteredMovements.map((mv) => (
                    <tr key={mv.id} className="hover:bg-[#F8F9FC]">
                      <td className="py-3 px-5 font-mono-numbers text-slate-500">{formatDateTime(mv.date)}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{mv.materialName}</td>
                      <td className="py-3 px-4 font-bold">
                        <span
                          className={
                            mv.type === 'in'
                              ? 'text-emerald-700'
                              : mv.type === 'out'
                              ? 'text-rose-600'
                              : 'text-[#5B4DF4]'
                          }
                        >
                          {mv.type === 'in' ? 'Stok Masuk' : mv.type === 'out' ? 'Stok Keluar' : 'Opname'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-numbers font-bold">
                        {mv.type === 'in' ? '+' : mv.type === 'out' ? '-' : ''}
                        {mv.quantity}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{mv.operatorName}</td>
                      <td className="py-3 px-5 text-slate-600">{mv.note || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </BentoCard>
      )}

      {/* Modals */}
      <AnimatePresence>
        {showCatModal && (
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
                  {editingCat ? 'Edit Item Katalog' : 'Tambah Produk / Jasa Cetak'}
                </h2>
                <button onClick={() => setShowCatModal(false)} className="neu-btn p-2 rounded-xl text-slate-500 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {error && <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 mb-4">{error}</div>}

              <form onSubmit={handleCatSubmit} className="space-y-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Nama Produk / Jasa *</label>
                  <input
                    type="text"
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                    placeholder="Contoh: Banner Flexi 280gr / Brosur A4"
                    className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 font-semibold focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Kategori</label>
                    <select
                      value={catForm.category}
                      onChange={(e) => setCatForm({ ...catForm, category: e.target.value })}
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                    >
                      <option value="Banner Outdoor">Banner Outdoor</option>
                      <option value="Stiker & Label">Stiker & Label</option>
                      <option value="Cetak Dokumen">Cetak Dokumen & Kartu</option>
                      <option value="Promosi & Brosur">Promosi & Brosur</option>
                      <option value="Display & Rangka">Display & Rangka</option>
                      <option value="Fotokopi">Fotokopi & Scan</option>
                      <option value="Jasa Desain">Jasa Desain Grafis</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Satuan</label>
                    <select
                      value={catForm.unit}
                      onChange={(e) => setCatForm({ ...catForm, unit: e.target.value })}
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                    >
                      <option value="pcs">pcs</option>
                      <option value="meter">meter</option>
                      <option value="m2">m2</option>
                      <option value="lembar">lembar</option>
                      <option value="rim">rim</option>
                      <option value="box">box</option>
                      <option value="set">set</option>
                      <option value="paket">paket</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Harga Jual Standar (Rp) *</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={catForm.defaultPrice}
                      onChange={(e) => setCatForm({ ...catForm, defaultPrice: e.target.value })}
                      placeholder="25000"
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 font-mono-numbers font-bold focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Estimasi Biaya Pokok</label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={catForm.costPrice}
                      onChange={(e) => setCatForm({ ...catForm, costPrice: e.target.value })}
                      placeholder="12000"
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Deskripsi Standar</label>
                  <textarea
                    value={catForm.defaultDescription}
                    onChange={(e) => setCatForm({ ...catForm, defaultDescription: e.target.value })}
                    placeholder="Spesifikasi bawaan..."
                    rows={2}
                    className="neu-input w-full rounded-xl p-3 text-slate-900 focus:outline-none"
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={catForm.isFavorite}
                    onChange={(e) => setCatForm({ ...catForm, isFavorite: e.target.checked })}
                    className="rounded text-[#5B4DF4]"
                  />
                  <span className="text-slate-700 font-medium">Tandai sebagai favorit kasir</span>
                </label>

                <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowCatModal(false)}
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
                    {saving ? 'Menyimpan...' : 'Simpan Produk'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showMatModal && (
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
                  {editingMat ? 'Edit Bahan Baku' : 'Tambah Bahan Baku Baru'}
                </h2>
                <button onClick={() => setShowMatModal(false)} className="neu-btn p-2 rounded-xl text-slate-500 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {error && <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 mb-4">{error}</div>}

              <form onSubmit={handleMatSubmit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Kode Bahan</label>
                    <input
                      type="text"
                      value={matForm.code}
                      onChange={(e) => setMatForm({ ...matForm, code: e.target.value })}
                      placeholder="MAT-01"
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Nama Bahan *</label>
                    <input
                      type="text"
                      value={matForm.name}
                      onChange={(e) => setMatForm({ ...matForm, name: e.target.value })}
                      placeholder="Flexi China 280gr"
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Stok Saat Ini</label>
                    <input
                      type="number"
                      value={matForm.currentStock}
                      onChange={(e) => setMatForm({ ...matForm, currentStock: e.target.value })}
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Stok Min.</label>
                    <input
                      type="number"
                      value={matForm.minStock}
                      onChange={(e) => setMatForm({ ...matForm, minStock: e.target.value })}
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Satuan</label>
                    <input
                      type="text"
                      value={matForm.unit}
                      onChange={(e) => setMatForm({ ...matForm, unit: e.target.value })}
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Biaya / Unit (Rp)</label>
                    <input
                      type="number"
                      value={matForm.costPerUnit}
                      onChange={(e) => setMatForm({ ...matForm, costPerUnit: e.target.value })}
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 mb-1 font-semibold">Pemasok</label>
                    <input
                      type="text"
                      value={matForm.supplier}
                      onChange={(e) => setMatForm({ ...matForm, supplier: e.target.value })}
                      className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowMatModal(false)}
                    className="neu-btn text-slate-700 px-4 py-2 rounded-xl font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="neu-btn-primary text-white font-semibold px-5 py-2 rounded-xl cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Bahan'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showMovementModal && selectedMaterial && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex justify-center p-4"
          >
            <motion.div
              variants={modalPanelVariants}
              className="bento-card relative flex flex-col rounded-2xl max-w-md w-full my-auto p-6 text-xs text-slate-800"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
                <div>
                  <h2 className="font-display text-base font-extrabold text-slate-900">Mutasi Stok Bahan</h2>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    {selectedMaterial.name} · Tersisa {selectedMaterial.currentStock} {selectedMaterial.unit}
                  </p>
                </div>
                <button onClick={() => setShowMovementModal(false)} className="neu-btn p-2 rounded-xl text-slate-500 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {error && <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 mb-4">{error}</div>}

              <form onSubmit={handleMovementSubmit} className="space-y-3">
                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Jenis Mutasi</label>
                  <select
                    value={movementType}
                    onChange={(e: any) => setMovementType(e.target.value)}
                    className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                  >
                    <option value="in">Stok Masuk / Pembelian Baru</option>
                    <option value="out">Stok Keluar / Pemakaian Produksi</option>
                    <option value="adjust">Penyesuaian Fisik (Opname)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Jumlah ({selectedMaterial.unit}) *</label>
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    value={movementQty}
                    onChange={(e) => setMovementQty(e.target.value)}
                    placeholder={`Jumlah dalam ${selectedMaterial.unit}`}
                    className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 font-mono-numbers font-bold focus:outline-none"
                    autoFocus
                  />
                </div>

                <div>
                  <label className="block text-slate-700 mb-1 font-semibold">Catatan / Keterangan</label>
                  <input
                    type="text"
                    value={movementNote}
                    onChange={(e) => setMovementNote(e.target.value)}
                    placeholder="Keterangan mutasi stok..."
                    className="neu-input w-full rounded-xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowMovementModal(false)}
                    className="neu-btn text-slate-700 px-4 py-2 rounded-xl font-semibold cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="neu-btn-primary text-white font-semibold px-5 py-2 rounded-xl cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : 'Perbarui Stok'}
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
