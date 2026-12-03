import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import multer from 'multer';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'database.json');

// Ensure directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// Multer storage for uploaded design files
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    const baseName = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9-_]/g, '_');
    cb(null, `${baseName}-${uniqueSuffix}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB max
});

app.use(express.json({ limit: '20mb' }));
app.use(express.urlencoded({ extended: true, limit: '20mb' }));

// Static route for uploaded design files
app.use('/api/uploads', express.static(UPLOADS_DIR));

// Helper for atomic file write
function saveDatabase(data: any) {
  const tempPath = path.join(DATA_DIR, `temp-${Date.now()}.json`);
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tempPath, DB_FILE);
}

// Initial seed data
function getInitialData() {
  const now = new Date().toISOString();
  const today = now.split('T')[0];

  return {
    profile: {
      name: 'RFD STORE',
      tagline: 'Lets Make You Want',
      ownerName: 'Muhamad Rifaldi',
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
        { id: 'bank-2', bank: 'BNC Neo', accountNumber: '5859459403661068', holderName: 'Muhamad Rifaldi' }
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
      cashierAutoPrint: false
    },
    users: [
      { id: 'usr-1', username: 'admin', password: 'password', name: 'Muhamad Rifaldi', role: 'admin', phone: '089663417979', active: true },
      { id: 'usr-2', username: 'kasir', password: 'password', name: 'Kasir RFD Store', role: 'cashier', phone: '089663417979', active: true }
    ],
    accounts: [
      { id: 'acc-cash', code: '1101', name: 'Kas Kasir Utama', type: 'cash', initialBalance: 1500000, currentBalance: 3250000, isDefault: true, active: true },
      { id: 'acc-bca', code: '1102', name: 'Bank BCA RFD Grafika', type: 'bank', accountNumber: '8820-9182-33', bankName: 'BCA', initialBalance: 15000000, currentBalance: 24800000, isDefault: false, active: true },
      { id: 'acc-mandiri', code: '1103', name: 'Bank Mandiri', type: 'bank', accountNumber: '137-00-98213-44', bankName: 'Mandiri', initialBalance: 5000000, currentBalance: 8200000, isDefault: false, active: true },
      { id: 'acc-qris', code: '1104', name: 'QRIS Dinamis POS', type: 'qris', initialBalance: 0, currentBalance: 4150000, isDefault: false, active: true }
    ],
    customers: [
      { id: 'cust-1', name: 'PT Sinergi Abadi', phone: '081299887766', email: 'procurement@sinergi.co.id', address: 'Gedung Wisma Niaga Lt. 4, Jakarta', company: 'PT Sinergi Abadi', notes: 'Pelanggan korporat, order rutin flyer dan brosur', totalOrders: 3, totalSpent: 4250000, totalPaid: 3250000, outstandingBalance: 1000000, createdAt: now },
      { id: 'cust-2', name: 'Dr. Hendra Wijaya', phone: '081388776655', email: 'hendra.w@gmail.com', address: 'Jl. Kemang Raya No. 12, Jaksel', company: 'Klinik Wijaya Medika', notes: 'Kop surat dan kartu nama dokter', totalOrders: 2, totalSpent: 950000, totalPaid: 950000, outstandingBalance: 0, createdAt: now },
      { id: 'cust-3', name: 'Warung Kopi Senja (Mas Dimas)', phone: '085712349988', email: 'dimas@kopisenja.id', address: 'Jl. Fatmawati No. 45', company: 'Kopi Senja Cafe', notes: 'Banner menu, stiker label cup kopi', totalOrders: 4, totalSpent: 1850000, totalPaid: 1500000, outstandingBalance: 350000, createdAt: now }
    ],
    catalog: [
      { id: 'cat-1', code: 'BNR-FLX-280', name: 'Banner Flexi 280gr Standard', category: 'Banner Outdoor', unit: 'meter', defaultPrice: 25000, costPrice: 13000, defaultDescription: 'Outdoor 280gr, warna tajam, termasuk mata ayam 4 sudut', isFavorite: true, active: true },
      { id: 'cat-2', code: 'BNR-KOR-440', name: 'Banner Flexi Korea 440gr Tebal', category: 'Banner Outdoor', unit: 'meter', defaultPrice: 45000, costPrice: 24000, defaultDescription: 'Flexi korchin 440gr tebal serat halus, tahan panas & hujan', isFavorite: true, active: true },
      { id: 'cat-3', code: 'STK-VIN-GLS', name: 'Stiker Vinyl Glossy Meteran', category: 'Stiker & Label', unit: 'm2', defaultPrice: 75000, costPrice: 38000, defaultDescription: 'Stiker vinyl anti air glossy, print high-res, kiss cut / die cut', isFavorite: true, active: true },
      { id: 'cat-4', code: 'STK-CROMO-A3', name: 'Stiker Cromo A3+ Kiss Cut', category: 'Stiker & Label', unit: 'lembar', defaultPrice: 12000, costPrice: 4500, defaultDescription: 'Ukuran cetak 31x47cm, sudah dipotong setengah putus', isFavorite: true, active: true },
      { id: 'cat-5', code: 'KRT-NAMA-BOX', name: 'Kartu Nama Eksklusif (1 Box / 100 pcs)', category: 'Cetak Dokumen', unit: 'box', defaultPrice: 40000, costPrice: 18000, defaultDescription: 'Art Carton 260gr, laminasi doff / glossy bolak-balik + box mika', isFavorite: true, active: true },
      { id: 'cat-6', code: 'BRS-A4-AP150', name: 'Brosur A4 Art Paper 150gr', category: 'Promosi', unit: 'rim', defaultPrice: 380000, costPrice: 210000, defaultDescription: 'Full color 2 sisi, lipat 2 atau lipat 3, 500 lembar', isFavorite: true, active: true },
      { id: 'cat-7', code: 'X-BANNER-SET', name: 'X-Banner 60x160cm Komplit Rangka', category: 'Display', unit: 'set', defaultPrice: 65000, costPrice: 38000, defaultDescription: 'Bahan Flexi 280gr + kaki X-Banner hitam + sarung', isFavorite: true, active: true },
      { id: 'cat-8', code: 'FOTO-A4-HVS', name: 'Print / Fotokopi HVS A4 Hitam Putih', category: 'Fotokopi', unit: 'lembar', defaultPrice: 500, costPrice: 180, defaultDescription: 'Kertas HVS 75gr laserjet bersih cepat', isFavorite: false, active: true }
    ],
    materials: [
      { id: 'mat-1', code: 'RAW-FLX280', name: 'Roll Bahan Flexi 280gr (3.2m x 50m)', category: 'Bahan Banner', unit: 'meter', currentStock: 185, minStock: 50, costPerUnit: 13000, supplier: 'CV Cahaya Grafika', lastRestockDate: today },
      { id: 'mat-2', code: 'RAW-KOR440', name: 'Roll Bahan Flexi Korea 440gr (3.2m x 50m)', category: 'Bahan Banner', unit: 'meter', currentStock: 92, minStock: 30, costPerUnit: 24000, supplier: 'CV Cahaya Grafika', lastRestockDate: today },
      { id: 'mat-3', code: 'RAW-STKVIN', name: 'Roll Vinyl Glossy Outdoor (1.27m x 50m)', category: 'Bahan Stiker', unit: 'meter', currentStock: 64, minStock: 25, costPerUnit: 35000, supplier: 'PT Media Stikerindo', lastRestockDate: today },
      { id: 'mat-4', code: 'RAW-AC260', name: 'Kertas Art Carton 260gr Plano', category: 'Kertas', unit: 'rim', currentStock: 18, minStock: 5, costPerUnit: 240000, supplier: 'Toko Surya Kertas', lastRestockDate: today },
      { id: 'mat-5', code: 'RAW-HVS75', name: 'Kertas HVS A4 75gr PaperOne', category: 'Kertas', unit: 'rim', currentStock: 42, minStock: 10, costPerUnit: 48000, supplier: 'Toko Surya Kertas', lastRestockDate: today },
      { id: 'mat-6', code: 'RAW-INK-CYAN', name: 'Tinta Eco-Solvent Cyan (1 Liter)', category: 'Tinta Mesin', unit: 'liter', currentStock: 4, minStock: 2, costPerUnit: 185000, supplier: 'Duta Digital Parts', lastRestockDate: today }
    ],
    stockMovements: [],
    invoices: [
      {
        id: 'inv-2026-0001',
        invoiceNumber: 'INV/2026/0001',
        trackingCode: 'RFD-4192',
        date: today,
        dueDate: today,
        estimatedCompletion: `${today} 17:00`,
        customerId: 'cust-1',
        customerName: 'PT Sinergi Abadi',
        customerPhone: '081299887766',
        customerAddress: 'Gedung Wisma Niaga Lt. 4, Jakarta',
        recipientName: 'Pak Wahyu (Staff Kantor)',
        orderTakerName: 'Siti Aminah',
        customerNotes: 'Warna harus sesuai logo Pantone Blue 286C',
        internalNotes: 'Operator harap cek file PDF di rip software sebelum print',
        deliveryType: 'pickup',
        items: [
          {
            id: 'item-1',
            name: 'Backdrop Event Pameran 3x2m',
            description: 'Ukuran 300 x 200 cm, Bahan Flexi Korea 440gr, Mata ayam 6 titik',
            dimensions: '300 x 200 cm',
            material: 'Flexi Korea 440gr',
            colorType: 'Full Color Outdoor High Res',
            finishing: 'Mata ayam keliling & kolong atas bawah',
            unit: 'meter',
            quantity: 6,
            unitPrice: 45000,
            discountType: 'nominal',
            discountValue: 0,
            subtotal: 270000,
            productionNotes: 'Mesin Polaris High-Speed'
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
            productionNotes: 'Potong sudut siku rapi'
          }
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
            date: now,
            amount: 250000,
            method: 'transfer',
            accountId: 'acc-bca',
            accountName: 'Bank BCA RFD Grafika',
            cashierId: 'usr-2',
            cashierName: 'Siti Aminah',
            referenceNo: 'TRF-BCA-981721',
            status: 'verified',
            note: 'DP 50% pembayaran awal via BCA'
          }
        ],
        totalPaid: 250000,
        remainingBalance: 250000,
        paymentStatus: 'dp',
        productionStatus: 'in_progress',
        priority: 'urgent',
        designFiles: [],
        statusHistory: [
          { status: 'wait_confirm', timestamp: now, userName: 'Siti Aminah', note: 'Pesanan masuk' },
          { status: 'queued', timestamp: now, userName: 'Budi Santoso', note: 'Masuk antrean RIP' },
          { status: 'in_progress', timestamp: now, userName: 'Budi Santoso', note: 'Sedang dicetak mesin outdoor' }
        ],
        auditLogs: [
          { action: 'CREATE', timestamp: now, userName: 'Siti Aminah', details: 'Pembuatan invoice nomor INV/2026/0001 dengan DP Rp 250.000' }
        ],
        createdAt: now,
        updatedAt: now
      },
      {
        id: 'inv-2026-0002',
        invoiceNumber: 'INV/2026/0002',
        trackingCode: 'RFD-7821',
        date: today,
        dueDate: today,
        estimatedCompletion: `${today} 15:00`,
        customerId: 'cust-3',
        customerName: 'Warung Kopi Senja (Mas Dimas)',
        customerPhone: '085712349988',
        customerAddress: 'Jl. Fatmawati No. 45',
        recipientName: 'Mas Dimas',
        orderTakerName: 'Siti Aminah',
        customerNotes: 'Stiker logo botol kopi 250ml',
        internalNotes: 'Gunakan bahan vinyl glossy kiss cut',
        deliveryType: 'pickup',
        items: [
          {
            id: 'item-2-1',
            name: 'Stiker Vinyl Logo Cup Kopi Kiss Cut',
            description: 'Ukuran 5x5 cm bulat, cetak 4 lembar A3+, kiss cut tinggal kelupas',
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
            productionNotes: 'Kiss cut kalibrasi blade 45'
          }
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
            date: now,
            amount: 150000,
            method: 'qris',
            accountId: 'acc-qris',
            accountName: 'QRIS Dinamis POS',
            cashierId: 'usr-2',
            cashierName: 'Siti Aminah',
            referenceNo: 'NMID-992182741',
            status: 'verified',
            note: 'Lunas saat pesan via QRIS'
          }
        ],
        totalPaid: 150000,
        remainingBalance: 0,
        paymentStatus: 'paid',
        productionStatus: 'ready_pickup',
        priority: 'normal',
        designFiles: [],
        statusHistory: [
          { status: 'wait_confirm', timestamp: now, userName: 'Siti Aminah', note: 'Pesanan dibuat' },
          { status: 'queued', timestamp: now, userName: 'Budi Santoso', note: 'Antrean potong' },
          { status: 'in_progress', timestamp: now, userName: 'Budi Santoso', note: 'Printing & cutting' },
          { status: 'ready_pickup', timestamp: now, userName: 'Budi Santoso', note: 'Stiker sudah rapi dan siap diambil' }
        ],
        auditLogs: [
          { action: 'CREATE', timestamp: now, userName: 'Siti Aminah', details: 'Pembuatan invoice nomor INV/2026/0002 LUNAS QRIS' }
        ],
        createdAt: now,
        updatedAt: now
      }
    ],
    expenses: [
      { id: 'exp-1', code: 'EXP/2026/001', date: today, category: 'Pembelian Bahan Baku', amount: 850000, paymentMethod: 'transfer', accountId: 'acc-bca', accountName: 'Bank BCA RFD Grafika', recipient: 'CV Cahaya Grafika', description: 'Restock bahan banner Korea 440gr dan stiker vinyl', cashierId: 'usr-1', cashierName: 'Muhammad Rifaldi', referenceNo: 'BCA-OUT-77182', createdAt: now },
      { id: 'exp-2', code: 'EXP/2026/002', date: today, category: 'Listrik & Utilitas', amount: 350000, paymentMethod: 'cash', accountId: 'acc-cash', accountName: 'Kas Kasir Utama', recipient: 'PLN Token', description: 'Isi token listrik workshop percetakan 350rb', cashierId: 'usr-2', cashierName: 'Siti Aminah', referenceNo: 'PLN-991829', createdAt: now }
    ],
    incomes: [
      { id: 'inc-1', code: 'INC/2026/001', date: today, category: 'Jasa Desain Grafis Khusus', amount: 150000, paymentMethod: 'cash', accountId: 'acc-cash', accountName: 'Kas Kasir Utama', payerName: 'Bapak Ilham', description: 'Pembuatan logo dan vector ulang untuk brosur usaha', cashierId: 'usr-2', cashierName: 'Siti Aminah', referenceNo: '-', createdAt: now }
    ],
    transfers: [],
    cashShifts: [
      { id: 'shift-1', cashierId: 'usr-2', cashierName: 'Siti Aminah', openedAt: `${today} 08:00:00`, openingBalance: 1500000, systemCashAmount: 3250000, status: 'open' }
    ],
    notifications: [
      { id: 'notif-1', title: 'Pesanan Siap Diambil', message: 'Invoice INV/2026/0002 an. Warung Kopi Senja selesai dikerjakan dan siap diambil.', type: 'production', invoiceId: 'inv-2026-0002', trackingCode: 'RFD-7821', read: false, createdAt: now },
      { id: 'notif-2', title: 'DP Masuk Rp 250.000', message: 'Pembayaran DP invoice INV/2026/0001 telah diverifikasi di rekening BCA.', type: 'payment', invoiceId: 'inv-2026-0001', trackingCode: 'RFD-4192', read: false, createdAt: now }
    ]
  };
}

// Database holder in memory with auto-persistence
function loadDatabase() {
  if (!fs.existsSync(DB_FILE)) {
    const initData = getInitialData();
    saveDatabase(initData);
    return initData;
  }
  try {
    const content = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(content);
  } catch (err) {
    console.error('Error reading database file, re-initializing fallback:', err);
    const fallback = getInitialData();
    saveDatabase(fallback);
    return fallback;
  }
}

let db = loadDatabase();

// -----------------------------------------------------------------
// AUTHENTICATION ROUTES
// -----------------------------------------------------------------
app.post('/api/auth/login', (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username dan password harus diisi.' });
  }

  const user = db.users.find((u: any) => u.username.toLowerCase() === username.trim().toLowerCase() && u.active);
  if (!user) {
    return res.status(401).json({ error: 'Pengguna tidak ditemukan atau dinonaktifkan.' });
  }

  // Check password (supports default 'password' or configured password)
  if (user.password && user.password !== password) {
    return res.status(401).json({ error: 'Password salah. Silakan coba lagi.' });
  }

  const safeUser = {
    id: user.id,
    username: user.username,
    name: user.name,
    role: user.role,
    phone: user.phone
  };

  return res.json({
    success: true,
    user: safeUser,
    token: `token_${user.id}_${Date.now()}`
  });
});

// -----------------------------------------------------------------
// STORE PROFILE & SETTINGS
// -----------------------------------------------------------------
app.get('/api/profile', (_req: Request, res: Response) => {
  res.json(db.profile);
});

app.put('/api/profile', (req: Request, res: Response) => {
  db.profile = { ...db.profile, ...req.body };
  saveDatabase(db);
  res.json({ success: true, profile: db.profile });
});

app.post('/api/profile/upload-image', upload.single('image'), (req: Request, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ error: 'File gambar belum dipilih.' });
  }
  const field = req.body.field || 'storePhotoUrl';
  const allowedFields = ['logoUrl', 'storePhotoUrl', 'qrisUrl'];
  if (!allowedFields.includes(field)) {
    return res.status(400).json({ error: 'Jenis foto toko tidak valid.' });
  }
  const imageUrl = `/api/uploads/${req.file.filename}`;
  db.profile = { ...db.profile, [field]: imageUrl };
  saveDatabase(db);
  res.json({ success: true, url: imageUrl, profile: db.profile });
});

app.delete('/api/profile/image/:field', (req: Request, res: Response) => {
  const field = req.params.field;
  const allowedFields = ['logoUrl', 'storePhotoUrl', 'qrisUrl'];
  if (!allowedFields.includes(field)) {
    return res.status(400).json({ error: 'Jenis foto toko tidak valid.' });
  }
  db.profile = { ...db.profile, [field]: '' };
  saveDatabase(db);
  res.json({ success: true, profile: db.profile });
});

// -----------------------------------------------------------------
// DASHBOARD STATS
// -----------------------------------------------------------------
app.get('/api/dashboard', (req: Request, res: Response) => {
  const today = new Date().toISOString().split('T')[0];
  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const weekAgoDate = new Date(now);
  weekAgoDate.setDate(now.getDate() - 6);
  const weekStartStr = weekAgoDate.toISOString().split('T')[0];

  const dateFrom = typeof req.query.dateFrom === 'string' ? req.query.dateFrom : '';
  const dateTo = typeof req.query.dateTo === 'string' ? req.query.dateTo : '';

  const allInvoices = db.invoices || [];
  const validInvoices = allInvoices.filter((inv: any) => !inv.isCanceled);
  const periodInvoices = validInvoices.filter((inv: any) => {
    if (dateFrom && inv.date < dateFrom) return false;
    if (dateTo && inv.date > dateTo) return false;
    return true;
  });

  // Sales totals (omzet)
  const todaySales = validInvoices
    .filter((inv: any) => inv.date === today)
    .reduce((sum: number, inv: any) => sum + (inv.grandTotal || 0), 0);

  const weekSales = validInvoices
    .filter((inv: any) => inv.date >= weekStartStr && inv.date <= today)
    .reduce((sum: number, inv: any) => sum + (inv.grandTotal || 0), 0);

  const monthSales = (dateFrom || dateTo ? periodInvoices : validInvoices.filter((inv: any) => inv.date.startsWith(currentMonth)))
    .reduce((sum: number, inv: any) => sum + (inv.grandTotal || 0), 0);

  // Real cash collected (from payments)
  let todayCashIn = 0;
  let weekCashIn = 0;
  let monthCashIn = 0;
  let totalReceivables = 0;
  let activeDpAmount = 0;

  validInvoices.forEach((inv: any) => {
    (inv.payments || []).forEach((p: any) => {
      if (p.status !== 'canceled') {
        const pDate = p.date ? p.date.split('T')[0] : '';
        if (pDate === today) todayCashIn += p.amount;
        if (pDate >= weekStartStr && pDate <= today) weekCashIn += p.amount;
        if (dateFrom || dateTo) {
          if ((!dateFrom || pDate >= dateFrom) && (!dateTo || pDate <= dateTo)) {
            monthCashIn += p.amount;
          }
        } else if (pDate.startsWith(currentMonth)) {
          monthCashIn += p.amount;
        }
      }
    });

    if (inv.paymentStatus === 'unpaid' || inv.paymentStatus === 'dp' || inv.paymentStatus === 'partial') {
      totalReceivables += (inv.remainingBalance || 0);
    }
    if (inv.paymentStatus === 'dp') {
      activeDpAmount += (inv.totalPaid || 0);
    }
  });

  // Non-invoice income
  (db.incomes || []).forEach((inc: any) => {
    const incDate = inc.date ? inc.date.split('T')[0] : '';
    if (incDate === today) todayCashIn += inc.amount;
    if (incDate >= weekStartStr && incDate <= today) weekCashIn += inc.amount;
    if (dateFrom || dateTo) {
      if ((!dateFrom || incDate >= dateFrom) && (!dateTo || incDate <= dateTo)) {
        monthCashIn += inc.amount;
      }
    } else if (incDate.startsWith(currentMonth)) {
      monthCashIn += inc.amount;
    }
  });

  // Month/period expenses
  const monthExpenses = (db.expenses || [])
    .filter((e: any) => {
      const eDate = e.date || '';
      if (dateFrom || dateTo) {
        return (!dateFrom || eDate >= dateFrom) && (!dateTo || eDate <= dateTo);
      }
      return eDate.startsWith(currentMonth);
    })
    .reduce((sum: number, e: any) => sum + e.amount, 0);

  const grossProfit = monthCashIn - monthExpenses;

  // Counts
  const todayInvoiceCount = validInvoices.filter((inv: any) => inv.date === today).length;
  const pendingProductionCount = validInvoices.filter((inv: any) => ['wait_confirm', 'wait_dp', 'queued', 'in_progress', 'finishing'].includes(inv.productionStatus)).length;
  const readyPickupCount = validInvoices.filter((inv: any) => inv.productionStatus === 'ready_pickup').length;
  const completedCount = validInvoices.filter((inv: any) => inv.productionStatus === 'completed').length;
  const canceledCount = allInvoices.filter((inv: any) => inv.isCanceled || inv.productionStatus === 'canceled').length;

  // Recent & unfinished invoices
  const recentInvoices = [...periodInvoices]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 7);

  const unfinishedInvoices = validInvoices
    .filter((inv: any) => inv.remainingBalance > 0 || !['completed', 'canceled'].includes(inv.productionStatus))
    .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 6);

  // Top products calculation
  const productSalesMap: Record<string, { name: string; qty: number; revenue: number }> = {};
  periodInvoices.forEach((inv: any) => {
    (inv.items || []).forEach((item: any) => {
      const key = item.name.trim();
      if (!productSalesMap[key]) {
        productSalesMap[key] = { name: key, qty: 0, revenue: 0 };
      }
      productSalesMap[key].qty += Number(item.quantity) || 1;
      productSalesMap[key].revenue += Number(item.subtotal) || 0;
    });
  });
  const topProducts = Object.values(productSalesMap).sort((a, b) => b.revenue - a.revenue).slice(0, 5);

  // Last 7 days chart data
  const chartData = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dayStr = d.toISOString().split('T')[0];
    const dayName = d.toLocaleDateString('id-ID', { weekday: 'short' });

    let sales = 0;
    let cashIn = 0;
    let expense = 0;

    validInvoices.filter((inv: any) => inv.date === dayStr).forEach((inv: any) => {
      sales += inv.grandTotal || 0;
    });

    validInvoices.forEach((inv: any) => {
      (inv.payments || []).forEach((p: any) => {
        if (p.status !== 'canceled' && p.date && p.date.startsWith(dayStr)) {
          cashIn += p.amount;
        }
      });
    });

    (db.incomes || []).filter((inc: any) => inc.date === dayStr).forEach((inc: any) => {
      cashIn += inc.amount;
    });

    (db.expenses || []).filter((exp: any) => exp.date === dayStr).forEach((exp: any) => {
      expense += exp.amount;
    });

    chartData.push({
      date: dayStr,
      day: dayName,
      sales,
      cashIn,
      expense
    });
  }

  res.json({
    todaySales,
    weekSales,
    monthSales,
    todayCashIn,
    weekCashIn,
    monthCashIn,
    monthExpenses,
    grossProfit,
    totalReceivables,
    activeDpAmount,
    todayInvoiceCount,
    pendingProductionCount,
    readyPickupCount,
    completedCount,
    canceledCount,
    accounts: db.accounts,
    recentInvoices,
    unfinishedInvoices,
    topProducts,
    chartData
  });
});

// -----------------------------------------------------------------
// INVOICES & ORDERS
// -----------------------------------------------------------------

// Helper to generate next invoice number
function generateInvoiceNumber(): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const shortYear = year.slice(-2);
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const nextSeq = (db.invoices || []).length + 1;
  const seq3 = String(nextSeq).padStart(3, '0');
  const seq4 = String(nextSeq).padStart(4, '0');
  const format = db.profile.invoiceNumberFormat || 'INV/{YYYY}/{0000}';
  return format
    .replace('{YYYY}', year)
    .replace('{YY}', shortYear)
    .replace('{MM}', month)
    .replace('{000}', seq3)
    .replace('{0000}', format.includes('{000}') ? year : seq4);
}

// Helper to generate tracking code
function generateTrackingCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `RFD-${num}`;
}

app.get('/api/invoices', (req: Request, res: Response) => {
  let list = [...(db.invoices || [])];
  const { search, paymentStatus, productionStatus, dateFrom, dateTo, customerId } = req.query;

  if (search) {
    const s = String(search).toLowerCase();
    list = list.filter((inv: any) => 
      inv.invoiceNumber.toLowerCase().includes(s) ||
      inv.trackingCode.toLowerCase().includes(s) ||
      inv.customerName.toLowerCase().includes(s) ||
      inv.customerPhone.includes(s) ||
      (inv.items || []).some((item: any) => item.name.toLowerCase().includes(s))
    );
  }

  if (paymentStatus) {
    list = list.filter((inv: any) => inv.paymentStatus === paymentStatus);
  }

  if (productionStatus) {
    list = list.filter((inv: any) => inv.productionStatus === productionStatus);
  }

  if (customerId) {
    list = list.filter((inv: any) => inv.customerId === customerId);
  }

  if (dateFrom) {
    list = list.filter((inv: any) => inv.date >= String(dateFrom));
  }
  if (dateTo) {
    list = list.filter((inv: any) => inv.date <= String(dateTo));
  }

  // Sort descending by created date
  list.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  res.json(list);
});

app.get('/api/invoices/:id', (req: Request, res: Response) => {
  const inv = (db.invoices || []).find((i: any) => i.id === req.params.id || i.invoiceNumber === req.params.id);
  if (!inv) return res.status(404).json({ error: 'Invoice tidak ditemukan.' });
  res.json(inv);
});

// CREATE INVOICE
app.post('/api/invoices', (req: Request, res: Response) => {
  const body = req.body;
  const now = new Date().toISOString();
  const today = now.split('T')[0];

  if (!body.customerName || !body.customerPhone) {
    return res.status(400).json({ error: 'Nama pelanggan dan nomor WhatsApp wajib diisi.' });
  }

  if (!body.items || body.items.length === 0) {
    return res.status(400).json({ error: 'Invoice harus memiliki minimal 1 item cetakan.' });
  }

  const invoiceNumber = body.invoiceNumber || generateInvoiceNumber();
  const trackingCode = generateTrackingCode();

  // Validate & calculate items
  let subtotal = 0;
  const items = body.items.map((it: any, idx: number) => {
    const qty = Math.max(1, Number(it.quantity) || 1);
    const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
    let discAmount = 0;
    if (it.discountType === 'percent') {
      discAmount = (unitPrice * qty * Math.min(100, Math.max(0, Number(it.discountValue) || 0))) / 100;
    } else {
      discAmount = Math.max(0, Number(it.discountValue) || 0);
    }
    const lineTotal = Math.max(0, (qty * unitPrice) - discAmount);
    subtotal += lineTotal;

    return {
      id: it.id || `item-${Date.now()}-${idx}`,
      name: it.name || 'Jasa Cetak',
      description: it.description || '',
      dimensions: it.dimensions || '',
      material: it.material || '',
      colorType: it.colorType || '',
      finishing: it.finishing || '',
      unit: it.unit || 'pcs',
      quantity: qty,
      unitPrice,
      discountType: it.discountType || 'nominal',
      discountValue: Number(it.discountValue) || 0,
      subtotal: lineTotal,
      productionNotes: it.productionNotes || ''
    };
  });

  // Calculate fees & discounts
  let globalDiscountAmount = 0;
  if (body.globalDiscountType === 'percent') {
    globalDiscountAmount = (subtotal * Math.min(100, Math.max(0, Number(body.globalDiscountValue) || 0))) / 100;
  } else {
    globalDiscountAmount = Math.max(0, Number(body.globalDiscountValue) || 0);
  }

  const designFee = Math.max(0, Number(body.designFee) || 0);
  const finishingFee = Math.max(0, Number(body.finishingFee) || 0);
  const shippingFee = Math.max(0, Number(body.shippingFee) || 0);

  const taxableBase = Math.max(0, subtotal - globalDiscountAmount + designFee + finishingFee);
  let taxAmount = 0;
  if (body.taxEnabled) {
    const rate = Number(body.taxRate) || db.profile.defaultTaxRate || 11;
    taxAmount = Math.round((taxableBase * rate) / 100);
  }

  const rounding = Number(body.rounding) || 0;
  const grandTotal = Math.max(0, taxableBase + shippingFee + taxAmount + rounding);

  // Initial payment handling
  const payments: any[] = [];
  let totalPaid = 0;

  if (body.initialPaymentAmount && Number(body.initialPaymentAmount) > 0) {
    const payAmount = Math.min(grandTotal, Number(body.initialPaymentAmount));
    const targetAccountId = body.paymentAccountId || db.accounts[0]?.id;
    const targetAccount = db.accounts.find((a: any) => a.id === targetAccountId) || db.accounts[0];

    const paymentEntry = {
      id: `pay-${Date.now()}`,
      paymentNumber: `PAY/${new Date().getFullYear()}/${String(db.invoices.length + 1).padStart(4, '0')}`,
      date: now,
      amount: payAmount,
      method: body.paymentMethod || 'cash',
      accountId: targetAccount.id,
      accountName: targetAccount.name,
      cashierId: body.cashierId || 'usr-1',
      cashierName: body.orderTakerName || 'Petugas Kasir',
      referenceNo: body.paymentReference || '',
      status: 'verified',
      note: payAmount >= grandTotal ? 'Pembayaran Lunas Saat Pesan' : 'Pembayaran DP Awal'
    };

    payments.push(paymentEntry);
    totalPaid += payAmount;

    // Mutate account balance
    targetAccount.currentBalance += payAmount;
  }

  const remainingBalance = Math.max(0, grandTotal - totalPaid);

  let paymentStatus: any = 'unpaid';
  if (totalPaid >= grandTotal && grandTotal > 0) {
    paymentStatus = 'paid';
  } else if (totalPaid > 0) {
    paymentStatus = 'dp';
  }

  // Initial production status: wait_confirm or queued or in_progress
  let initialProdStatus: any = body.productionStatus || 'wait_confirm';
  if (paymentStatus === 'unpaid' && !body.productionStatus) {
    initialProdStatus = 'wait_dp';
  } else if (!body.productionStatus) {
    initialProdStatus = 'queued';
  }

  // Create or update customer record
  let customerId = body.customerId;
  let customer = db.customers.find((c: any) => c.phone.replace(/[^0-9]/g, '') === body.customerPhone.replace(/[^0-9]/g, ''));
  if (!customer) {
    customerId = `cust-${Date.now()}`;
    customer = {
      id: customerId,
      name: body.customerName,
      phone: body.customerPhone,
      email: body.customerEmail || '',
      address: body.customerAddress || '',
      company: body.customerCompany || '',
      notes: '',
      totalOrders: 1,
      totalSpent: grandTotal,
      totalPaid: totalPaid,
      outstandingBalance: remainingBalance,
      createdAt: now
    };
    db.customers.push(customer);
  } else {
    customerId = customer.id;
    customer.totalOrders += 1;
    customer.totalSpent += grandTotal;
    customer.totalPaid += totalPaid;
    customer.outstandingBalance += remainingBalance;
    if (body.customerAddress && !customer.address) customer.address = body.customerAddress;
  }

  const newInvoice = {
    id: `inv-${Date.now()}`,
    invoiceNumber,
    trackingCode,
    date: body.date || today,
    dueDate: body.dueDate || today,
    estimatedCompletion: body.estimatedCompletion || `${today} 17:00`,
    customerId,
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    customerAddress: body.customerAddress || '',
    recipientName: body.recipientName || '',
    orderTakerName: body.orderTakerName || 'Petugas Kasir',
    customerNotes: body.customerNotes || '',
    internalNotes: body.internalNotes || '',
    deliveryType: body.deliveryType || 'pickup',
    reference: body.reference || '',
    items,
    subtotal,
    globalDiscountType: body.globalDiscountType || 'nominal',
    globalDiscountValue: Number(body.globalDiscountValue) || 0,
    globalDiscountAmount,
    designFee,
    finishingFee,
    shippingFee,
    taxEnabled: Boolean(body.taxEnabled),
    taxRate: Number(body.taxRate) || db.profile.defaultTaxRate || 11,
    taxAmount,
    rounding,
    grandTotal,
    payments,
    totalPaid,
    remainingBalance,
    paymentStatus,
    productionStatus: initialProdStatus,
    priority: body.priority || 'normal',
    designFiles: body.designFiles || [],
    statusHistory: [
      {
        status: initialProdStatus,
        timestamp: now,
        userId: body.cashierId,
        userName: body.orderTakerName || 'Petugas Kasir',
        note: 'Invoice berhasil dibuat'
      }
    ],
    auditLogs: [
      {
        action: 'CREATE_INVOICE',
        timestamp: now,
        userName: body.orderTakerName || 'Petugas Kasir',
        details: `Invoice dibuat dengan total Rp ${grandTotal.toLocaleString('id-ID')}`
      }
    ],
    createdAt: now,
    updatedAt: now
  };

  db.invoices.unshift(newInvoice);

  // Add notification
  db.notifications.unshift({
    id: `notif-${Date.now()}`,
    title: `Pesanan Baru ${newInvoice.invoiceNumber}`,
    message: `${newInvoice.customerName} - Total Rp ${grandTotal.toLocaleString('id-ID')} (${newInvoice.items.length} item). Kode Lacak: ${trackingCode}`,
    type: 'order',
    invoiceId: newInvoice.id,
    trackingCode: newInvoice.trackingCode,
    read: false,
    createdAt: now
  });

  saveDatabase(db);
  res.status(201).json({ success: true, invoice: newInvoice });
});

// UPDATE INVOICE (Full item & fee recalculation with audit trail)
app.put('/api/invoices/:id', (req: Request, res: Response) => {
  const index = db.invoices.findIndex((i: any) => i.id === req.params.id);
  if (index === -1) return res.status(404).json({ error: 'Invoice tidak ditemukan.' });

  const existing = db.invoices[index];
  if (existing.isCanceled) {
    return res.status(400).json({ error: 'Invoice yang sudah dibatalkan tidak dapat diubah.' });
  }
  const now = new Date().toISOString();
  const body = req.body;

  let subtotal = existing.subtotal;
  let items = existing.items;
  if (Array.isArray(body.items) && body.items.length > 0) {
    subtotal = 0;
    items = body.items.map((it: any, idx: number) => {
      const qty = Math.max(1, Number(it.quantity) || 1);
      const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
      const discAmount =
        it.discountType === 'percent'
          ? (unitPrice * qty * Math.min(100, Math.max(0, Number(it.discountValue) || 0))) / 100
          : Math.max(0, Number(it.discountValue) || 0);
      const lineTotal = Math.max(0, qty * unitPrice - discAmount);
      subtotal += lineTotal;
      return {
        ...it,
        id: it.id || `item-${Date.now()}-${idx}`,
        quantity: qty,
        unitPrice,
        subtotal: lineTotal,
      };
    });
  }

  const gDiscType = body.globalDiscountType || existing.globalDiscountType || 'nominal';
  const gDiscVal = body.globalDiscountValue !== undefined ? Number(body.globalDiscountValue) : existing.globalDiscountValue || 0;
  const globalDiscountAmount =
    gDiscType === 'percent'
      ? (subtotal * Math.min(100, Math.max(0, gDiscVal))) / 100
      : Math.max(0, gDiscVal);

  const designFee = body.designFee !== undefined ? Math.max(0, Number(body.designFee)) : existing.designFee || 0;
  const finishingFee = body.finishingFee !== undefined ? Math.max(0, Number(body.finishingFee)) : existing.finishingFee || 0;
  const shippingFee = body.shippingFee !== undefined ? Math.max(0, Number(body.shippingFee)) : existing.shippingFee || 0;
  const taxEnabled = body.taxEnabled !== undefined ? Boolean(body.taxEnabled) : Boolean(existing.taxEnabled);
  const taxRate = body.taxRate !== undefined ? Number(body.taxRate) : existing.taxRate || 11;
  const rounding = body.rounding !== undefined ? Number(body.rounding) : existing.rounding || 0;

  const taxableBase = Math.max(0, subtotal - globalDiscountAmount + designFee + finishingFee);
  const taxAmount = taxEnabled ? Math.round((taxableBase * taxRate) / 100) : 0;
  const grandTotal = Math.max(0, taxableBase + shippingFee + taxAmount + rounding);

  const totalPaid = existing.totalPaid || 0;
  const remainingBalance = Math.max(0, grandTotal - totalPaid);
  let paymentStatus: any = existing.paymentStatus;
  if (remainingBalance === 0 && grandTotal > 0) paymentStatus = 'paid';
  else if (totalPaid > 0 && remainingBalance > 0) paymentStatus = existing.payments?.length > 1 ? 'partial' : 'dp';
  else if (totalPaid === 0) paymentStatus = 'unpaid';

  const updated = {
    ...existing,
    ...body,
    id: existing.id,
    invoiceNumber: existing.invoiceNumber,
    trackingCode: existing.trackingCode,
    items,
    subtotal,
    globalDiscountType: gDiscType,
    globalDiscountValue: gDiscVal,
    globalDiscountAmount,
    designFee,
    finishingFee,
    shippingFee,
    taxEnabled,
    taxRate,
    taxAmount,
    rounding,
    grandTotal,
    totalPaid,
    remainingBalance,
    paymentStatus,
    payments: existing.payments,
    auditLogs: [
      ...(existing.auditLogs || []),
      {
        action: 'UPDATE_INVOICE',
        timestamp: now,
        userName: body.operatorName || 'Petugas',
        details: body.auditNote || `Faktur diperbarui (Total baru: Rp ${grandTotal.toLocaleString('id-ID')})`
      }
    ],
    updatedAt: now
  };

  db.invoices[index] = updated;
  saveDatabase(db);
  res.json({ success: true, invoice: updated });
});

// DUPLICATE INVOICE (Repeat order)
app.post('/api/invoices/:id/duplicate', (req: Request, res: Response) => {
  const source = db.invoices.find((i: any) => i.id === req.params.id);
  if (!source) return res.status(404).json({ error: 'Invoice sumber tidak ditemukan.' });

  const now = new Date().toISOString();
  const today = now.split('T')[0];
  const operatorName = req.body.operatorName || source.orderTakerName || 'Kasir';

  const newInvoice = {
    ...JSON.parse(JSON.stringify(source)),
    id: `inv-${Date.now()}`,
    invoiceNumber: generateInvoiceNumber(),
    trackingCode: generateTrackingCode(),
    date: today,
    dueDate: today,
    estimatedCompletion: `${today} 17:00`,
    orderTakerName: operatorName,
    payments: [],
    totalPaid: 0,
    remainingBalance: source.grandTotal,
    paymentStatus: 'unpaid',
    productionStatus: 'wait_dp',
    designFiles: [],
    isCanceled: false,
    cancelReason: undefined,
    statusHistory: [
      {
        status: 'wait_dp',
        timestamp: now,
        userName: operatorName,
        note: `Duplikat pesanan berulang dari ${source.invoiceNumber}`
      }
    ],
    auditLogs: [
      {
        action: 'DUPLICATE_INVOICE',
        timestamp: now,
        userName: operatorName,
        details: `Diduplikat dari faktur ${source.invoiceNumber}`
      }
    ],
    createdAt: now,
    updatedAt: now
  };

  db.invoices.unshift(newInvoice);
  db.notifications.unshift({
    id: `notif-${Date.now()}`,
    title: `Pesanan Duplikat ${newInvoice.invoiceNumber}`,
    message: `Pesanan berulang dari ${newInvoice.customerName} berhasil dibuat (${newInvoice.trackingCode}).`,
    type: 'order',
    invoiceId: newInvoice.id,
    trackingCode: newInvoice.trackingCode,
    read: false,
    createdAt: now
  });

  saveDatabase(db);
  res.status(201).json({ success: true, invoice: newInvoice });
});

// ADD PAYMENT TO INVOICE (DP, Partial, Full)
app.post('/api/invoices/:id/payments', (req: Request, res: Response) => {
  const inv = db.invoices.find((i: any) => i.id === req.params.id);
  if (!inv) return res.status(404).json({ error: 'Invoice tidak ditemukan.' });
  if (inv.isCanceled) return res.status(400).json({ error: 'Invoice yang dibatalkan tidak dapat menerima pembayaran.' });

  const { amount, method, accountId, cashierId, cashierName, referenceNo, note } = req.body;
  const payAmount = Number(amount);

  if (!payAmount || payAmount <= 0) {
    return res.status(400).json({ error: 'Nominal pembayaran harus lebih besar dari 0.' });
  }

  if (payAmount > inv.remainingBalance) {
    return res.status(400).json({ error: `Nominal melebihi sisa tagihan (Maksimal Rp ${inv.remainingBalance.toLocaleString('id-ID')}).` });
  }

  const targetAccount = db.accounts.find((a: any) => a.id === accountId) || db.accounts[0];
  const now = new Date().toISOString();

  const paymentEntry = {
    id: `pay-${Date.now()}`,
    paymentNumber: `PAY/${new Date().getFullYear()}/${String(Date.now()).slice(-4)}`,
    date: now,
    amount: payAmount,
    method: method || 'cash',
    accountId: targetAccount.id,
    accountName: targetAccount.name,
    cashierId: cashierId || 'usr-1',
    cashierName: cashierName || 'Kasir',
    referenceNo: referenceNo || '',
    status: 'verified',
    note: note || 'Pembayaran invoice'
  };

  inv.payments = inv.payments || [];
  inv.payments.push(paymentEntry);

  inv.totalPaid = (inv.totalPaid || 0) + payAmount;
  inv.remainingBalance = Math.max(0, inv.grandTotal - inv.totalPaid);

  if (inv.remainingBalance === 0) {
    inv.paymentStatus = 'paid';
  } else if (inv.totalPaid > 0) {
    inv.paymentStatus = 'partial';
  }

  // Mutate account balance
  targetAccount.currentBalance += payAmount;

  // Update customer outstanding balance
  if (inv.customerId) {
    const cust = db.customers.find((c: any) => c.id === inv.customerId);
    if (cust) {
      cust.totalPaid += payAmount;
      cust.outstandingBalance = Math.max(0, cust.outstandingBalance - payAmount);
    }
  }

  // Audit log
  inv.auditLogs.push({
    action: 'ADD_PAYMENT',
    timestamp: now,
    userName: cashierName || 'Kasir',
    details: `Pembayaran diterima sebesar Rp ${payAmount.toLocaleString('id-ID')} via ${targetAccount.name}`
  });

  // Notification
  db.notifications.unshift({
    id: `notif-${Date.now()}`,
    title: `Pembayaran Masuk ${inv.invoiceNumber}`,
    message: `Diterima Rp ${payAmount.toLocaleString('id-ID')} (${paymentEntry.method.toUpperCase()}). Sisa tagihan: Rp ${inv.remainingBalance.toLocaleString('id-ID')}`,
    type: 'payment',
    invoiceId: inv.id,
    trackingCode: inv.trackingCode,
    read: false,
    createdAt: now
  });

  saveDatabase(db);
  res.json({ success: true, invoice: inv, payment: paymentEntry });
});

// UPDATE PRODUCTION STATUS
app.post('/api/invoices/:id/status', (req: Request, res: Response) => {
  const inv = db.invoices.find((i: any) => i.id === req.params.id);
  if (!inv) return res.status(404).json({ error: 'Invoice tidak ditemukan.' });

  const { status, operatorName, userId, note } = req.body;
  if (!status) return res.status(400).json({ error: 'Status pengerjaan harus diisi.' });

  const now = new Date().toISOString();
  inv.productionStatus = status;

  inv.statusHistory.push({
    status,
    timestamp: now,
    userId,
    userName: operatorName || 'Operator Produksi',
    note: note || `Status diperbarui menjadi ${status}`
  });

  inv.auditLogs.push({
    action: 'UPDATE_STATUS',
    timestamp: now,
    userName: operatorName || 'Operator Produksi',
    details: `Status produksi diubah menjadi: ${status}. Catatan: ${note || '-'}`
  });

  // Automatic Notification
  const statusLabels: Record<string, string> = {
    wait_confirm: 'Menunggu Konfirmasi',
    wait_dp: 'Menunggu Pembayaran DP',
    queued: 'Antrean Produksi',
    in_progress: 'Sedang Dikerjakan / Dicetak',
    finishing: 'Proses Finishing & Quality Control',
    ready_pickup: 'Siap Diambil di Workshop',
    delivering: 'Sedang Dikirim ke Alamat',
    completed: 'Pesanan Selesai',
    canceled: 'Pesanan Dibatalkan'
  };

  db.notifications.unshift({
    id: `notif-${Date.now()}`,
    title: `Status Update: ${statusLabels[status] || status}`,
    message: `Pesanan ${inv.invoiceNumber} (${inv.customerName}) sekarang berada dalam status: ${statusLabels[status] || status}`,
    type: 'production',
    invoiceId: inv.id,
    trackingCode: inv.trackingCode,
    read: false,
    createdAt: now
  });

  saveDatabase(db);
  res.json({ success: true, invoice: inv });
});

// CANCEL INVOICE
app.post('/api/invoices/:id/cancel', (req: Request, res: Response) => {
  const inv = db.invoices.find((i: any) => i.id === req.params.id);
  if (!inv) return res.status(404).json({ error: 'Invoice tidak ditemukan.' });
  if (inv.isCanceled) return res.status(400).json({ error: 'Invoice sudah dibatalkan sebelumnya.' });

  const { reason, operatorName } = req.body;
  if (!reason) return res.status(400).json({ error: 'Alasan pembatalan harus diisi.' });

  const now = new Date().toISOString();
  inv.isCanceled = true;
  inv.cancelReason = reason;
  inv.paymentStatus = 'canceled';
  inv.productionStatus = 'canceled';

  inv.auditLogs.push({
    action: 'CANCEL_INVOICE',
    timestamp: now,
    userName: operatorName || 'Admin',
    details: `Invoice dibatalkan. Alasan: ${reason}`
  });

  saveDatabase(db);
  res.json({ success: true, invoice: inv });
});

// -----------------------------------------------------------------
// PUBLIC REAL-TIME TRACKING & CUSTOMER DESIGN UPLOAD
// -----------------------------------------------------------------
app.get('/api/tracking/:code', (req: Request, res: Response) => {
  const code = req.params.code.trim().toUpperCase();
  const inv = (db.invoices || []).find((i: any) => 
    i.trackingCode.toUpperCase() === code || 
    i.invoiceNumber.toUpperCase() === code
  );

  if (!inv) {
    return res.status(404).json({ error: 'Pesanan tidak ditemukan. Periksa kembali Nomor Invoice atau Kode Lacak Anda.' });
  }

  // Return public safe view of the invoice
  const publicOrder = {
    invoiceNumber: inv.invoiceNumber,
    trackingCode: inv.trackingCode,
    date: inv.date,
    estimatedCompletion: inv.estimatedCompletion,
    customerName: inv.customerName,
    items: inv.items.map((it: any) => ({
      name: it.name,
      description: it.description,
      quantity: it.quantity,
      unit: it.unit,
      dimensions: it.dimensions,
      finishing: it.finishing
    })),
    grandTotal: inv.grandTotal,
    totalPaid: inv.totalPaid,
    remainingBalance: inv.remainingBalance,
    paymentStatus: inv.paymentStatus,
    productionStatus: inv.productionStatus,
    priority: inv.priority,
    designFiles: inv.designFiles || [],
    statusHistory: inv.statusHistory || [],
    deliveryType: inv.deliveryType,
    shopProfile: {
      name: db.profile.name,
      tagline: db.profile.tagline,
      operatingHours: db.profile.operatingHours,
      phone: db.profile.phone,
      whatsapp: db.profile.whatsapp,
      address: db.profile.address,
      logoUrl: db.profile.logoUrl,
      storePhotoUrl: db.profile.storePhotoUrl,
      qrisUrl: db.profile.qrisUrl,
      bankAccounts: db.profile.bankAccounts
    }
  };

  res.json(publicOrder);
});

// CUSTOMER / STAFF DESIGN FILE UPLOAD
app.post('/api/tracking/:code/upload', upload.single('designFile'), (req: Request, res: Response) => {
  const code = req.params.code.trim().toUpperCase();
  const inv = (db.invoices || []).find((i: any) => 
    i.trackingCode.toUpperCase() === code || 
    i.invoiceNumber.toUpperCase() === code
  );

  if (!inv) {
    return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
  }

  if (!req.file) {
    return res.status(400).json({ error: 'File desain belum dipilih.' });
  }

  const { notes, uploaderName, isStaff } = req.body;
  const now = new Date().toISOString();

  const fileData = {
    id: `file-${Date.now()}`,
    originalName: req.file.originalname,
    filename: req.file.filename,
    url: `/api/uploads/${req.file.filename}`,
    size: req.file.size,
    mimeType: req.file.mimetype,
    uploadedAt: now,
    uploadedBy: isStaff === 'true' ? 'staff' : 'customer',
    uploaderName: uploaderName || (isStaff === 'true' ? 'Operator RFD Grafika' : inv.customerName),
    notes: notes || '',
    status: 'uploaded'
  };

  inv.designFiles = inv.designFiles || [];
  inv.designFiles.push(fileData);

  inv.auditLogs.push({
    action: 'UPLOAD_DESIGN',
    timestamp: now,
    userName: fileData.uploaderName,
    details: `File desain diunggah: ${fileData.originalName} (${(fileData.size / 1024 / 1024).toFixed(2)} MB)`
  });

  // Notification for staff
  db.notifications.unshift({
    id: `notif-${Date.now()}`,
    title: `File Desain Diunggah!`,
    message: `${fileData.uploaderName} mengunggah file ${fileData.originalName} untuk pesanan ${inv.invoiceNumber}`,
    type: 'upload',
    invoiceId: inv.id,
    trackingCode: inv.trackingCode,
    read: false,
    createdAt: now
  });

  saveDatabase(db);
  res.json({ success: true, file: fileData });
});

// UPDATE DESIGN FILE REVIEW STATUS (Approved / Revision Needed)
app.post('/api/invoices/:id/design-files/:fileId/status', (req: Request, res: Response) => {
  const inv = db.invoices.find((i: any) => i.id === req.params.id);
  if (!inv) return res.status(404).json({ error: 'Invoice tidak ditemukan.' });

  const file = (inv.designFiles || []).find((f: any) => f.id === req.params.fileId);
  if (!file) return res.status(404).json({ error: 'File desain tidak ditemukan.' });

  const { status, reviewNote, operatorName } = req.body;
  const now = new Date().toISOString();
  file.status = status || 'approved';
  if (reviewNote !== undefined) file.reviewNote = reviewNote;

  inv.auditLogs.push({
    action: 'REVIEW_DESIGN',
    timestamp: now,
    userName: operatorName || 'Operator',
    details: `File "${file.originalName}" ditandai ${file.status}${reviewNote ? ` (${reviewNote})` : ''}`
  });

  db.notifications.unshift({
    id: `notif-${Date.now()}`,
    title: file.status === 'approved' ? 'File Desain Disetujui' : 'Desain Perlu Revisi',
    message: `File ${file.originalName} pada faktur ${inv.invoiceNumber} berstatus: ${file.status === 'approved' ? 'Siap Cetak' : 'Perlu Revisi'}.`,
    type: 'upload',
    invoiceId: inv.id,
    trackingCode: inv.trackingCode,
    read: false,
    createdAt: now
  });

  saveDatabase(db);
  res.json({ success: true, file, invoice: inv });
});

// -----------------------------------------------------------------
// CUSTOMERS
// -----------------------------------------------------------------
app.get('/api/customers', (_req: Request, res: Response) => {
  res.json(db.customers || []);
});

app.post('/api/customers', (req: Request, res: Response) => {
  const { name, phone, email, address, company, notes } = req.body;
  if (!name || !phone) {
    return res.status(400).json({ error: 'Nama dan nomor telepon pelanggan wajib diisi.' });
  }

  // Prevent duplicate phone
  const existing = (db.customers || []).find((c: any) => c.phone.replace(/[^0-9]/g, '') === phone.replace(/[^0-9]/g, ''));
  if (existing) {
    return res.status(400).json({ error: `Pelanggan dengan nomor ${phone} sudah terdaftar (${existing.name}).` });
  }

  const newCust = {
    id: `cust-${Date.now()}`,
    name,
    phone,
    email: email || '',
    address: address || '',
    company: company || '',
    notes: notes || '',
    totalOrders: 0,
    totalSpent: 0,
    totalPaid: 0,
    outstandingBalance: 0,
    createdAt: new Date().toISOString()
  };

  db.customers.push(newCust);
  saveDatabase(db);
  res.status(201).json(newCust);
});

app.put('/api/customers/:id', (req: Request, res: Response) => {
  const idx = db.customers.findIndex((c: any) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Pelanggan tidak ditemukan.' });

  db.customers[idx] = { ...db.customers[idx], ...req.body, id: db.customers[idx].id };
  saveDatabase(db);
  res.json(db.customers[idx]);
});

app.delete('/api/customers/:id', (req: Request, res: Response) => {
  const cust = db.customers.find((c: any) => c.id === req.params.id);
  if (!cust) return res.status(404).json({ error: 'Pelanggan tidak ditemukan.' });

  if (cust.totalOrders > 0) {
    return res.status(400).json({ error: 'Pelanggan yang memiliki riwayat pesanan tidak dapat dihapus.' });
  }

  db.customers = db.customers.filter((c: any) => c.id !== req.params.id);
  saveDatabase(db);
  res.json({ success: true });
});

// -----------------------------------------------------------------
// CATALOG (BARANG & JASA)
// -----------------------------------------------------------------
app.get('/api/catalog', (_req: Request, res: Response) => {
  res.json(db.catalog || []);
});

app.post('/api/catalog', (req: Request, res: Response) => {
  const { name, category, unit, defaultPrice, costPrice, defaultDescription, isFavorite } = req.body;
  if (!name || defaultPrice === undefined) {
    return res.status(400).json({ error: 'Nama produk/jasa dan harga default wajib diisi.' });
  }

  const newItem = {
    id: `cat-${Date.now()}`,
    code: req.body.code || `PRD-${Date.now().toString().slice(-4)}`,
    name,
    category: category || 'Umum',
    unit: unit || 'pcs',
    defaultPrice: Number(defaultPrice) || 0,
    costPrice: Number(costPrice) || 0,
    defaultDescription: defaultDescription || '',
    isFavorite: Boolean(isFavorite),
    active: true
  };

  db.catalog.push(newItem);
  saveDatabase(db);
  res.status(201).json(newItem);
});

app.put('/api/catalog/:id', (req: Request, res: Response) => {
  const idx = db.catalog.findIndex((c: any) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Item katalog tidak ditemukan.' });

  db.catalog[idx] = { ...db.catalog[idx], ...req.body, id: db.catalog[idx].id };
  saveDatabase(db);
  res.json(db.catalog[idx]);
});

app.delete('/api/catalog/:id', (req: Request, res: Response) => {
  db.catalog = db.catalog.filter((c: any) => c.id !== req.params.id);
  saveDatabase(db);
  res.json({ success: true });
});

// -----------------------------------------------------------------
// EXPENSES & INCOMES (PEMASUKAN & PENGELUARAN KEUANGAN)
// -----------------------------------------------------------------
app.get('/api/expenses', (_req: Request, res: Response) => {
  res.json(db.expenses || []);
});

app.post('/api/expenses', (req: Request, res: Response) => {
  const { category, amount, paymentMethod, accountId, recipient, description, cashierId, cashierName, referenceNo, date } = req.body;
  const numAmount = Number(amount);
  if (!category || !numAmount || numAmount <= 0) {
    return res.status(400).json({ error: 'Kategori dan nominal pengeluaran wajib diisi.' });
  }

  const targetAccount = db.accounts.find((a: any) => a.id === accountId) || db.accounts[0];
  const now = new Date().toISOString();

  const newExpense = {
    id: `exp-${Date.now()}`,
    code: `EXP/${new Date().getFullYear()}/${String(db.expenses.length + 1).padStart(3, '0')}`,
    date: date || now.split('T')[0],
    category,
    amount: numAmount,
    paymentMethod: paymentMethod || 'cash',
    accountId: targetAccount.id,
    accountName: targetAccount.name,
    recipient: recipient || '',
    description: description || '',
    cashierId: cashierId || 'usr-1',
    cashierName: cashierName || 'Kasir',
    referenceNo: referenceNo || '',
    createdAt: now
  };

  // Deduct account balance
  targetAccount.currentBalance -= numAmount;

  db.expenses.unshift(newExpense);
  saveDatabase(db);
  res.status(201).json(newExpense);
});

app.delete('/api/expenses/:id', (req: Request, res: Response) => {
  const exp = (db.expenses || []).find((e: any) => e.id === req.params.id);
  if (!exp) return res.status(404).json({ error: 'Data pengeluaran tidak ditemukan.' });

  const targetAccount = db.accounts.find((a: any) => a.id === exp.accountId);
  if (targetAccount) {
    targetAccount.currentBalance += exp.amount;
  }
  db.expenses = db.expenses.filter((e: any) => e.id !== req.params.id);
  saveDatabase(db);
  res.json({ success: true });
});

app.get('/api/incomes', (_req: Request, res: Response) => {
  res.json(db.incomes || []);
});

app.post('/api/incomes', (req: Request, res: Response) => {
  const { category, amount, paymentMethod, accountId, payerName, description, cashierId, cashierName, referenceNo, date } = req.body;
  const numAmount = Number(amount);
  if (!category || !numAmount || numAmount <= 0) {
    return res.status(400).json({ error: 'Kategori dan nominal pemasukan wajib diisi.' });
  }

  const targetAccount = db.accounts.find((a: any) => a.id === accountId) || db.accounts[0];
  const now = new Date().toISOString();

  const newIncome = {
    id: `inc-${Date.now()}`,
    code: `INC/${new Date().getFullYear()}/${String(db.incomes.length + 1).padStart(3, '0')}`,
    date: date || now.split('T')[0],
    category,
    amount: numAmount,
    paymentMethod: paymentMethod || 'cash',
    accountId: targetAccount.id,
    accountName: targetAccount.name,
    payerName: payerName || '',
    description: description || '',
    cashierId: cashierId || 'usr-1',
    cashierName: cashierName || 'Kasir',
    referenceNo: referenceNo || '',
    createdAt: now
  };

  // Add account balance
  targetAccount.currentBalance += numAmount;

  db.incomes.unshift(newIncome);
  saveDatabase(db);
  res.status(201).json(newIncome);
});

app.delete('/api/incomes/:id', (req: Request, res: Response) => {
  const inc = (db.incomes || []).find((i: any) => i.id === req.params.id);
  if (!inc) return res.status(404).json({ error: 'Data pemasukan tidak ditemukan.' });

  const targetAccount = db.accounts.find((a: any) => a.id === inc.accountId);
  if (targetAccount) {
    targetAccount.currentBalance -= inc.amount;
  }
  db.incomes = db.incomes.filter((i: any) => i.id !== req.params.id);
  saveDatabase(db);
  res.json({ success: true });
});

// -----------------------------------------------------------------
// KAS, BANK & AKUN
// -----------------------------------------------------------------
app.get('/api/accounts', (_req: Request, res: Response) => {
  res.json(db.accounts || []);
});

app.post('/api/accounts', (req: Request, res: Response) => {
  const { name, type, accountNumber, bankName, initialBalance } = req.body;
  if (!name || !type) {
    return res.status(400).json({ error: 'Nama akun dan jenis akun wajib diisi.' });
  }

  const balance = Number(initialBalance) || 0;
  const newAcc = {
    id: `acc-${Date.now()}`,
    code: `ACC-${db.accounts.length + 1}`,
    name,
    type,
    accountNumber: accountNumber || '',
    bankName: bankName || '',
    initialBalance: balance,
    currentBalance: balance,
    isDefault: false,
    active: true
  };

  db.accounts.push(newAcc);
  saveDatabase(db);
  res.status(201).json(newAcc);
});

// Inter-account transfer (transfer antar akun - 0 dampak total kekayaan kas)
app.post('/api/accounts/transfer', (req: Request, res: Response) => {
  const { fromAccountId, toAccountId, amount, note, cashierName } = req.body;
  const numAmount = Number(amount);

  if (!fromAccountId || !toAccountId || fromAccountId === toAccountId) {
    return res.status(400).json({ error: 'Akun asal dan akun tujuan harus berbeda.' });
  }

  if (!numAmount || numAmount <= 0) {
    return res.status(400).json({ error: 'Nominal transfer harus lebih besar dari 0.' });
  }

  const fromAcc = db.accounts.find((a: any) => a.id === fromAccountId);
  const toAcc = db.accounts.find((a: any) => a.id === toAccountId);

  if (!fromAcc || !toAcc) {
    return res.status(404).json({ error: 'Akun tidak ditemukan.' });
  }

  fromAcc.currentBalance -= numAmount;
  toAcc.currentBalance += numAmount;

  const transferLog = {
    id: `trf-${Date.now()}`,
    date: new Date().toISOString(),
    fromAccountId: fromAcc.id,
    fromAccountName: fromAcc.name,
    toAccountId: toAcc.id,
    toAccountName: toAcc.name,
    amount: numAmount,
    note: note || 'Transfer antar kas/bank',
    cashierName: cashierName || 'Kasir',
    createdAt: new Date().toISOString()
  };

  db.transfers = db.transfers || [];
  db.transfers.unshift(transferLog);

  saveDatabase(db);
  res.json({ success: true, transfer: transferLog, accounts: db.accounts });
});

app.get('/api/transfers', (_req: Request, res: Response) => {
  res.json(db.transfers || []);
});

// CASHIER SHIFT & RECONCILIATION
app.get('/api/shifts', (_req: Request, res: Response) => {
  res.json(db.cashShifts || []);
});

app.post('/api/shifts/open', (req: Request, res: Response) => {
  const { cashierId, cashierName, openingBalance } = req.body;
  const cashAccount = db.accounts.find((a: any) => a.type === 'cash') || db.accounts[0];
  const newShift = {
    id: `shift-${Date.now()}`,
    cashierId: cashierId || 'usr-2',
    cashierName: cashierName || 'Kasir',
    openedAt: new Date().toISOString(),
    openingBalance: Number(openingBalance) || cashAccount?.currentBalance || 0,
    systemCashAmount: cashAccount?.currentBalance || 0,
    status: 'open'
  };
  db.cashShifts = db.cashShifts || [];
  db.cashShifts.unshift(newShift);
  saveDatabase(db);
  res.status(201).json({ success: true, shift: newShift });
});

app.post('/api/shifts/close', (req: Request, res: Response) => {
  const { shiftId, physicalCashAmount, notes } = req.body;
  const shift = (db.cashShifts || []).find((s: any) => s.id === shiftId || s.status === 'open');
  if (!shift) return res.status(404).json({ error: 'Sesi kasir aktif tidak ditemukan.' });

  const cashAccount = db.accounts.find((a: any) => a.type === 'cash') || db.accounts[0];
  const physical = Number(physicalCashAmount) || 0;
  const system = Number(cashAccount?.currentBalance ?? shift.systemCashAmount) || 0;
  const variance = physical - system;

  shift.closedAt = new Date().toISOString();
  shift.systemCashAmount = system;
  shift.physicalCashAmount = physical;
  shift.variance = variance;
  shift.notes = notes || '';
  shift.status = 'closed';

  saveDatabase(db);
  res.json({ success: true, shift });
});

// -----------------------------------------------------------------
// RAW MATERIALS & STOCK
// -----------------------------------------------------------------
app.get('/api/materials', (_req: Request, res: Response) => {
  res.json(db.materials || []);
});

app.post('/api/materials', (req: Request, res: Response) => {
  const { name, category, unit, currentStock, minStock, costPerUnit, supplier } = req.body;
  if (!name) return res.status(400).json({ error: 'Nama bahan baku wajib diisi.' });

  const newMat = {
    id: `mat-${Date.now()}`,
    code: req.body.code || `RAW-${Date.now().toString().slice(-4)}`,
    name,
    category: category || 'Umum',
    unit: unit || 'meter',
    currentStock: Number(currentStock) || 0,
    minStock: Number(minStock) || 0,
    costPerUnit: Number(costPerUnit) || 0,
    supplier: supplier || '',
    lastRestockDate: new Date().toISOString().split('T')[0]
  };

  db.materials.push(newMat);
  saveDatabase(db);
  res.status(201).json(newMat);
});

app.post('/api/materials/:id/movement', (req: Request, res: Response) => {
  const mat = (db.materials || []).find((m: any) => m.id === req.params.id);
  if (!mat) return res.status(404).json({ error: 'Bahan baku tidak ditemukan.' });

  const { type, quantity, note, operatorName } = req.body;
  const qty = Number(quantity);
  if (!qty || qty <= 0) return res.status(400).json({ error: 'Jumlah stok harus lebih dari 0.' });

  if (type === 'in') {
    mat.currentStock += qty;
    mat.lastRestockDate = new Date().toISOString().split('T')[0];
  } else if (type === 'out') {
    if (mat.currentStock < qty) {
      return res.status(400).json({ error: `Stok tidak mencukupi (Tersisa ${mat.currentStock} ${mat.unit}).` });
    }
    mat.currentStock -= qty;
  } else if (type === 'adjust') {
    mat.currentStock = qty;
  }

  const movement = {
    id: `mov-${Date.now()}`,
    materialId: mat.id,
    materialName: mat.name,
    type,
    quantity: qty,
    note: note || '',
    date: new Date().toISOString(),
    operatorName: operatorName || 'Operator Stok'
  };

  db.stockMovements = db.stockMovements || [];
  db.stockMovements.unshift(movement);

  saveDatabase(db);
  res.json({ success: true, material: mat, movement });
});

app.get('/api/materials/movements', (_req: Request, res: Response) => {
  res.json(db.stockMovements || []);
});

app.put('/api/materials/:id', (req: Request, res: Response) => {
  const idx = (db.materials || []).findIndex((m: any) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Bahan baku tidak ditemukan.' });
  db.materials[idx] = { ...db.materials[idx], ...req.body, id: db.materials[idx].id };
  saveDatabase(db);
  res.json(db.materials[idx]);
});

app.delete('/api/materials/:id', (req: Request, res: Response) => {
  db.materials = (db.materials || []).filter((m: any) => m.id !== req.params.id);
  saveDatabase(db);
  res.json({ success: true });
});

// -----------------------------------------------------------------
// NOTIFICATIONS
// -----------------------------------------------------------------
app.get('/api/notifications', (_req: Request, res: Response) => {
  res.json(db.notifications || []);
});

app.post('/api/notifications/:id/read', (req: Request, res: Response) => {
  const notif = (db.notifications || []).find((n: any) => n.id === req.params.id);
  if (notif) notif.read = true;
  saveDatabase(db);
  res.json({ success: true });
});

app.post('/api/notifications/read-all', (_req: Request, res: Response) => {
  (db.notifications || []).forEach((n: any) => (n.read = true));
  saveDatabase(db);
  res.json({ success: true });
});

// -----------------------------------------------------------------
// USERS / STAFF MANAGEMENT (2 Roles: admin Owner & cashier Kasir)
// -----------------------------------------------------------------
app.get('/api/users', (_req: Request, res: Response) => {
  const safeUsers = (db.users || []).map((u: any) => ({
    id: u.id,
    username: u.username,
    name: u.name,
    role: u.role === 'admin' ? 'admin' : 'cashier',
    phone: u.phone,
    active: u.active
  }));
  res.json(safeUsers);
});

app.post('/api/users', (req: Request, res: Response) => {
  const { username, password, name, role, phone } = req.body;
  if (!username || !password || !name || !role) {
    return res.status(400).json({ error: 'Username, password, nama, dan peran wajib diisi.' });
  }

  const normalizedRole = role === 'admin' ? 'admin' : 'cashier';
  const existing = db.users.find((u: any) => u.username.toLowerCase() === username.trim().toLowerCase());
  if (existing) {
    return res.status(400).json({ error: 'Username sudah digunakan.' });
  }

  const newUser = {
    id: `usr-${Date.now()}`,
    username: username.trim(),
    password,
    name,
    role: normalizedRole,
    phone: phone || '',
    active: true
  };

  db.users.push(newUser);
  saveDatabase(db);
  res.status(201).json({ id: newUser.id, username: newUser.username, name: newUser.name, role: newUser.role, phone: newUser.phone, active: newUser.active });
});

app.put('/api/users/:id', (req: Request, res: Response) => {
  const idx = (db.users || []).findIndex((u: any) => u.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });

  const existing = db.users[idx];
  const { name, role, phone, active, password } = req.body;
  db.users[idx] = {
    ...existing,
    name: name !== undefined ? name : existing.name,
    role: role !== undefined ? (role === 'admin' ? 'admin' : 'cashier') : existing.role,
    phone: phone !== undefined ? phone : existing.phone,
    active: active !== undefined ? Boolean(active) : existing.active,
    password: password ? password : existing.password
  };

  saveDatabase(db);
  const u = db.users[idx];
  res.json({ id: u.id, username: u.username, name: u.name, role: u.role, phone: u.phone, active: u.active });
});

app.delete('/api/users/:id', (req: Request, res: Response) => {
  const target = (db.users || []).find((u: any) => u.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Pengguna tidak ditemukan.' });
  const admins = (db.users || []).filter((u: any) => u.role === 'admin' && u.active);
  if (target.role === 'admin' && admins.length <= 1) {
    return res.status(400).json({ error: 'Minimal harus ada 1 akun Owner aktif.' });
  }
  db.users = db.users.filter((u: any) => u.id !== req.params.id);
  saveDatabase(db);
  res.json({ success: true });
});

// -----------------------------------------------------------------
// BACKUP & RESTORE
// -----------------------------------------------------------------
app.get('/api/backup/export', (_req: Request, res: Response) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="rfd-grafika-backup-${new Date().toISOString().split('T')[0]}.json"`);
  res.send(JSON.stringify(db, null, 2));
});

app.post('/api/backup/import', (req: Request, res: Response) => {
  if (!req.body || !req.body.profile || !req.body.invoices) {
    return res.status(400).json({ error: 'Format file backup tidak valid.' });
  }

  db = req.body;
  saveDatabase(db);
  res.json({ success: true, message: 'Data berhasil dipulihkan.' });
});

// -----------------------------------------------------------------
// SERVE FRONTEND (Vite dev server middleware or static build)
// -----------------------------------------------------------------
async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`RFD GRAFIKA Printing Management System running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
