import React from 'react';
import {
  Building2,
  Printer,
  FileSpreadsheet,
  LogOut,
  UserCircle2,
} from 'lucide-react';
import { SchoolProfile } from '../data/simantapData';
import { ArpSession } from './SingleDoorLogin';

interface HeaderNavProps {
  currentSchool: SchoolProfile;
  session: ArpSession;
  onOpenUploadRapor: () => void;
  onPrintReport: () => void;
  onLogout: () => void;
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  currentSchool,
  session,
  onOpenUploadRapor,
  onPrintReport,
  onLogout,
}) => {
  return (
    <header className="bg-slate-950/75 backdrop-blur-md sticky top-0 z-40 border-b border-white/15 text-white shadow-lg shadow-indigo-950/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Logo + System Title + Active School Summary */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white flex items-center justify-center shrink-0 shadow-md shadow-orange-950/30">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-base font-extrabold tracking-tight text-amber-300">
                ARP
              </span>
              <span className="text-xs text-white/40 hidden sm:inline">·</span>
              <span className="text-xs font-semibold text-white truncate hidden sm:inline">
                {currentSchool.name}
              </span>
              <span className="text-[11px] font-mono text-sky-200 hidden md:inline tabular-nums">
                ({currentSchool.npsn})
              </span>
            </div>
            <p className="text-[11px] text-slate-300 truncate">
              Peta Mutu, Kurikulum &amp; RKT · {currentSchool.district}, {currentSchool.city}
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-slate-200 mr-2">
            <UserCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-medium">{session.username}</span>
          </span>

          <button
            type="button"
            onClick={onOpenUploadRapor}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white shadow-sm transition"
            title="Unggah File Rapor Pendidikan"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Upload Rapor</span>
          </button>

          <button
            type="button"
            onClick={onPrintReport}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-white transition"
            title="Cetak Lembar Peta Mutu Satuan Pendidikan"
          >
            <Printer className="w-3.5 h-3.5 text-sky-300" />
            <span className="hidden sm:inline">Cetak</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/20 bg-white/10 hover:bg-rose-500/80 hover:border-rose-400 text-white transition"
            title="Keluar ke Halaman Login"
          >
            <LogOut className="w-3.5 h-3.5 text-rose-300" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
