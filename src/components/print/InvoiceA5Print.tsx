import React, { useState } from 'react';
import { Invoice, StoreProfile } from '../../types';
import { formatRupiah, formatDate, formatDateTime, terbilang } from '../../utils/formatters';
import { Printer, X, RectangleVertical, RectangleHorizontal } from 'lucide-react';

interface Props {
  invoice: Invoice;
  profile: StoreProfile;
  onClose: () => void;
}

export const InvoiceA5Print: React.FC<Props> = ({ invoice, profile, onClose }) => {
  const [showBankInfo, setShowBankInfo] = useState(true);
  const [showSignature, setShowSignature] = useState(true);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(
    profile.a5Orientation || 'portrait'
  );

  const handlePrint = () => {
    window.print();
  };

  const totalQty = invoice.items.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0);
  const isLandscape = orientation === 'landscape';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/45 backdrop-blur-sm flex justify-center p-3 sm:p-5">
      {/* Dynamic @page orientation for browser printing */}
      <style>{`
        @media print {
          @page {
            size: A5 ${orientation};
            margin: 5mm;
          }
        }
      `}</style>

      <div className="relative flex flex-col items-center max-w-5xl w-full my-auto">
        {/* Print Controls Bar */}
        <div className="no-print bento-card rounded-3xl sm:rounded-full px-5 py-3 w-full mb-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="neu-icon-well p-2 text-indigo-600 rounded-full">
              <Printer className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-slate-900 text-sm">
                Faktur Penjualan A5 {isLandscape ? 'Landscape (210 x 148 mm)' : 'Portrait (148 x 210 mm)'}
              </h3>
              <p className="text-slate-500 text-[11px]">
                Format faktur resmi {profile.name} siap cetak
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Orientation Selector Pill */}
            <div className="neu-inset p-1 rounded-full inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setOrientation('portrait')}
                className={`px-3 py-1.5 rounded-full font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                  !isLandscape
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="A5 Portrait (148 x 210 mm)"
              >
                <RectangleVertical className="w-3.5 h-3.5" />
                <span>Portrait</span>
              </button>
              <button
                type="button"
                onClick={() => setOrientation('landscape')}
                className={`px-3 py-1.5 rounded-full font-semibold flex items-center gap-1.5 cursor-pointer transition-all ${
                  isLandscape
                    ? 'bg-white text-indigo-600 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="A5 Landscape (210 x 148 mm)"
              >
                <RectangleHorizontal className="w-3.5 h-3.5" />
                <span>Landscape</span>
              </button>
            </div>

            <label className="neu-btn flex items-center gap-1.5 cursor-pointer px-3.5 py-2 rounded-full text-slate-700 font-medium">
              <input
                type="checkbox"
                checked={showBankInfo}
                onChange={(e) => setShowBankInfo(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-0"
              />
              Rekening
            </label>
            <label className="neu-btn flex items-center gap-1.5 cursor-pointer px-3.5 py-2 rounded-full text-slate-700 font-medium">
              <input
                type="checkbox"
                checked={showSignature}
                onChange={(e) => setShowSignature(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-0"
              />
              Tanda Tangan
            </label>

            <button
              onClick={handlePrint}
              className="neu-btn-primary text-white font-semibold px-4 py-2 rounded-full flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Cetak Sekarang
            </button>
            <button
              onClick={onClose}
              className="neu-btn text-slate-600 p-2 rounded-full cursor-pointer"
              title="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scroll wrapper for Landscape on narrow viewports */}
        <div className="w-full overflow-x-auto pb-2 flex justify-center">
          {/* Printable Canvas A5 Portrait (148x210mm) or Landscape (210x148mm) */}
          <div
            className={`print-area print-a5 preview-a5-container font-sans rounded-xl bg-white text-slate-900 border border-slate-300 shadow-2xl relative leading-tight shrink-0 ${
              isLandscape
                ? 'print-a5-landscape preview-a5-landscape p-5 text-[9.5px]'
                : 'p-6 text-[10px]'
            }`}
          >
            {/* Header Section */}
            <div
              className={`flex justify-between items-start border-b-2 border-slate-900 ${
                isLandscape ? 'pb-2 mb-2' : 'pb-2.5 mb-2.5'
              }`}
            >
              {/* Left: Store Branding */}
              <div className="flex items-start gap-3">
                {profile.logoUrl ? (
                  <div className="flex flex-col items-center">
                    <img
                      src={profile.logoUrl}
                      alt={profile.name}
                      className="w-12 h-12 object-contain rounded"
                      referrerPolicy="no-referrer"
                    />
                    <div className="text-[8.5px] font-sans italic text-slate-600 mt-0.5">
                      {profile.tagline}
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center">
                    <div className="flex items-center font-display font-black tracking-tight">
                      <span className="text-2xl text-sky-500 font-extrabold italic">rfd</span>
                      <span className="ml-1 bg-pink-600 text-white text-sm px-2 py-0.5 rounded-lg uppercase tracking-wider font-extrabold shadow-sm">
                        store
                      </span>
                    </div>
                    <div className="text-[7px] text-slate-400 font-semibold tracking-widest uppercase mt-0.5">
                      Managed by RFD
                    </div>
                    <div className="text-[8.5px] font-sans italic text-slate-600 mt-0.5">
                      {profile.tagline}
                    </div>
                  </div>
                )}

                {/* Shop address and title */}
                <div className="pl-2.5 border-l border-slate-300">
                  <div className="font-display font-extrabold text-[15px] tracking-tight uppercase text-slate-900 leading-none">
                    FAKTUR PENJUALAN
                  </div>
                  <div className="font-display font-bold text-xs text-indigo-700 uppercase tracking-tight mt-0.5">
                    {profile.name}
                  </div>
                  <p
                    className={`text-[9px] text-slate-600 leading-tight mt-0.5 ${
                      isLandscape ? 'max-w-[290px]' : 'max-w-[210px]'
                    }`}
                  >
                    {profile.address}
                  </p>
                  <div className="text-[9px] text-slate-700 font-mono-numbers font-semibold mt-0.5">
                    {profile.phone}
                  </div>
                  <div className="text-[8.5px] text-indigo-700 font-medium">
                    {profile.website}
                  </div>
                </div>
              </div>

              {/* Right: Invoice Metadata Aligned */}
              <div className="text-right text-[9.5px] font-sans">
                <table className="text-left border-collapse inline-block text-[9.5px]">
                  <tbody>
                    <tr>
                      <td className="pr-1.5 text-slate-500 font-medium">No Transaksi</td>
                      <td className="pr-1.5 text-slate-400">:</td>
                      <td className="font-display font-extrabold text-slate-900 tabular-nums">
                        {invoice.invoiceNumber}
                      </td>
                    </tr>
                    <tr>
                      <td className="pr-1.5 text-slate-500 font-medium">Tanggal</td>
                      <td className="pr-1.5 text-slate-400">:</td>
                      <td className="font-mono-numbers text-slate-800">{formatDateTime(invoice.date)}</td>
                    </tr>
                    <tr>
                      <td className="pr-1.5 text-slate-500 font-medium">Pelanggan</td>
                      <td className="pr-1.5 text-slate-400">:</td>
                      <td className="font-display font-bold text-slate-900">{invoice.customerName}</td>
                    </tr>
                    <tr>
                      <td className="pr-1.5 text-slate-500 font-medium">Alamat</td>
                      <td className="pr-1.5 text-slate-400">:</td>
                      <td className="text-slate-700 max-w-[160px] truncate">{invoice.customerAddress || '-'}</td>
                    </tr>
                    <tr>
                      <td className="pr-1.5 text-slate-500 font-medium">Kasir / Sales</td>
                      <td className="pr-1.5 text-slate-400">:</td>
                      <td className="text-slate-800 font-medium">{invoice.orderTakerName}</td>
                    </tr>
                    <tr>
                      <td className="pr-1.5 text-slate-500 font-medium">Kode Lacak</td>
                      <td className="pr-1.5 text-slate-400">:</td>
                      <td className="font-display font-extrabold text-indigo-700 tracking-wide">
                        {invoice.trackingCode}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Table Items */}
            <div className={isLandscape ? 'mb-1.5' : 'mb-2'}>
              <table className="w-full text-left text-[9.5px] border-collapse">
                <thead>
                  <tr className="border-t-2 border-b-2 border-slate-900 text-slate-900 font-display font-bold uppercase text-[9px] tracking-tight">
                    <th className="py-1 w-6 text-center">No</th>
                    <th className="py-1">Nama Item</th>
                    <th className="py-1">Info / Keterangan</th>
                    <th className="py-1 text-center w-9">Jml</th>
                    <th className="py-1 text-center w-12">Satuan</th>
                    <th className="py-1 text-right w-20">Harga</th>
                    <th className="py-1 text-right w-16">Disc.</th>
                    <th className="py-1 text-right w-24">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {invoice.items.map((item, idx) => {
                    const lineDisc =
                      item.discountType === 'percent'
                        ? (item.unitPrice * item.quantity * item.discountValue) / 100
                        : item.discountValue;

                    return (
                      <tr key={item.id} className="align-top">
                        <td className={`${isLandscape ? 'py-1' : 'py-1.5'} text-center text-slate-500 font-mono-numbers`}>
                          {idx + 1}
                        </td>
                        <td className={`${isLandscape ? 'py-1' : 'py-1.5'} pr-1`}>
                          <div className="font-display font-bold text-slate-900">{item.name}</div>
                          {item.material && (
                            <div className="text-[8.5px] font-normal text-slate-500">
                              Bahan: {item.material}
                            </div>
                          )}
                        </td>
                        <td className={`${isLandscape ? 'py-1' : 'py-1.5'} text-slate-600 pr-1 text-[9px]`}>
                          {item.description || item.finishing || 'Jasa Cetak'}
                          {item.dimensions && (
                            <span className="text-slate-500 block text-[8.5px]">
                              Dimensi: {item.dimensions}
                            </span>
                          )}
                        </td>
                        <td className={`${isLandscape ? 'py-1' : 'py-1.5'} text-center font-mono-numbers font-bold text-slate-900`}>
                          {item.quantity}
                        </td>
                        <td className={`${isLandscape ? 'py-1' : 'py-1.5'} text-center text-slate-600 text-[9px]`}>
                          {item.unit}
                        </td>
                        <td className={`${isLandscape ? 'py-1' : 'py-1.5'} text-right font-mono-numbers text-slate-700`}>
                          {formatRupiah(item.unitPrice)}
                        </td>
                        <td className={`${isLandscape ? 'py-1' : 'py-1.5'} text-right font-mono-numbers text-slate-500`}>
                          {lineDisc > 0 ? formatRupiah(lineDisc) : '-'}
                        </td>
                        <td className={`${isLandscape ? 'py-1' : 'py-1.5'} text-right font-mono-numbers font-bold text-slate-900`}>
                          {formatRupiah(item.subtotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom Grid: Bank & Signatures (Left) | Mid Metrics | Calculations & Red Notice (Right) */}
            <div className={`border-t-2 border-slate-900 pt-2 grid grid-cols-12 gap-2.5 text-[9.5px]`}>
              {/* Left 4 Cols: Bank Accounts Box & Signatures */}
              <div className="col-span-4 space-y-1.5">
                {showBankInfo && (
                  <div className="border border-slate-900 p-2 rounded text-[9px]">
                    <div className="font-display font-bold text-slate-900 uppercase mb-1">
                      Ket : Pembayaran via Rekening
                    </div>
                    {profile.bankAccounts?.map((b) => (
                      <div key={b.id} className="font-mono-numbers text-slate-800 leading-tight">
                        <strong className="font-semibold">{b.bank}</strong> : {b.accountNumber}
                      </div>
                    ))}
                    <div className="font-display font-bold text-slate-900 mt-1 border-t border-slate-300 pt-0.5">
                      A/N {profile.bankAccounts?.[0]?.holderName || profile.ownerName || 'Muhamad Rifaldi'}
                    </div>
                  </div>
                )}

                {/* Signatures */}
                {showSignature && (
                  <div className="grid grid-cols-2 gap-1.5 text-center pt-0.5 text-[8.5px]">
                    <div>
                      <p className={`text-slate-600 font-medium ${isLandscape ? 'mb-4' : 'mb-6'}`}>Hormat Kami</p>
                      <div className="font-display font-bold text-slate-900 border-t border-slate-500 pt-0.5">
                        ({profile.ownerName || profile.bankAccounts?.[0]?.holderName || 'Muhamad Rifaldi'})
                      </div>
                    </div>
                    <div>
                      <p className={`text-slate-600 font-medium ${isLandscape ? 'mb-4' : 'mb-6'}`}>Penerima</p>
                      <div className="font-display font-semibold text-slate-700 border-t border-slate-500 pt-0.5">
                        ({invoice.recipientName || invoice.customerName || '....................'})
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Middle 4 Cols: Count, Taxes, Due Date, Terbilang */}
              <div className="col-span-4 pl-1 text-[9px] space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-600">Jml Item</span>
                  <span className="font-mono-numbers font-bold">: {totalQty}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Potongan</span>
                  <span className="font-mono-numbers">
                    : {invoice.globalDiscountAmount > 0 ? formatRupiah(invoice.globalDiscountAmount) : '-'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Pajak ({invoice.taxRate || 11}%)</span>
                  <span className="font-mono-numbers">
                    : {invoice.taxEnabled ? formatRupiah(invoice.taxAmount) : '-'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Biaya Lain</span>
                  <span className="font-mono-numbers">
                    :{' '}
                    {invoice.designFee || invoice.finishingFee || invoice.shippingFee
                      ? formatRupiah(
                          (invoice.designFee || 0) + (invoice.finishingFee || 0) + (invoice.shippingFee || 0)
                        )
                      : '-'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Tgl J. Tempo</span>
                  <span className="font-mono-numbers">: {formatDate(invoice.dueDate || invoice.date)}</span>
                </div>
                <div className="pt-1 border-t border-slate-200">
                  <span className="font-semibold text-slate-700">Terbilang : </span>
                  <span className="italic font-medium text-slate-800">{terbilang(invoice.grandTotal)}</span>
                </div>
              </div>

              {/* Right 4 Cols: Calculation Breakdown & Red Warning Box */}
              <div className="col-span-4 text-right space-y-1">
                <div className="flex justify-between font-mono-numbers text-[9.5px]">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-bold">: {formatRupiah(invoice.subtotal)}</span>
                </div>
                <div className="flex justify-between border-t border-slate-300 pt-1 items-baseline">
                  <span className="font-display font-extrabold text-[10.5px] text-slate-900">Total Akhir</span>
                  <span className="font-display font-extrabold text-[11px] text-slate-950 tabular-nums">
                    : {formatRupiah(invoice.grandTotal)}
                  </span>
                </div>
                <div className="flex justify-between font-mono-numbers text-[9px] text-slate-700">
                  <span className="text-slate-600">DP / Uang Muka</span>
                  <span>
                    :{' '}
                    {invoice.totalPaid > 0 && invoice.totalPaid < invoice.grandTotal
                      ? formatRupiah(invoice.totalPaid)
                      : '-'}
                  </span>
                </div>
                <div className="flex justify-between font-mono-numbers text-[9px] text-emerald-700 font-semibold">
                  <span className="text-slate-600 font-normal">Tunai/TF/QRIS</span>
                  <span>: {invoice.totalPaid > 0 ? formatRupiah(invoice.totalPaid) : '-'}</span>
                </div>
                <div className="flex justify-between border-t border-slate-300 pt-1 items-baseline text-rose-700">
                  <span className="font-display font-bold text-[10px] text-rose-900">Sisa Tagihan</span>
                  <span className="font-display font-extrabold text-[10.5px] tabular-nums">
                    : {formatRupiah(invoice.remainingBalance)}
                  </span>
                </div>

                {/* Red Warning Box */}
                <div className="mt-1.5 p-1.5 border-2 border-red-600 rounded text-center text-[8px] font-bold text-red-600 leading-tight">
                  {profile.termsA5 || 'Transaksi yang sudah dibuat tidak bisa dibatalkan kecuali dengan perjanjian'}
                </div>
              </div>
            </div>

            {/* Footer note & print timestamp */}
            <div
              className={`${
                isLandscape ? 'mt-2 pt-1' : 'mt-3 pt-1.5'
              } border-t border-slate-200 flex flex-wrap justify-between items-center text-[8.5px] text-slate-500`}
            >
              <div>
                {profile.footerReceipt || 'Terimakasih sudah mempercayakan rfd sebagai tempat produksi anda.'}
              </div>
              <div className="font-mono-numbers">
                Tanggal cetak : {formatDateTime(new Date().toISOString())} &nbsp;&nbsp;&nbsp; User :{' '}
                {invoice.orderTakerName}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
