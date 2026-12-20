import React, { useState } from 'react';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
} from 'lucide-react';

export interface ArpSession {
  username: string;
  accessRole: 'Admin & Peserta' | 'Admin' | 'Peserta';
}

interface SingleDoorLoginProps {
  onLogin: (session: ArpSession) => void;
  onBackToPortal?: () => void;
}

export const SingleDoorLogin: React.FC<SingleDoorLoginProps> = ({
  onLogin,
  onBackToPortal,
}) => {
  const [username, setUsername] = useState('hendy');
  const [password, setPassword] = useState('hendy');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUser = username.trim();
    if (!cleanUser) {
      setErrorMsg('Silakan isi Username terlebih dahulu.');
      return;
    }
    if (!password.trim()) {
      setErrorMsg('Silakan masukkan Kata Sandi untuk masuk ke aplikasi ARP.');
      return;
    }
    if (cleanUser !== 'hendy' || password !== 'hendy') {
      setErrorMsg('Username atau kata sandi salah. Silakan periksa kembali.');
      return;
    }
    setErrorMsg(null);
    onLogin({
      username: cleanUser,
      accessRole: 'Admin & Peserta',
    });
  };

  return (
    <div className="min-h-screen aurora-login-bg flex items-center justify-center p-4 sm:p-8 font-sans">
      <div className="w-full max-w-4xl bg-white/55 backdrop-blur-xl rounded-[32px] shadow-[0_24px_60px_rgba(64,24,157,0.18)] ring-1 ring-white/80 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Colorful Aurora Brand Showcase */}
        <div className="lg:col-span-5 aurora-sidebar text-white p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="w-11 h-11 rounded-full bg-white text-[#40189D] flex items-center justify-center font-extrabold text-xl shadow-md">
                A
              </div>
              <span className="text-xl font-extrabold tracking-tight">ARP Mutu</span>
            </div>

            <h1 className="text-2xl font-extrabold leading-snug">
              Dashboard Analisis Rapor Pendidikan
            </h1>
            <p className="text-xs text-white/80 mt-3 leading-relaxed">
              Platform analisis mendalam Rapor Pendidikan (Tahun Kemarin vs Terbaru), pemetaan 8 Standar Nasional Pendidikan, penyusunan RKJM 4 Tahun, serta perencanaan RKT &amp; ARKAS 4.3.2 dalam satu dasbor terpadu.
            </p>

            <div className="mt-7 space-y-3 text-xs text-white/90">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#1FD286] shrink-0" />
                <span>Impor otomatis seluruh poin Rapor Pendidikan (.xlsx)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#47A8F5] shrink-0" />
                <span>Analisis penyebab, perbandingan skor &amp; solusi terpadu</span>
              </div>
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#92D037] shrink-0" />
                <span>Ekspor resmi RKJM 4 Tahun &amp; Format RKT 9 Kolom</span>
              </div>
            </div>
          </div>

          <div className="pt-8 mt-8 border-t border-white/15 text-[11px] text-white/70">
            <p className="font-semibold text-white">Karya Hendy Firmansyah</p>
            <p>hendy.HF@gmail.com</p>
          </div>
        </div>

        {/* Right Frosted Glass Login Panel */}
        <div className="lg:col-span-7 p-8 sm:p-10 bg-white/75 backdrop-blur-md flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto">
            {onBackToPortal && (
              <button
                type="button"
                onClick={onBackToPortal}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#40189D] hover:text-[#2e1073] mb-4 transition cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali ke Halaman Awal</span>
              </button>
            )}
            <p className="text-xs font-bold text-[#40189D]">Versi 1 · Akses Terpadu Satu Pintu</p>
            <h2 className="text-2xl font-extrabold text-slate-900 mt-1">Masuk ke Dasbor ARP</h2>
            <p className="text-xs text-slate-500 mt-1">
              Gunakan akun administrator/pengawas untuk mengelola data mutu sekolah.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div>
                <label htmlFor="login-username" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username..."
                    className="w-full pl-10 pr-4 py-3 bg-white/80 border border-white/90 rounded-xl text-sm text-slate-900 placeholder-slate-400 shadow-xs focus:bg-white focus:outline-none focus:border-[#40189D]"
                    autoComplete="username"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi..."
                    className="w-full pl-10 pr-10 py-3 bg-white/80 border border-white/90 rounded-xl text-sm text-slate-900 placeholder-slate-400 shadow-xs focus:bg-white focus:outline-none focus:border-[#40189D]"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 px-4 rounded-xl bg-[#40189D] hover:bg-[#341283] text-white font-bold text-sm shadow-lg shadow-[#40189D]/25 flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-4 h-4" />
                <span>Masuk Aplikasi ARP</span>
              </button>

              <div className="pt-4 border-t border-slate-200/60 flex items-center gap-2 text-[11px] text-slate-600">
                <ShieldCheck className="w-4 h-4 text-[#1FD286] shrink-0" />
                <span>
                  Data tersimpan aman di perangkat dan bersumber langsung dari file Rapor Pendidikan yang diunggah.
                </span>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
