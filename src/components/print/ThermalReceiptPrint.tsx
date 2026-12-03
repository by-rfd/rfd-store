import React from 'react';
import { Invoice, StoreProfile } from '../../types';
import { formatRupiah, formatDateTime, getPaymentStatusLabel } from '../../utils/formatters';
import { Printer, X, Info } from 'lucide-react';

interface Props {
  invoice: Invoice;
  profile: StoreProfile;
  onClose: () => void;
}

export const ThermalReceiptPrint: React.FC<Props> = ({ invoice, profile, onClose }) => {
  const handlePrint = () => {
    window.print();
  };

  const statusInfo = getPaymentStatusLabel(invoice.paymentStatus);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/45 backdrop-blur-sm flex justify-center p-4">
      <div className="relative flex flex-col items-center max-w-md w-full my-auto">
        {/* Print Control Bar (Floating Pill) */}
        <div className="no-print bento-card rounded-full px-5 py-3 w-full mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="neu-icon-well p-2 text-teal-600 rounded-full">
              <Printer className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-slate-900 text-sm">Struk Thermal {profile.thermalWidth || 58} mm</h3>
              <p className="text-[11px] text-slate-500">Siap cetak pada printer thermal</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="neu-btn-emerald text-white font-semibold text-xs px-4 py-2 rounded-full flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak
            </button>
            <button
              onClick={onClose}
              className="neu-btn text-slate-600 text-xs p-2 rounded-full cursor-pointer"
              title="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Note about 58mm driver */}
        <div className="no-print bento-card-flat w-full mb-4 p-3 rounded-2xl flex items-start gap-2 text-xs text-slate-600">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600" />
          <span>
            <strong className="text-slate-800">Panduan {profile.thermalWidth || 58}mm:</strong> Pilih printer thermal Anda, atur lebar kertas {profile.thermalWidth || 58}mm, margin None, dan nonaktifkan header/footer browser.
          </span>
        </div>

        {/* Thermal Container */}
        <div className="print-area print-thermal-58 preview-thermal-container font-sans p-3 text-slate-900 border border-slate-300 rounded shadow-md text-[11px] leading-tight">
          {/* Shop Header */}
          <div className="text-center pb-2 mb-2 border-b border-dashed border-slate-400">
            {profile.logoUrl && (
              <img
                src={profile.logoUrl}
                alt={profile.name}
                className="w-10 h-10 object-contain mx-auto mb-1 grayscale"
                referrerPolicy="no-referrer"
              />
            )}
            <div className="font-display font-extrabold text-sm tracking-wide uppercase">{profile.name}</div>
            <div className="text-[10px] text-slate-600">{profile.tagline}</div>
            <div className="text-[9px] text-slate-500 leading-none mt-0.5">{profile.address}</div>
            <div className="text-[9px] text-slate-600 font-mono-numbers mt-0.5">WA: {profile.whatsapp}</div>
          </div>

          {/* Invoice Info */}
          <div className="text-[10px] space-y-0.5 pb-2 mb-2 border-b border-dashed border-slate-400">
            <div className="flex justify-between">
              <span>No. Inv:</span>
              <span className="font-display font-bold">{invoice.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>Waktu:</span>
              <span className="font-mono-numbers">{formatDateTime(invoice.date)}</span>
            </div>
            <div className="flex justify-between">
              <span>Kasir:</span>
              <span>{invoice.orderTakerName}</span>
            </div>
            <div className="flex justify-between">
              <span>Pelanggan:</span>
              <span className="font-display font-bold">{invoice.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span>No. Telp:</span>
              <span className="font-mono-numbers">{invoice.customerPhone}</span>
            </div>
          </div>

          {/* Items Breakdown */}
          <div className="pb-2 mb-2 border-b border-dashed border-slate-400 space-y-1.5 text-[10px]">
            {invoice.items.map((it) => (
              <div key={it.id}>
                <div className="font-display font-bold">{it.name}</div>
                {it.description && (
                  <div className="text-[9px] text-slate-600">{it.description}</div>
                )}
                <div className="flex justify-between text-slate-700 font-mono-numbers">
                  <span>
                    {it.quantity} {it.unit} x {formatRupiah(it.unitPrice)}
                  </span>
                  <span className="font-bold text-slate-900">{formatRupiah(it.subtotal)}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Calculation */}
          <div className="space-y-0.5 pb-2 mb-2 border-b border-dashed border-slate-400 text-[10px]">
            <div className="flex justify-between font-mono-numbers">
              <span>Subtotal:</span>
              <span>{formatRupiah(invoice.subtotal)}</span>
            </div>
            {invoice.globalDiscountAmount > 0 && (
              <div className="flex justify-between font-mono-numbers">
                <span>Diskon:</span>
                <span>-{formatRupiah(invoice.globalDiscountAmount)}</span>
              </div>
            )}
            {invoice.designFee > 0 && (
              <div className="flex justify-between font-mono-numbers">
                <span>Biaya Desain:</span>
                <span>+{formatRupiah(invoice.designFee)}</span>
              </div>
            )}
            {invoice.finishingFee > 0 && (
              <div className="flex justify-between font-mono-numbers">
                <span>Finishing:</span>
                <span>+{formatRupiah(invoice.finishingFee)}</span>
              </div>
            )}
            {invoice.shippingFee > 0 && (
              <div className="flex justify-between font-mono-numbers">
                <span>Ongkir:</span>
                <span>+{formatRupiah(invoice.shippingFee)}</span>
              </div>
            )}
            <div className="flex justify-between font-display font-extrabold text-xs pt-0.5 border-t border-slate-300 tabular-nums">
              <span>TOTAL TAGIHAN:</span>
              <span>{formatRupiah(invoice.grandTotal)}</span>
            </div>
            <div className="flex justify-between text-emerald-800 font-mono-numbers font-semibold">
              <span>Total Dibayar:</span>
              <span>{formatRupiah(invoice.totalPaid)}</span>
            </div>
            <div className="flex justify-between font-display font-extrabold text-rose-800 pt-0.5 border-t border-slate-300 tabular-nums">
              <span>SISA TAGIHAN:</span>
              <span>{formatRupiah(invoice.remainingBalance)}</span>
            </div>
            <div className="flex justify-between pt-1">
              <span>Status:</span>
              <span className="font-display font-extrabold underline uppercase">{statusInfo.label}</span>
            </div>
          </div>

          {/* Payments detail */}
          {invoice.payments?.length > 0 && (
            <div className="text-[9px] pb-2 mb-2 border-b border-dashed border-slate-400">
              <div className="font-bold mb-0.5">Riwayat Pembayaran:</div>
              {invoice.payments.map((p, idx) => (
                <div key={idx} className="flex justify-between text-slate-600 font-mono-numbers">
                  <span>{p.method.toUpperCase()} ({formatRupiah(p.amount)})</span>
                  <span>{p.status}</span>
                </div>
              ))}
            </div>
          )}

          {/* Tracking & Footer */}
          <div className="text-center text-[9px] space-y-1">
            <div className="p-1.5 bg-slate-100 rounded border border-slate-300">
              <div className="font-bold">KODE LACAK PESANAN:</div>
              <div className="font-display text-xs font-extrabold tracking-widest">{invoice.trackingCode}</div>
              <div className="text-[8px] text-slate-500">Lacak progres cetak di portal website</div>
            </div>
            <p className="pt-1 text-slate-600">{profile.footerReceipt}</p>
            <p className="text-[8px] text-slate-400">*** SIMPAN STRUK INI SEBAGAI BUKTI ***</p>
          </div>
        </div>
      </div>
    </div>
  );
};
