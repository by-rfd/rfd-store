import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Invoice,
  InvoiceItem,
  Customer,
  CatalogItem,
  Account,
  StoreProfile,
  User,
  PaymentMethod,
  DocumentStage,
} from '../../types';
import { api } from '../../services/api';
import { formatRupiah } from '../../utils/formatters';
import { DOCUMENT_STAGES } from '../../utils/documentFlow';
import {
  Plus,
  Trash2,
  X,
  Save,
  Printer,
  Receipt,
  CreditCard,
  FileText,
  UserPlus,
  Search,
  UploadCloud,
} from 'lucide-react';
import { modalBackdropVariants, modalPanelVariants } from '../ui/MotionPrimitives';

interface Props {
  currentUser: User;
  profile: StoreProfile;
  accounts: Account[];
  customers: Customer[];
  catalog: CatalogItem[];
  editingInvoice?: Invoice | null;
  onClose: () => void;
  onSuccess: (createdInvoice: any, printMode?: 'a5' | 'thermal') => void;
}

export const CreateInvoiceModal: React.FC<Props> = ({
  currentUser,
  profile,
  accounts,
  customers,
  catalog,
  editingInvoice = null,
  onClose,
  onSuccess,
}) => {
  const today = new Date().toISOString().split('T')[0];
  const isEditing = Boolean(editingInvoice);

  const [selectedCustomerId, setSelectedCustomerId] = useState(editingInvoice?.customerId || '');
  const [customerName, setCustomerName] = useState(editingInvoice?.customerName || '');
  const [customerPhone, setCustomerPhone] = useState(editingInvoice?.customerPhone || '');
  const [customerEmail, setCustomerEmail] = useState(editingInvoice?.customerEmail || '');
  const [customerAddress, setCustomerAddress] = useState(editingInvoice?.customerAddress || '');
  const [recipientName, setRecipientName] = useState(editingInvoice?.recipientName || '');
  const [documentStage, setDocumentStage] = useState<DocumentStage>(
    editingInvoice?.documentStage || 'sales_order'
  );
  const [customerSearch, setCustomerSearch] = useState('');
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);

  const [date, setDate] = useState(editingInvoice?.date || today);
  const [dueDate, setDueDate] = useState(editingInvoice?.dueDate || today);
  const [estimatedCompletion, setEstimatedCompletion] = useState(
    editingInvoice?.estimatedCompletion || `${today} 17:00`
  );
  const [deliveryType, setDeliveryType] = useState<'pickup' | 'delivery' | 'courier'>(
    editingInvoice?.deliveryType || 'pickup'
  );
  const [priority, setPriority] = useState<'normal' | 'urgent' | 'low'>(
    editingInvoice?.priority || 'normal'
  );
  const [reference, setReference] = useState(editingInvoice?.reference || '');
  const [customerNotes, setCustomerNotes] = useState(editingInvoice?.customerNotes || '');
  const [internalNotes, setInternalNotes] = useState(editingInvoice?.internalNotes || '');

  const [items, setItems] = useState<InvoiceItem[]>(
    editingInvoice?.items?.length
      ? editingInvoice.items.map((it) => ({ ...it }))
      : [
          {
            id: `item-${Date.now()}-1`,
            name: '',
            description: '',
            dimensions: '',
            material: '',
            colorType: 'Full Color',
            finishing: '',
            unit: 'pcs',
            quantity: 1,
            unitPrice: 0,
            discountType: 'nominal',
            discountValue: 0,
            subtotal: 0,
            productionNotes: '',
          },
        ]
  );

  const [globalDiscountType, setGlobalDiscountType] = useState<'nominal' | 'percent'>(
    editingInvoice?.globalDiscountType || 'nominal'
  );
  const [globalDiscountValue, setGlobalDiscountValue] = useState<number>(
    editingInvoice?.globalDiscountValue || 0
  );
  const [designFee, setDesignFee] = useState<number>(editingInvoice?.designFee || 0);
  const [finishingFee, setFinishingFee] = useState<number>(editingInvoice?.finishingFee || 0);
  const [shippingFee, setShippingFee] = useState<number>(editingInvoice?.shippingFee || 0);
  const [taxEnabled, setTaxEnabled] = useState<boolean>(
    editingInvoice ? editingInvoice.taxEnabled : profile.taxEnabled || false
  );
  const [taxRate] = useState<number>(editingInvoice?.taxRate || profile.defaultTaxRate || 11);
  const [rounding, setRounding] = useState<number>(editingInvoice?.rounding || 0);

  const [initialPaymentAmount, setInitialPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [paymentAccountId, setPaymentAccountId] = useState<string>(accounts[0]?.id || '');
  const [paymentReference, setPaymentReference] = useState<string>('');

  const [designFile, setDesignFile] = useState<File | null>(null);
  const [designFileNote, setDesignFileNote] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectCustomer = (cust: Customer) => {
    setSelectedCustomerId(cust.id);
    setCustomerName(cust.name);
    setCustomerPhone(cust.phone);
    setCustomerEmail(cust.email || '');
    setCustomerAddress(cust.address || '');
    setShowCustomerDropdown(false);
  };

  const addItem = () => {
    setItems([
      ...items,
      {
        id: `item-${Date.now()}-${items.length + 1}`,
        name: '',
        description: '',
        dimensions: '',
        material: '',
        colorType: 'Full Color',
        finishing: '',
        unit: 'pcs',
        quantity: 1,
        unitPrice: 0,
        discountType: 'nominal',
        discountValue: 0,
        subtotal: 0,
        productionNotes: '',
      },
    ]);
  };

  const handleSelectCatalogItem = (index: number, catId: string) => {
    const selected = catalog.find((c) => c.id === catId);
    if (!selected) return;

    const updated = [...items];
    updated[index].name = selected.name;
    updated[index].description = selected.defaultDescription || '';
    updated[index].unit = selected.unit;
    updated[index].unitPrice = selected.defaultPrice;
    calculateLineSubtotal(updated, index);
    setItems(updated);
  };

  const handleItemChange = (index: number, field: keyof InvoiceItem, value: any) => {
    const updated = [...items];
    (updated[index] as any)[field] = value;
    calculateLineSubtotal(updated, index);
    setItems(updated);
  };

  const calculateLineSubtotal = (itemsList: InvoiceItem[], index: number) => {
    const it = itemsList[index];
    const qty = Math.max(0, Number(it.quantity) || 0);
    const price = Math.max(0, Number(it.unitPrice) || 0);
    const gross = qty * price;

    let discount = 0;
    if (it.discountType === 'percent') {
      discount = (gross * Math.min(100, Math.max(0, Number(it.discountValue) || 0))) / 100;
    } else {
      discount = Math.max(0, Number(it.discountValue) || 0);
    }

    it.subtotal = Math.max(0, gross - discount);
  };

  const removeItem = (index: number) => {
    if (items.length === 1) return;
    setItems(items.filter((_, idx) => idx !== index));
  };

  const subtotal = items.reduce((sum, item) => sum + (item.subtotal || 0), 0);

  let globalDiscountAmount = 0;
  if (globalDiscountType === 'percent') {
    globalDiscountAmount = (subtotal * Math.min(100, Math.max(0, Number(globalDiscountValue) || 0))) / 100;
  } else {
    globalDiscountAmount = Math.max(0, Number(globalDiscountValue) || 0);
  }

  const taxableBase = Math.max(
    0,
    subtotal - globalDiscountAmount + (Number(designFee) || 0) + (Number(finishingFee) || 0)
  );
  const taxAmount = taxEnabled ? Math.round((taxableBase * (Number(taxRate) || 0)) / 100) : 0;
  const grandTotal = Math.max(
    0,
    taxableBase + (Number(shippingFee) || 0) + taxAmount + (Number(rounding) || 0)
  );

  const alreadyPaid = isEditing ? editingInvoice?.totalPaid || 0 : initialPaymentAmount;
  const remainingBalance = Math.max(0, grandTotal - (Number(alreadyPaid) || 0));

  const setQuickPayment = (percentage: number) => {
    if (percentage === 100) {
      setInitialPaymentAmount(grandTotal);
      setDocumentStage('sales_invoice');
    } else if (percentage > 0) {
      setInitialPaymentAmount(Math.round((grandTotal * percentage) / 100));
      setDocumentStage('down_payment');
    } else {
      setInitialPaymentAmount(0);
      setDocumentStage('sales_order');
    }
  };

  const handleSave = async (printMode?: 'a5' | 'thermal') => {
    if (!customerName.trim() || !customerPhone.trim()) {
      setError('Nama pelanggan dan nomor WhatsApp wajib diisi.');
      return;
    }

    if (items.some((it) => !it.name.trim() || Number(it.unitPrice) <= 0 || Number(it.quantity) <= 0)) {
      setError('Pastikan semua baris item memiliki nama, jumlah > 0, dan harga > 0.');
      return;
    }

    setSaving(true);
    setError(null);

    const payload = {
      customerId: selectedCustomerId || undefined,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim(),
      customerAddress: customerAddress.trim(),
      recipientName: recipientName.trim(),
      documentStage,
      orderTakerName: currentUser.name,
      cashierId: currentUser.id,
      operatorName: currentUser.name,
      date,
      dueDate,
      estimatedCompletion,
      deliveryType,
      priority,
      reference: reference.trim(),
      customerNotes,
      internalNotes,
      items,
      globalDiscountType,
      globalDiscountValue,
      designFee,
      finishingFee,
      shippingFee,
      taxEnabled,
      taxRate,
      rounding,
      ...(!isEditing
        ? {
            initialPaymentAmount,
            paymentMethod,
            paymentAccountId,
            paymentReference,
          }
        : {}),
    };

    try {
      const response =
        isEditing && editingInvoice
          ? await api.updateInvoice(editingInvoice.id, payload)
          : await api.createInvoice(payload);

      let savedInvoice = response.invoice;

      if (designFile && savedInvoice?.trackingCode) {
        await api.uploadDesignFile(
          savedInvoice.trackingCode,
          designFile,
          designFileNote || 'File lampiran kasir saat input order',
          currentUser.name,
          true
        );
        savedInvoice = await api.getInvoice(savedInvoice.id);
      }

      onSuccess(savedInvoice, printMode);
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan invoice.');
      setSaving(false);
    }
  };

  const filteredCustomers = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      c.phone.includes(customerSearch) ||
      (c.company && c.company.toLowerCase().includes(customerSearch.toLowerCase()))
  );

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
        className="relative flex flex-col bg-[#F8F9FC] border border-white/90 rounded-2xl max-w-5xl w-full my-auto shadow-2xl overflow-hidden text-slate-800 max-h-[92vh]"
      >
        {/* Modal Header */}
        <div className="bg-white px-6 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#EEF0FF] text-[#5B4DF4] rounded-xl flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
                {isEditing
                  ? `Edit Dokumen ${editingInvoice?.invoiceNumber}`
                  : 'Buat Pesanan / Sales Order Baru'}
              </h2>
              <p className="text-xs text-slate-500">
                Alur: Sales Order → DP → Invoice → Faktur Penjualan · Petugas:{' '}
                <strong className="text-slate-800">{currentUser.name}</strong>
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="neu-btn p-2 rounded-xl text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5 flex-1 text-xs">
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 flex items-center justify-between font-medium"
              >
                <span>{error}</span>
                <button onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Section 1: Customer Details */}
          <div className="bento-card p-5 rounded-2xl space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-display font-bold text-slate-900 text-sm flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#5B4DF4]" />
                <span>Data Pelanggan</span>
              </div>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowCustomerDropdown(!showCustomerDropdown)}
                  className="neu-btn text-[#5B4DF4] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Pilih Pelanggan Terdaftar</span>
                </button>

                {showCustomerDropdown && (
                  <div className="bento-card absolute right-0 top-full mt-2 w-80 rounded-3xl p-3 z-30">
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Ketik nama atau nomor HP..."
                      className="neu-input w-full rounded-full px-3.5 py-2 text-xs text-slate-900 mb-2 focus:outline-none"
                      autoFocus
                    />
                    <div className="max-h-48 overflow-y-auto space-y-1">
                      {filteredCustomers.length === 0 ? (
                        <div className="p-2 text-slate-400 text-center text-xs">Tidak ditemukan</div>
                      ) : (
                        filteredCustomers.map((c) => (
                          <div
                            key={c.id}
                            onClick={() => handleSelectCustomer(c)}
                            className="p-2.5 hover:bg-white rounded-2xl cursor-pointer text-xs transition-colors"
                          >
                            <div className="font-semibold text-slate-900">{c.name}</div>
                            <div className="text-[11px] text-slate-500 font-mono-numbers">
                              {c.phone} {c.company ? `· ${c.company}` : ''}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Nama Pelanggan / Instansi *</label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Contoh: SPPG Malausma / Pak Wahyu"
                  className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none font-medium"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Nomor WhatsApp *</label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="089663417979"
                  className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 font-mono-numbers focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Email Pelanggan (Untuk Kirim Dokumen)</label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="pelanggan@email.com"
                  className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Nama Pengambil (Opsional)</label>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Nama orang yang mengambil"
                  className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-slate-600 mb-1 font-semibold">Alamat Pelanggan / Pengiriman</label>
                <input
                  type="text"
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Contoh: Malausma, Majalengka"
                  className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2" />
              <div>
                <label className="block text-slate-600 mb-1 font-semibold">Referensi Order (Opsional)</label>
                <input
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  placeholder="Misal: PO Sekolah / WA"
                  className="neu-input w-full rounded-2xl px-3.5 py-2.5 text-slate-900 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Items Table */}
          <div className="bento-card p-5 rounded-2xl space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="font-display font-bold text-slate-900 text-sm">Daftar Item & Spesifikasi Cetak</div>
                <div className="text-[11px] text-slate-500">
                  Nama barang dan spesifikasi bebas dikustomisasi per transaksi
                </div>
              </div>
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={addItem}
                className="neu-btn-primary text-white px-4 py-2 rounded-xl font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Item</span>
              </motion.button>
            </div>

            <div className="space-y-3">
              {items.map((item, idx) => (
                <div key={item.id} className="bg-[#F8F9FC] border border-slate-200/75 p-4 rounded-xl space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="font-bold text-indigo-700 font-mono-numbers">Item #0{idx + 1}</span>

                    <div className="flex items-center gap-2">
                      {catalog.length > 0 && (
                        <select
                          onChange={(e) => handleSelectCatalogItem(idx, e.target.value)}
                          defaultValue=""
                          className="bg-white/95 border border-slate-200 text-slate-700 text-[11px] rounded-full px-3 py-1.5 focus:outline-none"
                        >
                          <option value="" disabled>
                            Isi dari Katalog (Opsional)
                          </option>
                          {catalog.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name} ({formatRupiah(cat.defaultPrice)}/{cat.unit})
                            </option>
                          ))}
                        </select>
                      )}

                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          className="neu-btn text-rose-600 p-1.5 rounded-full cursor-pointer"
                          title="Hapus Baris"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={item.name}
                      onChange={(e) => handleItemChange(idx, 'name', e.target.value)}
                      placeholder="Nama Jasa / Cetakan (mis: Banner 2x1m, Fotokopi A4)"
                      className="bg-white/95 border border-slate-200 rounded-2xl px-3.5 py-2 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => handleItemChange(idx, 'description', e.target.value)}
                      placeholder="Keterangan lengkap / spesifikasi cetak"
                      className="bg-white/95 border border-slate-200 rounded-2xl px-3.5 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <input
                      type="text"
                      value={item.dimensions || ''}
                      onChange={(e) => handleItemChange(idx, 'dimensions', e.target.value)}
                      placeholder="Ukuran / Dimensi"
                      className="bg-white/85 border border-slate-200 rounded-2xl px-3 py-1.5 text-slate-700 text-[11px] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={item.material || ''}
                      onChange={(e) => handleItemChange(idx, 'material', e.target.value)}
                      placeholder="Bahan / Material"
                      className="bg-white/85 border border-slate-200 rounded-2xl px-3 py-1.5 text-slate-700 text-[11px] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={item.colorType || ''}
                      onChange={(e) => handleItemChange(idx, 'colorType', e.target.value)}
                      placeholder="Warna (Full Color / BW)"
                      className="bg-white/85 border border-slate-200 rounded-2xl px-3 py-1.5 text-slate-700 text-[11px] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={item.finishing || ''}
                      onChange={(e) => handleItemChange(idx, 'finishing', e.target.value)}
                      placeholder="Finishing (Mata ayam, Laminasi)"
                      className="bg-white/85 border border-slate-200 rounded-2xl px-3 py-1.5 text-slate-700 text-[11px] focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-center pt-1">
                    <div>
                      <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">Jumlah</label>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        value={item.quantity}
                        onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-2xl px-3 py-1.5 text-slate-900 font-mono-numbers font-bold focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">Satuan</label>
                      <select
                        value={item.unit}
                        onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-2xl px-2.5 py-1.5 text-slate-800 focus:outline-none"
                      >
                        <option value="pcs">pcs</option>
                        <option value="lembar">lembar</option>
                        <option value="rim">rim</option>
                        <option value="meter">meter</option>
                        <option value="m2">m2</option>
                        <option value="box">box</option>
                        <option value="set">set</option>
                        <option value="paket">paket</option>
                        <option value="jam">jam</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">Harga Satuan (Rp)</label>
                      <input
                        type="number"
                        min="0"
                        step="500"
                        value={item.unitPrice}
                        onChange={(e) => handleItemChange(idx, 'unitPrice', e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-2xl px-3 py-1.5 text-slate-900 font-mono-numbers font-bold focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">Diskon</label>
                      <div className="flex gap-1">
                        <input
                          type="number"
                          min="0"
                          value={item.discountValue}
                          onChange={(e) => handleItemChange(idx, 'discountValue', e.target.value)}
                          className="w-full bg-white border border-slate-200 rounded-2xl px-2.5 py-1.5 text-slate-900 font-mono-numbers focus:outline-none"
                        />
                        <select
                          value={item.discountType}
                          onChange={(e) => handleItemChange(idx, 'discountType', e.target.value)}
                          className="bg-white border border-slate-200 rounded-2xl px-2 py-1.5 text-slate-800 focus:outline-none"
                        >
                          <option value="nominal">Rp</option>
                          <option value="percent">%</option>
                        </select>
                      </div>
                    </div>

                    <div className="col-span-2 sm:col-span-1 text-right">
                      <span className="block text-[10px] text-slate-500 font-semibold">Subtotal</span>
                      <span className="font-mono-numbers font-extrabold text-sm text-indigo-700">
                        {formatRupiah(item.subtotal)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bento Section 3: Dates, Notes, Design Upload & Totals */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bento-card p-5 rounded-[26px] space-y-3">
              <div className="font-display font-bold text-slate-900 text-sm">Waktu, Catatan & Lampiran Desain</div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-slate-600 mb-1">Tanggal Order</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="neu-input w-full rounded-2xl px-2.5 py-2 text-slate-900 font-mono-numbers focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Jatuh Tempo</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="neu-input w-full rounded-2xl px-2.5 py-2 text-slate-900 font-mono-numbers focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Estimasi Selesai</label>
                  <input
                    type="text"
                    value={estimatedCompletion}
                    onChange={(e) => setEstimatedCompletion(e.target.value)}
                    placeholder="2026-12-03 17:00"
                    className="neu-input w-full rounded-2xl px-2.5 py-2 text-slate-900 font-mono-numbers focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 mb-1">Pengambilan</label>
                  <select
                    value={deliveryType}
                    onChange={(e: any) => setDeliveryType(e.target.value)}
                    className="neu-input w-full rounded-2xl px-3 py-2 text-slate-800 focus:outline-none"
                  >
                    <option value="pickup">Ambil di Toko (Pickup)</option>
                    <option value="delivery">Kurir Toko</option>
                    <option value="courier">Ekspedisi (JNE / GoSend)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">Prioritas Cetak</label>
                  <select
                    value={priority}
                    onChange={(e: any) => setPriority(e.target.value)}
                    className="neu-input w-full rounded-2xl px-3 py-2 text-slate-800 focus:outline-none"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Mendesak / Kilat</option>
                    <option value="low">Santai</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-600 mb-1">Catatan Pelanggan (Dicetak di Faktur)</label>
                <textarea
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Catatan yang dicetak di invoice..."
                  rows={2}
                  className="neu-input w-full rounded-2xl p-3 text-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-600 mb-1">Catatan Internal Produksi (Tidak Dicetak)</label>
                <textarea
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  placeholder="Instruksi khusus operator / mesin..."
                  rows={2}
                  className="neu-input w-full rounded-2xl p-3 text-slate-900 focus:outline-none"
                />
              </div>

              {/* Optional Initial Design File Upload */}
              <div className="neu-inset rounded-2xl p-3 space-y-2">
                <label className="flex items-center gap-1.5 font-semibold text-indigo-700 text-[11px]">
                  <UploadCloud className="w-3.5 h-3.5" />
                  <span>Lampirkan File Desain Awal (Opsional)</span>
                </label>
                <input
                  type="file"
                  onChange={(e) => setDesignFile(e.target.files ? e.target.files[0] : null)}
                  className="w-full text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-3 file:rounded-full file:border-0 file:bg-white file:text-slate-800 file:font-semibold file:shadow-xs cursor-pointer"
                />
                {designFile && (
                  <input
                    type="text"
                    value={designFileNote}
                    onChange={(e) => setDesignFileNote(e.target.value)}
                    placeholder="Catatan untuk file desain ini..."
                    className="bg-white/90 border border-slate-200 rounded-full px-3 py-1.5 w-full text-[11px] focus:outline-none"
                  />
                )}
              </div>
            </div>

            <div className="bento-card p-5 rounded-[26px] space-y-2.5 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="font-display font-bold text-slate-900 text-sm mb-1">Biaya Tambahan & Diskon</div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Subtotal Item</span>
                  <span className="font-mono-numbers font-bold text-slate-900 text-sm">{formatRupiah(subtotal)}</span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">Diskon Global</span>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      value={globalDiscountValue}
                      onChange={(e) => setGlobalDiscountValue(Number(e.target.value) || 0)}
                      className="neu-input w-24 rounded-full px-3 py-1.5 text-slate-900 font-mono-numbers text-right focus:outline-none"
                    />
                    <select
                      value={globalDiscountType}
                      onChange={(e: any) => setGlobalDiscountType(e.target.value)}
                      className="neu-input rounded-full px-2.5 py-1.5 text-slate-800 focus:outline-none"
                    >
                      <option value="nominal">Rp</option>
                      <option value="percent">%</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">Biaya Desain / Setting</span>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    value={designFee}
                    onChange={(e) => setDesignFee(Number(e.target.value) || 0)}
                    className="neu-input w-32 rounded-full px-3 py-1.5 text-slate-900 font-mono-numbers text-right focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">Biaya Finishing</span>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    value={finishingFee}
                    onChange={(e) => setFinishingFee(Number(e.target.value) || 0)}
                    className="neu-input w-32 rounded-full px-3 py-1.5 text-slate-900 font-mono-numbers text-right focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">Ongkos Kirim</span>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    value={shippingFee}
                    onChange={(e) => setShippingFee(Number(e.target.value) || 0)}
                    className="neu-input w-32 rounded-full px-3 py-1.5 text-slate-900 font-mono-numbers text-right focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">Pembulatan (Rp)</span>
                  <input
                    type="number"
                    step="100"
                    value={rounding}
                    onChange={(e) => setRounding(Number(e.target.value) || 0)}
                    className="neu-input w-32 rounded-full px-3 py-1.5 text-slate-900 font-mono-numbers text-right focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                  <label className="flex items-center gap-1.5 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={taxEnabled}
                      onChange={(e) => setTaxEnabled(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>Kenakan Pajak PPN ({taxRate}%)</span>
                  </label>
                  <span className="font-mono-numbers text-slate-700">{formatRupiah(taxAmount)}</span>
                </div>
              </div>

              <div className="neu-inset rounded-2xl p-4 mt-2 flex items-center justify-between">
                <span className="font-display font-extrabold text-sm text-slate-900">TOTAL AKHIR</span>
                <span className="font-display font-extrabold text-xl text-indigo-700 tabular-nums">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Bento Section 4: Initial Payment & DP (Creation only) or Existing Payment Info (Edit) */}
          {!isEditing ? (
            <div className="bento-card p-5 rounded-[26px] space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="font-display font-bold text-slate-900 text-sm flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-teal-600" />
                  <span>Tahap Dokumen & Pembayaran Awal (Alur Paper.id)</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setQuickPayment(0)}
                    className="neu-btn px-3.5 py-1.5 rounded-full text-[11px] text-slate-700 font-semibold cursor-pointer"
                  >
                    Sales Order (0%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickPayment(50)}
                    className="neu-btn px-3.5 py-1.5 rounded-full text-[11px] text-amber-700 font-semibold cursor-pointer"
                  >
                    DP 50%
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickPayment(100)}
                    className="neu-btn-emerald text-white px-4 py-1.5 rounded-full text-[11px] font-bold cursor-pointer"
                  >
                    LUNAS (Faktur)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DOCUMENT_STAGES.map((st) => {
                  const active = documentStage === st.key;
                  return (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => setDocumentStage(st.key)}
                      className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-white border-[#5B4DF4] shadow-xs ring-2 ring-[#5B4DF4]/15'
                          : 'bg-[#F8F9FC] border-slate-200/80 hover:border-slate-300'
                      }`}
                    >
                      <div className="text-[10px] font-semibold text-slate-400 tabular-nums">
                        {st.step}. {st.prefix}
                      </div>
                      <div className={`text-xs font-bold truncate ${active ? 'text-[#5B4DF4]' : 'text-slate-700'}`}>
                        {st.shortLabel}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-slate-600 mb-1">Nominal Diterima (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    max={grandTotal}
                    value={initialPaymentAmount}
                    onChange={(e) => setInitialPaymentAmount(Number(e.target.value) || 0)}
                    className="neu-input w-full rounded-2xl px-3.5 py-2 text-slate-900 font-mono-numbers font-bold text-sm focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-600 mb-1">Metode</label>
                  <select
                    value={paymentMethod}
                    onChange={(e: any) => setPaymentMethod(e.target.value)}
                    className="neu-input w-full rounded-2xl px-3.5 py-2 text-slate-800 focus:outline-none"
                  >
                    <option value="cash">Tunai / Cash</option>
                    <option value="transfer">Transfer Bank</option>
                    <option value="qris">QRIS</option>
                    <option value="edc">Kartu Debit / EDC</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 mb-1">Akun Kas / Rekening</label>
                  <select
                    value={paymentAccountId}
                    onChange={(e) => setPaymentAccountId(e.target.value)}
                    className="neu-input w-full rounded-2xl px-3.5 py-2 text-slate-800 focus:outline-none"
                  >
                    {accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.name} ({acc.type.toUpperCase()})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-600 mb-1">No. Bukti / Ref</label>
                  <input
                    type="text"
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="Kode transfer / struk"
                    className="neu-input w-full rounded-2xl px-3.5 py-2 text-slate-900 font-mono-numbers focus:outline-none"
                  />
                </div>
              </div>

              <div className="neu-inset flex items-center justify-between px-4 py-3 rounded-2xl">
                <span className="text-slate-600 font-medium">Sisa Tagihan Pelanggan</span>
                <span className={`font-mono-numbers font-extrabold text-base ${remainingBalance === 0 ? 'text-teal-700' : 'text-rose-700'}`}>
                  {formatRupiah(remainingBalance)} · {remainingBalance === 0 ? 'LUNAS' : 'PIUTANG'}
                </span>
              </div>
            </div>
          ) : (
            <div className="neu-inset rounded-3xl p-4 flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-600">
                Total sudah dibayar sebelumnya:{' '}
                <strong className="text-teal-700 font-mono-numbers">{formatRupiah(alreadyPaid)}</strong>
              </span>
              <span className={`font-mono-numbers font-extrabold ${remainingBalance === 0 ? 'text-teal-700' : 'text-rose-700'}`}>
                Sisa Tagihan Setelah Edit: {formatRupiah(remainingBalance)}
              </span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="bg-white px-6 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-500 font-mono-numbers">
            Total Item <strong className="text-slate-900">{items.length}</strong> · Tagihan{' '}
            <strong className="text-[#5B4DF4] text-sm">{formatRupiah(grandTotal)}</strong>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="neu-btn text-slate-700 font-semibold px-4 py-2 rounded-xl cursor-pointer"
            >
              Batal
            </button>

            <button
              type="button"
              onClick={() => handleSave('thermal')}
              disabled={saving}
              className="neu-btn-emerald text-white font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Receipt className="w-4 h-4" />
              <span>Simpan & Struk {profile.thermalWidth || 58}mm</span>
            </button>

            <button
              type="button"
              onClick={() => handleSave('a5')}
              disabled={saving}
              className="btn-obsidian text-white font-semibold px-4 py-2 rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Simpan & Faktur A5</span>
            </button>

            <button
              type="button"
              onClick={() => handleSave()}
              disabled={saving}
              className="neu-btn-primary text-white font-semibold px-5 py-2 rounded-xl flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{isEditing ? 'Simpan Perubahan' : 'Simpan'}</span>
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
