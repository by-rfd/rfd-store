import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import {
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser,
} from 'firebase/auth';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import {
  auth,
  db,
  storage,
  googleProvider,
  BOOTSTRAPPED_OWNER_EMAIL,
  OperationType,
  handleFirestoreError,
} from '../firebase';
import {
  Invoice,
  StoreProfile,
  Customer,
  CatalogItem,
  RawMaterial,
  StockMovement,
  Expense,
  Income,
  Account,
  AccountTransfer,
  NotificationItem,
  User,
} from '../types';
import {
  buildEmailKey,
  buildInvoiceLookupKey,
  seedInitialDatabaseIfNeeded,
} from './firebaseSeed';

const DEFAULT_STAFF_EMAILS = [BOOTSTRAPPED_OWNER_EMAIL];

function toIsoString(val: any): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val?.toDate === 'function') return val.toDate().toISOString();
  return new Date().toISOString();
}

function normalizeDoc<T>(raw: any): T {
  const copy: any = { ...raw };
  if ('createdAt' in copy) copy.createdAt = toIsoString(copy.createdAt);
  if ('updatedAt' in copy) copy.updatedAt = toIsoString(copy.updatedAt);
  return copy as T;
}

function cleanId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '-');
}

function stripUndefined<T extends Record<string, any>>(obj: T): T {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

async function commitBatchOps(
  ops: Array<(batch: ReturnType<typeof writeBatch>) => void>
): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    const slice = ops.slice(i, i + CHUNK_SIZE);
    for (const apply of slice) {
      apply(batch);
    }
    await batch.commit();
  }
}

function isBootstrappedEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === BOOTSTRAPPED_OWNER_EMAIL.toLowerCase());
}

async function getActiveStaffRoster(): Promise<{ emails: string[]; uids: string[] }> {
  const emails = new Set<string>(DEFAULT_STAFF_EMAILS);
  const uids = new Set<string>();
  if (auth.currentUser?.uid) uids.add(auth.currentUser.uid);

  if (isBootstrappedEmail(auth.currentUser?.email)) {
    try {
      const [invitesSnap, usersSnap] = await Promise.all([
        getDocs(collection(db, 'staffInvites')),
        getDocs(collection(db, 'staffUsers')),
      ]);
      invitesSnap.forEach((d) => {
        const data = d.data();
        if (data.active && data.email) emails.add(String(data.email).toLowerCase());
      });
      usersSnap.forEach((d) => {
        const data = d.data();
        if (data.active && data.email) emails.add(String(data.email).toLowerCase());
        if (data.active && data.uid) uids.add(String(data.uid));
      });
    } catch {
      // ignore if non-admin
    }
  } else {
    try {
      const profileSnap = await getDoc(doc(db, 'storeConfig', 'profile'));
      if (profileSnap.exists()) {
        const pData = profileSnap.data();
        (pData.staffEmails || []).forEach((em: string) => emails.add(String(em).toLowerCase()));
      }
    } catch {
      // fallback
    }
  }

  return {
    emails: Array.from(emails).slice(0, 20),
    uids: Array.from(uids).slice(0, 20),
  };
}

async function listCollection<T>(colName: string): Promise<T[]> {
  const current = auth.currentUser;
  if (!current || !current.email) return [];
  const email = current.email.toLowerCase();

  try {
    const q = isBootstrappedEmail(email)
      ? collection(db, colName)
      : query(collection(db, colName), where('staffEmails', 'array-contains', email));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeDoc<T>({ id: d.id, ...d.data() }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colName);
  }
}

async function compressImageToDataUrl(
  file: File,
  maxWidth: number,
  maxBytes = 240000
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxWidth / Math.max(1, img.width));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas tidak tersedia.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let quality = 0.85;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (file.type === 'image/png' && file.size <= maxBytes) {
          const pngUrl = canvas.toDataURL('image/png');
          if (pngUrl.length <= maxBytes * 1.35) {
            resolve(pngUrl);
            return;
          }
        }
        while (dataUrl.length > maxBytes * 1.35 && quality > 0.4) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

