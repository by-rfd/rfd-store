import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  User,
  StoreProfile,
  DashboardStats,
  Invoice,
  Customer,
  CatalogItem,
  RawMaterial,
  StockMovement,
  Expense,
  Income,
  Account,
  AccountTransfer,
  NotificationItem,
} from './types';
import { api } from './services/api';
import { detectStandaloneTrackingMode } from './utils/documentFlow';
import { BENTO_EASE, modalPanelVariants, modalBackdropVariants } from './components/ui/MotionPrimitives';

// Components
import { LoginView } from './components/auth/LoginView';
import { CustomerTrackingPortal } from './components/tracking/CustomerTrackingPortal';
import { DashboardView } from './components/dashboard/DashboardView';
import { InvoicesListView } from './components/invoices/InvoicesListView';
import { CreateInvoiceModal } from './components/invoices/CreateInvoiceModal';
import { InvoiceDetailModal } from './components/invoices/InvoiceDetailModal';
import { ProductionQueueView } from './components/production/ProductionQueueView';
import { CustomersView } from './components/customers/CustomersView';
import { FinanceView } from './components/finance/FinanceView';
import { InventoryCatalogView } from './components/inventory/InventoryCatalogView';
import { ReportsView } from './components/reports/ReportsView';
import { SettingsView } from './components/settings/SettingsView';
import { InvoiceA5Print } from './components/print/InvoiceA5Print';
import { ThermalReceiptPrint } from './components/print/ThermalReceiptPrint';

// Icons
import {
  LayoutGrid,
  FileText,
  Plus,
  Layers,
  Users,
  Wallet,
  Package,
  BarChart3,
  Settings,
  LogOut,
  Bell,
  Search,
  X,
  ExternalLink,
} from 'lucide-react';

