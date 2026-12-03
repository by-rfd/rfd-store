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
  User
} from '../types';

const BASE_URL = '/api';

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({ error: 'Terjadi kesalahan sistem' }));
    throw new Error(errorData.error || `Error ${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export const api = {
  // Auth
  login: (credentials: { username: string; password?: string }) =>
    request<{ success: boolean; user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    }),

  // Profile & Store Images
  getProfile: () => request<StoreProfile>('/profile'),
  updateProfile: (profile: Partial<StoreProfile>) =>
    request<{ success: boolean; profile: StoreProfile }>('/profile', {
      method: 'PUT',
      body: JSON.stringify(profile)
    }),
  uploadStoreImage: async (field: 'logoUrl' | 'storePhotoUrl' | 'qrisUrl', file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('field', field);
    const res = await fetch(`${BASE_URL}/profile/upload-image`, {
      method: 'POST',
      body: formData
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Gagal mengunggah gambar toko' }));
      throw new Error(err.error || 'Gagal mengunggah gambar toko');
    }
    return res.json() as Promise<{ success: boolean; url: string; profile: StoreProfile }>;
  },
  deleteStoreImage: (field: 'logoUrl' | 'storePhotoUrl' | 'qrisUrl') =>
    request<{ success: boolean; profile: StoreProfile }>(`/profile/image/${field}`, {
      method: 'DELETE'
    }),

  // Dashboard
  getDashboardStats: (params: Record<string, string> = {}) => {
    const query = new URLSearchParams(params).toString();
    return request<any>(`/dashboard${query ? `?${query}` : ''}`);
  },

  // Invoices
  getInvoices: (params: Record<string, string> = {}) => {
    const query = new URLSearchParams(params).toString();
    return request<Invoice[]>(`/invoices${query ? `?${query}` : ''}`);
  },
  getInvoice: (id: string) => request<Invoice>(`/invoices/${id}`),
  createInvoice: (data: any) =>
    request<{ success: boolean; invoice: Invoice }>('/invoices', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateInvoice: (id: string, data: any) =>
    request<{ success: boolean; invoice: Invoice }>(`/invoices/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  duplicateInvoice: (id: string, operatorName: string) =>
    request<{ success: boolean; invoice: Invoice }>(`/invoices/${id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({ operatorName })
    }),
  addPayment: (invoiceId: string, data: any) =>
    request<{ success: boolean; invoice: Invoice; payment: any }>(`/invoices/${invoiceId}/payments`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateStatus: (invoiceId: string, data: { status: string; operatorName: string; note?: string }) =>
    request<{ success: boolean; invoice: Invoice }>(`/invoices/${invoiceId}/status`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  cancelInvoice: (invoiceId: string, data: { reason: string; operatorName: string }) =>
    request<{ success: boolean; invoice: Invoice }>(`/invoices/${invoiceId}/cancel`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateDesignFileStatus: (
    invoiceId: string,
    fileId: string,
    data: { status: 'uploaded' | 'approved' | 'revision_needed'; reviewNote?: string; operatorName: string }
  ) =>
    request<{ success: boolean; file: any; invoice: Invoice }>(`/invoices/${invoiceId}/design-files/${fileId}/status`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  // Tracking & Public Customer Portal
  getTracking: (code: string) => request<any>(`/tracking/${code}`),
  uploadDesignFile: async (code: string, file: File, notes: string, uploaderName: string, isStaff: boolean = false) => {
    const formData = new FormData();
    formData.append('designFile', file);
    formData.append('notes', notes);
    formData.append('uploaderName', uploaderName);
    formData.append('isStaff', isStaff ? 'true' : 'false');

    const res = await fetch(`${BASE_URL}/tracking/${code}/upload`, {
      method: 'POST',
      body: formData
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Gagal mengunggah file' }));
      throw new Error(err.error || 'Gagal mengunggah file');
    }
    return res.json();
  },

  // Customers
  getCustomers: () => request<Customer[]>('/customers'),
  createCustomer: (data: Partial<Customer>) =>
    request<Customer>('/customers', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateCustomer: (id: string, data: Partial<Customer>) =>
    request<Customer>(`/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteCustomer: (id: string) =>
    request<{ success: boolean }>(`/customers/${id}`, {
      method: 'DELETE'
    }),

  // Catalog
  getCatalog: () => request<CatalogItem[]>('/catalog'),
  createCatalogItem: (data: Partial<CatalogItem>) =>
    request<CatalogItem>('/catalog', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateCatalogItem: (id: string, data: Partial<CatalogItem>) =>
    request<CatalogItem>(`/catalog/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteCatalogItem: (id: string) =>
    request<{ success: boolean }>(`/catalog/${id}`, {
      method: 'DELETE'
    }),

  // Expenses, Incomes & Transfers
  getExpenses: () => request<Expense[]>('/expenses'),
  createExpense: (data: Partial<Expense>) =>
    request<Expense>('/expenses', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  deleteExpense: (id: string) =>
    request<{ success: boolean }>(`/expenses/${id}`, {
      method: 'DELETE'
    }),
  getIncomes: () => request<Income[]>('/incomes'),
  createIncome: (data: Partial<Income>) =>
    request<Income>('/incomes', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  deleteIncome: (id: string) =>
    request<{ success: boolean }>(`/incomes/${id}`, {
      method: 'DELETE'
    }),
  getTransfers: () => request<AccountTransfer[]>('/transfers'),

  // Accounts
  getAccounts: () => request<Account[]>('/accounts'),
  createAccount: (data: Partial<Account>) =>
    request<Account>('/accounts', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  transferBalance: (data: { fromAccountId: string; toAccountId: string; amount: number; note: string; cashierName: string }) =>
    request<{ success: boolean; transfer: any; accounts: Account[] }>('/accounts/transfer', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  // Shifts
  getShifts: () => request<any[]>('/shifts'),
  openShift: (data: { cashierId: string; cashierName: string; openingBalance: number }) =>
    request<{ success: boolean; shift: any }>('/shifts/open', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  closeShift: (data: { shiftId?: string; physicalCashAmount: number; notes: string }) =>
    request<{ success: boolean; shift: any }>('/shifts/close', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  // Materials & Stock
  getMaterials: () => request<RawMaterial[]>('/materials'),
  createMaterial: (data: Partial<RawMaterial>) =>
    request<RawMaterial>('/materials', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateMaterial: (id: string, data: Partial<RawMaterial>) =>
    request<RawMaterial>(`/materials/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteMaterial: (id: string) =>
    request<{ success: boolean }>(`/materials/${id}`, {
      method: 'DELETE'
    }),
  recordMaterialMovement: (id: string, data: { type: 'in' | 'out' | 'adjust'; quantity: number; note: string; operatorName: string }) =>
    request<{ success: boolean; material: RawMaterial; movement: any }>(`/materials/${id}/movement`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  getMaterialMovements: () => request<StockMovement[]>('/materials/movements'),

  // Users
  getUsers: () => request<User[]>('/users'),
  createUser: (data: any) =>
    request<User>('/users', {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateUser: (id: string, data: any) =>
    request<User>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),
  deleteUser: (id: string) =>
    request<{ success: boolean }>(`/users/${id}`, {
      method: 'DELETE'
    }),

  // Notifications
  getNotifications: () => request<NotificationItem[]>('/notifications'),
  markNotificationRead: (id: string) =>
    request<{ success: boolean }>(`/notifications/${id}/read`, {
      method: 'POST'
    }),
  markAllNotificationsRead: () =>
    request<{ success: boolean }>('/notifications/read-all', {
      method: 'POST'
    }),

  // Backup
  importBackup: (data: any) =>
    request<{ success: boolean; message: string }>('/backup/import', {
      method: 'POST',
      body: JSON.stringify(data)
    })
};
