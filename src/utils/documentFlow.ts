import { DocumentStage, Invoice, StoreProfile } from '../types';
import { formatDate, formatRupiah, getProductionStatusLabel } from './formatters';

export interface DocumentStageMeta {
  key: DocumentStage;
  step: number;
  shortLabel: string;
  label: string;
  docTitle: string;
  prefix: string;
  description: string;
  textColor: string;
  accentBg: string;
  ringColor: string;
}

export const DOCUMENT_STAGES: DocumentStageMeta[] = [
  {
    key: 'sales_order',
    step: 1,
    shortLabel: 'Sales Order',
    label: 'Sales Order (SO)',
    docTitle: 'SALES ORDER',
    prefix: 'SO',
    description: 'Pesanan masuk & rincian harga disepakati',
    textColor: 'text-slate-700',
    accentBg: 'bg-slate-900',
    ringColor: 'ring-slate-300',
  },
  {
    key: 'down_payment',
    step: 2,
    shortLabel: 'Uang Muka (DP)',
    label: 'Bukti Uang Muka (DP)',
    docTitle: 'BUKTI UANG MUKA (DP)',
    prefix: 'DP',
    description: 'Pembayaran DP diterima sebagai tanda jadi produksi',
    textColor: 'text-amber-700',
    accentBg: 'bg-amber-500',
    ringColor: 'ring-amber-200',
  },
  {
    key: 'invoice',
    step: 3,
    shortLabel: 'Invoice',
    label: 'Invoice / Tagihan',
    docTitle: 'INVOICE TAGIHAN',
    prefix: 'INV',
    description: 'Tagihan resmi sisa pembayaran diterbitkan',
    textColor: 'text-[#5B4DF4]',
    accentBg: 'bg-[#5B4DF4]',
    ringColor: 'ring-indigo-200',
  },
  {
    key: 'sales_invoice',
    step: 4,
    shortLabel: 'Faktur Penjualan',
    label: 'Faktur Penjualan (Lunas)',
    docTitle: 'FAKTUR PENJUALAN',
    prefix: 'FPJ',
    description: 'Pembayaran lunas, faktur resmi selesai',
    textColor: 'text-emerald-700',
    accentBg: 'bg-emerald-600',
    ringColor: 'ring-emerald-200',
  },
];

export function getDocumentStageMeta(stage: DocumentStage): DocumentStageMeta {
  return DOCUMENT_STAGES.find((s) => s.key === stage) || DOCUMENT_STAGES[0];
}

export function getDocumentStageIndex(stage: DocumentStage): number {
  const idx = DOCUMENT_STAGES.findIndex((s) => s.key === stage);
  return idx >= 0 ? idx : 0;
}

export function getEffectiveDocumentStage(inv: Partial<Invoice>): DocumentStage {
  if (inv.isCanceled || inv.paymentStatus === 'canceled') {
    return inv.documentStage || 'sales_order';
  }
  const grandTotal = Number(inv.grandTotal) || 0;
  const totalPaid = Number(inv.totalPaid) || 0;
  const remaining = inv.remainingBalance !== undefined ? Number(inv.remainingBalance) : Math.max(0, grandTotal - totalPaid);

  if (inv.paymentStatus === 'paid' || (grandTotal > 0 && remaining <= 0 && totalPaid > 0)) {
    return 'sales_invoice';
  }
  if (inv.documentStage === 'sales_invoice') {
    return remaining <= 0 ? 'sales_invoice' : 'invoice';
  }
  if (inv.documentStage === 'invoice') {
    return 'invoice';
  }
  if (totalPaid > 0 || inv.paymentStatus === 'dp' || inv.paymentStatus === 'partial' || inv.documentStage === 'down_payment') {
    return 'down_payment';
  }
  return 'sales_order';
}

export function getStageDisplayNumber(inv: Partial<Invoice>, stage: DocumentStage): string {
  const baseNo = inv.invoiceNumber || '000/RFD';
  const soNo = inv.salesOrderNumber || `SO-${baseNo}`;
  switch (stage) {
    case 'sales_order':
      return soNo;
    case 'down_payment':
      return `DP-${baseNo}`;
    case 'invoice':
      return `INV-${baseNo}`;
    case 'sales_invoice':
    default:
      return baseNo;
  }
}

