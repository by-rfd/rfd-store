export type UserRole = 'admin' | 'cashier';

export interface User {
  id: string;
  username: string;
  email?: string;
  password?: string;
  name: string;
  role: UserRole;
  phone?: string;
  avatar?: string;
  active: boolean;
  isInviteOnly?: boolean;
}

export interface BankAccountInfo {
  id: string;
  bank: string;
  accountNumber: string;
  holderName: string;
}

export interface StoreProfile {
  name: string;
  tagline: string;
  ownerName?: string;
  operatingHours?: string;
  instagram?: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  website: string;
  logoUrl?: string;
  storePhotoUrl?: string;
  qrisUrl?: string;
  bankAccounts: BankAccountInfo[];
  invoicePrefix: string;
  invoiceNumberFormat: string;
  defaultTaxRate: number;
  taxEnabled: boolean;
  termsA5: string;
  footerReceipt: string;
  thermalWidth: number;
  a5Orientation?: 'portrait' | 'landscape';
  trackingPortalUrl?: string;
  enableStockTracking: boolean;
  currencySymbol: string;
  cashierAutoPrint: boolean;
}

export type DocumentStage = 'sales_order' | 'down_payment' | 'invoice' | 'sales_invoice';

export type UnitType = 'pcs' | 'lembar' | 'rim' | 'meter' | 'm2' | 'box' | 'set' | 'paket' | 'buku' | 'roll' | string;

export interface InvoiceItem {
  id: string;
  name: string;
  description: string;
  dimensions?: string;
  material?: string;
  colorType?: string;
  finishing?: string;
  unit: UnitType;
  quantity: number;
  unitPrice: number;
  discountType: 'nominal' | 'percent';
  discountValue: number;
  subtotal: number;
  productionNotes?: string;
}

export type PaymentMethod = 'cash' | 'transfer' | 'qris' | 'edc' | 'other';
export type PaymentStatus = 'unpaid' | 'dp' | 'partial' | 'paid' | 'canceled';
export type ProductionStatus =
  | 'wait_confirm'
  | 'wait_dp'
  | 'queued'
  | 'in_progress'
  | 'finishing'
  | 'ready_pickup'
  | 'delivering'
  | 'completed'
  | 'canceled';

export interface InvoicePayment {
  id: string;
  paymentNumber: string;
  date: string;
  amount: number;
  method: PaymentMethod;
  accountId: string;
  accountName: string;
  cashierId: string;
  cashierName: string;
  referenceNo?: string;
  status: 'verified' | 'pending' | 'canceled';
  note?: string;
  receiptPrintedAt?: string;
}

export interface DesignFile {
  id: string;
  originalName: string;
  filename: string;
  url: string;
  blobId?: string;
  size: number;
  mimeType: string;
  uploadedAt: string;
  uploadedBy: 'customer' | 'staff';
  uploaderName?: string;
  notes?: string;
  status: 'uploaded' | 'approved' | 'revision_needed';
  reviewNote?: string;
}

export interface InvoiceStatusHistory {
  status: ProductionStatus;
  timestamp: string;
  userId?: string;
  userName: string;
  note?: string;
}

export interface AuditLog {
  action: string;
  timestamp: string;
  userName: string;
  details: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  trackingCode: string;
  documentStage?: DocumentStage;
  salesOrderNumber?: string;
  invoiceIssuedAt?: string;
  salesInvoiceIssuedAt?: string;
  date: string;
  dueDate?: string;
  estimatedCompletion?: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress?: string;
  recipientName?: string;
  orderTakerName: string;
  customerNotes?: string;
  internalNotes?: string;
  deliveryType: 'pickup' | 'delivery' | 'courier';
  reference?: string;
  items: InvoiceItem[];
  subtotal: number;
  globalDiscountType: 'nominal' | 'percent';
  globalDiscountValue: number;
  globalDiscountAmount: number;
  designFee: number;
  finishingFee: number;
  shippingFee: number;
  taxEnabled: boolean;
  taxRate: number;
  taxAmount: number;
  rounding: number;
  grandTotal: number;
  payments: InvoicePayment[];
  totalPaid: number;
  remainingBalance: number;
  paymentStatus: PaymentStatus;
  productionStatus: ProductionStatus;
  priority: 'normal' | 'urgent' | 'low';
  designFiles: DesignFile[];
  statusHistory: InvoiceStatusHistory[];
  auditLogs: AuditLog[];
  isCanceled?: boolean;
  cancelReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  company?: string;
  notes?: string;
  totalOrders: number;
  totalSpent: number;
  totalPaid: number;
  outstandingBalance: number;
  createdAt: string;
}

export interface Expense {
  id: string;
  code: string;
  date: string;
  category: string;
  amount: number;
  paymentMethod: PaymentMethod;
  accountId: string;
  accountName: string;
  recipient: string;
  description: string;
  cashierId: string;
  cashierName: string;
  referenceNo?: string;
  createdAt: string;
}

export interface Income {
  id: string;
  code: string;
  date: string;
  category: string;
  amount: number;
  paymentMethod: PaymentMethod;
  accountId: string;
  accountName: string;
  payerName: string;
  description: string;
  cashierId: string;
  cashierName: string;
  referenceNo?: string;
  createdAt: string;
}

export interface Account {
  id: string;
  code: string;
  name: string;
  type: 'cash' | 'bank' | 'qris' | 'other';
  accountNumber?: string;
  bankName?: string;
  initialBalance: number;
  currentBalance: number;
  isDefault: boolean;
  active: boolean;
}

export interface AccountTransfer {
  id: string;
  date: string;
  fromAccountId: string;
  fromAccountName: string;
  toAccountId: string;
  toAccountName: string;
  amount: number;
  note: string;
  cashierName: string;
  createdAt: string;
}

export interface CashShift {
  id: string;
  cashierId: string;
  cashierName: string;
  openedAt: string;
  closedAt?: string;
  openingBalance: number;
  systemCashAmount: number;
  physicalCashAmount?: number;
  variance?: number;
  notes?: string;
  status: 'open' | 'closed';
}

export interface CatalogItem {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: UnitType;
  defaultPrice: number;
  costPrice?: number;
  defaultDescription?: string;
  isFavorite: boolean;
  active: boolean;
}

export interface RawMaterial {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  minStock: number;
  costPerUnit: number;
  supplier?: string;
  lastRestockDate?: string;
}

export interface StockMovement {
  id: string;
  materialId: string;
  materialName: string;
  type: 'in' | 'out' | 'adjust';
  quantity: number;
  note: string;
  referenceInvoice?: string;
  date: string;
  operatorName: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: 'order' | 'payment' | 'production' | 'upload' | 'stock';
  invoiceId?: string;
  trackingCode?: string;
  read: boolean;
  createdAt: string;
}

export interface DashboardStats {
  todaySales: number;
  weekSales: number;
  monthSales: number;
  todayCashIn: number;
  weekCashIn?: number;
  monthCashIn: number;
  monthExpenses: number;
  grossProfit: number;
  totalReceivables: number;
  activeDpAmount: number;
  todayInvoiceCount: number;
  pendingProductionCount: number;
  readyPickupCount: number;
  completedCount: number;
  canceledCount?: number;
  accounts: Account[];
  recentInvoices: any[];
  unfinishedInvoices?: any[];
  topProducts: Array<{ name: string; qty: number; revenue: number }>;
  chartData: Array<{ date: string; day: string; sales: number; cashIn: number; expense: number }>;
}
