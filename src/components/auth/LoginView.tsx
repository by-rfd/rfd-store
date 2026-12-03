import React, { useState } from 'react';
import { motion } from 'motion/react';
import { api } from '../../services/api';
import { StoreProfile, User } from '../../types';
import { ArrowRight, Search, ShieldCheck, Printer, Layers, Wallet } from 'lucide-react';
import { bentoContainerVariants, bentoItemVariants } from '../ui/MotionPrimitives';

interface Props {
  profile?: StoreProfile;
  onLoginSuccess: (user: User) => void;
  onOpenTracking: () => void;
}

export const LoginView: React.FC<Props> = ({ profile, onLoginSuccess, onOpenTracking }) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('password');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Masukkan username dan password.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await api.login({ username, password });
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Login gagal.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (user: string) => {
    setUsername(user);
    setPassword('password');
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
              Sistem kasir percetakan modern dengan antrean produksi real-time, cetak faktur A5 & struk thermal, serta portal pelacakan pelanggan.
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
                <div className="text-[11px] text-indigo-100/80">Siap cetak cepat untuk kasir</div>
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
                  Gunakan akun Owner atau Kasir untuk mengelola operasional {storeName}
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
                className="mb-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-medium"
              >
                {error}
              </motion.div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 mb-1.5 font-semibold">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Username akun"
                  className="neu-input w-full rounded-xl px-4 py-3 text-slate-900 focus:outline-none font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-700 mb-1.5 font-semibold">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="neu-input w-full rounded-xl px-4 py-3 text-slate-900 focus:outline-none font-mono-numbers"
                />
              </div>

              <motion.button
                type="submit"
                disabled={loading}
                whileTap={{ scale: 0.985 }}
                className="neu-btn-primary w-full disabled:opacity-50 text-white font-semibold py-3 rounded-full flex items-center justify-center gap-2 cursor-pointer mt-2 text-sm"
              >
                {loading ? (
                  'Memverifikasi...'
                ) : (
                  <>
                    <span>Masuk ke Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </motion.button>
            </form>
          </div>

          {/* 2 Roles Quick Switcher */}
          <div className="pt-5 border-t border-slate-100">
            <div className="text-[11px] font-semibold text-slate-400 mb-2.5">
              Akses Cepat Demo · Pilih Peran
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <button
                type="button"
                onClick={() => handleQuickLogin('admin')}
                className={`p-3.5 rounded-xl text-left transition-all cursor-pointer border ${
                  username === 'admin'
                    ? 'bg-[#EEF0FF] border-[#5B4DF4]/40 text-slate-900'
                    : 'bg-[#F8F9FC] border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-slate-900 text-sm">Owner</span>
                  <ShieldCheck className={`w-4 h-4 ${username === 'admin' ? 'text-[#5B4DF4]' : 'text-slate-400'}`} />
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Muhamad Rifaldi · Akses Penuh</div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin('kasir')}
                className={`p-3.5 rounded-xl text-left transition-all cursor-pointer border ${
                  username === 'kasir'
                    ? 'bg-[#E7F8F2] border-emerald-500/40 text-slate-900'
                    : 'bg-[#F8F9FC] border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display font-bold text-slate-900 text-sm">Kasir POS</span>
                  <Printer className={`w-4 h-4 ${username === 'kasir' ? 'text-emerald-600' : 'text-slate-400'}`} />
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Kasir Toko · Invoice & Cetak</div>
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};