export function normalizeBaseUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(/\/+$/, '');
  }
  return `https://${trimmed.replace(/\/+$/, '')}`;
}

export function extractHostname(urlOrHost?: string): string {
  const normalized = normalizeBaseUrl(urlOrHost);
  if (!normalized) return '';
  try {
    return new URL(normalized).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Checks whether the current browser location should render the standalone
 * public Tracking Portal (without admin login or sidebar).
 */
export function detectStandaloneTrackingMode(profileTrackingUrl?: string): {
  isTracking: boolean;
  initialCode: string;
} {
  if (typeof window === 'undefined') {
    return { isTracking: false, initialCode: '' };
  }

  const params = new URLSearchParams(window.location.search);
  const lowerParams = new Map<string, string>();
  params.forEach((value, key) => {
    lowerParams.set(key.toLowerCase(), value);
  });

  const queryCode = (
    lowerParams.get('lacak') ||
    lowerParams.get('kode') ||
    lowerParams.get('code') ||
    lowerParams.get('track') ||
    ''
  ).trim();

  const pathname = window.location.pathname.toLowerCase();
  const hostname = window.location.hostname.toLowerCase();
  const envMode = String(import.meta.env.VITE_APP_MODE || '').toLowerCase();
  const envDomainHost = extractHostname(import.meta.env.VITE_TRACKING_DOMAIN);
  const profileDomainHost = extractHostname(profileTrackingUrl);

  const isTrackingPath =
    pathname === '/lacak' ||
    pathname.startsWith('/lacak/') ||
    pathname === '/track' ||
    pathname.startsWith('/track/');

  let pathCode = '';
  if (pathname.startsWith('/lacak/') || pathname.startsWith('/track/')) {
    pathCode = decodeURIComponent(pathname.split('/')[2] || '').trim();
  }

  const modeParam = (lowerParams.get('mode') || '').toLowerCase();
  const isTrackingQuery =
    modeParam === 'lacak' ||
    modeParam === 'track' ||
    lowerParams.has('lacak') ||
    lowerParams.has('track') ||
    lowerParams.has('kode');

  const isTrackingSubdomain =
    hostname.startsWith('lacak.') ||
    hostname.startsWith('track.') ||
    hostname.startsWith('cek.') ||
    (Boolean(envDomainHost) && hostname === envDomainHost) ||
    (Boolean(profileDomainHost) && hostname === profileDomainHost);

  const isTracking =
    envMode === 'tracking' || isTrackingSubdomain || isTrackingPath || isTrackingQuery;

  return {
    isTracking,
    initialCode: queryCode || pathCode,
  };
}

/**
 * Generates a direct link to the public Tracking Portal.
 * Uses the configured custom domain/URL if set, otherwise defaults to /?lacak.
 */
export function getTrackingPortalUrl(trackingCode: string, profile?: Partial<StoreProfile> | null): string {
  const configuredBase =
    normalizeBaseUrl(profile?.trackingPortalUrl) ||
    normalizeBaseUrl(import.meta.env.VITE_TRACKING_DOMAIN);

  const code = (trackingCode || '').trim();
  if (configuredBase) {
    if (!code) return configuredBase;
    const sep = configuredBase.includes('?') ? '&' : '/?';
    const paramKey = configuredBase.toLowerCase().includes('lacak') && configuredBase.includes('?') ? 'kode' : 'lacak';
    return `${configuredBase}${sep}${paramKey}=${encodeURIComponent(code)}`;
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return code ? `${origin}/?lacak=${encodeURIComponent(code)}` : `${origin}/?lacak`;
}

export function buildDocumentShareContent(
  invoice: Invoice,
  profile: StoreProfile,
  stage: DocumentStage
): { subject: string; message: string; trackingUrl: string; docNumber: string } {
  const meta = getDocumentStageMeta(stage);
  const docNumber = getStageDisplayNumber(invoice, stage);
  const trackingUrl = getTrackingPortalUrl(invoice.trackingCode, profile);
  const prod = getProductionStatusLabel(invoice.productionStatus);

  const itemsList = (invoice.items || [])
    .slice(0, 8)
    .map((it) => `• ${it.name} (${it.quantity} ${it.unit}) — ${formatRupiah(it.subtotal)}`)
    .join('\n');

  const bankLines = (profile.bankAccounts || [])
    .map((b) => `• ${b.bank}: ${b.accountNumber} a.n ${b.holderName}`)
    .join('\n');

  let intro = '';
  let closing = '';
  let subject = '';

  switch (stage) {
    case 'sales_order':
      subject = `Sales Order ${docNumber} — ${profile.name}`;
      intro = `Berikut kami kirimkan *Sales Order (SO)* untuk pesanan Anda di *${profile.name}*. Mohon periksa kembali rincian pesanan di bawah ini.`;
      closing = bankLines
        ? `Untuk memulai proses produksi, silakan lakukan pembayaran Uang Muka (DP) ke rekening resmi berikut:\n${bankLines}`
        : `Silakan konfirmasi pesanan ini agar segera kami proses ke tahap produksi.`;
      break;
    case 'down_payment':
      subject = `Bukti Uang Muka (DP) ${docNumber} — ${profile.name}`;
      intro = `Terima kasih! Pembayaran *Uang Muka (DP)* pesanan Anda di *${profile.name}* telah kami terima dan pesanan siap diproses.`;
      closing = `Sisa tagihan sebesar *${formatRupiah(invoice.remainingBalance)}* akan ditagihkan pada saat Invoice / pengambilan barang.`;
      break;
    case 'invoice':
      subject = `Invoice Tagihan ${docNumber} — ${profile.name}`;
      intro = `Berikut kami kirimkan *Invoice Tagihan* resmi dari *${profile.name}* beserta rincian DP yang sudah masuk dan sisa tagihan.`;
      closing =
        invoice.remainingBalance > 0 && bankLines
          ? `Mohon lakukan pelunasan sisa tagihan sebesar *${formatRupiah(invoice.remainingBalance)}* ke rekening:\n${bankLines}\n\nSetelah lunas, kami akan mengirimkan *Faktur Penjualan (Lunas)*.`
          : `Setelah pembayaran diverifikasi, kami akan mengirimkan *Faktur Penjualan (Lunas)*.`;
      break;
    case 'sales_invoice':
    default:
      subject = `Faktur Penjualan (LUNAS) ${docNumber} — ${profile.name}`;
      intro = `Terima kasih! Pembayaran pesanan Anda di *${profile.name}* telah *LUNAS*. Berikut adalah *Faktur Penjualan* resmi sebagai bukti transaksi sah.`;
      closing = `Terima kasih telah mempercayakan kebutuhan cetak Anda kepada *${profile.name}*.`;
      break;
  }

  const lines = [
    `Halo *${invoice.customerName}*,`,
    '',
    intro,
    '',
    `*Jenis Dokumen:* ${meta.label}`,
    `*No. Dokumen:* ${docNumber}`,
    `*Tanggal:* ${formatDate(invoice.date)}`,
    `*Kode Lacak:* ${invoice.trackingCode}`,
    `*Status Produksi:* ${prod.label}`,
    '',
    `*Rincian Item:*`,
    itemsList || '• Jasa Percetakan',
    '',
    `*Total Tagihan:* ${formatRupiah(invoice.grandTotal)}`,
    `*Sudah Dibayar:* ${formatRupiah(invoice.totalPaid)}`,
    `*Sisa Tagihan:* ${invoice.remainingBalance > 0 ? formatRupiah(invoice.remainingBalance) : 'LUNAS (Rp 0)'}`,
    '',
    closing,
    '',
    `Lacak progres cetak & unggah file desain kapan saja di:`,
    trackingUrl,
    '',
    `Salam hangat,`,
    `*${profile.name}*`,
    profile.phone ? `Telp/WA: ${profile.phone}` : '',
  ].filter((l) => l !== undefined && l !== null);

  return {
    subject,
    message: lines.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
    trackingUrl,
    docNumber,
  };
}
