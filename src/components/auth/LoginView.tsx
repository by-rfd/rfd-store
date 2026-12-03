import React, { useState } from 'react';
import { motion } from 'motion/react';
import { api } from '../../services/api';
import { BOOTSTRAPPED_OWNER_EMAIL } from '../../firebase';
import { StoreProfile, User } from '../../types';
import { ArrowRight, Search, ShieldCheck, Printer, Layers, Wallet, RefreshCw } from 'lucide-react';
import { bentoContainerVariants, bentoItemVariants } from '../ui/MotionPrimitives';

interface Props {
  profile?: StoreProfile;
  onLoginSuccess: (user: User) => void;
  onOpenTracking: () => void;
}

export const LoginView: React.FC<Props> = ({ profile, onLoginSuccess, onOpenTracking }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await api.loginWithGoogle();
      onLoginSuccess(res.user);
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user') {
        setError('Jendela login Google ditutup sebelum proses selesai.');
      } else {
        setError(err?.message || 'Gagal masuk menggunakan akun Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  const storeName = profile?.name || 'RFD STORE';

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-4 sm:p-8">
      <motion.div
        variants={bentoContainerVariants}
        initial="hidden"
        animate="visible"
        className="app-shell max-w-4xl w-full rounded-[28px] border border-white/90 overflow-hidden grid grid-cols-1 md:grid-cols-12"
      >
        {/* Left Electric-Violet Panel (Matches Vertical Violet Dock Aesthetic) */}
        <motion.div
          variants={bentoItemVariants}
          className="md:col-span-5 violet-dock-rail text-white p-7 sm:p-8 flex flex-col justify-between gap-6"
        >
          <div>
            <div className="flex items-center gap-3 mb-6">
              {profile?.logoUrl ? (
                <div className="w-11 h-11 rounded-xl overflow-hidden bg-white p-0.5 shrink-0 shadow-sm">
                  <img
                    src={profile.logoUrl}
                    alt={storeName}
                    className="w-full h-full object-cover rounded-lg"
                    referrerPolicy="no-referrer"
                  />
                </div>
              ) : (
                <div className="w-11 h-11 rounded-xl bg-white text-[#5B4DF4] font-display font-black text-xl flex items-center justify-center shadow-sm">
                  R.
                </div>
              )}
              <div>
                <div className="font-display font-extrabold text-lg leading-none">{storeName}</div>
                <div className="text-[11px] text-indigo-100 mt-1">Printing Management POS</div>
              </div>
            </div>

            <h1 className="font-display text-2xl sm:text-[28px] font-extrabold leading-tight tracking-tight">
              Kelola Pesanan, Kasir & Antrean Cetak
            </h1>
            <p className="text-xs text-indigo-100/90 mt-2.5 leading-relaxed">
              Sistem kasir percetakan modern dengan Cloud Firestore real-time, cetak faktur A5 & struk thermal, serta portal pelacakan pelanggan.
            </p>

            {profile?.storePhotoUrl && (
              <div className="mt-5 h-32 w-full rounded-2xl overflow-hidden border border-white/25 shadow-sm">
                <img
                  src={profile.storePhotoUrl}
                  alt={storeName}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
          </div>

          <div className="space-y-3 text-xs pt-5 border-t border-white/15">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Printer className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="font-semibold text-white">Faktur A5 & Struk Thermal</div>
                <div className="text-[11px] text-indigo-100/80">Portrait & Landscape · Siap cetak cepat</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="font-semibold text-white">Antrean & Unggah Desain</div>
                <div className="text-[11px] text-indigo-100/80">Sinkron ke portal pelanggan</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Wallet className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="font-semibold text-white">Kas, Rekening & Piutang</div>
                <div className="text-[11px] text-indigo-100/80">Pencatatan DP & pelunasan</div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Right Clean White Login Surface */}
        <motion.div
          variants={bentoItemVariants}
          className="md:col-span-7 bg-white p-7 sm:p-9 flex flex-col justify-between gap-6"
        >
          <div>
            <div className="flex items-start justify-between gap-3 mb-6">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                  Masuk ke Workspace
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Masuk menggunakan akun Google Owner atau Kasir terdaftar untuk mengelola {storeName}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenTracking}
                className="neu-btn px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Search className="w-3.5 h-3.5 text-[#5B4DF4]" />
                <span>Portal Lacak</span>
              </button>
            </div>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-rose-700 text-xs font-medium leading-relaxed"
              >
                {error}
              </motion.div>
            )}

            <div className="neu-inset rounded-3xl p-6 space-y-4">
              <div className="text-xs text-slate-600 leading-relaxed">
                Autentikasi aman menggunakan <strong className="text-slate-900">Firebase Google Sign-In</strong>. Semua data faktur, stok, dan keuangan tersimpan otomatis di Cloud Firestore.
              </div>

              <motion.button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                whileTap={{ scale: 0.985 }}
                className="neu-btn-primary w-full disabled:opacity-50 text-white font-semibold py-3.5 px-5 rounded-full flex items-center justify-center gap-3 cursor-pointer text-sm shadow-md"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Memverifikasi Akun Google...</span>
                  </>
                ) : (
                  <>
                    <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center shrink-0">
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                        />
                      </svg>
                    </span>
                    <span>Masuk dengan Google</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </motion.button>
            </div>
          </div>

          {/* 2 Roles Access Matrix */}
          <div className="pt-5 border-t border-slate-100">
            <div className="text-[11px] font-semibold text-slate-400 mb-2.5">
              Pembagian 2 Peran Akses Cloud
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-[#EEF0FF] border border-[#5B4DF4]/30 text-slate-900">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-slate-900 text-sm">Owner</span>
                  <ShieldCheck className="w-4 h-4 text-[#5B4DF4]" />
                </div>
                <div className="text-[11px] text-slate-600 mt-1 break-all font-mono-numbers">
                  {BOOTSTRAPPED_OWNER_EMAIL}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Akses penuh toko & kelola staf</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#E7F8F2] border border-emerald-500/30 text-slate-900">
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-slate-900 text-sm">Kasir POS</span>
                  <Printer className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-[11px] text-slate-600 mt-1">Email Google Staf Terdaftar</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Diundang Owner di Pengaturan → Pengguna</div>
              </div>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};
