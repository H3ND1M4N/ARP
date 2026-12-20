import React from 'react';
import { ArrowLeft, BarChart3 } from 'lucide-react';

interface VersionTwoViewProps {
  onBackToPortal: () => void;
  onSwitchToV1: () => void;
}

export const VersionTwoView: React.FC<VersionTwoViewProps> = ({
  onBackToPortal,
  onSwitchToV1,
}) => {
  return (
    <div className="h-screen w-full flex flex-col overflow-hidden bg-[#F8F8FD] font-sans">
      {/* Slim Portal Navigation Bar */}
      <header className="h-12 shrink-0 px-3 sm:px-5 aurora-sidebar text-white flex items-center justify-between gap-2 shadow-[0_4px_18px_rgba(30,20,90,0.22)] z-10 print:hidden">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBackToPortal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Halaman Awal</span>
            <span className="sm:hidden">Awal</span>
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs sm:text-sm font-extrabold tracking-tight truncate">
              SIPBD Offline
            </span>
            <span className="hidden md:inline text-xs text-white/75 truncate">
              · Versi 2 (Perencanaan Berbasis Data Sekolah)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSwitchToV1}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-[#40189D] hover:bg-white/90 text-xs font-bold shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Beralih ke Versi 1</span>
            <span className="sm:hidden">Versi 1</span>
          </button>
        </div>
      </header>

      {/* Isolated Same-Origin Iframe hosting the attached SIPBD-Offline HTML */}
      <iframe
        src="/assets/aistudio/SIPBD-Offline_a8b77690.html"
        title="SIPBD - Perencanaan Berbasis Data Sekolah (Versi 2)"
        className="flex-1 w-full border-0 bg-[#F8F8FD]"
      />
    </div>
  );
};