async function resolveStaffUserFromFirebaseUser(fbUser: FirebaseUser): Promise<User | null> {
  const email = (fbUser.email || '').toLowerCase();
  if (!email || !fbUser.emailVerified) {
    return null;
  }

  const uid = fbUser.uid;
  const isOwnerEmail = isBootstrappedEmail(email);

  // 1. Check existing staffUsers doc
  const staffRef = doc(db, 'staffUsers', uid);
  let staffSnap;
  try {
    staffSnap = await getDoc(staffRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `staffUsers/${uid}`);
  }

  if (staffSnap.exists()) {
    const data = staffSnap.data();
    if (!data.active) return null;

    if (isOwnerEmail) {
      const adminRef = doc(db, 'admins', uid);
      try {
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            uid,
            email,
            name: fbUser.displayName || data.name || 'Muhamad Rifaldi',
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `admins/${uid}`);
      }
      await seedInitialDatabaseIfNeeded(uid, email, fbUser.displayName || data.name || 'Muhamad Rifaldi');
    }

    return {
      id: uid,
      username: data.username || email.split('@')[0],
      email: data.email || email,
      name: data.name || fbUser.displayName || 'Staf RFD',
      role: data.role === 'admin' ? 'admin' : 'cashier',
      phone: data.phone || '',
      avatar: fbUser.photoURL || '',
      active: Boolean(data.active),
    };
  }

  // 2. Bootstrapped Owner auto-registration
  if (isOwnerEmail) {
    const adminRef = doc(db, 'admins', uid);
    const displayName = fbUser.displayName || 'Muhamad Rifaldi';
    try {
      await setDoc(adminRef, {
        uid,
        email,
        name: displayName,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `admins/${uid}`);
    }

    try {
      await setDoc(staffRef, {
        uid,
        email,
        username: email.split('@')[0],
        name: displayName,
        role: 'admin',
        phone: '089663417979',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `staffUsers/${uid}`);
    }

    await seedInitialDatabaseIfNeeded(uid, email, displayName);
    return {
      id: uid,
      username: email.split('@')[0],
      email,
      name: displayName,
      role: 'admin',
      phone: '089663417979',
      avatar: fbUser.photoURL || '',
      active: true,
    };
  }

  // 3. Invited Staff auto-activation
  const inviteKey = buildEmailKey(email);
  const inviteRef = doc(db, 'staffInvites', inviteKey);
  let inviteSnap;
  try {
    inviteSnap = await getDoc(inviteRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `staffInvites/${inviteKey}`);
  }

  if (inviteSnap.exists()) {
    const inv = inviteSnap.data();
    if (inv.active) {
      const assignedRole: 'admin' | 'cashier' = inv.role === 'admin' ? 'admin' : 'cashier';
      const displayName = inv.name || fbUser.displayName || email.split('@')[0];
      try {
        await setDoc(staffRef, {
          uid,
          email,
          username: email.split('@')[0],
          name: displayName,
          role: assignedRole,
          phone: inv.phone || '',
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `staffUsers/${uid}`);
      }
      return {
        id: uid,
        username: email.split('@')[0],
        email,
        name: displayName,
        role: assignedRole,
        phone: inv.phone || '',
        avatar: fbUser.photoURL || '',
        active: true,
      };
    }
  }

  return null;
}

async function createNotification(payload: {
  title: string;
  message: string;
  type: 'order' | 'payment' | 'production' | 'upload' | 'stock';
  invoiceId?: string;
  trackingCode?: string;
}) {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const roster = await getActiveStaffRoster();
  const id = cleanId('notif');
  const data = stripUndefined({
    id,
    title: payload.title.slice(0, 160),
    message: payload.message.slice(0, 400),
    type: payload.type,
    invoiceId: payload.invoiceId,
    trackingCode: payload.trackingCode,
    read: false,
    authorUid: uid,
    staffEmails: roster.emails,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  try {
    await setDoc(doc(db, 'notifications', id), data);
  } catch (err) {
    console.warn('Notification insert skipped:', err);
  }
}

function buildPublicTrackingPayload(inv: any, staffUids: string[]) {
  const effectiveStage =
    inv.paymentStatus === 'paid' || ((Number(inv.grandTotal) || 0) > 0 && (Number(inv.remainingBalance) || 0) <= 0 && (Number(inv.totalPaid) || 0) > 0)
      ? 'sales_invoice'
      : inv.documentStage === 'invoice'
      ? 'invoice'
      : (Number(inv.totalPaid) || 0) > 0 || inv.paymentStatus === 'dp' || inv.paymentStatus === 'partial'
      ? 'down_payment'
      : inv.documentStage || 'sales_order';

  return stripUndefined({
    invoiceId: inv.id,
    invoiceNumber: inv.invoiceNumber,
    trackingCode: inv.trackingCode,
    documentStage: effectiveStage,
    salesOrderNumber: inv.salesOrderNumber || `SO-${inv.invoiceNumber}`,
    date: inv.date,
    estimatedCompletion: inv.estimatedCompletion || '',
    customerName: inv.customerName,
    productionStatus: inv.productionStatus,
    paymentStatus: inv.paymentStatus,
    grandTotal: Number(inv.grandTotal) || 0,
    totalPaid: Number(inv.totalPaid) || 0,
    remainingBalance: Number(inv.remainingBalance) || 0,
    items: (inv.items || []).slice(0, 100).map((it: any) => ({
      id: it.id,
      name: it.name,
      description: it.description || '',
      dimensions: it.dimensions || '',
      material: it.material || '',
      finishing: it.finishing || '',
      unit: it.unit || 'pcs',
      quantity: Number(it.quantity) || 1,
    })),
    designFiles: (inv.designFiles || []).slice(0, 30),
    statusHistory: (inv.statusHistory || []).slice(0, 50),
    staffUids: staffUids.slice(0, 20),
    updatedAt: serverTimestamp(),
  });
}

function formatInvoiceNumber(formatPattern: string, seqNumber: number): string {
  const now = new Date();
  const yyyy = String(now.getFullYear());
  const yy = yyyy.slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const seq3 = String(seqNumber).padStart(3, '0');
  const seq4 = String(seqNumber).padStart(4, '0');

  let formatted = (formatPattern || '{000}/RFD/UTM/{YYYY}')
    .replace('{YYYY}', yyyy)
    .replace('{YY}', yy)
    .replace('{MM}', mm)
    .replace('{000}', seq3);

  if (formatted.includes('{0000}')) {
    formatted = formatted.replace('{0000}', formatPattern.includes('{000}') ? yyyy : seq4);
  }
  return formatted;
}

export const api = {
  // Auth
  loginWithGoogle: async (): Promise<{ success: boolean; user: User }> => {
    const result = await signInWithPopup(auth, googleProvider);
    const staffUser = await resolveStaffUserFromFirebaseUser(result.user);
    if (!staffUser) {
      const email = result.user.email || 'akun ini';
      await signOut(auth);
      throw new Error(
        `Akun Google (${email}) belum terdaftar sebagai staf toko. Hubungi Owner (${BOOTSTRAPPED_OWNER_EMAIL}) untuk mengundang email Anda di menu Pengaturan -> Pengguna.`
      );
    }
    return { success: true, user: staffUser };
  },

  signInCustomerWithGoogle: async () => {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  },

  logout: async () => {
    await signOut(auth);
  },

  subscribeAuth: (callback: (state: { ready: boolean; user: User | null; firebaseUser: FirebaseUser | null }) => void) => {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        callback({ ready: true, user: null, firebaseUser: null });
        return;
      }
      try {
        const staffUser = await resolveStaffUserFromFirebaseUser(fbUser);
        callback({ ready: true, user: staffUser, firebaseUser: fbUser });
      } catch (err) {
        console.error('Auth resolution error:', err);
        callback({ ready: true, user: null, firebaseUser: fbUser });
      }
    });
  },

  // Profile & Store Images
  getProfile: async (): Promise<StoreProfile> => {
    const fallback: StoreProfile = {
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
      trackingPortalUrl: '',
      enableStockTracking: true,
      currencySymbol: 'Rp',
      cashierAutoPrint: false,
    };

    if (auth.currentUser?.emailVerified) {
      try {
        const snap = await getDoc(doc(db, 'storeConfig', 'profile'));
        if (snap.exists()) {
          return { ...fallback, ...(snap.data() as Partial<StoreProfile>) };
        }
      } catch {
        // Fallback to publicStore branding if caller is not staff
      }
    }

    try {
      const pubSnap = await getDoc(doc(db, 'publicStore', 'branding'));
      if (pubSnap.exists()) {
        const pub = pubSnap.data();
        return {
          ...fallback,
          name: pub.name || fallback.name,
          tagline: pub.tagline ?? fallback.tagline,
          operatingHours: pub.operatingHours ?? fallback.operatingHours,
          instagram: pub.instagram ?? fallback.instagram,
          address: pub.pickupLocation ?? fallback.address,
          whatsapp: pub.whatsapp ?? fallback.whatsapp,
          website: pub.website ?? fallback.website,
          trackingPortalUrl: pub.trackingPortalUrl || fallback.trackingPortalUrl || '',
          logoUrl: pub.logoUrl || '',
          storePhotoUrl: pub.storePhotoUrl || '',
          qrisUrl: pub.qrisUrl || '',
          bankAccounts: pub.bankAccounts || fallback.bankAccounts,
          termsA5: pub.termsA5 || fallback.termsA5,
          footerReceipt: pub.footerReceipt || fallback.footerReceipt,
        };
      }
    } catch {
      // Return defaults if unprovisioned
    }
    return fallback;
  },

  updateProfile: async (profile: Partial<StoreProfile>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');

    const roster = await getActiveStaffRoster();
    const current = await api.getProfile();
    const merged: StoreProfile = { ...current, ...profile };

    const privatePayload = stripUndefined({
      name: merged.name,
      tagline: merged.tagline || '',
      ownerName: merged.ownerName || '',
      operatingHours: merged.operatingHours || '',
      instagram: merged.instagram || '',
      address: merged.address || '',
      phone: merged.phone || '',
      whatsapp: merged.whatsapp || '',
      email: merged.email || '',
      website: merged.website || '',
      logoUrl: merged.logoUrl || '',
      storePhotoUrl: merged.storePhotoUrl || '',
      qrisUrl: merged.qrisUrl || '',
      bankAccounts: (merged.bankAccounts || []).slice(0, 10),
      invoicePrefix: merged.invoicePrefix || 'RFD',
      invoiceNumberFormat: merged.invoiceNumberFormat || '{000}/RFD/UTM/{0000}',
      defaultTaxRate: Number(merged.defaultTaxRate) || 0,
      taxEnabled: Boolean(merged.taxEnabled),
      termsA5: merged.termsA5 || '',
      footerReceipt: merged.footerReceipt || '',
      thermalWidth: Number(merged.thermalWidth) === 80 ? 80 : 58,
      a5Orientation: merged.a5Orientation === 'landscape' ? 'landscape' : 'portrait',
      trackingPortalUrl: String(merged.trackingPortalUrl || '').trim().slice(0, 200),
      enableStockTracking: Boolean(merged.enableStockTracking),
      currencySymbol: merged.currencySymbol || 'Rp',
      cashierAutoPrint: Boolean(merged.cashierAutoPrint),
      staffEmails: roster.emails,
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });

    const publicPayload = stripUndefined({
      name: merged.name,
      tagline: merged.tagline || '',
      operatingHours: merged.operatingHours || '',
      instagram: merged.instagram || '',
      pickupLocation: merged.address || '',
      whatsapp: merged.whatsapp || '',
      website: merged.website || '',
      trackingPortalUrl: String(merged.trackingPortalUrl || '').trim().slice(0, 200),
      logoUrl: merged.logoUrl || '',
      storePhotoUrl: merged.storePhotoUrl || '',
      qrisUrl: merged.qrisUrl || '',
      bankAccounts: (merged.bankAccounts || []).slice(0, 10),
      termsA5: merged.termsA5 || '',
      footerReceipt: merged.footerReceipt || '',
      updatedAt: serverTimestamp(),
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'storeConfig', 'profile'), privatePayload, { merge: true });
      batch.set(doc(db, 'publicStore', 'branding'), publicPayload, { merge: true });
      await batch.commit();
      return { success: true, profile: merged };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'storeConfig/profile');
    }
  },

  uploadStoreImage: async (field: 'logoUrl' | 'storePhotoUrl' | 'qrisUrl', file: File) => {
    const maxWidth = field === 'storePhotoUrl' ? 1024 : 512;
    const maxBytes = field === 'storePhotoUrl' ? 300000 : 200000;
    const dataUrl = await compressImageToDataUrl(file, maxWidth, maxBytes);
    const res = await api.updateProfile({ [field]: dataUrl });
    return { success: true, url: dataUrl, profile: res.profile };
  },

  deleteStoreImage: async (field: 'logoUrl' | 'storePhotoUrl' | 'qrisUrl') => {
    return api.updateProfile({ [field]: '' });
  },

  // Dashboard
  getDashboardStats: async (params: Record<string, string> = {}) => {
    const [allInvoices, expenses, incomes, accounts] = await Promise.all([
      listCollection<Invoice>('invoices'),
      listCollection<Expense>('expenses'),
      listCollection<Income>('incomes'),
      listCollection<Account>('accounts'),
    ]);

    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const weekAgoDate = new Date(now);
    weekAgoDate.setDate(now.getDate() - 6);
    const weekStartStr = weekAgoDate.toISOString().split('T')[0];

    const dateFrom = params.dateFrom || '';
    const dateTo = params.dateTo || '';

    const validInvoices = allInvoices.filter((inv) => !inv.isCanceled);
    const periodInvoices = validInvoices.filter((inv) => {
      if (dateFrom && inv.date < dateFrom) return false;
      if (dateTo && inv.date > dateTo) return false;
      return true;
    });

    const todaySales = validInvoices
      .filter((inv) => inv.date === today)
      .reduce((sum, inv) => sum + (inv.grandTotal || 0), 0);

    const weekSales = validInvoices
      .filter((inv) => inv.date >= weekStartStr && inv.date <= today)
      .reduce((sum, inv) => sum + (inv.grandTotal || 0), 0);

    const monthSales = (dateFrom || dateTo
      ? periodInvoices
      : validInvoices.filter((inv) => inv.date.startsWith(currentMonth))
    ).reduce((sum, inv) => sum + (inv.grandTotal || 0), 0);

    let todayCashIn = 0;
    let weekCashIn = 0;
    let monthCashIn = 0;
    let totalReceivables = 0;
    let activeDpAmount = 0;

    validInvoices.forEach((inv) => {
      (inv.payments || []).forEach((p) => {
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
        totalReceivables += inv.remainingBalance || 0;
      }
      if (inv.paymentStatus === 'dp') {
        activeDpAmount += inv.totalPaid || 0;
      }
    });

    incomes.forEach((inc) => {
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

    const monthExpenses = expenses
      .filter((e) => {
        const eDate = e.date || '';
        if (dateFrom || dateTo) {
          return (!dateFrom || eDate >= dateFrom) && (!dateTo || eDate <= dateTo);
        }
        return eDate.startsWith(currentMonth);
      })
      .reduce((sum, e) => sum + e.amount, 0);

    const grossProfit = monthCashIn - monthExpenses;

    const todayInvoiceCount = validInvoices.filter((inv) => inv.date === today).length;
    const pendingProductionCount = validInvoices.filter((inv) =>
      ['wait_confirm', 'wait_dp', 'queued', 'in_progress', 'finishing'].includes(inv.productionStatus)
    ).length;
    const readyPickupCount = validInvoices.filter((inv) => inv.productionStatus === 'ready_pickup').length;
    const completedCount = validInvoices.filter((inv) => inv.productionStatus === 'completed').length;
    const canceledCount = allInvoices.filter(
      (inv) => inv.isCanceled || inv.productionStatus === 'canceled'
    ).length;

    const recentInvoices = [...periodInvoices]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 7);

    const unfinishedInvoices = validInvoices
      .filter(
        (inv) =>
          inv.remainingBalance > 0 ||
          !['completed', 'canceled'].includes(inv.productionStatus)
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 6);

    const productSalesMap: Record<string, { name: string; qty: number; revenue: number }> = {};
    periodInvoices.forEach((inv) => {
      (inv.items || []).forEach((item) => {
        const key = item.name.trim();
        if (!productSalesMap[key]) {
          productSalesMap[key] = { name: key, qty: 0, revenue: 0 };
        }
        productSalesMap[key].qty += Number(item.quantity) || 1;
        productSalesMap[key].revenue += Number(item.subtotal) || 0;
      });
    });
    const topProducts = Object.values(productSalesMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    const chartData = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayStr = d.toISOString().split('T')[0];
      const dayName = d.toLocaleDateString('id-ID', { weekday: 'short' });

      let sales = 0;
      let cashIn = 0;
      let expense = 0;

      validInvoices
        .filter((inv) => inv.date === dayStr)
        .forEach((inv) => {
          sales += inv.grandTotal || 0;
        });

      validInvoices.forEach((inv) => {
        (inv.payments || []).forEach((p) => {
          if (p.status !== 'canceled' && p.date && p.date.startsWith(dayStr)) {
            cashIn += p.amount;
          }
        });
      });

      incomes
        .filter((inc) => inc.date === dayStr)
        .forEach((inc) => {
          cashIn += inc.amount;
        });

      expenses
        .filter((exp) => exp.date === dayStr)
        .forEach((exp) => {
          expense += exp.amount;
        });

      chartData.push({
        date: dayStr,
        day: dayName,
        sales,
        cashIn,
        expense,
      });
    }

    return {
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
      accounts,
      recentInvoices,
      unfinishedInvoices,
      topProducts,
      chartData,
    };
  },

  // Invoices
  getInvoices: async (params: Record<string, string> = {}): Promise<Invoice[]> => {
    let list = await listCollection<Invoice>('invoices');
    if (params.search) {
      const s = params.search.toLowerCase();
      list = list.filter(
        (inv) =>
          inv.invoiceNumber.toLowerCase().includes(s) ||
          inv.trackingCode.toLowerCase().includes(s) ||
          inv.customerName.toLowerCase().includes(s) ||
          (inv.customerPhone || '').toLowerCase().includes(s)
      );
    }
    if (params.paymentStatus) {
      list = list.filter((inv) => inv.paymentStatus === params.paymentStatus);
    }
    if (params.productionStatus) {
      list = list.filter((inv) => inv.productionStatus === params.productionStatus);
    }
    if (params.customerId) {
      list = list.filter((inv) => inv.customerId === params.customerId);
    }
    if (params.dateFrom) {
      list = list.filter((inv) => inv.date >= params.dateFrom);
    }
    if (params.dateTo) {
      list = list.filter((inv) => inv.date <= params.dateTo);
    }
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return list;
  },

  getInvoice: async (id: string): Promise<Invoice> => {
    try {
      const snap = await getDoc(doc(db, 'invoices', id));
      if (!snap.exists()) {
        throw new Error('Invoice tidak ditemukan.');
      }
      const inv = normalizeDoc<Invoice>({ id: snap.id, ...snap.data() });
      // Merge any customer submissions on publicTracking/{trackingCode}/submissions
      try {
        const subSnap = await getDocs(
          collection(db, 'publicTracking', inv.trackingCode, 'submissions')
        );
        if (!subSnap.empty) {
          const existingIds = new Set((inv.designFiles || []).map((f) => f.id));
          const extra = subSnap.docs
            .map((d) => {
              const s = d.data();
              return {
                id: s.id,
                originalName: s.originalName,
                filename: s.originalName,
                url: s.url,
                blobId: s.blobId,
                size: s.size,
                mimeType: s.mimeType,
                uploadedAt: toIsoString(s.createdAt),
                uploadedBy: 'customer' as const,
                uploaderName: s.uploaderName,
                notes: s.notes || '',
                status: s.status || 'uploaded',
                reviewNote: s.reviewNote || '',
              };
            })
            .filter((f) => !existingIds.has(f.id));
          if (extra.length > 0) {
            inv.designFiles = [...(inv.designFiles || []), ...extra];
          }
        }
      } catch {
        // submissions optional
      }
      return inv;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `invoices/${id}`);
    }
  },

  createInvoice: async (body: any) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    if (!body.customerName || !body.customerPhone) {
      throw new Error('Nama pelanggan dan nomor WhatsApp wajib diisi.');
    }
    if (!body.items || body.items.length === 0) {
      throw new Error('Invoice harus memiliki minimal 1 item cetakan.');
    }

    const nowIso = new Date().toISOString();
    const today = nowIso.split('T')[0];
    const [profile, existingInvoices, accounts, customers, roster] = await Promise.all([
      api.getProfile(),
      listCollection<Invoice>('invoices'),
      listCollection<Account>('accounts'),
      listCollection<Customer>('customers'),
      getActiveStaffRoster(),
    ]);

    const nextSeq = existingInvoices.length + 1;
    const invoiceNumber =
      body.invoiceNumber || formatInvoiceNumber(profile.invoiceNumberFormat, nextSeq);
    const trackingCode = `${profile.invoicePrefix || 'RFD'}-${Math.floor(1000 + Math.random() * 9000)}`;
    const id = cleanId('inv');

    let subtotal = 0;
    const items = body.items.slice(0, 100).map((it: any, idx: number) => {
      const qty = Math.max(1, Number(it.quantity) || 1);
      const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
      const discAmount =
        it.discountType === 'percent'
          ? (unitPrice * qty * Math.min(100, Math.max(0, Number(it.discountValue) || 0))) / 100
          : Math.max(0, Number(it.discountValue) || 0);
      const lineTotal = Math.max(0, qty * unitPrice - discAmount);
      subtotal += lineTotal;
      return {
        id: it.id || `item-${Date.now()}-${idx}`,
        name: String(it.name || 'Jasa Cetak').slice(0, 160),
        description: String(it.description || '').slice(0, 300),
        dimensions: String(it.dimensions || '').slice(0, 60),
        material: String(it.material || '').slice(0, 100),
        colorType: String(it.colorType || '').slice(0, 80),
        finishing: String(it.finishing || '').slice(0, 120),
        unit: String(it.unit || 'pcs').slice(0, 40),
        quantity: qty,
        unitPrice,
        discountType: it.discountType === 'percent' ? 'percent' : 'nominal',
        discountValue: Number(it.discountValue) || 0,
        subtotal: lineTotal,
        productionNotes: String(it.productionNotes || '').slice(0, 200),
      };
    });

    const globalDiscountAmount =
      body.globalDiscountType === 'percent'
        ? (subtotal * Math.min(100, Math.max(0, Number(body.globalDiscountValue) || 0))) / 100
        : Math.max(0, Number(body.globalDiscountValue) || 0);

    const designFee = Math.max(0, Number(body.designFee) || 0);
    const finishingFee = Math.max(0, Number(body.finishingFee) || 0);
    const shippingFee = Math.max(0, Number(body.shippingFee) || 0);
    const taxableBase = Math.max(0, subtotal - globalDiscountAmount + designFee + finishingFee);
    const taxRate = Number(body.taxRate) || profile.defaultTaxRate || 11;
    const taxAmount = body.taxEnabled ? Math.round((taxableBase * taxRate) / 100) : 0;
    const rounding = Number(body.rounding) || 0;
    const grandTotal = Math.max(0, taxableBase + shippingFee + taxAmount + rounding);

    const payments: any[] = [];
    let totalPaid = 0;
    let mutatedAccount: { id: string; nextBalance: number } | null = null;

    if (body.initialPaymentAmount && Number(body.initialPaymentAmount) > 0 && accounts.length > 0) {
      const payAmount = Math.min(grandTotal, Number(body.initialPaymentAmount));
      const targetAccount =
        accounts.find((a) => a.id === body.paymentAccountId) || accounts[0];

      payments.push({
        id: cleanId('pay'),
        paymentNumber: `PAY/${new Date().getFullYear()}/${String(nextSeq).padStart(4, '0')}`,
        date: nowIso,
        amount: payAmount,
        method: body.paymentMethod || 'cash',
        accountId: targetAccount.id,
        accountName: targetAccount.name,
        cashierId: body.cashierId || uid,
        cashierName: body.orderTakerName || 'Kasir',
        referenceNo: body.paymentReference || '',
        status: 'verified',
        note: payAmount >= grandTotal ? 'Pembayaran Lunas Saat Pesan' : 'Pembayaran DP Awal',
      });
      totalPaid += payAmount;
      mutatedAccount = {
        id: targetAccount.id,
        nextBalance: (targetAccount.currentBalance || 0) + payAmount,
      };
    }

    const remainingBalance = Math.max(0, grandTotal - totalPaid);
    const paymentStatus =
      totalPaid >= grandTotal && grandTotal > 0 ? 'paid' : totalPaid > 0 ? 'dp' : 'unpaid';
    const initialDocumentStage =
      paymentStatus === 'paid'
        ? 'sales_invoice'
        : body.documentStage === 'invoice'
        ? 'invoice'
        : paymentStatus === 'dp'
        ? 'down_payment'
        : 'sales_order';
    const salesOrderNumber = body.salesOrderNumber || `SO-${invoiceNumber}`;
    const initialProdStatus =
      body.productionStatus || (paymentStatus === 'unpaid' ? 'wait_dp' : 'queued');

    const cleanPhone = String(body.customerPhone).replace(/[^0-9]/g, '');
    const matchedCustomer = customers.find(
      (c) => (c.phone || '').replace(/[^0-9]/g, '') === cleanPhone
    );
    const customerId = body.customerId || matchedCustomer?.id || cleanId('cust');

    const invoiceDoc = stripUndefined({
      id,
      invoiceNumber,
      trackingCode,
      documentStage: initialDocumentStage,
      salesOrderNumber,
      invoiceIssuedAt: initialDocumentStage === 'invoice' || initialDocumentStage === 'sales_invoice' ? nowIso : '',
      salesInvoiceIssuedAt: initialDocumentStage === 'sales_invoice' ? nowIso : '',
      date: body.date || today,
      dueDate: body.dueDate || '',
      estimatedCompletion: body.estimatedCompletion || '',
      customerId,
      customerName: String(body.customerName).slice(0, 160),
      customerPhone: String(body.customerPhone).slice(0, 40),
      customerEmail: String(body.customerEmail || matchedCustomer?.email || '').trim().slice(0, 160),
      customerAddress: String(body.customerAddress || '').slice(0, 300),
      recipientName: String(body.recipientName || '').slice(0, 120),
      orderTakerName: String(body.orderTakerName || 'Kasir').slice(0, 120),
      customerNotes: String(body.customerNotes || '').slice(0, 1000),
      internalNotes: String(body.internalNotes || '').slice(0, 1000),
      deliveryType: body.deliveryType || 'pickup',
      items,
      subtotal,
      globalDiscountType: body.globalDiscountType === 'percent' ? 'percent' : 'nominal',
      globalDiscountValue: Number(body.globalDiscountValue) || 0,
      globalDiscountAmount,
      designFee,
      finishingFee,
      shippingFee,
      taxEnabled: Boolean(body.taxEnabled),
      taxRate,
      taxAmount,
      rounding,
      grandTotal,
      payments,
      totalPaid,
      remainingBalance,
      paymentStatus,
      productionStatus: initialProdStatus,
      priority: body.priority || 'normal',
      designFiles: [],
      statusHistory: [
        {
          status: initialProdStatus,
          timestamp: nowIso,
          userName: body.orderTakerName || 'Kasir',
          note: 'Pesanan dibuat',
        },
      ],
      auditLogs: [
        {
          action: 'CREATE',
          timestamp: nowIso,
          userName: body.orderTakerName || 'Kasir',
          details: `Pembuatan invoice ${invoiceNumber} senilai ${grandTotal}`,
        },
      ],
      isCanceled: false,
      cancelReason: '',
      authorUid: uid,
      staffEmails: roster.emails,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'invoices', id), invoiceDoc);
      batch.set(
        doc(db, 'publicTracking', trackingCode),
        buildPublicTrackingPayload(invoiceDoc, roster.uids)
      );

      const lookupKey = buildInvoiceLookupKey(invoiceNumber);
      if (lookupKey) {
        batch.set(doc(db, 'publicTrackingByInvoice', lookupKey), {
          trackingCode,
          updatedAt: serverTimestamp(),
        });
      }

      if (mutatedAccount) {
        batch.update(doc(db, 'accounts', mutatedAccount.id), {
          currentBalance: mutatedAccount.nextBalance,
          updatedAt: serverTimestamp(),
        });
      }

      if (matchedCustomer) {
        batch.update(doc(db, 'customers', matchedCustomer.id), {
          totalOrders: (matchedCustomer.totalOrders || 0) + 1,
          totalSpent: (matchedCustomer.totalSpent || 0) + grandTotal,
          totalPaid: (matchedCustomer.totalPaid || 0) + totalPaid,
          outstandingBalance: (matchedCustomer.outstandingBalance || 0) + remainingBalance,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'customers', customerId), {
          id: customerId,
          name: String(body.customerName).slice(0, 160),
          phone: String(body.customerPhone).slice(0, 40),
          address: String(body.customerAddress || '').slice(0, 300),
          email: '',
          company: '',
          notes: '',
          totalOrders: 1,
          totalSpent: grandTotal,
          totalPaid,
          outstandingBalance: remainingBalance,
          authorUid: uid,
          staffEmails: roster.emails,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      await createNotification({
        title: `Pesanan Baru ${invoiceNumber}`,
        message: `${body.customerName} memesan senilai Rp ${grandTotal.toLocaleString('id-ID')}.`,
        type: 'order',
        invoiceId: id,
        trackingCode,
      });

      const saved = await api.getInvoice(id);
      return { success: true, invoice: saved };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `invoices/${id}`);
    }
  },

  updateInvoice: async (id: string, body: any) => {
    const existing = await api.getInvoice(id);
    const roster = await getActiveStaffRoster();
    const nowIso = new Date().toISOString();

    let subtotal = 0;
    const items = (body.items || existing.items).slice(0, 100).map((it: any, idx: number) => {
      const qty = Math.max(1, Number(it.quantity) || 1);
      const unitPrice = Math.max(0, Number(it.unitPrice) || 0);
      const discAmount =
        it.discountType === 'percent'
          ? (unitPrice * qty * Math.min(100, Math.max(0, Number(it.discountValue) || 0))) / 100
          : Math.max(0, Number(it.discountValue) || 0);
      const lineTotal = Math.max(0, qty * unitPrice - discAmount);
      subtotal += lineTotal;
      return { ...it, id: it.id || `item-${Date.now()}-${idx}`, quantity: qty, unitPrice, subtotal: lineTotal };
    });

    const globalDiscountAmount =
      body.globalDiscountType === 'percent'
        ? (subtotal * Math.min(100, Math.max(0, Number(body.globalDiscountValue) || 0))) / 100
        : Math.max(0, Number(body.globalDiscountValue) || 0);

    const designFee = Math.max(0, Number(body.designFee) || 0);
    const finishingFee = Math.max(0, Number(body.finishingFee) || 0);
    const shippingFee = Math.max(0, Number(body.shippingFee) || 0);
    const taxableBase = Math.max(0, subtotal - globalDiscountAmount + designFee + finishingFee);
    const taxRate = Number(body.taxRate) || existing.taxRate || 11;
    const taxAmount = body.taxEnabled ? Math.round((taxableBase * taxRate) / 100) : 0;
    const rounding = Number(body.rounding) || 0;
    const grandTotal = Math.max(0, taxableBase + shippingFee + taxAmount + rounding);
    const totalPaid = existing.totalPaid || 0;
    const remainingBalance = Math.max(0, grandTotal - totalPaid);
    const paymentStatus = existing.isCanceled
      ? 'canceled'
      : totalPaid >= grandTotal && grandTotal > 0
      ? 'paid'
      : totalPaid > 0
      ? 'dp'
      : 'unpaid';

    const updatePayload = stripUndefined({
      dueDate: body.dueDate ?? existing.dueDate ?? '',
      estimatedCompletion: body.estimatedCompletion ?? existing.estimatedCompletion ?? '',
      customerId: body.customerId ?? existing.customerId ?? '',
      customerName: String(body.customerName ?? existing.customerName).slice(0, 160),
      customerPhone: String(body.customerPhone ?? existing.customerPhone).slice(0, 40),
      customerEmail: String(body.customerEmail ?? existing.customerEmail ?? '').trim().slice(0, 160),
      customerAddress: String(body.customerAddress ?? existing.customerAddress ?? '').slice(0, 300),
      recipientName: String(body.recipientName ?? existing.recipientName ?? '').slice(0, 120),
      customerNotes: String(body.customerNotes ?? existing.customerNotes ?? '').slice(0, 1000),
      internalNotes: String(body.internalNotes ?? existing.internalNotes ?? '').slice(0, 1000),
      deliveryType: body.deliveryType ?? existing.deliveryType ?? 'pickup',
      items,
      subtotal,
      globalDiscountType: body.globalDiscountType === 'percent' ? 'percent' : 'nominal',
      globalDiscountValue: Number(body.globalDiscountValue) || 0,
      globalDiscountAmount,
      designFee,
      finishingFee,
      shippingFee,
      taxEnabled: Boolean(body.taxEnabled),
      taxRate,
      taxAmount,
      rounding,
      grandTotal,
      remainingBalance,
      paymentStatus,
      documentStage:
        paymentStatus === 'paid'
          ? 'sales_invoice'
          : body.documentStage ?? existing.documentStage ?? (totalPaid > 0 ? 'down_payment' : 'sales_order'),
      priority: body.priority ?? existing.priority ?? 'normal',
      auditLogs: [
        ...(existing.auditLogs || []).slice(-98),
        {
          action: 'EDIT',
          timestamp: nowIso,
          userName: body.operatorName || existing.orderTakerName,
          details: `Invoice diperbarui (Total: Rp ${grandTotal.toLocaleString('id-ID')})`,
        },
      ],
      updatedAt: serverTimestamp(),
    });

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'invoices', id), updatePayload);
      batch.update(
        doc(db, 'publicTracking', existing.trackingCode),
        buildPublicTrackingPayload({ ...existing, ...updatePayload }, roster.uids)
      );
      await batch.commit();
      const updated = await api.getInvoice(id);
      return { success: true, invoice: updated };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `invoices/${id}`);
    }
  },

  duplicateInvoice: async (id: string, operatorName: string) => {
    const src = await api.getInvoice(id);
    return api.createInvoice({
      customerId: src.customerId,
      customerName: src.customerName,
      customerPhone: src.customerPhone,
      customerAddress: src.customerAddress,
      recipientName: src.recipientName,
      orderTakerName: operatorName,
      customerNotes: src.customerNotes,
      internalNotes: src.internalNotes,
      deliveryType: src.deliveryType,
      items: src.items.map((it) => ({ ...it, id: undefined })),
      globalDiscountType: src.globalDiscountType,
      globalDiscountValue: src.globalDiscountValue,
      designFee: src.designFee,
      finishingFee: src.finishingFee,
      shippingFee: src.shippingFee,
      taxEnabled: src.taxEnabled,
      taxRate: src.taxRate,
      rounding: src.rounding,
      priority: src.priority,
    });
  },

  addPayment: async (invoiceId: string, data: any) => {
    const inv = await api.getInvoice(invoiceId);
    const roster = await getActiveStaffRoster();
    const amount = Number(data.amount) || 0;
    if (amount <= 0) throw new Error('Nominal pembayaran harus lebih dari 0.');

    const accounts = await listCollection<Account>('accounts');
    const targetAcc = accounts.find((a) => a.id === data.accountId) || accounts[0];
    if (!targetAcc) throw new Error('Rekening tujuan tidak ditemukan.');

    const nowIso = new Date().toISOString();
    const payEntry = {
      id: cleanId('pay'),
      paymentNumber: `PAY/${new Date().getFullYear()}/${String((inv.payments?.length || 0) + 1).padStart(4, '0')}`,
      date: nowIso,
      amount,
      method: data.method || 'cash',
      accountId: targetAcc.id,
      accountName: targetAcc.name,
      cashierId: data.cashierId || auth.currentUser?.uid || 'staff',
      cashierName: data.cashierName || 'Kasir',
      referenceNo: data.referenceNo || '',
      status: 'verified' as const,
      note: data.note || '',
    };

    const nextPayments = [...(inv.payments || []), payEntry].slice(0, 50);
    const nextTotalPaid = nextPayments.reduce(
      (sum, p) => (p.status !== 'canceled' ? sum + p.amount : sum),
      0
    );
    const nextRemaining = Math.max(0, inv.grandTotal - nextTotalPaid);
    const nextPaymentStatus =
      nextRemaining <= 0 ? 'paid' : nextTotalPaid > 0 ? 'dp' : 'unpaid';
    const nextDocumentStage =
      nextRemaining <= 0
        ? 'sales_invoice'
        : inv.documentStage === 'invoice'
        ? 'invoice'
        : nextTotalPaid > 0
        ? 'down_payment'
        : inv.documentStage || 'sales_order';
    const nextInvoiceIssuedAt =
      nextDocumentStage === 'invoice' || nextDocumentStage === 'sales_invoice'
        ? inv.invoiceIssuedAt || nowIso
        : inv.invoiceIssuedAt || '';
    const nextSalesInvoiceIssuedAt =
      nextDocumentStage === 'sales_invoice' ? inv.salesInvoiceIssuedAt || nowIso : inv.salesInvoiceIssuedAt || '';

    const nextAudit = [
      ...(inv.auditLogs || []).slice(-98),
      {
        action: 'PAYMENT',
        timestamp: nowIso,
        userName: payEntry.cashierName,
        details: `Terima pembayaran ${payEntry.method.toUpperCase()} Rp ${amount.toLocaleString('id-ID')} via ${targetAcc.name}${nextRemaining <= 0 ? ' · LUNAS (Faktur Penjualan diterbitkan)' : ' · Uang Muka (DP)'}`,
      },
    ];

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'invoices', invoiceId), {
        payments: nextPayments,
        totalPaid: nextTotalPaid,
        remainingBalance: nextRemaining,
        paymentStatus: nextPaymentStatus,
        documentStage: nextDocumentStage,
        invoiceIssuedAt: nextInvoiceIssuedAt,
        salesInvoiceIssuedAt: nextSalesInvoiceIssuedAt,
        auditLogs: nextAudit,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'accounts', targetAcc.id), {
        currentBalance: (targetAcc.currentBalance || 0) + amount,
        updatedAt: serverTimestamp(),
      });
      batch.update(
        doc(db, 'publicTracking', inv.trackingCode),
        buildPublicTrackingPayload(
          {
            ...inv,
            totalPaid: nextTotalPaid,
            remainingBalance: nextRemaining,
            paymentStatus: nextPaymentStatus,
            documentStage: nextDocumentStage,
          },
          roster.uids
        )
      );
      await batch.commit();

      await createNotification({
        title: `Pembayaran Diterima (${inv.invoiceNumber})`,
        message: `Nominal Rp ${amount.toLocaleString('id-ID')} (${payEntry.method.toUpperCase()}) masuk ke ${targetAcc.name}.`,
        type: 'payment',
        invoiceId,
        trackingCode: inv.trackingCode,
      });

      const updated = await api.getInvoice(invoiceId);
      return { success: true, invoice: updated, payment: payEntry };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
    }
  },

  transitionDocumentStage: async (
    invoiceId: string,
    targetStage: 'sales_order' | 'down_payment' | 'invoice' | 'sales_invoice',
    operatorName: string
  ) => {
    const inv = await api.getInvoice(invoiceId);
    const roster = await getActiveStaffRoster();
    const nowIso = new Date().toISOString();

    const stageLabels: Record<string, string> = {
      sales_order: 'Sales Order (SO)',
      down_payment: 'Bukti Uang Muka (DP)',
      invoice: 'Invoice Tagihan',
      sales_invoice: 'Faktur Penjualan (Lunas)',
    };

    const nextInvoiceIssuedAt =
      targetStage === 'invoice' || targetStage === 'sales_invoice'
        ? inv.invoiceIssuedAt || nowIso
        : inv.invoiceIssuedAt || '';
    const nextSalesInvoiceIssuedAt =
      targetStage === 'sales_invoice' ? inv.salesInvoiceIssuedAt || nowIso : inv.salesInvoiceIssuedAt || '';

    const nextAudit = [
      ...(inv.auditLogs || []).slice(-98),
      {
        action: 'DOCUMENT_STAGE',
        timestamp: nowIso,
        userName: operatorName,
        details: `Dokumen diubah ke tahap "${stageLabels[targetStage] || targetStage}"`,
      },
    ];

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'invoices', invoiceId), {
        documentStage: targetStage,
        invoiceIssuedAt: nextInvoiceIssuedAt,
        salesInvoiceIssuedAt: nextSalesInvoiceIssuedAt,
        auditLogs: nextAudit,
        updatedAt: serverTimestamp(),
      });
      batch.update(
        doc(db, 'publicTracking', inv.trackingCode),
        buildPublicTrackingPayload(
          {
            ...inv,
            documentStage: targetStage,
          },
          roster.uids
        )
      );
      await batch.commit();

      const updated = await api.getInvoice(invoiceId);
      return { success: true, invoice: updated };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
    }
  },

  updateStatus: async (
    invoiceId: string,
    data: { status: string; operatorName: string; note?: string }
  ) => {
    const inv = await api.getInvoice(invoiceId);
    const roster = await getActiveStaffRoster();
    const nowIso = new Date().toISOString();

    const nextHistory = [
      ...(inv.statusHistory || []).slice(-48),
      {
        status: data.status,
        timestamp: nowIso,
        userName: data.operatorName,
        note: data.note || '',
      },
    ];
    const nextAudit = [
      ...(inv.auditLogs || []).slice(-98),
      {
        action: 'STATUS',
        timestamp: nowIso,
        userName: data.operatorName,
        details: `Ubah status produksi ke "${data.status}"${data.note ? ` (${data.note})` : ''}`,
      },
    ];

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'invoices', invoiceId), {
        productionStatus: data.status,
        statusHistory: nextHistory,
        auditLogs: nextAudit,
        updatedAt: serverTimestamp(),
      });
      batch.update(
        doc(db, 'publicTracking', inv.trackingCode),
        buildPublicTrackingPayload(
          {
            ...inv,
            productionStatus: data.status,
            statusHistory: nextHistory,
          },
          roster.uids
        )
      );
      await batch.commit();

      await createNotification({
        title: `Update Status ${inv.invoiceNumber}`,
        message: `Pesanan ${inv.customerName} diperbarui menjadi "${data.status}".`,
        type: 'production',
        invoiceId,
        trackingCode: inv.trackingCode,
      });

      const updated = await api.getInvoice(invoiceId);
      return { success: true, invoice: updated };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
    }
  },

  cancelInvoice: async (invoiceId: string, data: { reason: string; operatorName: string }) => {
    const inv = await api.getInvoice(invoiceId);
    const roster = await getActiveStaffRoster();
    const nowIso = new Date().toISOString();
    const nextHistory = [
      ...(inv.statusHistory || []).slice(-48),
      {
        status: 'canceled',
        timestamp: nowIso,
        userName: data.operatorName,
        note: `Dibatalkan: ${data.reason}`,
      },
    ];
    const nextAudit = [
      ...(inv.auditLogs || []).slice(-98),
      {
        action: 'CANCEL',
        timestamp: nowIso,
        userName: data.operatorName,
        details: `Dibatalkan: ${data.reason}`,
      },
    ];

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'invoices', invoiceId), {
        isCanceled: true,
        cancelReason: data.reason.slice(0, 400),
        productionStatus: 'canceled',
        paymentStatus: 'canceled',
        statusHistory: nextHistory,
        auditLogs: nextAudit,
        updatedAt: serverTimestamp(),
      });
      batch.update(
        doc(db, 'publicTracking', inv.trackingCode),
        buildPublicTrackingPayload(
          {
            ...inv,
            productionStatus: 'canceled',
            paymentStatus: 'canceled',
            statusHistory: nextHistory,
          },
          roster.uids
        )
      );
      await batch.commit();
      const updated = await api.getInvoice(invoiceId);
      return { success: true, invoice: updated };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
    }
  },

  deleteInvoice: async (
    invoiceId: string,
    options: { adjustBalances?: boolean } = { adjustBalances: true }
  ) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');

    let invSnap;
    try {
      invSnap = await getDoc(doc(db, 'invoices', invoiceId));
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `invoices/${invoiceId}`);
    }
    if (!invSnap.exists()) {
      throw new Error('Invoice tidak ditemukan.');
    }

    const inv = normalizeDoc<Invoice>({ id: invSnap.id, ...invSnap.data() });
    const adjustBalances = options?.adjustBalances !== false;
    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    // Collect design blobs & tracking submissions to clean up
    const blobIds = new Set<string>();
    (inv.designFiles || []).forEach((df) => {
      if (df.blobId) blobIds.add(df.blobId);
      else if (df.url && df.url.startsWith('#blob:')) blobIds.add(df.url.replace('#blob:', ''));
    });

    if (inv.trackingCode) {
      try {
        const subSnap = await getDocs(
          collection(db, 'publicTracking', inv.trackingCode, 'submissions')
        );
        subSnap.docs.forEach((d) => {
          const data = d.data();
          if (data?.blobId) blobIds.add(String(data.blobId));
          ops.push((b) => b.delete(d.ref));
        });
      } catch {
        // submissions optional or inaccessible
      }
    }

    blobIds.forEach((bId) => {
      if (bId) ops.push((b) => b.delete(doc(db, 'designBlobs', bId)));
    });

    // Delete invoice and public tracking lookup documents
    ops.push((b) => b.delete(doc(db, 'invoices', invoiceId)));
    if (inv.trackingCode) {
      ops.push((b) => b.delete(doc(db, 'publicTracking', inv.trackingCode)));
    }
    const lookupKey = buildInvoiceLookupKey(inv.invoiceNumber);
    if (lookupKey) {
      ops.push((b) => b.delete(doc(db, 'publicTrackingByInvoice', lookupKey)));
    }

    // Optionally reverse account balances & customer stats
    if (adjustBalances && !inv.isCanceled) {
      const accountRefunds: Record<string, number> = {};
      (inv.payments || []).forEach((p) => {
        if (p.status !== 'canceled' && p.accountId && p.amount > 0) {
          accountRefunds[p.accountId] = (accountRefunds[p.accountId] || 0) + Number(p.amount);
        }
      });

      for (const [accId, refundAmt] of Object.entries(accountRefunds)) {
        try {
          const accSnap = await getDoc(doc(db, 'accounts', accId));
          if (accSnap.exists()) {
            const cur = Number(accSnap.data()?.currentBalance) || 0;
            ops.push((b) =>
              b.update(doc(db, 'accounts', accId), {
                currentBalance: Math.max(0, cur - refundAmt),
                updatedAt: serverTimestamp(),
              })
            );
          }
        } catch {
          // skip missing/inaccessible account
        }
      }

      if (inv.customerId) {
        const custId = inv.customerId;
        const custRef = doc(db, 'customers', custId);
        try {
          const custSnap = await getDoc(custRef);
          if (custSnap.exists()) {
            const c = custSnap.data();
            ops.push((b) =>
              b.update(custRef, {
                totalOrders: Math.max(0, (Number(c.totalOrders) || 0) - 1),
                totalSpent: Math.max(0, (Number(c.totalSpent) || 0) - (Number(inv.grandTotal) || 0)),
                totalPaid: Math.max(0, (Number(c.totalPaid) || 0) - (Number(inv.totalPaid) || 0)),
                outstandingBalance: Math.max(
                  0,
                  (Number(c.outstandingBalance) || 0) - (Number(inv.remainingBalance) || 0)
                ),
                updatedAt: serverTimestamp(),
              })
            );
          }
        } catch {
          // skip if customer already deleted
        }
      }
    }

    try {
      await commitBatchOps(ops);
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `invoices/${invoiceId}`);
    }
  },

  updateDesignFileStatus: async (
    invoiceId: string,
    fileId: string,
    data: { status: 'uploaded' | 'approved' | 'revision_needed'; reviewNote?: string; operatorName: string }
  ) => {
    const inv = await api.getInvoice(invoiceId);
    const roster = await getActiveStaffRoster();
    const nowIso = new Date().toISOString();
    let updatedFile: any = null;

    const nextFiles = (inv.designFiles || []).map((df) => {
      if (df.id === fileId) {
        updatedFile = { ...df, status: data.status, reviewNote: data.reviewNote || '' };
        return updatedFile;
      }
      return df;
    });

    const nextAudit = [
      ...(inv.auditLogs || []).slice(-98),
      {
        action: 'DESIGN_REVIEW',
        timestamp: nowIso,
        userName: data.operatorName,
        details: `Review file desain (${data.status}): ${data.reviewNote || '-'}`,
      },
    ];

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'invoices', invoiceId), {
        designFiles: nextFiles,
        auditLogs: nextAudit,
        updatedAt: serverTimestamp(),
      });
      batch.update(
        doc(db, 'publicTracking', inv.trackingCode),
        buildPublicTrackingPayload({ ...inv, designFiles: nextFiles }, roster.uids)
      );
      // Also update submission doc if it came from customer portal
      try {
        const subRef = doc(db, 'publicTracking', inv.trackingCode, 'submissions', fileId);
        const subSnap = await getDoc(subRef);
        if (subSnap.exists()) {
          batch.update(subRef, {
            status: data.status,
            reviewNote: (data.reviewNote || '').slice(0, 400),
          });
        }
      } catch {
        // optional
      }
      await batch.commit();
      const updated = await api.getInvoice(invoiceId);
      return { success: true, file: updatedFile, invoice: updated };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
    }
  },

  // Tracking & Public Customer Portal
  getTracking: async (code: string) => {
    const rawCode = code.trim();
    if (!rawCode) throw new Error('Masukkan Nomor Invoice atau Kode Lacak.');

    let trackingCode = rawCode.toUpperCase();
    let pubSnap = await getDoc(doc(db, 'publicTracking', trackingCode));

    if (!pubSnap.exists()) {
      const lookupKey = buildInvoiceLookupKey(rawCode);
      if (lookupKey) {
        const lookupSnap = await getDoc(doc(db, 'publicTrackingByInvoice', lookupKey));
        if (lookupSnap.exists()) {
          trackingCode = lookupSnap.data().trackingCode;
          pubSnap = await getDoc(doc(db, 'publicTracking', trackingCode));
        }
      }
    }

    if (!pubSnap.exists()) {
      throw new Error('Pesanan dengan kode tersebut tidak ditemukan.');
    }

    const order = normalizeDoc<any>(pubSnap.data());
    const shopProfile = await api.getProfile();

    // Merge authenticated user's own submissions if signed in
    if (auth.currentUser?.uid) {
      try {
        const subQuery = query(
          collection(db, 'publicTracking', trackingCode, 'submissions'),
          where('authorUid', '==', auth.currentUser.uid)
        );
        const subSnap = await getDocs(subQuery);
        if (!subSnap.empty) {
          const existingIds = new Set((order.designFiles || []).map((f: any) => f.id));
          const extra = subSnap.docs
            .map((d) => {
              const s = d.data();
              return {
                id: s.id,
                originalName: s.originalName,
                url: s.url,
                blobId: s.blobId,
                size: s.size,
                mimeType: s.mimeType,
                uploadedAt: toIsoString(s.createdAt),
                uploadedBy: 'customer',
                uploaderName: s.uploaderName,
                notes: s.notes || '',
                status: s.status || 'uploaded',
                reviewNote: s.reviewNote || '',
              };
            })
            .filter((f: any) => !existingIds.has(f.id));
          order.designFiles = [...(order.designFiles || []), ...extra];
        }
      } catch {
        // skip if not signed in
      }
    }

    return {
      ...order,
      shopProfile,
    };
  },

  uploadDesignFile: async (
    code: string,
    file: File,
    notes: string,
    uploaderName: string,
    isStaff = false
  ) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !auth.currentUser?.emailVerified) {
      throw new Error('Silakan masuk dengan akun Google terlebih dahulu sebelum mengunggah file desain.');
    }

    const trackingCode = code.trim().toUpperCase();
    const fileId = cleanId('file');
    let fileUrl = '';
    let blobId: string | undefined;

    // 1. Try Firebase Storage first
    try {
      const storageRef = ref(storage, `designs/${trackingCode}/${fileId}-${file.name}`);
      await uploadBytes(storageRef, file);
      fileUrl = await getDownloadURL(storageRef);
    } catch {
      // 2. Fallback: compress image or store small file (<620KB) in Firestore designBlobs
      let dataUrl = '';
      if (file.type.startsWith('image/')) {
        dataUrl = await compressImageToDataUrl(file, 1400, 580000);
      } else if (file.size <= 620000) {
        dataUrl = await readFileAsDataUrl(file);
      } else {
        throw new Error(
          'Ukuran file melebihi 600 KB dan Firebase Storage belum aktif. Silakan aktifkan Firebase Storage di Firebase Console atau kompres file di bawah 600 KB.'
        );
      }

      if (dataUrl.length > 880000) {
        throw new Error('Ukuran file setelah encoding melebihi batas dokumen Firestore.');
      }

      blobId = cleanId('blob');
      try {
        await setDoc(doc(db, 'designBlobs', blobId), {
          id: blobId,
          trackingCode,
          originalName: file.name.slice(0, 200),
          mimeType: (file.type || 'application/octet-stream').slice(0, 120),
          dataUrl,
          authorUid: uid,
          createdAt: serverTimestamp(),
        });
        fileUrl = `#blob:${blobId}`;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `designBlobs/${blobId}`);
      }
    }

    const nowIso = new Date().toISOString();
    const designEntry = stripUndefined({
      id: fileId,
      originalName: file.name.slice(0, 200),
      filename: file.name.slice(0, 200),
      url: fileUrl.slice(0, 1000),
      blobId,
      size: file.size,
      mimeType: (file.type || 'application/octet-stream').slice(0, 120),
      uploadedAt: nowIso,
      uploadedBy: isStaff ? ('staff' as const) : ('customer' as const),
      uploaderName: (uploaderName || 'Pelanggan').slice(0, 120),
      notes: (notes || '').slice(0, 500),
      status: 'uploaded' as const,
      reviewNote: '',
    });

    if (isStaff) {
      const pubSnap = await getDoc(doc(db, 'publicTracking', trackingCode));
      if (!pubSnap.exists()) throw new Error('Kode lacak pesanan tidak ditemukan.');
      const invoiceId = pubSnap.data().invoiceId;
      const inv = await api.getInvoice(invoiceId);
      const roster = await getActiveStaffRoster();
      const nextFiles = [...(inv.designFiles || []), designEntry].slice(0, 30);
      const nextAudit = [
        ...(inv.auditLogs || []).slice(-98),
        {
          action: 'UPLOAD',
          timestamp: nowIso,
          userName: uploaderName || 'Staf',
          details: `Lampiran desain "${file.name}" ditambahkan.`,
        },
      ];

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'invoices', invoiceId), {
          designFiles: nextFiles,
          auditLogs: nextAudit,
          updatedAt: serverTimestamp(),
        });
        batch.update(
          doc(db, 'publicTracking', trackingCode),
          buildPublicTrackingPayload({ ...inv, designFiles: nextFiles }, roster.uids)
        );
        await batch.commit();
        return { success: true, file: designEntry };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `invoices/${invoiceId}`);
      }
    } else {
      // Customer Portal Submission
      const pubSnap = await getDoc(doc(db, 'publicTracking', trackingCode));
      if (!pubSnap.exists()) throw new Error('Kode lacak pesanan tidak ditemukan.');
      const staffUids = pubSnap.data().staffUids || [];

      const subPayload = stripUndefined({
        id: fileId,
        trackingCode,
        originalName: file.name.slice(0, 200),
        url: fileUrl.slice(0, 1000),
        blobId,
        size: file.size,
        mimeType: (file.type || 'application/octet-stream').slice(0, 120),
        uploaderName: (uploaderName || 'Pelanggan').slice(0, 120),
        notes: (notes || '').slice(0, 500),
        status: 'uploaded',
        staffUids,
        authorUid: uid,
        createdAt: serverTimestamp(),
      });

      try {
        await setDoc(
          doc(db, 'publicTracking', trackingCode, 'submissions', fileId),
          subPayload
        );
        return { success: true, file: designEntry };
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.CREATE,
          `publicTracking/${trackingCode}/submissions/${fileId}`
        );
      }
    }
  },

  downloadDesignBlob: async (blobId: string, fallbackName: string) => {
    try {
      const snap = await getDoc(doc(db, 'designBlobs', blobId));
      if (!snap.exists()) throw new Error('File tidak ditemukan.');
      const { dataUrl, originalName } = snap.data();
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = originalName || fallbackName || 'design-file';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `designBlobs/${blobId}`);
    }
  },

  // Customers
  getCustomers: () => listCollection<Customer>('customers'),
  createCustomer: async (data: Partial<Customer>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    const roster = await getActiveStaffRoster();
    const id = cleanId('cust');
    const payload = stripUndefined({
      id,
      name: String(data.name || '').slice(0, 160),
      phone: String(data.phone || '').slice(0, 40),
      email: String(data.email || '').slice(0, 160),
      address: String(data.address || '').slice(0, 300),
      company: String(data.company || '').slice(0, 160),
      notes: String(data.notes || '').slice(0, 500),
      totalOrders: 0,
      totalSpent: 0,
      totalPaid: 0,
      outstandingBalance: 0,
      authorUid: uid,
      staffEmails: roster.emails,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await setDoc(doc(db, 'customers', id), payload);
      return normalizeDoc<Customer>({ ...payload, createdAt: new Date().toISOString() });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `customers/${id}`);
    }
  },
  updateCustomer: async (id: string, data: Partial<Customer>) => {
    const payload = stripUndefined({
      name: data.name !== undefined ? String(data.name).slice(0, 160) : undefined,
      phone: data.phone !== undefined ? String(data.phone).slice(0, 40) : undefined,
      email: data.email !== undefined ? String(data.email).slice(0, 160) : undefined,
      address: data.address !== undefined ? String(data.address).slice(0, 300) : undefined,
      company: data.company !== undefined ? String(data.company).slice(0, 160) : undefined,
      notes: data.notes !== undefined ? String(data.notes).slice(0, 500) : undefined,
      updatedAt: serverTimestamp(),
    });
    try {
      await updateDoc(doc(db, 'customers', id), payload);
      const snap = await getDoc(doc(db, 'customers', id));
      return normalizeDoc<Customer>(snap.data());
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `customers/${id}`);
    }
  },
  deleteCustomer: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'customers', id));
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `customers/${id}`);
    }
  },

  // Catalog
  getCatalog: () => listCollection<CatalogItem>('catalog'),
  createCatalogItem: async (data: Partial<CatalogItem>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    const roster = await getActiveStaffRoster();
    const id = cleanId('cat');
    const payload = stripUndefined({
      id,
      code: String(data.code || `PRD-${Date.now().toString().slice(-4)}`).slice(0, 60),
      name: String(data.name || '').slice(0, 160),
      category: String(data.category || 'Umum').slice(0, 80),
      unit: String(data.unit || 'pcs').slice(0, 40),
      defaultPrice: Math.max(0, Number(data.defaultPrice) || 0),
      costPrice: Math.max(0, Number(data.costPrice) || 0),
      defaultDescription: String(data.defaultDescription || '').slice(0, 400),
      isFavorite: Boolean(data.isFavorite),
      active: data.active !== false,
      authorUid: uid,
      staffEmails: roster.emails,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await setDoc(doc(db, 'catalog', id), payload);
      return normalizeDoc<CatalogItem>({ ...payload, createdAt: new Date().toISOString() });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `catalog/${id}`);
    }
  },
  updateCatalogItem: async (id: string, data: Partial<CatalogItem>) => {
    const payload = stripUndefined({
      code: data.code !== undefined ? String(data.code).slice(0, 60) : undefined,
      name: data.name !== undefined ? String(data.name).slice(0, 160) : undefined,
      category: data.category !== undefined ? String(data.category).slice(0, 80) : undefined,
      unit: data.unit !== undefined ? String(data.unit).slice(0, 40) : undefined,
      defaultPrice: data.defaultPrice !== undefined ? Math.max(0, Number(data.defaultPrice)) : undefined,
      costPrice: data.costPrice !== undefined ? Math.max(0, Number(data.costPrice)) : undefined,
      defaultDescription:
        data.defaultDescription !== undefined ? String(data.defaultDescription).slice(0, 400) : undefined,
      isFavorite: data.isFavorite,
      active: data.active,
      updatedAt: serverTimestamp(),
    });
    try {
      await updateDoc(doc(db, 'catalog', id), payload);
      const snap = await getDoc(doc(db, 'catalog', id));
      return normalizeDoc<CatalogItem>(snap.data());
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `catalog/${id}`);
    }
  },
  deleteCatalogItem: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'catalog', id));
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `catalog/${id}`);
    }
  },

  // Expenses, Incomes & Transfers
  getExpenses: () => listCollection<Expense>('expenses'),
  createExpense: async (data: Partial<Expense>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    const accounts = await listCollection<Account>('accounts');
    const targetAcc = accounts.find((a) => a.id === data.accountId) || accounts[0];
    if (!targetAcc) throw new Error('Rekening kas/bank tidak ditemukan.');

    const roster = await getActiveStaffRoster();
    const id = cleanId('exp');
    const amount = Math.max(1, Number(data.amount) || 0);
    const payload = stripUndefined({
      id,
      code: String(data.code || `EXP-${Date.now().toString().slice(-5)}`).slice(0, 60),
      date: String(data.date || new Date().toISOString().split('T')[0]).slice(0, 40),
      category: String(data.category || 'Operasional').slice(0, 80),
      amount,
      paymentMethod: data.paymentMethod || 'cash',
      accountId: targetAcc.id,
      accountName: targetAcc.name,
      recipient: String(data.recipient || '').slice(0, 160),
      description: String(data.description || '').slice(0, 400),
      cashierId: uid,
      cashierName: String(data.cashierName || auth.currentUser?.displayName || 'Kasir').slice(0, 120),
      referenceNo: String(data.referenceNo || '').slice(0, 100),
      authorUid: uid,
      staffEmails: roster.emails,
      createdAt: serverTimestamp(),
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'expenses', id), payload);
      batch.update(doc(db, 'accounts', targetAcc.id), {
        currentBalance: (targetAcc.currentBalance || 0) - amount,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return normalizeDoc<Expense>({ ...payload, createdAt: new Date().toISOString() });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `expenses/${id}`);
    }
  },
  deleteExpense: async (id: string) => {
    try {
      const expSnap = await getDoc(doc(db, 'expenses', id));
      if (!expSnap.exists()) return { success: true };
      const exp = expSnap.data();
      const batch = writeBatch(db);
      batch.delete(doc(db, 'expenses', id));
      if (exp.accountId) {
        const accSnap = await getDoc(doc(db, 'accounts', exp.accountId));
        if (accSnap.exists()) {
          const cur = Number(accSnap.data()?.currentBalance) || 0;
          batch.update(doc(db, 'accounts', exp.accountId), {
            currentBalance: cur + (Number(exp.amount) || 0),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `expenses/${id}`);
    }
  },

  getIncomes: () => listCollection<Income>('incomes'),
  createIncome: async (data: Partial<Income>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    const accounts = await listCollection<Account>('accounts');
    const targetAcc = accounts.find((a) => a.id === data.accountId) || accounts[0];
    if (!targetAcc) throw new Error('Rekening kas/bank tidak ditemukan.');

    const roster = await getActiveStaffRoster();
    const id = cleanId('inc');
    const amount = Math.max(1, Number(data.amount) || 0);
    const payload = stripUndefined({
      id,
      code: String(data.code || `INC-${Date.now().toString().slice(-5)}`).slice(0, 60),
      date: String(data.date || new Date().toISOString().split('T')[0]).slice(0, 40),
      category: String(data.category || 'Pemasukan Lain').slice(0, 80),
      amount,
      paymentMethod: data.paymentMethod || 'cash',
      accountId: targetAcc.id,
      accountName: targetAcc.name,
      payerName: String(data.payerName || '').slice(0, 160),
      description: String(data.description || '').slice(0, 400),
      cashierId: uid,
      cashierName: String(data.cashierName || auth.currentUser?.displayName || 'Kasir').slice(0, 120),
      referenceNo: String(data.referenceNo || '').slice(0, 100),
      authorUid: uid,
      staffEmails: roster.emails,
      createdAt: serverTimestamp(),
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'incomes', id), payload);
      batch.update(doc(db, 'accounts', targetAcc.id), {
        currentBalance: (targetAcc.currentBalance || 0) + amount,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return normalizeDoc<Income>({ ...payload, createdAt: new Date().toISOString() });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `incomes/${id}`);
    }
  },
  deleteIncome: async (id: string) => {
    try {
      const incSnap = await getDoc(doc(db, 'incomes', id));
      if (!incSnap.exists()) return { success: true };
      const inc = incSnap.data();
      const batch = writeBatch(db);
      batch.delete(doc(db, 'incomes', id));
      if (inc.accountId) {
        const accSnap = await getDoc(doc(db, 'accounts', inc.accountId));
        if (accSnap.exists()) {
          const cur = Number(accSnap.data()?.currentBalance) || 0;
          batch.update(doc(db, 'accounts', inc.accountId), {
            currentBalance: Math.max(0, cur - (Number(inc.amount) || 0)),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `incomes/${id}`);
    }
  },

  getTransfers: () => listCollection<AccountTransfer>('transfers'),

  // Accounts
  getAccounts: () => listCollection<Account>('accounts'),
  createAccount: async (data: Partial<Account>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    const roster = await getActiveStaffRoster();
    const id = cleanId('acc');
    const bal = Number(data.initialBalance) || 0;
    const payload = stripUndefined({
      id,
      code: String(data.code || `11${Date.now().toString().slice(-2)}`).slice(0, 40),
      name: String(data.name || '').slice(0, 120),
      type: data.type || 'bank',
      accountNumber: String(data.accountNumber || '').slice(0, 60),
      bankName: String(data.bankName || '').slice(0, 60),
      initialBalance: bal,
      currentBalance: bal,
      isDefault: Boolean(data.isDefault),
      active: true,
      authorUid: uid,
      staffEmails: roster.emails,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await setDoc(doc(db, 'accounts', id), payload);
      return normalizeDoc<Account>({ ...payload, createdAt: new Date().toISOString() });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `accounts/${id}`);
    }
  },

  updateAccount: async (id: string, data: Partial<Account>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    try {
      const snap = await getDoc(doc(db, 'accounts', id));
      if (!snap.exists()) throw new Error('Rekening tidak ditemukan.');

      const payload = stripUndefined({
        name: data.name !== undefined ? String(data.name).slice(0, 120) : undefined,
        type: data.type,
        accountNumber:
          data.accountNumber !== undefined ? String(data.accountNumber).slice(0, 60) : undefined,
        bankName: data.bankName !== undefined ? String(data.bankName).slice(0, 60) : undefined,
        initialBalance:
          data.initialBalance !== undefined ? Number(data.initialBalance) || 0 : undefined,
        currentBalance:
          data.currentBalance !== undefined ? Number(data.currentBalance) || 0 : undefined,
        isDefault: data.isDefault !== undefined ? Boolean(data.isDefault) : undefined,
        active: data.active !== undefined ? Boolean(data.active) : undefined,
        updatedAt: serverTimestamp(),
      });

      const batch = writeBatch(db);
      if (data.isDefault === true) {
        const allAccs = await listCollection<Account>('accounts');
        allAccs.forEach((acc) => {
          if (acc.id !== id && acc.isDefault) {
            batch.update(doc(db, 'accounts', acc.id), {
              isDefault: false,
              updatedAt: serverTimestamp(),
            });
          }
        });
      }
      batch.update(doc(db, 'accounts', id), payload);
      await batch.commit();

      const updatedSnap = await getDoc(doc(db, 'accounts', id));
      return normalizeDoc<Account>(updatedSnap.data());
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `accounts/${id}`);
    }
  },

  deleteAccount: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'accounts', id));
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `accounts/${id}`);
    }
  },

  transferBalance: async (data: {
    fromAccountId: string;
    toAccountId: string;
    amount: number;
    note: string;
    cashierName: string;
  }) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    if (data.fromAccountId === data.toAccountId) {
      throw new Error('Rekening asal dan tujuan tidak boleh sama.');
    }
    const accounts = await listCollection<Account>('accounts');
    const fromAcc = accounts.find((a) => a.id === data.fromAccountId);
    const toAcc = accounts.find((a) => a.id === data.toAccountId);
    if (!fromAcc || !toAcc) throw new Error('Rekening tidak ditemukan.');

    const amount = Math.max(1, Number(data.amount) || 0);
    const roster = await getActiveStaffRoster();
    const id = cleanId('trf');
    const trfPayload = stripUndefined({
      id,
      date: new Date().toISOString(),
      fromAccountId: fromAcc.id,
      fromAccountName: fromAcc.name,
      toAccountId: toAcc.id,
      toAccountName: toAcc.name,
      amount,
      note: String(data.note || '').slice(0, 300),
      cashierName: String(data.cashierName || 'Kasir').slice(0, 120),
      authorUid: uid,
      staffEmails: roster.emails,
      createdAt: serverTimestamp(),
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'transfers', id), trfPayload);
      batch.update(doc(db, 'accounts', fromAcc.id), {
        currentBalance: (fromAcc.currentBalance || 0) - amount,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'accounts', toAcc.id), {
        currentBalance: (toAcc.currentBalance || 0) + amount,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      const updatedAccounts = await listCollection<Account>('accounts');
      return { success: true, transfer: trfPayload, accounts: updatedAccounts };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `transfers/${id}`);
    }
  },

  deleteTransfer: async (id: string) => {
    try {
      const trfSnap = await getDoc(doc(db, 'transfers', id));
      if (!trfSnap.exists()) return { success: true };
      const trf = trfSnap.data();
      const amount = Number(trf.amount) || 0;
      const batch = writeBatch(db);
      batch.delete(doc(db, 'transfers', id));

      if (trf.fromAccountId) {
        const fromSnap = await getDoc(doc(db, 'accounts', trf.fromAccountId));
        if (fromSnap.exists()) {
          batch.update(doc(db, 'accounts', trf.fromAccountId), {
            currentBalance: (Number(fromSnap.data()?.currentBalance) || 0) + amount,
            updatedAt: serverTimestamp(),
          });
        }
      }
      if (trf.toAccountId) {
        const toSnap = await getDoc(doc(db, 'accounts', trf.toAccountId));
        if (toSnap.exists()) {
          batch.update(doc(db, 'accounts', trf.toAccountId), {
            currentBalance: Math.max(0, (Number(toSnap.data()?.currentBalance) || 0) - amount),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `transfers/${id}`);
    }
  },

  // Shifts
  getShifts: () => listCollection<any>('shifts'),
  openShift: async (data: { cashierId: string; cashierName: string; openingBalance: number }) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    const roster = await getActiveStaffRoster();
    const id = cleanId('shift');
    const payload = stripUndefined({
      id,
      cashierId: String(data.cashierId || uid).slice(0, 128),
      cashierName: String(data.cashierName || 'Kasir').slice(0, 120),
      openedAt: new Date().toISOString(),
      openingBalance: Math.max(0, Number(data.openingBalance) || 0),
      systemCashAmount: Math.max(0, Number(data.openingBalance) || 0),
      notes: '',
      status: 'open',
      authorUid: uid,
      staffEmails: roster.emails,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await setDoc(doc(db, 'shifts', id), payload);
      return { success: true, shift: normalizeDoc(payload) };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `shifts/${id}`);
    }
  },
  closeShift: async (data: { shiftId?: string; physicalCashAmount: number; notes: string }) => {
    const shifts = await listCollection<any>('shifts');
    const target = data.shiftId
      ? shifts.find((s) => s.id === data.shiftId)
      : shifts.find((s) => s.status === 'open');
    if (!target) throw new Error('Shift kasir aktif tidak ditemukan.');

    const physical = Math.max(0, Number(data.physicalCashAmount) || 0);
    const sysCash = Number(target.systemCashAmount) || 0;
    const updatePayload = {
      closedAt: new Date().toISOString(),
      physicalCashAmount: physical,
      variance: physical - sysCash,
      notes: String(data.notes || '').slice(0, 400),
      status: 'closed',
      updatedAt: serverTimestamp(),
    };
    try {
      await updateDoc(doc(db, 'shifts', target.id), updatePayload);
      return { success: true, shift: { ...target, ...updatePayload } };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shifts/${target.id}`);
    }
  },
  deleteShift: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'shifts', id));
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `shifts/${id}`);
    }
  },

  resetFinanceToZero: async (options: {
    resetAccountsAndJournals?: boolean;
    clearInvoicesAndStats?: boolean;
  }) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');

    const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

    if (options.resetAccountsAndJournals !== false) {
      const [accounts, expenses, incomes, transfers, shifts] = await Promise.all([
        listCollection<Account>('accounts'),
        listCollection<Expense>('expenses'),
        listCollection<Income>('incomes'),
        listCollection<AccountTransfer>('transfers'),
        listCollection<any>('shifts'),
      ]);

      accounts.forEach((acc) => {
        ops.push((b) =>
          b.update(doc(db, 'accounts', acc.id), {
            initialBalance: 0,
            currentBalance: 0,
            updatedAt: serverTimestamp(),
          })
        );
      });
      expenses.forEach((exp) => ops.push((b) => b.delete(doc(db, 'expenses', exp.id))));
      incomes.forEach((inc) => ops.push((b) => b.delete(doc(db, 'incomes', inc.id))));
      transfers.forEach((trf) => ops.push((b) => b.delete(doc(db, 'transfers', trf.id))));
      shifts.forEach((sh) => ops.push((b) => b.delete(doc(db, 'shifts', sh.id))));
    }

    if (options.clearInvoicesAndStats) {
      const [invoices, customers, notifications] = await Promise.all([
        listCollection<Invoice>('invoices'),
        listCollection<Customer>('customers'),
        listCollection<NotificationItem>('notifications'),
      ]);

      for (const inv of invoices) {
        const blobIds = new Set<string>();
        (inv.designFiles || []).forEach((df) => {
          if (df.blobId) blobIds.add(df.blobId);
          else if (df.url && df.url.startsWith('#blob:')) blobIds.add(df.url.replace('#blob:', ''));
        });
        if (inv.trackingCode) {
          try {
            const subSnap = await getDocs(
              collection(db, 'publicTracking', inv.trackingCode, 'submissions')
            );
            subSnap.docs.forEach((d) => {
              const data = d.data();
              if (data?.blobId) blobIds.add(String(data.blobId));
              ops.push((b) => b.delete(d.ref));
            });
          } catch {
            // ignore optional submissions
          }
          ops.push((b) => b.delete(doc(db, 'publicTracking', inv.trackingCode)));
        }
        const lookupKey = buildInvoiceLookupKey(inv.invoiceNumber);
        if (lookupKey) {
          ops.push((b) => b.delete(doc(db, 'publicTrackingByInvoice', lookupKey)));
        }
        blobIds.forEach((bId) => {
          if (bId) ops.push((b) => b.delete(doc(db, 'designBlobs', bId)));
        });
        ops.push((b) => b.delete(doc(db, 'invoices', inv.id)));
      }

      customers.forEach((cust) => {
        ops.push((b) =>
          b.update(doc(db, 'customers', cust.id), {
            totalOrders: 0,
            totalSpent: 0,
            totalPaid: 0,
            outstandingBalance: 0,
            updatedAt: serverTimestamp(),
          })
        );
      });

      notifications.forEach((n) => ops.push((b) => b.delete(doc(db, 'notifications', n.id))));
    }

    try {
      await commitBatchOps(ops);
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'finance/reset');
    }
  },

  // Materials & Stock
  getMaterials: () => listCollection<RawMaterial>('materials'),
  createMaterial: async (data: Partial<RawMaterial>) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    const roster = await getActiveStaffRoster();
    const id = cleanId('mat');
    const payload = stripUndefined({
      id,
      code: String(data.code || `RAW-${Date.now().toString().slice(-4)}`).slice(0, 60),
      name: String(data.name || '').slice(0, 160),
      category: String(data.category || 'Bahan Cetak').slice(0, 80),
      unit: String(data.unit || 'meter').slice(0, 40),
      currentStock: Math.max(0, Number(data.currentStock) || 0),
      minStock: Math.max(0, Number(data.minStock) || 0),
      costPerUnit: Math.max(0, Number(data.costPerUnit) || 0),
      supplier: String(data.supplier || '').slice(0, 160),
      lastRestockDate: new Date().toISOString().split('T')[0],
      authorUid: uid,
      staffEmails: roster.emails,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await setDoc(doc(db, 'materials', id), payload);
      return normalizeDoc<RawMaterial>({ ...payload, createdAt: new Date().toISOString() });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `materials/${id}`);
    }
  },
  updateMaterial: async (id: string, data: Partial<RawMaterial>) => {
    const payload = stripUndefined({
      code: data.code !== undefined ? String(data.code).slice(0, 60) : undefined,
      name: data.name !== undefined ? String(data.name).slice(0, 160) : undefined,
      category: data.category !== undefined ? String(data.category).slice(0, 80) : undefined,
      unit: data.unit !== undefined ? String(data.unit).slice(0, 40) : undefined,
      currentStock:
        data.currentStock !== undefined ? Math.max(0, Number(data.currentStock)) : undefined,
      minStock: data.minStock !== undefined ? Math.max(0, Number(data.minStock)) : undefined,
      costPerUnit:
        data.costPerUnit !== undefined ? Math.max(0, Number(data.costPerUnit)) : undefined,
      supplier: data.supplier !== undefined ? String(data.supplier).slice(0, 160) : undefined,
      updatedAt: serverTimestamp(),
    });
    try {
      await updateDoc(doc(db, 'materials', id), payload);
      const snap = await getDoc(doc(db, 'materials', id));
      return normalizeDoc<RawMaterial>(snap.data());
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `materials/${id}`);
    }
  },
  deleteMaterial: async (id: string) => {
    try {
      await deleteDoc(doc(db, 'materials', id));
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `materials/${id}`);
    }
  },
  recordMaterialMovement: async (
    id: string,
    data: { type: 'in' | 'out' | 'adjust'; quantity: number; note: string; operatorName: string }
  ) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    const matSnap = await getDoc(doc(db, 'materials', id));
    if (!matSnap.exists()) throw new Error('Bahan baku tidak ditemukan.');
    const mat = normalizeDoc<RawMaterial>(matSnap.data());

    const qty = Math.max(0, Number(data.quantity) || 0);
    let nextStock = mat.currentStock;
    if (data.type === 'in') nextStock += qty;
    else if (data.type === 'out') nextStock = Math.max(0, nextStock - qty);
    else nextStock = qty;

    const roster = await getActiveStaffRoster();
    const movId = cleanId('mov');
    const movPayload = stripUndefined({
      id: movId,
      materialId: id,
      materialName: mat.name,
      type: data.type,
      quantity: qty,
      note: String(data.note || '').slice(0, 300),
      referenceInvoice: '',
      date: new Date().toISOString(),
      operatorName: String(data.operatorName || 'Staf').slice(0, 120),
      authorUid: uid,
      staffEmails: roster.emails,
      createdAt: serverTimestamp(),
    });

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'materials', id), {
        currentStock: nextStock,
        lastRestockDate:
          data.type === 'in' ? new Date().toISOString().split('T')[0] : mat.lastRestockDate || '',
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'stockMovements', movId), movPayload);
      await batch.commit();

      if (nextStock <= mat.minStock) {
        await createNotification({
          title: `Stok Menipis: ${mat.name}`,
          message: `Sisa stok ${nextStock} ${mat.unit} (batas minimum ${mat.minStock} ${mat.unit}).`,
          type: 'stock',
        });
      }

      return {
        success: true,
        material: { ...mat, currentStock: nextStock },
        movement: normalizeDoc(movPayload),
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `materials/${id}`);
    }
  },
  getMaterialMovements: () => listCollection<StockMovement>('stockMovements'),

  // Users / Staff Management (Owner + Kasir via Google Email Invites)
  getUsers: async (): Promise<User[]> => {
    const current = auth.currentUser;
    if (!current) return [];
    const results = new Map<string, User>();

    try {
      if (isBootstrappedEmail(current.email)) {
        const [usersSnap, invitesSnap] = await Promise.all([
          getDocs(collection(db, 'staffUsers')),
          getDocs(collection(db, 'staffInvites')),
        ]);
        usersSnap.forEach((d) => {
          const u = d.data();
          const email = String(u.email || '').toLowerCase();
          results.set(email || d.id, {
            id: d.id,
            username: u.username || email.split('@')[0],
            email,
            name: u.name,
            role: u.role === 'admin' ? 'admin' : 'cashier',
            phone: u.phone || '',
            active: Boolean(u.active),
          });
        });
        invitesSnap.forEach((d) => {
          const inv = d.data();
          const email = String(inv.email || '').toLowerCase();
          if (!results.has(email)) {
            results.set(email, {
              id: `invite:${d.id}`,
              username: email.split('@')[0],
              email,
              name: inv.name,
              role: inv.role === 'admin' ? 'admin' : 'cashier',
              phone: inv.phone || '',
              active: Boolean(inv.active),
              isInviteOnly: true,
            });
          }
        });
      } else {
        const selfSnap = await getDoc(doc(db, 'staffUsers', current.uid));
        if (selfSnap.exists()) {
          const u = selfSnap.data();
          results.set(current.uid, {
            id: selfSnap.id,
            username: u.username,
            email: u.email,
            name: u.name,
            role: u.role === 'admin' ? 'admin' : 'cashier',
            phone: u.phone || '',
            active: Boolean(u.active),
          });
        }
      }
      return Array.from(results.values());
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'staffUsers');
    }
  },

  createUser: async (data: { email: string; name: string; role: 'admin' | 'cashier'; phone?: string }) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    const email = String(data.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      throw new Error('Masukkan alamat email Google staf yang valid.');
    }

    const inviteId = buildEmailKey(email);
    const payload = {
      id: inviteId,
      email,
      name: String(data.name || email.split('@')[0]).slice(0, 120),
      role: data.role === 'admin' ? 'admin' : 'cashier',
      phone: String(data.phone || '').slice(0, 40),
      active: true,
      invitedByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(doc(db, 'staffInvites', inviteId), payload);
      // Sync staffEmails on existing store collections so newly invited Kasir can immediately read them
      await api.syncStaffEmailsAcrossStore();
      return {
        id: `invite:${inviteId}`,
        username: email.split('@')[0],
        email,
        name: payload.name,
        role: payload.role as 'admin' | 'cashier',
        phone: payload.phone,
        active: true,
        isInviteOnly: true,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `staffInvites/${inviteId}`);
    }
  },

  updateUser: async (id: string, data: any) => {
    try {
      if (id.startsWith('invite:')) {
        const inviteId = id.replace('invite:', '');
        await updateDoc(doc(db, 'staffInvites', inviteId), {
          name: String(data.name || '').slice(0, 120),
          role: data.role === 'admin' ? 'admin' : 'cashier',
          phone: String(data.phone || '').slice(0, 40),
          active: Boolean(data.active),
          updatedAt: serverTimestamp(),
        });
      } else {
        const staffRef = doc(db, 'staffUsers', id);
        await updateDoc(staffRef, {
          name: String(data.name || '').slice(0, 120),
          role: data.role === 'admin' ? 'admin' : 'cashier',
          phone: String(data.phone || '').slice(0, 40),
          active: Boolean(data.active),
          updatedAt: serverTimestamp(),
        });
        const snap = await getDoc(staffRef);
        const email = snap.data()?.email;
        if (email) {
          const inviteId = buildEmailKey(email);
          const invRef = doc(db, 'staffInvites', inviteId);
          const invSnap = await getDoc(invRef);
          if (invSnap.exists()) {
            await updateDoc(invRef, {
              name: String(data.name || '').slice(0, 120),
              role: data.role === 'admin' ? 'admin' : 'cashier',
              phone: String(data.phone || '').slice(0, 40),
              active: Boolean(data.active),
              updatedAt: serverTimestamp(),
            });
          }
        }
      }
      await api.syncStaffEmailsAcrossStore();
      return { id, ...data };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `staffUsers/${id}`);
    }
  },

  deleteUser: async (id: string) => {
    try {
      if (id.startsWith('invite:')) {
        const inviteId = id.replace('invite:', '');
        await deleteDoc(doc(db, 'staffInvites', inviteId));
      } else {
        const snap = await getDoc(doc(db, 'staffUsers', id));
        const email = snap.data()?.email;
        await deleteDoc(doc(db, 'staffUsers', id));
        if (email) {
          const inviteId = buildEmailKey(email);
          const invSnap = await getDoc(doc(db, 'staffInvites', inviteId));
          if (invSnap.exists()) {
            await deleteDoc(doc(db, 'staffInvites', inviteId));
          }
        }
      }
      await api.syncStaffEmailsAcrossStore();
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `staffUsers/${id}`);
    }
  },

  syncStaffEmailsAcrossStore: async () => {
    const roster = await getActiveStaffRoster();
    const collectionsToSync = [
      'invoices',
      'customers',
      'catalog',
      'materials',
      'accounts',
      'shifts',
      'notifications',
    ];
    for (const col of collectionsToSync) {
      try {
        const snap = await getDocs(collection(db, col));
        if (snap.empty) continue;
        const batch = writeBatch(db);
        snap.docs.forEach((d) => {
          batch.update(d.ref, {
            staffEmails: roster.emails,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      } catch {
        // non-updatable collections ignored
      }
    }
  },

  // Notifications
  getNotifications: async (): Promise<NotificationItem[]> => {
    const list = await listCollection<NotificationItem>('notifications');
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return list;
  },
  markNotificationRead: async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), {
        read: true,
        updatedAt: serverTimestamp(),
      });
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  },
  markAllNotificationsRead: async () => {
    const list = await listCollection<NotificationItem>('notifications');
    const unread = list.filter((n) => !n.read);
    if (unread.length === 0) return { success: true };
    try {
      const batch = writeBatch(db);
      unread.forEach((n) => {
        batch.update(doc(db, 'notifications', n.id), {
          read: true,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      return { success: true };
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  },

  // Backup Export & Restore (Client-side JSON directly from Firestore)
  exportBackup: async () => {
    const [profile, invoices, customers, catalog, materials, stockMovements, expenses, incomes, accounts, transfers, shifts, notifications] =
      await Promise.all([
        api.getProfile(),
        api.getInvoices(),
        api.getCustomers(),
        api.getCatalog(),
        api.getMaterials(),
        api.getMaterialMovements(),
        api.getExpenses(),
        api.getIncomes(),
        api.getAccounts(),
        api.getTransfers(),
        api.getShifts(),
        api.getNotifications(),
      ]);

    const backup = {
      exportedAt: new Date().toISOString(),
      version: '2.0-firebase',
      profile,
      invoices,
      customers,
      catalog,
      materials,
      stockMovements,
      expenses,
      incomes,
      accounts,
      transfers,
      shifts,
      notifications,
    };

    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rfd-grafika-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  importBackup: async (data: any) => {
    const uid = auth.currentUser?.uid;
    if (!uid) throw new Error('Sesi login tidak valid.');
    if (!data || !data.profile || !Array.isArray(data.invoices)) {
      throw new Error('Format file backup tidak valid.');
    }

    const roster = await getActiveStaffRoster();
    await api.updateProfile(data.profile);

    const colPairs: Array<[string, any[]]> = [
      ['accounts', data.accounts || []],
      ['customers', data.customers || []],
      ['catalog', data.catalog || []],
      ['materials', data.materials || []],
      ['invoices', data.invoices || []],
    ];

    for (const [col, items] of colPairs) {
      if (!items.length) continue;
      const batch = writeBatch(db);
      items.slice(0, 200).forEach((item) => {
        if (!item?.id) return;
        const safeId = String(item.id).replace(/[^a-zA-Z0-9_-]/g, '-');
        batch.set(doc(db, col, safeId), {
          ...item,
          id: safeId,
          authorUid: uid,
          staffEmails: roster.emails,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (col === 'invoices' && item.trackingCode) {
          batch.set(
            doc(db, 'publicTracking', item.trackingCode),
            buildPublicTrackingPayload(item, roster.uids)
          );
          const lookupKey = buildInvoiceLookupKey(item.invoiceNumber);
          if (lookupKey) {
            batch.set(doc(db, 'publicTrackingByInvoice', lookupKey), {
              trackingCode: item.trackingCode,
              updatedAt: serverTimestamp(),
            });
          }
        }
      });
      await batch.commit();
    }

    return { success: true, message: 'Data berhasil dipulihkan ke Cloud Firestore.' };
  },
};