export default function App() {
  // Standalone public tracking portal mode (for separate domain/subdomain/path)
  const [standaloneTracking, setStandaloneTracking] = useState<{
    isTracking: boolean;
    initialCode: string;
  }>(() => detectStandaloneTrackingMode());

  // Auth state managed by Firebase Auth
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Active view tab & navigation state
  const [activeMenu, setActiveMenu] = useState<string>('dashboard');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Global store data
  const [profile, setProfile] = useState<StoreProfile | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [materials, setMaterials] = useState<RawMaterial[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transfers, setTransfers] = useState<AccountTransfer[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);

  // Modals & Popups
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [printingA5Invoice, setPrintingA5Invoice] = useState<Invoice | null>(null);
  const [printingThermalInvoice, setPrintingThermalInvoice] = useState<Invoice | null>(null);
  const [trackingPortalOpen, setTrackingPortalOpen] = useState(false);
  const [trackingCodeToOpen, setTrackingCodeToOpen] = useState<string>('');

  // Quick topbar search
  const [quickSearch, setQuickSearch] = useState('');

  // Keyboard shortcut Cmd/Ctrl+K for top search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Subscribe to Firebase Auth session & load public store profile
  useEffect(() => {
    loadStoreProfile();
    const unsubscribe = api.subscribeAuth(({ ready, user }) => {
      setCurrentUser(user);
      setAuthReady(ready);
    });
    return () => unsubscribe();
  }, []);

  // Load workspace data only once staff user is verified and ready
  useEffect(() => {
    if (authReady && currentUser) {
      loadStoreProfile();
      loadAllData();
    }
  }, [authReady, currentUser]);

  const loadStoreProfile = async () => {
    try {
      const data = await api.getProfile();
      setProfile(data);
      const detected = detectStandaloneTrackingMode(data?.trackingPortalUrl);
      if (detected.isTracking) {
        setStandaloneTracking(detected);
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
    }
  };

  const loadAllData = async () => {
    try {
      const [
        dashStats,
        invs,
        custs,
        cats,
        mats,
        movs,
        exps,
        incs,
        accs,
        trfs,
        shfts,
        usrs,
        notifs,
      ] = await Promise.all([
        api.getDashboardStats(),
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
        api.getUsers(),
        api.getNotifications(),
      ]);

      setStats(dashStats);
      setInvoices(invs);
      setCustomers(custs);
      setCatalog(cats);
      setMaterials(mats);
      setStockMovements(movs);
      setExpenses(exps);
      setIncomes(incs);
      setAccounts(accs);
      setTransfers(trfs);
      setShifts(shfts);
      setUsersList(usrs);
      setNotifications(notifs);
    } catch (err) {
      console.error('Failed to load system data:', err);
    }
  };

  const handleLogin = (user: User) => {
    setCurrentUser(user);
    setAuthReady(true);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setCurrentUser(null);
      setInvoices([]);
      setCustomers([]);
      setCatalog([]);
      setMaterials([]);
      setStockMovements([]);
      setExpenses([]);
      setIncomes([]);
      setAccounts([]);
      setTransfers([]);
      setShifts([]);
      setUsersList([]);
      setNotifications([]);
      setStats(null);
      setSelectedInvoice(null);
    }
  };

  const handleTopSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickSearch.trim()) return;

    const match = invoices.find(
      (i) =>
        i.invoiceNumber.toLowerCase() === quickSearch.trim().toLowerCase() ||
        i.trackingCode.toLowerCase() === quickSearch.trim().toLowerCase() ||
        i.customerName.toLowerCase().includes(quickSearch.trim().toLowerCase())
    );

    if (match) {
      setSelectedInvoice(match);
      setQuickSearch('');
    } else {
      setTrackingCodeToOpen(quickSearch.trim());
      setTrackingPortalOpen(true);
      setQuickSearch('');
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleInvoiceSaved = (savedInv: Invoice, printMode?: 'a5' | 'thermal') => {
    setShowCreateModal(false);
    setEditingInvoice(null);
    loadAllData();

    if (printMode === 'a5') {
      setPrintingA5Invoice(savedInv);
    } else if (printMode === 'thermal') {
      setPrintingThermalInvoice(savedInv);
    } else {
      setSelectedInvoice(savedInv);
    }
  };

  const defaultProfile: StoreProfile = profile || {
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
    enableStockTracking: true,
    currencySymbol: 'Rp',
    cashierAutoPrint: false,
  };

  if (standaloneTracking.isTracking) {
    return (
      <CustomerTrackingPortal
        initialCode={standaloneTracking.initialCode}
        standalone
      />
    );
  }

  if (trackingPortalOpen) {
    return (
      <CustomerTrackingPortal
        initialCode={trackingCodeToOpen}
        onClose={() => setTrackingPortalOpen(false)}
      />
    );
  }

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6">
        <div className="bento-card rounded-[28px] px-8 py-7 flex flex-col items-center gap-3 text-center max-w-xs w-full">
          <div className="w-11 h-11 rounded-2xl bg-[#5B4DF4] text-white font-display font-black text-xl flex items-center justify-center shadow-sm shadow-indigo-500/30 animate-pulse">
            R.
          </div>
          <div className="font-display font-bold text-slate-900 text-base">
            Memeriksa Sesi Firebase...
          </div>
          <p className="text-xs text-slate-500">Menghubungkan ke Cloud Firestore & Auth</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginView
        profile={defaultProfile}
        onLoginSuccess={handleLogin}
        onOpenTracking={() => {
          setTrackingCodeToOpen('');
          setTrackingPortalOpen(true);
        }}
      />
    );
  }

  const menuItems = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { key: 'invoices', label: 'Faktur & POS', icon: FileText, count: invoices.length },
    { key: 'production', label: 'Produksi', icon: Layers, count: stats?.pendingProductionCount || undefined },
    { key: 'customers', label: 'Pelanggan', icon: Users },
    { key: 'finance', label: 'Keuangan', icon: Wallet },
    { key: 'inventory', label: 'Produk & Stok', icon: Package },
    { key: 'reports', label: 'Laporan', icon: BarChart3 },
    { key: 'settings', label: 'Pengaturan', icon: Settings },
  ];

  const userInitials = currentUser.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <div className="min-h-screen md:p-3 lg:p-4 text-slate-800 antialiased">
      {/* Main Pure-White Rounded SaaS Shell */}
      <div className="app-shell md:rounded-[28px] min-h-screen md:min-h-[calc(100vh-2rem)] flex flex-col overflow-x-clip bg-white">
        {/* Clean Single-Row Sticky Top Header */}
        <header className="no-print sticky top-0 z-40 md:rounded-t-[28px] bg-white/92 backdrop-blur-md border-b border-slate-100 px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Icon + Floating Pill Quick Nav Links */}
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setActiveMenu('dashboard')}
              className="flex items-center gap-2.5 cursor-pointer group whitespace-nowrap shrink-0"
              title={defaultProfile.name}
            >
              {defaultProfile.logoUrl ? (
                <div className="w-9 h-9 rounded-full overflow-hidden border border-slate-200 shadow-xs shrink-0 transition-transform duration-150 group-hover:scale-105">
                  <img
                    src={defaultProfile.logoUrl}
                    alt={defaultProfile.name}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : (
                <div className="w-9 h-9 rounded-full bg-[#5B4DF4] text-white font-display font-extrabold text-base flex items-center justify-center shadow-sm shadow-indigo-500/30 transition-transform duration-150 group-hover:scale-105">
                  R.
                </div>
              )}
              <span className="font-display font-bold text-slate-900 text-sm sm:text-base tracking-tight whitespace-nowrap shrink-0">
                {defaultProfile.name}
              </span>
            </button>

            <nav className="hidden lg:flex items-center gap-1 bg-[#F4F5F9] p-1 rounded-full border border-slate-200/70 text-xs font-medium">
              {[
                { key: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
                { key: 'invoices', label: 'Faktur', icon: FileText },
                { key: 'production', label: 'Produksi', icon: Layers },
                { key: 'customers', label: 'Pelanggan', icon: Users },
              ].map((link) => {
                const Icon = link.icon;
                const active = activeMenu === link.key;
                return (
                  <button
                    key={link.key}
                    type="button"
                    onClick={() => setActiveMenu(link.key)}
                    className={`relative px-3.5 py-1.5 rounded-full flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active ? 'text-[#5B4DF4] font-semibold' : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="topNavFloatingPill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 bg-white rounded-full shadow-xs"
                      />
                    )}
                    <Icon className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">{link.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Zone 2: Floating Pill Light Search Bar */}
          <form onSubmit={handleTopSearch} className="hidden md:flex items-center flex-1 max-w-sm">
            <div className="relative w-full">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                placeholder="Cari Faktur, Kode Lacak, Pelanggan..."
                className="w-full bg-[#F4F5F9] border border-slate-200/75 rounded-full pl-10 pr-12 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:border-[#5B4DF4]"
              />
              <span className="hidden xl:inline-flex items-center text-[10px] font-code text-slate-400 bg-white border border-slate-200 rounded-full px-2 py-0.5 absolute right-2 top-1/2 -translate-y-1/2">
                ⌘K
              </span>
            </div>
          </form>

          {/* Zone 3: Floating Pill Utilities & Primary Obsidian CTA */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2.5 rounded-full text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Notifikasi"
                aria-label="Notifikasi"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ring-white" />
                )}
              </button>

              <AnimatePresence>
                {showNotifications && (
                  <motion.div
                    variants={modalPanelVariants}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                    className="bento-card absolute right-0 top-full mt-2 w-80 rounded-2xl p-4 z-50 text-xs shadow-xl"
                  >
                    <div className="flex justify-between items-center pb-2.5 border-b border-slate-100 mb-2.5">
                      <span className="font-display font-bold text-slate-900 text-sm">
                        Notifikasi ({unreadCount})
                      </span>
                      <button
                        onClick={async () => {
                          await api.markAllNotificationsRead();
                          loadAllData();
                        }}
                        className="text-[11px] text-[#5B4DF4] hover:underline font-semibold cursor-pointer"
                      >
                        Tandai Dibaca
                      </button>
                    </div>
                    <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                      {notifications.length === 0 ? (
                        <div className="text-slate-400 text-center py-6">Tidak ada notifikasi baru.</div>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={async () => {
                              await api.markNotificationRead(n.id);
                              if (n.invoiceId) {
                                const found = invoices.find((i) => i.id === n.invoiceId);
                                if (found) setSelectedInvoice(found);
                              }
                              setShowNotifications(false);
                              loadAllData();
                            }}
                            className={`w-full text-left p-2.5 rounded-xl transition-colors cursor-pointer ${
                              n.read
                                ? 'bg-slate-50 text-slate-500 hover:bg-slate-100'
                                : 'bg-indigo-50/70 text-slate-800 hover:bg-indigo-50'
                            }`}
                          >
                            <div className="font-semibold text-slate-900 text-[11px]">{n.title}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">{n.message}</div>
                          </button>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              onClick={() => setActiveMenu('settings')}
              className={`hidden sm:flex p-2.5 rounded-full transition-colors cursor-pointer ${
                activeMenu === 'settings'
                  ? 'bg-indigo-50 text-[#5B4DF4]'
                  : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
              }`}
              title="Pengaturan Toko"
              aria-label="Pengaturan"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              onClick={() => {
                setTrackingCodeToOpen('');
                setTrackingPortalOpen(true);
              }}
              className="neu-btn px-3.5 py-2 rounded-full text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              title="Buka Portal Lacak Pelanggan"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#5B4DF4]" />
              <span className="hidden sm:inline">Portal Lacak</span>
            </button>

            <motion.button
              whileHover={{ scale: 1.015 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                setEditingInvoice(null);
                setShowCreateModal(true);
              }}
              className="hidden sm:flex btn-obsidian text-xs font-semibold px-4.5 py-2 rounded-full items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Buat Invoice</span>
            </motion.button>
          </div>
        </header>

        {/* Body: Sticky Floating-Pill Electric-Violet Dock + Clean Workspace */}
        <div className="flex flex-1 relative bg-[#F8F9FC] md:rounded-b-[28px]">
          {/* Sticky Floating-Pill Vertical Electric-Violet Rail (Desktop) */}
          <aside className="no-print hidden md:block shrink-0 z-30 pl-3 pr-1.5 py-4">
            <div className="sticky top-[76px] h-[calc(100vh-6.25rem)] max-h-[650px] min-h-[460px] violet-dock-rail w-[60px] rounded-full py-4 flex flex-col items-center justify-between">
              <div className="space-y-1.5 flex flex-col items-center w-full px-1.5">
                {menuItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeMenu === item.key;
                  return (
                    <div key={item.key} className="relative group flex items-center justify-center w-full">
                      <button
                        type="button"
                        onClick={() => setActiveMenu(item.key)}
                        aria-label={item.label}
                        className={`relative w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                          isActive
                            ? 'text-[#5B4DF4]'
                            : 'text-indigo-100/85 hover:text-white hover:bg-white/12'
                        }`}
                      >
                        {isActive && (
                          <motion.div
                            layoutId="violetRailActive"
                            transition={{ type: 'spring', stiffness: 430, damping: 32 }}
                            className="absolute inset-0 bg-white rounded-full shadow-md"
                          />
                        )}
                        <Icon className="w-[18px] h-[18px] relative z-10" />
                        {item.count !== undefined && !isActive && (
                          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-300" />
                        )}
                      </button>

                      {/* Floating Pill Dark Tooltip on Hover */}
                      <div className="pointer-events-none opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0 transition-all duration-150 absolute left-full ml-3.5 px-3 py-1.5 rounded-full bg-[#11121A] text-white text-[11px] font-semibold whitespace-nowrap shadow-xl z-50 flex items-center gap-1.5">
                        <span>{item.label}</span>
                        {item.count !== undefined && (
                          <span className="text-indigo-300 font-mono-numbers">({item.count})</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Bottom User Avatar Circle + Logout */}
              <div className="flex flex-col items-center gap-2 pt-3 border-t border-white/15 w-full px-2">
                <div className="relative group flex items-center justify-center">
                  <div className="w-9 h-9 rounded-full bg-white/15 border-2 border-white/60 text-white font-display font-bold text-xs flex items-center justify-center select-none">
                    {userInitials}
                  </div>
                  <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-full ml-3.5 px-3.5 py-2 rounded-2xl bg-[#11121A] text-white text-[11px] whitespace-nowrap shadow-xl z-50">
                    <div className="font-bold">{currentUser.name}</div>
                    <div className="text-indigo-300 text-[10px]">
                      {currentUser.role === 'admin' ? 'Owner' : 'Kasir POS'}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  title="Keluar"
                  aria-label="Keluar"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-indigo-100/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </aside>

          {/* Main Workspace */}
          <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-7 pb-24 md:pb-8">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeMenu}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: BENTO_EASE }}
              >
                {activeMenu === 'dashboard' && (
                  <DashboardView
                    stats={stats}
                    profile={defaultProfile}
                    onCreateInvoice={() => {
                      setEditingInvoice(null);
                      setShowCreateModal(true);
                    }}
                    onOpenTracking={(code) => {
                      setTrackingCodeToOpen(code || '');
                      setTrackingPortalOpen(true);
                    }}
                    onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                    onPrintA5={(inv) => setPrintingA5Invoice(inv)}
                    onPrintThermal={(inv) => setPrintingThermalInvoice(inv)}
                    onNavigate={(menu) => setActiveMenu(menu)}
                  />
                )}

                {activeMenu === 'invoices' && (
                  <InvoicesListView
                    invoices={invoices}
                    profile={defaultProfile}
                    currentUser={currentUser}
                    onRefresh={loadAllData}
                    onCreateInvoice={() => {
                      setEditingInvoice(null);
                      setShowCreateModal(true);
                    }}
                    onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                    onPrintA5={(inv) => setPrintingA5Invoice(inv)}
                    onPrintThermal={(inv) => setPrintingThermalInvoice(inv)}
                  />
                )}

                {activeMenu === 'production' && (
                  <ProductionQueueView
                    invoices={invoices}
                    currentUser={currentUser}
                    onRefresh={loadAllData}
                    onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                  />
                )}

                {activeMenu === 'customers' && (
                  <CustomersView
                    customers={customers}
                    profile={defaultProfile}
                    currentUser={currentUser}
                    onRefresh={loadAllData}
                  />
                )}

                {activeMenu === 'finance' && (
                  <FinanceView
                    expenses={expenses}
                    incomes={incomes}
                    accounts={accounts}
                    transfers={transfers}
                    shifts={shifts}
                    invoices={invoices}
                    currentUser={currentUser}
                    profile={defaultProfile}
                    onRefresh={loadAllData}
                    onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                  />
                )}

                {activeMenu === 'inventory' && (
                  <InventoryCatalogView
                    catalog={catalog}
                    materials={materials}
                    stockMovements={stockMovements}
                    currentUser={currentUser}
                    profile={defaultProfile}
                    onRefresh={loadAllData}
                  />
                )}

                {activeMenu === 'reports' && (
                  <ReportsView
                    invoices={invoices}
                    expenses={expenses}
                    incomes={incomes}
                    accounts={accounts}
                    profile={defaultProfile}
                  />
                )}

                {activeMenu === 'settings' && (
                  <SettingsView
                    profile={defaultProfile}
                    currentUser={currentUser}
                    users={usersList}
                    statsSummary={{
                      invoicesCount: invoices.length,
                      customersCount: customers.length,
                      catalogCount: catalog.length,
                      materialsCount: materials.length,
                    }}
                    onRefresh={() => {
                      loadStoreProfile();
                      loadAllData();
                    }}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* MOBILE FLOATING PILL BOTTOM NAVBAR (< 768px) */}
      <nav
        aria-label="Navigasi Mobile"
        className="no-print md:hidden fixed bottom-3 inset-x-3 z-40 flex justify-center pointer-events-none"
      >
        <div className="floating-pill-dock pointer-events-auto w-full max-w-md rounded-full px-2 py-1.5 grid grid-cols-5 items-center gap-1">
          {[
            { key: 'dashboard', label: 'Beranda', icon: LayoutGrid },
            { key: 'invoices', label: 'Faktur', icon: FileText },
          ].map((item) => {
            const Icon = item.icon;
            const isActive = activeMenu === item.key;
            return (
              <button
                key={item.key}
                onClick={() => {
                  setActiveMenu(item.key);
                  setMobileSheetOpen(false);
                }}
                className={`relative flex flex-col items-center justify-center py-1.5 rounded-full transition-colors cursor-pointer ${
                  isActive ? 'text-[#5B4DF4]' : 'text-slate-500'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="mobileBottomPill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-indigo-50 rounded-full"
                  />
                )}
                <Icon className="w-4 h-4 relative z-10" />
                <span className="text-[10px] font-semibold mt-0.5 relative z-10 whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}

          {/* Center Floating Pill Primary Action (+) */}
          <div className="flex justify-center">
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={() => {
                setEditingInvoice(null);
                setShowCreateModal(true);
              }}
              className="btn-obsidian w-11 h-11 rounded-full flex items-center justify-center cursor-pointer shadow-lg"
              aria-label="Buat Invoice Baru"
            >
              <Plus className="w-5 h-5" />
            </motion.button>
          </div>

          <button
            onClick={() => {
              setActiveMenu('production');
              setMobileSheetOpen(false);
            }}
            className={`relative flex flex-col items-center justify-center py-1.5 rounded-full transition-colors cursor-pointer ${
              activeMenu === 'production' ? 'text-[#5B4DF4]' : 'text-slate-500'
            }`}
          >
            {activeMenu === 'production' && (
              <motion.div
                layoutId="mobileBottomPill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 bg-indigo-50 rounded-full"
              />
            )}
            <Layers className="w-4 h-4 relative z-10" />
            <span className="text-[10px] font-semibold mt-0.5 relative z-10 whitespace-nowrap">
              Produksi
            </span>
          </button>

          <button
            onClick={() => setMobileSheetOpen(!mobileSheetOpen)}
            className={`relative flex flex-col items-center justify-center py-1.5 rounded-full transition-colors cursor-pointer ${
              mobileSheetOpen || ['customers', 'finance', 'inventory', 'reports', 'settings'].includes(activeMenu)
                ? 'text-[#5B4DF4]'
                : 'text-slate-500'
            }`}
          >
            <Package className="w-4 h-4 relative z-10" />
            <span className="text-[10px] font-semibold mt-0.5 relative z-10 whitespace-nowrap">
              Lainnya
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile Bottom Sheet Drawer */}
      <AnimatePresence>
        {mobileSheetOpen && (
          <motion.div
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => setMobileSheetOpen(false)}
            className="no-print md:hidden fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-xs flex items-end p-3"
          >
            <motion.div
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="bento-card w-full rounded-[28px] p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-slate-900 text-base">Menu Lengkap</h3>
                  <p className="text-[11px] text-slate-500">
                    {currentUser.name} · {currentUser.role === 'admin' ? 'Owner' : 'Kasir POS'}
                  </p>
                </div>
                <button
                  onClick={() => setMobileSheetOpen(false)}
                  className="neu-btn p-2 rounded-full text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                {[
                  { key: 'customers', label: 'Pelanggan', icon: Users, color: 'text-[#5B4DF4]' },
                  { key: 'finance', label: 'Keuangan', icon: Wallet, color: 'text-emerald-600' },
                  { key: 'inventory', label: 'Produk & Stok', icon: Package, color: 'text-amber-600' },
                  { key: 'reports', label: 'Laporan', icon: BarChart3, color: 'text-sky-600' },
                  { key: 'settings', label: 'Pengaturan', icon: Settings, color: 'text-slate-700' },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = activeMenu === item.key;
                  return (
                    <button
                      key={item.key}
                      onClick={() => {
                        setActiveMenu(item.key);
                        setMobileSheetOpen(false);
                      }}
                      className={`p-3 rounded-2xl flex flex-col items-center gap-1.5 font-semibold cursor-pointer ${
                        active ? 'neu-btn-primary text-white' : 'neu-btn text-slate-700'
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${active ? 'text-white' : item.color}`} />
                      <span className="text-[11px]">{item.label}</span>
                    </button>
                  );
                })}
                <button
                  onClick={() => {
                    setMobileSheetOpen(false);
                    handleLogout();
                  }}
                  className="neu-btn p-3 rounded-2xl flex flex-col items-center gap-1.5 font-semibold text-rose-600 cursor-pointer"
                >
                  <LogOut className="w-5 h-5" />
                  <span className="text-[11px]">Keluar</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODALS */}
      <AnimatePresence>
        {(showCreateModal || editingInvoice) && (
          <CreateInvoiceModal
            currentUser={currentUser}
            profile={defaultProfile}
            accounts={accounts}
            customers={customers}
            catalog={catalog}
            editingInvoice={editingInvoice}
            onClose={() => {
              setShowCreateModal(false);
              setEditingInvoice(null);
            }}
            onSuccess={handleInvoiceSaved}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedInvoice && (
          <InvoiceDetailModal
            invoice={selectedInvoice}
            profile={defaultProfile}
            accounts={accounts}
            currentUser={currentUser}
            onClose={() => setSelectedInvoice(null)}
            onRefresh={() => {
              loadAllData();
              api.getInvoice(selectedInvoice.id).then((fresh) => setSelectedInvoice(fresh));
            }}
            onDeleted={() => {
              setSelectedInvoice(null);
              loadAllData();
            }}
            onEditInvoice={(inv) => {
              setSelectedInvoice(null);
              setEditingInvoice(inv);
            }}
            onDuplicated={(dupInv) => {
              loadAllData();
              setSelectedInvoice(dupInv);
            }}
            onPrintA5={(inv) => setPrintingA5Invoice(inv)}
            onPrintThermal={(inv) => setPrintingThermalInvoice(inv)}
          />
        )}
      </AnimatePresence>

      {printingA5Invoice && (
        <InvoiceA5Print
          invoice={printingA5Invoice}
          profile={defaultProfile}
          onClose={() => setPrintingA5Invoice(null)}
        />
      )}

      {printingThermalInvoice && (
        <ThermalReceiptPrint
          invoice={printingThermalInvoice}
          profile={defaultProfile}
          onClose={() => setPrintingThermalInvoice(null)}
        />
      )}
    </div>
  );
}
