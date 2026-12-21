import React, { useRef, useState } from 'react';
import { DocumentStage, Invoice, StoreProfile } from '../../types';
import { formatRupiah, formatDate, formatDateTime, terbilang } from '../../utils/formatters';
import {
  DOCUMENT_STAGES,
  getDocumentStageMeta,
  getEffectiveDocumentStage,
  getStageDisplayNumber,
  getTrackingPortalUrl,
} from '../../utils/documentFlow';
import {
  Printer,
  Download,
  Loader2,
  X,
  RectangleVertical,
  RectangleHorizontal,
  AlertCircle,
} from 'lucide-react';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';

interface Props {
  invoice: Invoice;
  profile: StoreProfile;
  initialStage?: DocumentStage;
  onClose: () => void;
}

export const InvoiceA5Print: React.FC<Props> = ({ invoice, profile, initialStage, onClose }) => {
  const [docStage, setDocStage] = useState<DocumentStage>(
    initialStage || getEffectiveDocumentStage(invoice)
  );
  const [showBankInfo, setShowBankInfo] = useState(true);
  const [showSignature, setShowSignature] = useState(true);
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>(
    profile.a5Orientation || 'portrait'
  );
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  const stageMeta = getDocumentStageMeta(docStage);
  const displayDocNumber = getStageDisplayNumber(invoice, docStage);
  const trackingUrl = getTrackingPortalUrl(invoice.trackingCode, profile);
  const isPaidSalesInvoice = docStage === 'sales_invoice' && (invoice.remainingBalance || 0) <= 0 && !invoice.isCanceled;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    const el = printRef.current;
    if (!el || downloadingPdf) return;

    setDownloadingPdf(true);
    setPdfError(null);

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const canvas = await html2canvas(el, {
        scale: 3,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (_doc, clonedEl) => {
          clonedEl.style.boxShadow = 'none';
          clonedEl.style.border = 'none';
          clonedEl.style.borderRadius = '0';
          clonedEl.style.backgroundColor = '#ffffff';
        },
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: isLandscape ? 'landscape' : 'portrait',
        unit: 'mm',
        format: 'a5',
        compress: true,
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgHeight = (canvas.height * pageWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pageWidth, imgHeight, undefined, 'FAST');
      heightLeft -= pageHeight;

      while (heightLeft > 2) {
        position -= pageHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pageWidth, imgHeight, undefined, 'FAST');
        heightLeft -= pageHeight;
      }

      const safeNo = displayDocNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeStage = stageMeta.shortLabel.replace(/[^a-zA-Z0-9]+/g, '_');
      pdf.save(`${safeStage}-${safeNo}-A5-${orientation}.pdf`);
    } catch (err) {
      console.error('Failed to generate A5 PDF:', err);
      setPdfError('Gagal membuat file PDF. Silakan coba lagi atau gunakan tombol Cetak.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const totalQty = invoice.items.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0);
  const totalOtherFees =
    (invoice.designFee || 0) + (invoice.finishingFee || 0) + (invoice.shippingFee || 0);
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
                {stageMeta.docTitle} A5 {isLandscape ? 'Landscape (210 x 148 mm)' : 'Portrait (148 x 210 mm)'}
              </h3>
              <p className="text-slate-500 text-[11px]">
                No. {displayDocNumber} · Siap cetak & unduh PDF
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Document Stage Selector (Paper.id Flow) */}
            <select
              value={docStage}
              onChange={(e) => setDocStage(e.target.value as DocumentStage)}
              aria-label="Jenis Dokumen"
              className="neu-btn rounded-full px-3.5 py-2 text-slate-800 font-semibold focus:outline-none cursor-pointer"
            >
              {DOCUMENT_STAGES.map((st) => (
                <option key={st.key} value={st.key}>
                  {st.step}. {st.label}
                </option>
              ))}
            </select>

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
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="neu-btn-emerald text-white font-semibold px-4 py-2 rounded-full flex items-center gap-1.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {downloadingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {downloadingPdf ? 'Menyiapkan...' : 'Unduh PDF'}
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="neu-btn-primary text-white font-semibold px-4 py-2 rounded-full flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Cetak Sekarang
            </button>
            <button
              type="button"
              onClick={onClose}
              className="neu-btn text-slate-600 p-2 rounded-full cursor-pointer"
              title="Tutup"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Non-blocking PDF Error Banner */}
        {pdfError && (
          <div className="no-print w-full mb-3 px-4 py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{pdfError}</span>
            </div>
            <button
              type="button"
              onClick={() => setPdfError(null)}
              className="p-1 rounded-full hover:bg-rose-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Scroll wrapper for Landscape on narrow viewports */}
        <div className="w-full overflow-x-auto pb-2 flex justify-center">
          {/* Printable Canvas A5 Portrait (148x210mm) or Landscape (210x148mm) */}
          <div
            ref={printRef}
            className={`print-area print-a5 preview-a5-container font-sans rounded-xl bg-white text-slate-900 border border-slate-200 print:border-none shadow-2xl relative leading-tight shrink-0 ${
              isLandscape
                ? 'print-a5-landscape preview-a5-landscape p-5 text-[9.5px]'
                : 'p-6 text-[10px]'
            }`}
          >
            {/* Header Section */}
            <div
              className={`flex justify-between items-start border-b border-slate-300 ${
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
                    <div className="flex items-center font-sans font-black tracking-tight">
                      <span className="text-2xl text-sky-500 font-extrabold italic">rfd</span>
                      <span className="ml-1 bg-pink-600 text-white text-sm px-2 py-0.5 rounded-lg uppercase tracking-wider font-extrabold">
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
                  <div className="flex items-center gap-2">
                    <div className="font-sans font-extrabold text-[15px] tracking-tight uppercase text-slate-900 leading-none">
                      {stageMeta.docTitle}
                    </div>
                    {isPaidSalesInvoice && (
                      <span className="border border-emerald-600 text-emerald-700 font-sans font-extrabold text-[8px] px-1.5 py-0.5 rounded uppercase tracking-wider">
                        LUNAS
                      </span>
                    )}
                  </div>
                  <div className="font-sans font-bold text-xs text-indigo-700 uppercase tracking-tight mt-0.5">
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
                <table className="text-left border-collapse inline-table text-[9.5px]">
                  <tbody>
                    <tr className="align-top">
                      <td className="pr-1.5 py-[1px] text-slate-500 font-medium whitespace-nowrap">
                        No. Dokumen
                      </td>
                      <td className="w-2.5 text-center py-[1px] text-slate-400">:</td>
                      <td className="pl-1 py-[1px] font-sans font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                        {displayDocNumber}
                      </td>
                    </tr>
                    <tr className="align-top">
                      <td className="pr-1.5 py-[1px] text-slate-500 font-medium whitespace-nowrap">
                        Tanggal
                      </td>
                      <td className="w-2.5 text-center py-[1px] text-slate-400">:</td>
                      <td className="pl-1 py-[1px] font-mono-numbers text-slate-800 whitespace-nowrap">
                        {formatDateTime(invoice.date)}
                      </td>
                    </tr>
                    <tr className="align-top">
                      <td className="pr-1.5 py-[1px] text-slate-500 font-medium whitespace-nowrap">
                        Pelanggan
                      </td>
                      <td className="w-2.5 text-center py-[1px] text-slate-400">:</td>
                      <td className="pl-1 py-[1px] font-sans font-bold text-slate-900">
                        {invoice.customerName}
                      </td>
                    </tr>
                    <tr className="align-top">
                      <td className="pr-1.5 py-[1px] text-slate-500 font-medium whitespace-nowrap">
                        Alamat
                      </td>
                      <td className="w-2.5 text-center py-[1px] text-slate-400">:</td>
                      <td className="pl-1 py-[1px] text-slate-700 max-w-[165px] leading-snug">
                        {invoice.customerAddress || '-'}
                      </td>
                    </tr>
                    <tr className="align-top">
                      <td className="pr-1.5 py-[1px] text-slate-500 font-medium whitespace-nowrap">
                        Kasir / Sales
                      </td>
                      <td className="w-2.5 text-center py-[1px] text-slate-400">:</td>
                      <td className="pl-1 py-[1px] text-slate-800 font-medium whitespace-nowrap">
                        {invoice.orderTakerName}
                      </td>
                    </tr>
                    <tr className="align-top">
                      <td className="pr-1.5 py-[1px] text-slate-500 font-medium whitespace-nowrap">
                        Kode Lacak
                      </td>
                      <td className="w-2.5 text-center py-[1px] text-slate-400">:</td>
                      <td className="pl-1 py-[1px] font-sans font-extrabold text-indigo-700 tracking-wide whitespace-nowrap">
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
                  <tr className="border-t border-b border-slate-400 text-slate-900 font-sans font-bold uppercase text-[8.5px] tracking-wide bg-slate-50/70">
                    <th className="py-1.5 w-6 text-center">No</th>
                    <th className="py-1.5">Nama Item</th>
                    <th className="py-1.5">Info / Keterangan</th>
                    <th className="py-1.5 text-center w-9">Jml</th>
                    <th className="py-1.5 text-center w-12">Satuan</th>
                    <th className="py-1.5 text-right w-20">Harga</th>
                    <th className="py-1.5 text-right w-16">Disc.</th>
                    <th className="py-1.5 text-right w-24">Total</th>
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
                        <td
                          className={`${
                            isLandscape ? 'py-1' : 'py-1.5'
                          } text-center text-slate-500 font-mono-numbers`}
                        >
                          {idx + 1}
                        </td>
                        <td className={`${isLandscape ? 'py-1' : 'py-1.5'} pr-1`}>
                          <div className="font-sans font-bold text-slate-900">{item.name}</div>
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
                        <td
                          className={`${
                            isLandscape ? 'py-1' : 'py-1.5'
                          } text-center font-mono-numbers font-bold text-slate-900`}
                        >
                          {item.quantity}
                        </td>
                        <td className={`${isLandscape ? 'py-1' : 'py-1.5'} text-center text-slate-600 text-[9px]`}>
                          {item.unit}
                        </td>
                        <td
                          className={`${
                            isLandscape ? 'py-1' : 'py-1.5'
                          } text-right font-mono-numbers text-slate-700`}
                        >
                          {formatRupiah(item.unitPrice)}
                        </td>
                        <td
                          className={`${
                            isLandscape ? 'py-1' : 'py-1.5'
                          } text-right font-mono-numbers text-slate-500`}
                        >
                          {lineDisc > 0 ? formatRupiah(lineDisc) : '-'}
                        </td>
                        <td
                          className={`${
                            isLandscape ? 'py-1' : 'py-1.5'
                          } text-right font-mono-numbers font-bold text-slate-900`}
                        >
                          {formatRupiah(item.subtotal)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom Grid: Bank & Signatures (Left) | Mid Metrics | Calculations & Red Notice (Right) */}
            <div className="border-t border-slate-300 pt-2.5 grid grid-cols-12 gap-3 text-[9.5px]">
              {/* Left 4 Cols: Bank Accounts Box & Signatures */}
              <div className="col-span-4 space-y-2">
                {showBankInfo && (
                  <div className="border border-slate-300 p-2 rounded text-[8.5px]">
                    <div className="font-sans font-bold text-slate-900 uppercase mb-1 tracking-tight">
                      Pembayaran via Rekening
                    </div>
                    <table className="w-full border-collapse text-[8.5px] font-mono-numbers text-slate-800">
                      <tbody>
                        {profile.bankAccounts?.map((b) => (
                          <tr key={b.id} className="align-top">
                            <td className="py-[1px] pr-1 font-semibold whitespace-nowrap">{b.bank}</td>
                            <td className="py-[1px] w-2.5 text-center text-slate-400">:</td>
                            <td className="py-[1px] pl-1">{b.accountNumber}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="font-sans font-bold text-slate-900 mt-1 border-t border-slate-200 pt-1">
                      A/N {profile.bankAccounts?.[0]?.holderName || profile.ownerName || 'Muhamad Rifaldi'}
                    </div>
                  </div>
                )}

                {/* Signatures */}
                {showSignature && (
                  <div className="grid grid-cols-2 gap-2 text-center pt-0.5 text-[8.5px]">
                    <div>
                      <p className={`text-slate-600 font-medium ${isLandscape ? 'mb-4' : 'mb-6'}`}>
                        Hormat Kami
                      </p>
                      <div className="font-sans font-bold text-slate-900 border-t border-slate-400 pt-0.5">
                        ({profile.ownerName || profile.bankAccounts?.[0]?.holderName || 'Muhamad Rifaldi'})
                      </div>
                    </div>
                    <div>
                      <p className={`text-slate-600 font-medium ${isLandscape ? 'mb-4' : 'mb-6'}`}>
                        Penerima
                      </p>
                      <div className="font-sans font-semibold text-slate-700 border-t border-slate-400 pt-0.5">
                        ({invoice.recipientName || invoice.customerName || '....................'})
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Middle 4 Cols: Count, Taxes, Due Date, Terbilang */}
              <div className="col-span-4 text-[9px]">
                <table className="w-full border-collapse text-[9px]">
                  <tbody>
                    <tr>
                      <td className="py-[2px] pr-1 text-slate-600 whitespace-nowrap">Jml Item</td>
                      <td className="py-[2px] w-3 text-center text-slate-400">:</td>
                      <td className="py-[2px] pl-1 text-right font-mono-numbers font-bold text-slate-900 whitespace-nowrap">
                        {totalQty}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-[2px] pr-1 text-slate-600 whitespace-nowrap">Potongan</td>
                      <td className="py-[2px] w-3 text-center text-slate-400">:</td>
                      <td className="py-[2px] pl-1 text-right font-mono-numbers text-slate-800 whitespace-nowrap">
                        {invoice.globalDiscountAmount > 0
                          ? formatRupiah(invoice.globalDiscountAmount)
                          : '-'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-[2px] pr-1 text-slate-600 whitespace-nowrap">
                        Pajak ({invoice.taxRate || 11}%)
                      </td>
                      <td className="py-[2px] w-3 text-center text-slate-400">:</td>
                      <td className="py-[2px] pl-1 text-right font-mono-numbers text-slate-800 whitespace-nowrap">
                        {invoice.taxEnabled ? formatRupiah(invoice.taxAmount) : '-'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-[2px] pr-1 text-slate-600 whitespace-nowrap">Biaya Lain</td>
                      <td className="py-[2px] w-3 text-center text-slate-400">:</td>
                      <td className="py-[2px] pl-1 text-right font-mono-numbers text-slate-800 whitespace-nowrap">
                        {totalOtherFees > 0 ? formatRupiah(totalOtherFees) : '-'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-[2px] pr-1 text-slate-600 whitespace-nowrap">Tgl J. Tempo</td>
                      <td className="py-[2px] w-3 text-center text-slate-400">:</td>
                      <td className="py-[2px] pl-1 text-right font-mono-numbers text-slate-800 whitespace-nowrap">
                        {formatDate(invoice.dueDate || invoice.date)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="pt-1.5 mt-1.5 border-t border-slate-200 text-[8.5px] leading-snug">
                  <span className="font-semibold text-slate-700">Terbilang : </span>
                  <span className="italic font-medium text-slate-800">{terbilang(invoice.grandTotal)}</span>
                </div>
              </div>

              {/* Right 4 Cols: Calculation Breakdown & Red Warning Box */}
              <div className="col-span-4 space-y-1.5">
                <table className="w-full border-collapse text-[9px]">
                  <tbody>
                    <tr>
                      <td className="py-[2px] pr-1 text-slate-600 whitespace-nowrap">Subtotal</td>
                      <td className="py-[2px] w-3 text-center text-slate-400">:</td>
                      <td className="py-[2px] pl-1 text-right font-mono-numbers font-semibold text-slate-900 whitespace-nowrap">
                        {formatRupiah(invoice.subtotal)}
                      </td>
                    </tr>
                    <tr>
                      <td className="pt-1.5 pb-1 pr-1 border-t border-slate-300 font-sans font-extrabold text-[10px] text-slate-900 whitespace-nowrap">
                        Total Akhir
                      </td>
                      <td className="pt-1.5 pb-1 w-3 text-center border-t border-slate-300 text-slate-400">
                        :
                      </td>
                      <td className="pt-1.5 pb-1 pl-1 text-right border-t border-slate-300 font-sans font-extrabold text-[10.5px] text-slate-950 tabular-nums whitespace-nowrap">
                        {formatRupiah(invoice.grandTotal)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-[2px] pr-1 text-slate-600 whitespace-nowrap">DP / Uang Muka</td>
                      <td className="py-[2px] w-3 text-center text-slate-400">:</td>
                      <td className="py-[2px] pl-1 text-right font-mono-numbers text-slate-700 whitespace-nowrap">
                        {invoice.totalPaid > 0 && invoice.totalPaid < invoice.grandTotal
                          ? formatRupiah(invoice.totalPaid)
                          : '-'}
                      </td>
                    </tr>
                    <tr>
                      <td className="pb-1 pt-[2px] pr-1 text-slate-600 whitespace-nowrap">Tunai/TF/QRIS</td>
                      <td className="pb-1 pt-[2px] w-3 text-center text-slate-400">:</td>
                      <td className="pb-1 pt-[2px] pl-1 text-right font-mono-numbers font-semibold text-emerald-700 whitespace-nowrap">
                        {invoice.totalPaid > 0 ? formatRupiah(invoice.totalPaid) : '-'}
                      </td>
                    </tr>
                    <tr>
                      <td className="pt-1.5 pb-0.5 pr-1 border-t border-slate-300 font-sans font-bold text-[9.5px] text-rose-800 whitespace-nowrap">
                        Sisa Tagihan
                      </td>
                      <td className="pt-1.5 pb-0.5 w-3 text-center border-t border-slate-300 text-rose-400">
                        :
                      </td>
                      <td className="pt-1.5 pb-0.5 pl-1 text-right border-t border-slate-300 font-sans font-extrabold text-[10px] text-rose-700 tabular-nums whitespace-nowrap">
                        {formatRupiah(invoice.remainingBalance)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                {/* Red Warning Box */}
                <div className="p-1.5 border border-rose-400 bg-rose-50/40 rounded text-center text-[8px] font-semibold text-rose-700 leading-tight">
                  {profile.termsA5 || 'Transaksi yang sudah dibuat tidak bisa dibatalkan kecuali dengan perjanjian'}
                </div>
              </div>
            </div>

            {/* Footer note & print timestamp */}
            <div
              className={`${
                isLandscape ? 'mt-2 pt-1.5' : 'mt-3 pt-1.5'
              } border-t border-slate-200 flex flex-wrap justify-between items-center text-[8.5px] text-slate-500`}
            >
              <div>
                <div>{profile.footerReceipt || 'Terimakasih sudah mempercayakan rfd sebagai tempat produksi anda.'}</div>
                <div className="text-[7.5px] text-indigo-700 font-medium mt-0.5">
                  Lacak pesanan: {trackingUrl}
                </div>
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
