import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { DocumentStage, Invoice, StoreProfile } from '../../types';
import {
  DOCUMENT_STAGES,
  buildDocumentShareContent,
  getDocumentStageMeta,
  getEffectiveDocumentStage,
} from '../../utils/documentFlow';
import { generateEmailLink, generateWhatsAppLink, formatRupiah } from '../../utils/formatters';
import {
  X,
  MessageCircle,
  Mail,
  Copy,
  Check,
  RotateCcw,
  ExternalLink,
  Send,
  Link2,
} from 'lucide-react';
import { modalBackdropVariants, modalPanelVariants } from '../ui/MotionPrimitives';

interface Props {
  invoice: Invoice;
  profile: StoreProfile;
  initialStage?: DocumentStage;
  onClose: () => void;
}

export const SendDocumentModal: React.FC<Props> = ({
  invoice,
  profile,
  initialStage,
  onClose,
}) => {
  const defaultStage = initialStage || getEffectiveDocumentStage(invoice);
  const [selectedStage, setSelectedStage] = useState<DocumentStage>(defaultStage);
  const [phone, setPhone] = useState(invoice.customerPhone || '');
  const [email, setEmail] = useState(invoice.customerEmail || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [docNumber, setDocNumber] = useState('');
  const [isEdited, setIsEdited] = useState(false);

  const [copiedMessage, setCopiedMessage] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const applyTemplate = (stage: DocumentStage) => {
    const generated = buildDocumentShareContent(invoice, profile, stage);
    setSubject(generated.subject);
    setMessage(generated.message);
    setTrackingUrl(generated.trackingUrl);
    setDocNumber(generated.docNumber);
    setIsEdited(false);
  };

  useEffect(() => {
    applyTemplate(selectedStage);
  }, [selectedStage, invoice.id]);

  const stageMeta = getDocumentStageMeta(selectedStage);
  const waHref = generateWhatsAppLink(phone, message);
  const emailHref = generateEmailLink(email, subject, message);

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2000);
    } catch {
      setCopiedMessage(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(trackingUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <motion.div
      variants={modalBackdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onClick={onClose}
      className="fixed inset-0 z-[70] overflow-y-auto bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
    >
      <motion.div
        variants={modalPanelVariants}
        onClick={(e) => e.stopPropagation()}
        className="relative flex flex-col bg-[#F8F9FC] border border-white/90 rounded-2xl max-w-2xl w-full shadow-2xl overflow-hidden text-slate-800 max-h-[92vh]"
      >
        {/* Header */}
        <div className="bg-white px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#EEF0FF] text-[#5B4DF4] flex items-center justify-center shrink-0">
              <Send className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 tracking-tight truncate">
                Kirim Dokumen ke Pelanggan
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {invoice.customerName} · {docNumber} · {formatRupiah(invoice.grandTotal)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="neu-btn p-2 rounded-xl text-slate-500 hover:text-slate-900 cursor-pointer shrink-0"
            aria-label="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-4 text-xs flex-1">
          {/* Paper.id 4-Stage Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-600">Pilih Jenis Dokumen</span>
              <span className="text-[11px] text-slate-400">
                Tahap aktif saat ini:{' '}
                <strong className="text-slate-700">
                  {getDocumentStageMeta(getEffectiveDocumentStage(invoice)).shortLabel}
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DOCUMENT_STAGES.map((st) => {
                const isSelected = selectedStage === st.key;
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setSelectedStage(st.key)}
                    className={`relative px-3 py-2.5 rounded-xl text-left border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white border-[#5B4DF4] shadow-sm ring-2 ring-[#5B4DF4]/15'
                        : 'bg-white/70 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="text-[10px] font-semibold text-slate-400 tabular-nums">
                      Tahap {st.step} · {st.prefix}
                    </div>
                    <div className={`text-xs font-bold mt-0.5 truncate ${isSelected ? 'text-[#5B4DF4]' : 'text-slate-800'}`}>
                      {st.shortLabel}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500">{stageMeta.description}</p>
          </div>

          {/* Recipient Inputs */}
          <div className="bento-card p-4 rounded-2xl grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Nomor WhatsApp
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="neu-input w-full rounded-xl px-3.5 py-2 text-slate-900 font-mono-numbers focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                Alamat Email Pelanggan
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@email.com"
                className="neu-input w-full rounded-xl px-3.5 py-2 text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Tracking Portal URL Bar */}
          <div className="bento-card p-3.5 rounded-2xl flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <Link2 className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                  Link Portal Lacak (Otomatis Disertakan)
                </div>
                <div className="font-mono-numbers text-[11px] font-semibold text-slate-800 truncate">
                  {trackingUrl}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyLink}
                className="neu-btn px-3 py-1.5 rounded-xl text-[11px] font-semibold text-slate-700 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Tersalin' : 'Salin Link'}</span>
              </button>
              <a
                href={trackingUrl}
                target="_blank"
                rel="noreferrer"
                className="neu-btn p-1.5 rounded-xl text-[#5B4DF4]"
                title="Buka Portal Lacak"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Subject & Message Preview */}
          <div className="bento-card p-4 rounded-2xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="font-semibold text-slate-700">Subjek Email & Isi Pesan</label>
              <AnimatePresence>
                {isEdited && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    type="button"
                    onClick={() => applyTemplate(selectedStage)}
                    className="text-[11px] font-semibold text-[#5B4DF4] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Template</span>
                  </motion.button>
                )}
              </AnimatePresence>
            </div>

            <input
              type="text"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                setIsEdited(true);
              }}
              placeholder="Subjek Email"
              className="neu-input w-full rounded-xl px-3.5 py-2 text-slate-900 font-semibold focus:outline-none"
            />

            <textarea
              value={message}
              onChange={(e) => {
                setMessage(e.target.value);
                setIsEdited(true);
              }}
              rows={9}
              className="neu-input w-full rounded-xl p-3.5 text-slate-800 leading-relaxed focus:outline-none font-sans"
            />
          </div>
        </div>

        {/* Footer Action Buttons */}
        <div className="bg-white px-5 sm:px-6 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyMessage}
            className="neu-btn px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-700 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {copiedMessage ? (
              <Check className="w-4 h-4 text-emerald-600" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>{copiedMessage ? 'Pesan Tersalin' : 'Salin Pesan'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={emailHref}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                email.trim()
                  ? 'btn-obsidian text-white'
                  : 'bg-slate-100 text-slate-400 pointer-events-none'
              }`}
              aria-disabled={!email.trim()}
            >
              <Mail className="w-4 h-4" />
              <span>Kirim Email</span>
            </a>

            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className={`px-5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                phone.trim()
                  ? 'neu-btn-emerald text-white'
                  : 'bg-slate-100 text-slate-400 pointer-events-none'
              }`}
              aria-disabled={!phone.trim()}
            >
              <MessageCircle className="w-4 h-4" />
              <span>Kirim WhatsApp</span>
            </a>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
