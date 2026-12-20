import React from 'react';
import {
  Home,
  FileSpreadsheet,
  Layers,
  Compass,
  CalendarRange,
  Coins,
  ClipboardCheck,
  X,
} from 'lucide-react';
import { ActiveTab } from '../App';

interface SidebarNavProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  schoolName: string;
}

const MENU_ITEMS: {
  id: ActiveTab;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: Home },
  { id: 'upload-rapor', label: 'Upload Rapor', shortLabel: 'Upload', icon: FileSpreadsheet },
  { id: 'peta-mutu', label: 'Peta Mutu & YoY', shortLabel: 'Peta Mutu', icon: Layers },
  { id: 'analisis', label: 'Analisis Mutu', shortLabel: 'Analisis', icon: Compass },
  { id: 'rkjm', label: 'RKJM (4 Tahun)', shortLabel: 'RKJM', icon: CalendarRange },
  { id: 'rkt', label: 'RKT (1 Tahun)', shortLabel: 'RKT', icon: ClipboardCheck },
  { id: 'anggaran', label: 'Program & ARKAS', shortLabel: 'ARKAS', icon: Coins },
];

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onSelectTab,
  collapsed,
  mobileOpen,
  onCloseMobile,
  schoolName,
}) => {
  const handleSelect = (id: ActiveTab) => {
    onSelectTab(id);
    onCloseMobile();
  };

  const navBody = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full aurora-sidebar text-white select-none">
      {/* Brand Lockup */}
      <div
        className={`flex items-center justify-between pt-6 pb-8 ${
          collapsed && !isMobileDrawer ? 'px-4 justify-center' : 'px-6'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-full bg-white text-[#40189D] flex items-center justify-center shrink-0 shadow-md">
            <span className="text-lg font-extrabold tracking-tight">A</span>
          </div>
          {(!collapsed || isMobileDrawer) && (
            <span className="text-xl font-extrabold tracking-tight text-white whitespace-nowrap">
              ARP Mutu
            </span>
          )}
        </div>

        {isMobileDrawer && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Tutup menu navigasi"
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation List */}
      <nav aria-label="Menu Utama Aplikasi" className="flex-1 px-3 space-y-2 overflow-y-auto">
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              title={collapsed && !isMobileDrawer ? item.label : undefined}
              className={`w-full flex items-center gap-3.5 py-3 transition-all duration-150 cursor-pointer text-left ${
                collapsed && !isMobileDrawer ? 'px-3 justify-center rounded-2xl' : 'px-4.5 rounded-full'
              } ${
                isActive
                  ? 'jobie-sidebar-active font-bold'
                  : 'text-white/85 hover:text-white hover:bg-white/15 font-medium'
              }`}
            >
              <Icon
                className={`w-[18px] h-[18px] shrink-0 ${
                  isActive ? 'text-[#40189D]' : 'text-white/85'
                }`}
              />
              {(!collapsed || isMobileDrawer) && (
                <span className="text-[13px] whitespace-nowrap truncate">{item.label}</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Attribution */}
      {(!collapsed || isMobileDrawer) && (
        <div className="px-6 py-6 text-[11px] text-white/65 space-y-1">
          <p className="font-semibold text-white/90 truncate">{schoolName}</p>
          <p>ARP Analisis Rapor Pendidikan</p>
          <p className="text-white/50">Oleh Hendy Firmansyah</p>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[84px]' : 'w-[238px]'
        } sticky top-0 h-screen z-30 print:hidden`}
      >
        {navBody(false)}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[264px] max-w-[82vw] h-full shadow-2xl">
            {navBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
