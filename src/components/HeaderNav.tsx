import React, { useMemo, useState } from 'react';
import {
  Menu,
  Search,
  FileSpreadsheet,
  Printer,
  LogOut,
  X,
  Home,
} from 'lucide-react';
import {
  ArkasRecommendation,
  RaporIndicator,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { ArpSession } from './SingleDoorLogin';
import { ActiveTab } from '../App';
import principalAvatar from '../assets/images/avatar_principal_profile_1797572693129.jpg';

interface HeaderNavProps {
  pageTitle: string;
  currentSchool: SchoolProfile;
  session: ArpSession;
  raporIndicators: RaporIndicator[];
  snpStandards: SnpStandardData[];
  arkasPrograms: ArkasRecommendation[];
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobileMenu: () => void;
  onNavigateSearchResult: (tab: ActiveTab, subView?: 'snp' | 'rapor' | 'yoy') => void;
  onOpenUploadRapor: () => void;
  onPrintReport: () => void;
  onOpenPortal?: () => void;
  onLogout: () => void;
}

export const HeaderNav: React.FC<HeaderNavProps> = ({
  pageTitle,
  currentSchool,
  session,
  raporIndicators,
  snpStandards,
  arkasPrograms,
  onToggleSidebar,
  onOpenMobileMenu,
  onNavigateSearchResult,
  onOpenUploadRapor,
  onPrintReport,
  onOpenPortal,
  onLogout,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const priorityCount = useMemo(
    () => raporIndicators.filter((i) => i.label === 'Sedang' || i.label === 'Kurang').length,
    [raporIndicators]
  );

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    const results: {
      id: string;
      title: string;
      subtitle: string;
      tab: ActiveTab;
      subView?: 'snp' | 'rapor' | 'yoy';
    }[] = [];

    if ('rkjm rencana kerja jangka menengah 4 tahun'.includes(q)) {
      results.push({
        id: 'shortcut-rkjm',
        title: 'RKJM (Rencana Kerja Jangka Menengah 4 Tahun)',
        subtitle: 'Peta Jalan Mutu 2026–2030 & Turunan Tahun 1 ke RKT',
        tab: 'rkjm',
      });
    }

    for (const ind of raporIndicators) {
      if (
        ind.code.toLowerCase().includes(q) ||
        ind.name.toLowerCase().includes(q)
      ) {
        results.push({
          id: `ind-${ind.code}`,
          title: `${ind.code} · ${ind.name}`,
          subtitle: `Skor ${ind.score} (${ind.sourceLabel || ind.label}) · Rapor Pendidikan`,
          tab: 'peta-mutu',
          subView: 'yoy',
        });
      }
      if (results.length >= 4) break;
    }

    for (const std of snpStandards) {
      if (
        std.code.toLowerCase().includes(q) ||
        std.name.toLowerCase().includes(q)
      ) {
        results.push({
          id: `snp-${std.id}`,
          title: `${std.name} (${std.code})`,
          subtitle: `Skor ${std.score} · Peta 8 SNP`,
          tab: 'peta-mutu',
          subView: 'snp',
        });
      }
      if (results.length >= 6) break;
    }

    for (const prog of arkasPrograms) {
      if (
        prog.code.toLowerCase().includes(q) ||
        prog.name.toLowerCase().includes(q)
      ) {
        results.push({
          id: `ark-${prog.id}`,
          title: `${prog.code} · ${prog.name}`,
          subtitle: `${prog.standardTarget} · Program ARKAS`,
          tab: 'anggaran',
        });
      }
      if (results.length >= 8) break;
    }

    return results;
  }, [searchTerm, raporIndicators, snpStandards, arkasPrograms]);

  return (
    <header className="px-4 sm:px-8 pt-4 sm:pt-5 pb-3 sm:pb-4 flex items-center justify-between gap-2 sm:gap-4 print:hidden">
      {/* Left: Hamburger + Page Title */}
      <div className="flex items-center gap-2 sm:gap-3.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="lg:hidden p-1.5 sm:p-2 rounded-xl text-slate-700 hover:bg-white hover:shadow-xs transition cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Ciutkan atau lebarkan sidebar"
          className="hidden lg:inline-flex p-2 rounded-xl text-slate-700 hover:bg-white hover:shadow-xs transition cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <h1 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight truncate">
          {pageTitle}
        </h1>
      </div>

      {/* Center: Pill Search Input */}
      <div className="relative hidden md:block w-full max-w-xs lg:max-w-sm">
        <div className="flex items-center bg-white/65 backdrop-blur-md border border-white/75 focus-within:bg-white/95 focus-within:ring-2 focus-within:ring-[#40189D]/20 rounded-full px-4 py-2 shadow-[0_4px_16px_rgba(64,24,157,0.06)] transition">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            placeholder="Cari indikator, SNP, atau ARKAS..."
            aria-label="Cari indikator rapor, standar SNP, atau program ARKAS"
            className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-500 focus:outline-none"
          />
          {searchTerm ? (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Hapus pencarian"
              className="text-slate-400 hover:text-slate-700 ml-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <Search className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
          )}
        </div>

        {/* Live Search Dropdown */}
        {searchFocused && searchTerm.trim().length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-2 aurora-dropdown rounded-2xl shadow-xl py-2 z-50 max-h-72 overflow-y-auto">
            {searchResults.length > 0 ? (
              searchResults.map((res) => (
                <button
                  key={res.id}
                  type="button"
                  onMouseDown={() => {
                    onNavigateSearchResult(res.tab, res.subView);
                    setSearchTerm('');
                  }}
                  className="w-full text-left px-4 py-2.5 hover:bg-[#F4F5FA] transition flex flex-col gap-0.5"
                >
                  <span className="text-xs font-bold text-slate-900 truncate">{res.title}</span>
                  <span className="text-[11px] text-slate-500 truncate">{res.subtitle}</span>
                </button>
              ))
            ) : (
              <div className="px-4 py-3 text-xs text-slate-500">
                Tidak ada indikator atau program yang cocok.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right: Wired Action Icons + User Profile */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {onOpenPortal && (
          <button
            type="button"
            onClick={onOpenPortal}
            title="Kembali ke Halaman Awal (Pilih Versi 1 / Versi 2)"
            aria-label="Kembali ke Halaman Awal"
            className="w-8 h-8 sm:w-auto sm:h-10 sm:px-3 rounded-full bg-white/75 backdrop-blur-md border border-white/80 text-slate-700 hover:bg-white hover:text-[#40189D] shadow-[0_4px_14px_rgba(64,24,157,0.08)] flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Home className="w-4 h-4 shrink-0" />
            <span className="hidden xl:inline text-xs font-bold">Halaman Awal</span>
            <span className="hidden sm:inline xl:hidden text-xs font-bold">Awal</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenUploadRapor}
          title="Unggah File Rapor Pendidikan (.xlsx)"
          aria-label="Unggah File Rapor Pendidikan"
          className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/75 backdrop-blur-md border border-white/80 text-slate-700 hover:bg-white hover:text-[#40189D] shadow-[0_4px_14px_rgba(64,24,157,0.08)] flex items-center justify-center transition cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span className="absolute -top-1 -right-1 min-w-[16px] sm:min-w-[18px] h-[16px] sm:h-[18px] px-1 rounded-full bg-[#40189D] text-white text-[9px] sm:text-[10px] font-bold flex items-center justify-center tabular-nums">
            {raporIndicators.length}
          </span>
        </button>

        <button
          type="button"
          onClick={onPrintReport}
          title="Cetak Laporan Peta Mutu Sekolah"
          aria-label="Cetak Laporan Peta Mutu Sekolah"
          className="relative w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-white/75 backdrop-blur-md border border-white/80 text-slate-700 hover:bg-white hover:text-[#40189D] shadow-[0_4px_14px_rgba(64,24,157,0.08)] flex items-center justify-center transition cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          {priorityCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] sm:min-w-[18px] h-[16px] sm:h-[18px] px-1 rounded-full bg-[#4E2FE0] text-white text-[9px] sm:text-[10px] font-bold flex items-center justify-center tabular-nums">
              {priorityCount}
            </span>
          )}
        </button>

        {/* Principal / User Profile */}
        <div className="flex items-center gap-2 sm:gap-2.5 pl-0.5 sm:pl-2">
          <img
            src={principalAvatar}
            alt={currentSchool.principal || session.username}
            referrerPolicy="no-referrer"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-white shadow-sm shrink-0"
          />
          <div className="hidden xl:block leading-tight max-w-[150px]">
            <p className="text-xs font-bold text-slate-900 truncate">
              {currentSchool.principal || session.username}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {session.accessRole}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            title="Keluar ke Halaman Login"
            aria-label="Keluar"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/75 backdrop-blur-md border border-white/80 text-slate-600 hover:bg-white hover:text-rose-600 shadow-[0_4px_14px_rgba(64,24,157,0.08)] flex items-center justify-center transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
