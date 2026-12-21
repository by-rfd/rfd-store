export function formatRupiah(value: number | undefined | null): string {
  if (value === undefined || value === null || isNaN(value)) return 'Rp 0';
  return 'Rp ' + Math.round(value).toLocaleString('id-ID');
}

export function formatDate(dateStr: string | undefined | null): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

export function formatDateTime(dateStr: string | undefined | null): string {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) + ' WIB';
  } catch {
    return dateStr;
  }
}

export function cleanPhone(phone: string): string {
  let cleaned = phone.replace(/[^0-9]/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '62' + cleaned.slice(1);
  }
  return cleaned;
}

export function generateWhatsAppLink(phone: string, text: string): string {
  const clean = cleanPhone(phone);
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`;
}

export function generateEmailLink(email: string, subject: string, body: string): string {
  const to = (email || '').trim();
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// Terbilang dalam Bahasa Indonesia (contoh: 300000 -> "Tiga Ratus Ribu Rupiah")
export function terbilang(n: number): string {
  const bilangan = [
    '',
    'Satu',
    'Dua',
    'Tiga',
    'Empat',
    'Lima',
    'Enam',
    'Tujuh',
    'Delapan',
    'Sembilan',
    'Sepuluh',
    'Sebelas'
  ];

  const roundN = Math.round(Math.abs(n));
  if (roundN === 0) return 'Nol Rupiah';

  function sebut(x: number): string {
    if (x < 12) {
      return bilangan[x];
    } else if (x < 20) {
      return sebut(x - 10) + ' Belas';
    } else if (x < 100) {
      return sebut(Math.floor(x / 10)) + ' Puluh ' + sebut(x % 10);
    } else if (x < 200) {
      return 'Seratus ' + sebut(x - 100);
    } else if (x < 1000) {
      return sebut(Math.floor(x / 100)) + ' Ratus ' + sebut(x % 100);
    } else if (x < 2000) {
      return 'Seribu ' + sebut(x - 1000);
    } else if (x < 1000000) {
      return sebut(Math.floor(x / 1000)) + ' Ribu ' + sebut(x % 1000);
    } else if (x < 1000000000) {
      return sebut(Math.floor(x / 1000000)) + ' Juta ' + sebut(x % 1000000);
    } else if (x < 1000000000000) {
      return sebut(Math.floor(x / 1000000000)) + ' Miliar ' + sebut(x % 1000000000);
    } else {
      return sebut(Math.floor(x / 1000000000000)) + ' Triliun ' + sebut(x % 1000000000000);
    }
  }

  const hasil = sebut(roundN).replace(/\s+/g, ' ').trim();
  return (hasil ? hasil : 'Nol') + ' Rupiah';
}

export function getProductionStatusLabel(status: string): { label: string; color: string; bg: string } {
  switch (status) {
    case 'wait_confirm':
      return { label: 'Menunggu Konfirmasi', color: 'text-amber-700', bg: 'bg-amber-50 border-amber-200' };
    case 'wait_dp':
      return { label: 'Menunggu DP', color: 'text-orange-700', bg: 'bg-orange-50 border-orange-200' };
    case 'queued':
      return { label: 'Antrean Produksi', color: 'text-sky-700', bg: 'bg-sky-50 border-sky-200' };
    case 'in_progress':
      return { label: 'Sedang Dikerjakan', color: 'text-blue-700', bg: 'bg-blue-50 border-blue-200' };
    case 'finishing':
      return { label: 'Proses Finishing', color: 'text-purple-700', bg: 'bg-purple-50 border-purple-200' };
    case 'ready_pickup':
      return { label: 'Siap Diambil', color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' };
    case 'delivering':
      return { label: 'Sedang Dikirim', color: 'text-teal-700', bg: 'bg-teal-50 border-teal-200' };
    case 'completed':
      return { label: 'Selesai', color: 'text-emerald-800', bg: 'bg-emerald-100 border-emerald-300' };
    case 'canceled':
      return { label: 'Dibatalkan', color: 'text-rose-700', bg: 'bg-rose-50 border-rose-200' };
    default:
      return { label: status, color: 'text-slate-700', bg: 'bg-slate-100 border-slate-200' };
  }
}

export function getPaymentStatusLabel(status: string): { label: string; color: string; bg: string } {
  switch (status) {
    case 'paid':
      return { label: 'LUNAS', color: 'text-emerald-800', bg: 'bg-emerald-50 border-emerald-300' };
    case 'dp':
      return { label: 'DP TERBAYAR', color: 'text-amber-800', bg: 'bg-amber-50 border-amber-300' };
    case 'partial':
      return { label: 'SEBAGIAN', color: 'text-blue-800', bg: 'bg-blue-50 border-blue-300' };
    case 'unpaid':
      return { label: 'BELUM BAYAR', color: 'text-rose-700', bg: 'bg-rose-50 border-rose-300' };
    case 'canceled':
      return { label: 'DIBATALKAN', color: 'text-slate-600', bg: 'bg-slate-100 border-slate-300' };
    default:
      return { label: status, color: 'text-slate-700', bg: 'bg-slate-100 border-slate-200' };
  }
}
