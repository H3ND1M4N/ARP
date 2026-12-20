import React from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  ShieldCheck,
} from 'lucide-react';

interface LandingPortalProps {
  onSelectVersion: (version: 'v1' | 'v2') => void;
}

export const LandingPortal: React.FC<LandingPortalProps> = ({ onSelectVersion }) => {
  return (
    <div className="min-h-screen aurora-login-bg flex flex-col justify-between px-4 py-5 sm:px-8 sm:py-6 lg:px-10 lg:py-6 font-sans text-slate-900">
      {/* Top Brand Header */}
      <header className="w-full max-w-5xl mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl aurora-sidebar text-white flex items-center justify-center font-extrabold text-lg shadow-[0_8px_22px_rgba(64,24,157,0.28)] shrink-0">
            A
          </div>
          <div className="min-w-0">
            <p className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 leading-tight truncate">
              ARP Mutu &amp; SIPBD
            </p>
            <p className="text-xs text-slate-600 truncate">
              Portal Perencanaan Berbasis Data Sekolah
            </p>
          </div>
        </div>
        <span className="hidden sm:inline text-xs font-semibold text-[#40189D]/80 whitespace-nowrap shrink-0">
          2 Versi Tersedia
        </span>
      </header>

      {/* Main Centered Selection */}
      <main className="w-full max-w-5xl mx-auto py-5 sm:py-6 my-auto">
        <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-8">
          <p className="text-xs font-bold uppercase tracking-wider text-[#40189D]">
            Halaman Awal
          </p>
          <h1
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 mt-2 leading-tight"
            style={{ textWrap: 'balance' }}
          >
            Pilih Versi Aplikasi Sekolah
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-700 mt-3 leading-relaxed">
            Akses dasbor analisis Rapor Pendidikan, perencanaan RKJM, RKT, dan ARKAS sesuai kebutuhan kerja Anda. Kedua versi menyimpan data secara terpisah di perangkat.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-7 items-stretch">
          {/* Versi 1 Card */}
          <article className="bg-white/75 backdrop-blur-xl rounded-[28px] p-6 sm:p-7 shadow-[0_16px_44px_rgba(64,24,157,0.12)] ring-1 ring-white/85 flex flex-col justify-between transition duration-200 hover:-translate-y-0.5 hover:bg-white/85">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="w-12 h-12 rounded-2xl aurora-sidebar text-white flex items-center justify-center shadow-[0_8px_20px_rgba(64,24,157,0.28)] shrink-0">
                  <BarChart3 className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold text-[#40189D] pt-1 whitespace-nowrap shrink-0">
                  Versi 1
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-4 tracking-tight">
                ARP Mutu
              </h2>
              <p className="text-xs font-semibold text-[#40189D] mt-1">
                Dasbor Analisis &amp; Perencanaan Interaktif
              </p>
              <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">
                Aplikasi utama untuk membandingkan Rapor Pendidikan tahun lalu dengan terbaru, memetakan 8 Standar Nasional Pendidikan, serta menyusun RKJM, RKT, dan ARKAS.
              </p>

              <ul className="mt-4 space-y-2 text-[13px] text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#40189D] shrink-0 mt-0.5" />
                  <span>Perbandingan skor tahun lalu vs terbaru beserta penyebab dan solusi</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#40189D] shrink-0 mt-0.5" />
                  <span>Peta mutu 8 SNP, visualisasi radar, dan analisis prioritas benahi</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#40189D] shrink-0 mt-0.5" />
                  <span>Susun RKJM 4 tahun, RKT 9 kolom, dan simulasi anggaran ARKAS 4.3.2</span>
                </li>
              </ul>
            </div>

            <div className="pt-5 mt-6 border-t border-slate-200/70">
              <p className="text-[11px] text-slate-500 mb-3">
                Menggunakan akun masuk · Data tersimpan di browser
              </p>
              <button
                type="button"
                onClick={() => onSelectVersion('v1')}
                className="w-full py-3.5 px-5 rounded-xl bg-[#40189D] hover:bg-[#32127d] text-white font-bold text-sm shadow-lg shadow-[#40189D]/25 flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap"
              >
                <span>Buka Versi 1</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </article>

          {/* Versi 2 Card */}
          <article className="bg-white/75 backdrop-blur-xl rounded-[28px] p-6 sm:p-7 shadow-[0_16px_44px_rgba(15,118,144,0.12)] ring-1 ring-white/85 flex flex-col justify-between transition duration-200 hover:-translate-y-0.5 hover:bg-white/85">
            <div>
              <div className="flex items-start justify-between gap-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#0f7690] via-[#1b6bb3] to-[#4f46e5] text-white flex items-center justify-center shadow-[0_8px_20px_rgba(15,118,144,0.28)] shrink-0">
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold text-[#0f7690] pt-1 whitespace-nowrap shrink-0">
                  Versi 2
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-4 tracking-tight">
                SIPBD Offline
              </h2>
              <p className="text-xs font-semibold text-[#0f7690] mt-1">
                Perencanaan Berbasis Data &amp; Dokumen PBD Lengkap
              </p>
              <p className="text-sm text-slate-600 mt-2.5 leading-relaxed">
                Aplikasi mandiri berbasis file HTML offline untuk mengolah Rapor Pendidikan langsung di perangkat, menyusun rencana benahi, hingga mencetak dokumen PBD lengkap.
              </p>

              <ul className="mt-4 space-y-2 text-[13px] text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0f7690] shrink-0 mt-0.5" />
                  <span>Unggah file Rapor Pendidikan (.xlsx) langsung tanpa perlu login</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0f7690] shrink-0 mt-0.5" />
                  <span>Alur kerja lengkap: Benahi, RKJM, RKT (RKJP), ARKAS, dan Laporan</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#0f7690] shrink-0 mt-0.5" />
                  <span>Dokumen PBD siap cetak PDF serta cadangan dan pulihkan data (.json)</span>
                </li>
              </ul>
            </div>

            <div className="pt-5 mt-6 border-t border-slate-200/70">
              <p className="text-[11px] text-slate-500 mb-3">
                Langsung dibuka offline · Penyimpanan terpisah dari Versi 1
              </p>
              <button
                type="button"
                onClick={() => onSelectVersion('v2')}
                className="w-full py-3.5 px-5 rounded-xl bg-[#0f6b84] hover:bg-[#0b5569] text-white font-bold text-sm shadow-lg shadow-[#0f6b84]/25 flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap"
              >
                <span>Buka Versi 2</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </article>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="w-full max-w-5xl mx-auto pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Data Versi 1 dan Versi 2 tersimpan aman secara terpisah di perangkat Anda.</span>
        </span>
        <span className="text-[11px] text-slate-600 whitespace-nowrap">
          Karya <strong className="text-slate-800">Hendy Firmansyah</strong> · hendy.HF@gmail.com
        </span>
      </footer>
    </div>
  );
};
