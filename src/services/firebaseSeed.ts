import {
  doc,
  getDoc,
  writeBatch,
  serverTimestamp,
  collection,
} from 'firebase/firestore';
import { db, BOOTSTRAPPED_OWNER_EMAIL, OperationType, handleFirestoreError } from '../firebase';

export function buildInvoiceLookupKey(invoiceNumber: string): string {
  return String(invoiceNumber || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '_')
    .slice(0, 120);
}

export function buildEmailKey(email: string): string {
  return String(email || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .slice(0, 120);
}

export async function seedInitialDatabaseIfNeeded(ownerUid: string, ownerEmail: string, ownerName: string) {
  const profileRef = doc(db, 'storeConfig', 'profile');
  let snap;
  try {
    snap = await getDoc(profileRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'storeConfig/profile');
  }
  if (snap.exists()) return;

  const nowIso = new Date().toISOString();
  const today = nowIso.split('T')[0];
  const normalizedOwnerEmail = ownerEmail.toLowerCase();
  const staffEmails = Array.from(new Set([BOOTSTRAPPED_OWNER_EMAIL, normalizedOwnerEmail]));
  const staffUids = [ownerUid];

  const batch = writeBatch(db);

  // 1. Store Config & Public Store Branding
  const profileData = {
    name: 'RFD STORE',
    tagline: 'Lets Make You Want',
    ownerName: ownerName || 'Muhamad Rifaldi',
    operatingHours: 'Senin - Sabtu · 08.00 - 20.00 WIB',
    instagram: '@rfdstore.official',
    address: 'Dusun Cimanglid RT. 08 RW. 03, Desa Kramatjaya, Malausma, Majalengka',
    phone: '0896-6341-7979',
    whatsapp: '089663417979',
    email: 'rfdstore.official@gmail.com',
    website: 'www.rfdofficial.my.id',
    logoUrl: '',
    storePhotoUrl: '',
    qrisUrl: '',
    bankAccounts: [
      { id: 'bank-1', bank: 'Seabank', accountNumber: '901150917364', holderName: 'Muhamad Rifaldi' },
      { id: 'bank-2', bank: 'BNC Neo', accountNumber: '5859459403661068', holderName: 'Muhamad Rifaldi' },
    ],
    invoicePrefix: 'RFD',
    invoiceNumberFormat: '{000}/RFD/UTM/{0000}',
    defaultTaxRate: 11,
    taxEnabled: false,
    termsA5: 'Transaksi yang sudah dibuat tidak bisa dibatalkan kecuali dengan perjanjian.',
    footerReceipt: 'Terimakasih sudah mempercayakan rfd sebagai tempat produksi anda.',
    thermalWidth: 58,
    a5Orientation: 'portrait',
    enableStockTracking: true,
    currencySymbol: 'Rp',
    cashierAutoPrint: false,
    staffEmails,
    updatedByUid: ownerUid,
    updatedAt: serverTimestamp(),
  };

  batch.set(profileRef, profileData);
  batch.set(doc(db, 'publicStore', 'branding'), {
    name: profileData.name,
    tagline: profileData.tagline,
    operatingHours: profileData.operatingHours,
    instagram: profileData.instagram,
    pickupLocation: profileData.address,
    whatsapp: profileData.whatsapp,
    website: profileData.website,
    logoUrl: '',
    storePhotoUrl: '',
    qrisUrl: '',
    bankAccounts: profileData.bankAccounts,
    termsA5: profileData.termsA5,
    footerReceipt: profileData.footerReceipt,
    updatedAt: serverTimestamp(),
  });

  // 2. Accounts
  const initialAccounts = [
    { id: 'acc-cash', code: '1101', name: 'Kas Kasir Utama', type: 'cash', initialBalance: 1500000, currentBalance: 3250000, isDefault: true, active: true },
    { id: 'acc-bca', code: '1102', name: 'Bank BCA RFD Grafika', type: 'bank', accountNumber: '8820-9182-33', bankName: 'BCA', initialBalance: 15000000, currentBalance: 24800000, isDefault: false, active: true },
    { id: 'acc-mandiri', code: '1103', name: 'Bank Mandiri', type: 'bank', accountNumber: '137-00-98213-44', bankName: 'Mandiri', initialBalance: 5000000, currentBalance: 8200000, isDefault: false, active: true },
    { id: 'acc-qris', code: '1104', name: 'QRIS Dinamis POS', type: 'qris', initialBalance: 0, currentBalance: 4150000, isDefault: false, active: true },
  ];
  for (const acc of initialAccounts) {
    batch.set(doc(db, 'accounts', acc.id), {
      ...acc,
      authorUid: ownerUid,
      staffEmails,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 3. Customers
  const initialCustomers = [
    { id: 'cust-1', name: 'PT Sinergi Abadi', phone: '081299887766', email: 'procurement@sinergi.co.id', address: 'Gedung Wisma Niaga Lt. 4, Jakarta', company: 'PT Sinergi Abadi', notes: 'Pelanggan korporat, order rutin flyer dan brosur', totalOrders: 1, totalSpent: 500000, totalPaid: 250000, outstandingBalance: 250000 },
    { id: 'cust-2', name: 'Dr. Hendra Wijaya', phone: '081388776655', email: 'hendra.w@gmail.com', address: 'Jl. Kemang Raya No. 12, Jaksel', company: 'Klinik Wijaya Medika', notes: 'Kop surat dan kartu nama dokter', totalOrders: 1, totalSpent: 200000, totalPaid: 200000, outstandingBalance: 0 },
    { id: 'cust-3', name: 'Warung Kopi Senja (Mas Dimas)', phone: '085712349988', email: 'dimas@kopisenja.id', address: 'Jl. Fatmawati No. 45', company: 'Kopi Senja Cafe', notes: 'Banner menu, stiker label cup kopi', totalOrders: 1, totalSpent: 150000, totalPaid: 150000, outstandingBalance: 0 },
  ];
  for (const cust of initialCustomers) {
    batch.set(doc(db, 'customers', cust.id), {
      ...cust,
      authorUid: ownerUid,
      staffEmails,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 4. Catalog
  const initialCatalog = [
    { id: 'cat-1', code: 'BNR-FLX-280', name: 'Banner Flexi 280gr Standard', category: 'Banner Outdoor', unit: 'meter', defaultPrice: 25000, costPrice: 13000, defaultDescription: 'Outdoor 280gr, warna tajam, termasuk mata ayam 4 sudut', isFavorite: true, active: true },
    { id: 'cat-2', code: 'BNR-KOR-440', name: 'Banner Flexi Korea 440gr Tebal', category: 'Banner Outdoor', unit: 'meter', defaultPrice: 45000, costPrice: 24000, defaultDescription: 'Flexi korchin 440gr tebal serat halus, tahan panas & hujan', isFavorite: true, active: true },
    { id: 'cat-3', code: 'STK-VIN-GLS', name: 'Stiker Vinyl Glossy Meteran', category: 'Stiker & Label', unit: 'm2', defaultPrice: 75000, costPrice: 38000, defaultDescription: 'Stiker vinyl anti air glossy, print high-res, kiss cut / die cut', isFavorite: true, active: true },
    { id: 'cat-4', code: 'STK-CROMO-A3', name: 'Stiker Cromo A3+ Kiss Cut', category: 'Stiker & Label', unit: 'lembar', defaultPrice: 12000, costPrice: 4500, defaultDescription: 'Ukuran cetak 31x47cm, sudah dipotong setengah putus', isFavorite: true, active: true },
    { id: 'cat-5', code: 'KRT-NAMA-BOX', name: 'Kartu Nama Eksklusif (1 Box / 100 pcs)', category: 'Cetak Dokumen', unit: 'box', defaultPrice: 40000, costPrice: 18000, defaultDescription: 'Art Carton 260gr, laminasi doff / glossy bolak-balik + box mika', isFavorite: true, active: true },
    { id: 'cat-6', code: 'BRS-A4-AP150', name: 'Brosur A4 Art Paper 150gr', category: 'Promosi', unit: 'rim', defaultPrice: 380000, costPrice: 210000, defaultDescription: 'Full color 2 sisi, lipat 2 atau lipat 3, 500 lembar', isFavorite: true, active: true },
    { id: 'cat-7', code: 'X-BANNER-SET', name: 'X-Banner 60x160cm Komplit Rangka', category: 'Display', unit: 'set', defaultPrice: 65000, costPrice: 38000, defaultDescription: 'Bahan Flexi 280gr + kaki X-Banner hitam + sarung', isFavorite: true, active: true },
    { id: 'cat-8', code: 'FOTO-A4-HVS', name: 'Print / Fotokopi HVS A4 Hitam Putih', category: 'Fotokopi', unit: 'lembar', defaultPrice: 500, costPrice: 180, defaultDescription: 'Kertas HVS 75gr laserjet bersih cepat', isFavorite: false, active: true },
  ];
  for (const item of initialCatalog) {
    batch.set(doc(db, 'catalog', item.id), {
      ...item,
      authorUid: ownerUid,
      staffEmails,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 5. Materials
  const initialMaterials = [
    { id: 'mat-1', code: 'RAW-FLX280', name: 'Roll Bahan Flexi 280gr (3.2m x 50m)', category: 'Bahan Banner', unit: 'meter', currentStock: 185, minStock: 50, costPerUnit: 13000, supplier: 'CV Cahaya Grafika', lastRestockDate: today },
    { id: 'mat-2', code: 'RAW-KOR440', name: 'Roll Bahan Flexi Korea 440gr (3.2m x 50m)', category: 'Bahan Banner', unit: 'meter', currentStock: 92, minStock: 30, costPerUnit: 24000, supplier: 'CV Cahaya Grafika', lastRestockDate: today },
    { id: 'mat-3', code: 'RAW-STKVIN', name: 'Roll Vinyl Glossy Outdoor (1.27m x 50m)', category: 'Bahan Stiker', unit: 'meter', currentStock: 64, minStock: 25, costPerUnit: 35000, supplier: 'PT Media Stikerindo', lastRestockDate: today },
    { id: 'mat-4', code: 'RAW-AC260', name: 'Kertas Art Carton 260gr Plano', category: 'Kertas', unit: 'rim', currentStock: 18, minStock: 5, costPerUnit: 240000, supplier: 'Toko Surya Kertas', lastRestockDate: today },
    { id: 'mat-5', code: 'RAW-HVS75', name: 'Kertas HVS A4 75gr PaperOne', category: 'Kertas', unit: 'rim', currentStock: 42, minStock: 10, costPerUnit: 48000, supplier: 'Toko Surya Kertas', lastRestockDate: today },
    { id: 'mat-6', code: 'RAW-INK-CYAN', name: 'Tinta Eco-Solvent Cyan (1 Liter)', category: 'Tinta Mesin', unit: 'liter', currentStock: 4, minStock: 2, costPerUnit: 185000, supplier: 'Duta Digital Parts', lastRestockDate: today },
  ];
  for (const mat of initialMaterials) {
    batch.set(doc(db, 'materials', mat.id), {
      ...mat,
      authorUid: ownerUid,
      staffEmails,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  // 6. Sample Invoices + Public Tracking Docs
  const sampleInvoices = [
    {
      id: 'inv-2026-0001',
      invoiceNumber: '001/RFD/UTM/2026',
      trackingCode: 'RFD-4192',
      date: today,
      dueDate: today,
      estimatedCompletion: `${today} 17:00`,
      customerId: 'cust-1',
      customerName: 'PT Sinergi Abadi',
      customerPhone: '081299887766',
      customerAddress: 'Gedung Wisma Niaga Lt. 4, Jakarta',
      recipientName: 'Bpk. Ahmad (Purchasing)',
      orderTakerName: ownerName || 'Muhamad Rifaldi',
      customerNotes: 'Tolong pastikan warna biru navy sesuai logo perusahaan.',
      internalNotes: 'Prioritas utama, klien korporat.',
      deliveryType: 'pickup',
      items: [
        {
          id: 'item-1',
          name: 'Spanduk Gathering Perusahaan 3x2m',
          description: 'Bahan Flexi Korea 440gr, Finishing Mata Ayam 6 Titik, Lipat Rapi',
          dimensions: '300 x 200 cm',
          material: 'Flexi Korea 440gr',
          colorType: 'Full Color CMYK',
          finishing: 'Mata Ayam + Lipat Pinggir',
          unit: 'meter',
          quantity: 6,
          unitPrice: 45000,
          discountType: 'nominal',
          discountValue: 0,
          subtotal: 270000,
          productionNotes: 'Mesin Polaris High-Speed',
        },
        {
          id: 'item-2',
          name: 'Kartu Nama Karyawan Manajemen',
          description: 'Art Carton 260gr, Cetak 2 Sisi Bolak-Balik, Laminasi Doff Mewah',
          dimensions: '9 x 5.5 cm',
          material: 'Art Carton 260gr',
          colorType: 'Full Color 2 Sisi',
          finishing: 'Laminasi Doff 2 Sisi + Box Mika',
          unit: 'box',
          quantity: 5,
          unitPrice: 40000,
          discountType: 'nominal',
          discountValue: 0,
          subtotal: 200000,
          productionNotes: 'Potong sudut siku rapi',
        },
      ],
      subtotal: 470000,
      globalDiscountType: 'nominal',
      globalDiscountValue: 20000,
      globalDiscountAmount: 20000,
      designFee: 50000,
      finishingFee: 0,
      shippingFee: 0,
      taxEnabled: false,
      taxRate: 11,
      taxAmount: 0,
      rounding: 0,
      grandTotal: 500000,
      payments: [
        {
          id: 'pay-1',
          paymentNumber: 'PAY/2026/0001',
          date: nowIso,
          amount: 250000,
          method: 'transfer',
          accountId: 'acc-bca',
          accountName: 'Bank BCA RFD Grafika',
          cashierId: ownerUid,
          cashierName: ownerName || 'Muhamad Rifaldi',
          referenceNo: 'TRF-BCA-981721',
          status: 'verified',
          note: 'DP 50% pembayaran awal via BCA',
        },
      ],
      totalPaid: 250000,
      remainingBalance: 250000,
      paymentStatus: 'dp',
      productionStatus: 'in_progress',
      priority: 'urgent',
      designFiles: [],
      statusHistory: [
        { status: 'wait_confirm', timestamp: nowIso, userName: ownerName || 'Muhamad Rifaldi', note: 'Pesanan masuk' },
        { status: 'queued', timestamp: nowIso, userName: ownerName || 'Muhamad Rifaldi', note: 'Masuk antrean RIP' },
        { status: 'in_progress', timestamp: nowIso, userName: ownerName || 'Muhamad Rifaldi', note: 'Sedang dicetak mesin outdoor' },
      ],
      auditLogs: [
        { action: 'CREATE', timestamp: nowIso, userName: ownerName || 'Muhamad Rifaldi', details: 'Pembuatan invoice 001/RFD/UTM/2026 dengan DP Rp 250.000' },
      ],
      isCanceled: false,
      cancelReason: '',
    },
    {
      id: 'inv-2026-0002',
      invoiceNumber: '002/RFD/UTM/2026',
      trackingCode: 'RFD-7821',
      date: today,
      dueDate: today,
      estimatedCompletion: `${today} 15:00`,
      customerId: 'cust-3',
      customerName: 'Warung Kopi Senja (Mas Dimas)',
      customerPhone: '085712349988',
      customerAddress: 'Jl. Fatmawati No. 45',
      recipientName: 'Mas Dimas',
      orderTakerName: ownerName || 'Muhamad Rifaldi',
      customerNotes: 'Stiker logo botol kopi 250ml',
      internalNotes: 'Gunakan bahan vinyl glossy kiss cut',
      deliveryType: 'pickup',
      items: [
        {
          id: 'item-2-1',
          name: 'Stiker Vinyl Logo Cup Kopi Kiss Cut',
          description: 'Ukuran 5x5 cm bulat, cetak 10 lembar A3+, kiss cut tinggal kelupas',
          dimensions: '5 x 5 cm',
          material: 'Vinyl Glossy Outdoor Anti Air',
          colorType: 'Full Color High Res',
          finishing: 'Kiss Cut Mesin Mimaki',
          unit: 'lembar',
          quantity: 10,
          unitPrice: 15000,
          discountType: 'nominal',
          discountValue: 0,
          subtotal: 150000,
          productionNotes: 'Pastikan margin cutting 2mm',
        },
      ],
      subtotal: 150000,
      globalDiscountType: 'nominal',
      globalDiscountValue: 0,
      globalDiscountAmount: 0,
      designFee: 0,
      finishingFee: 0,
      shippingFee: 0,
      taxEnabled: false,
      taxRate: 11,
      taxAmount: 0,
      rounding: 0,
      grandTotal: 150000,
      payments: [
        {
          id: 'pay-2',
          paymentNumber: 'PAY/2026/0002',
          date: nowIso,
          amount: 150000,
          method: 'qris',
          accountId: 'acc-qris',
          accountName: 'QRIS Dinamis POS',
          cashierId: ownerUid,
          cashierName: ownerName || 'Muhamad Rifaldi',
          referenceNo: 'QRIS-990211',
          status: 'verified',
          note: 'Lunas saat pemesanan',
        },
      ],
      totalPaid: 150000,
      remainingBalance: 0,
      paymentStatus: 'paid',
      productionStatus: 'ready_pickup',
      priority: 'normal',
      designFiles: [],
      statusHistory: [
        { status: 'wait_confirm', timestamp: nowIso, userName: ownerName || 'Muhamad Rifaldi', note: 'Pesanan masuk' },
        { status: 'in_progress', timestamp: nowIso, userName: ownerName || 'Muhamad Rifaldi', note: 'Dicetak dan kiss-cut' },
        { status: 'ready_pickup', timestamp: nowIso, userName: ownerName || 'Muhamad Rifaldi', note: 'Sudah dikemas rapi, siap diambil' },
      ],
      auditLogs: [
        { action: 'CREATE', timestamp: nowIso, userName: ownerName || 'Muhamad Rifaldi', details: 'Pembayaran lunas QRIS Rp 150.000' },
      ],
      isCanceled: false,
      cancelReason: '',
    },
  ];

  for (const inv of sampleInvoices) {
    batch.set(doc(db, 'invoices', inv.id), {
      ...inv,
      authorUid: ownerUid,
      staffEmails,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'publicTracking', inv.trackingCode), {
      invoiceId: inv.id,
      invoiceNumber: inv.invoiceNumber,
      trackingCode: inv.trackingCode,
      date: inv.date,
      estimatedCompletion: inv.estimatedCompletion,
      customerName: inv.customerName,
      productionStatus: inv.productionStatus,
      paymentStatus: inv.paymentStatus,
      grandTotal: inv.grandTotal,
      totalPaid: inv.totalPaid,
      remainingBalance: inv.remainingBalance,
      items: inv.items.map((it) => ({
        id: it.id,
        name: it.name,
        description: it.description,
        dimensions: it.dimensions,
        material: it.material,
        finishing: it.finishing,
        unit: it.unit,
        quantity: it.quantity,
      })),
      designFiles: inv.designFiles,
      statusHistory: inv.statusHistory,
      staffUids,
      updatedAt: serverTimestamp(),
    });
    const lookupKey = buildInvoiceLookupKey(inv.invoiceNumber);
    if (lookupKey) {
      batch.set(doc(db, 'publicTrackingByInvoice', lookupKey), {
        trackingCode: inv.trackingCode,
        updatedAt: serverTimestamp(),
      });
    }
  }

  // 7. Welcome Notification
  const notifRef = doc(collection(db, 'notifications'), 'notif-welcome-1');
  batch.set(notifRef, {
    id: 'notif-welcome-1',
    title: 'Database Cloud Firebase Siap',
    message: 'RFD GRAFIKA berhasil terhubung ke Cloud Firestore & siap digunakan di Vercel.',
    type: 'order',
    read: false,
    authorUid: ownerUid,
    staffEmails,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'storeConfig/profile (initial seed batch)');
  }
}
