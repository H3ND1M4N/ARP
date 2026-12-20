import React, { useEffect, useState } from 'react';
import {
  Layers,
  FileText,
  Coins,
  Wallet,
} from 'lucide-react';
import {
  DEFAULT_SCHOOL,
  DEFAULT_SNP_STANDARDS,
  DEFAULT_RAPOR_INDICATORS,
  DEFAULT_ARKAS_PROGRAMS,
  DEFAULT_RKT_DOCUMENTS,
  SchoolProfile,
  SnpStandardData,
  RaporIndicator,
  ArkasRecommendation,
  RktDocument,
} from './data/simantapData';
import {
  calculateOverallSnpScore,
  syncSnpScoresFromRapor,
  generateRktFromRapor,
  RktActionItem,
} from './utils/petaMutuMath';
import {
  generateRkjmFromSchoolData,
  loadPersistedRkjmPlan,
  savePersistedRkjmPlan,
  RkjmDocumentPlan,
} from './utils/rkjmGenerator';
import {
  loadPersistedAppState,
  PersistedActiveTab,
  savePersistedAppState,
} from './utils/storagePersistence';
import { SidebarNav } from './components/SidebarNav';
import { HeaderNav } from './components/HeaderNav';
import { DashboardOverview } from './components/DashboardOverview';
import { SchoolHeaderCard } from './components/SchoolHeaderCard';
import { RadarChart } from './components/RadarChart';
import { SnpStandardsTab } from './components/SnpStandardsTab';
import { RaporPendidikanTab } from './components/RaporPendidikanTab';
import { UploadRaporPendidikanTab } from './components/UploadRaporPendidikanTab';
import { UnifiedAnalysisTab, AnalysisSubView } from './components/UnifiedAnalysisTab';
import { RkjmTab } from './components/RkjmTab';
import { ArkasTab } from './components/ArkasTab';
import { PenyesuaianAnggaranTab } from './components/PenyesuaianAnggaranTab';
import { RktUploadTab } from './components/RktUploadTab';
import { PrintReportModal } from './components/PrintReportModal';
import { SingleDoorLogin, ArpSession } from './components/SingleDoorLogin';
import { LandingPortal } from './components/LandingPortal';
import { VersionTwoView } from './components/VersionTwoView';

export type ActiveTab = PersistedActiveTab;
export type AppVersion = 'portal' | 'v1' | 'v2';

const AUTH_STORAGE_KEY = 'arp_single_door_user';
const VERSION_STORAGE_KEY = 'arp_selected_version';

const PAGE_TITLES: Record<ActiveTab, string> = {
  dashboard: 'Dashboard',
  'upload-rapor': 'Upload Rapor Pendidikan',
  'peta-mutu': 'Peta Mutu & Rapor',
  analisis: 'Analisis Rapor Pendidikan',
  rkjm: 'RKJM (4 Tahun)',
  anggaran: 'Program & ARKAS',
  rkt: 'RKT (1 Tahun)',
};

export default function App() {
  const [appVersion, setAppVersion] = useState<AppVersion>(() => {
    if (typeof window === 'undefined') return 'portal';
    try {
      const saved = window.sessionStorage.getItem(VERSION_STORAGE_KEY);
      if (saved === 'v1' || saved === 'v2' || saved === 'portal') return saved;
      return 'portal';
    } catch {
      return 'portal';
    }
  });

  const [session, setSession] = useState<ArpSession | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      if (raw.startsWith('{')) {
        const parsed = JSON.parse(raw) as Partial<ArpSession>;
        if (parsed.username) {
          return {
            username: parsed.username,
            accessRole: parsed.accessRole || 'Admin & Peserta',
          };
        }
      }
      return { username: raw, accessRole: 'Admin & Peserta' };
    } catch {
      return null;
    }
  });

  const [initialPersisted] = useState(() =>
    loadPersistedAppState({
      currentSchool: DEFAULT_SCHOOL,
      snpStandards: DEFAULT_SNP_STANDARDS,
      raporIndicators: DEFAULT_RAPOR_INDICATORS,
      arkasPrograms: DEFAULT_ARKAS_PROGRAMS,
      rktDocuments: DEFAULT_RKT_DOCUMENTS,
      rktItems: generateRktFromRapor(DEFAULT_RAPOR_INDICATORS, DEFAULT_SCHOOL, '2026/2027').items,
      selectedYear: '2026',
      activeTab: 'dashboard',
      mutuSubView: 'snp',
      analysisSubView: 'ai-choice',
      anggaranSubView: 'arkas',
      rktSubView: 'generator',
    })
  );

  const [currentSchool, setCurrentSchool] = useState<SchoolProfile>(initialPersisted.currentSchool);
  const [snpStandards, setSnpStandards] = useState<SnpStandardData[]>(initialPersisted.snpStandards);
  const [raporIndicators, setRaporIndicators] = useState<RaporIndicator[]>(
    initialPersisted.raporIndicators
  );
  const [arkasPrograms, setArkasPrograms] = useState<ArkasRecommendation[]>(
    initialPersisted.arkasPrograms
  );
  const [rktDocuments, setRktDocuments] = useState<RktDocument[]>(initialPersisted.rktDocuments);

  const [activeTab, setActiveTab] = useState<ActiveTab>(initialPersisted.activeTab);
  const [mutuSubView, setMutuSubView] = useState<'snp' | 'rapor' | 'yoy'>(
    initialPersisted.mutuSubView || 'snp'
  );
  const [analysisSubView, setAnalysisSubView] = useState<AnalysisSubView>(
    initialPersisted.analysisSubView || 'ai-choice'
  );
  const [anggaranSubView, setAnggaranSubView] = useState<'arkas' | 'penyesuaian'>(
    initialPersisted.anggaranSubView || 'arkas'
  );
  const [selectedYear, setSelectedYear] = useState<'2026' | '2025' | '2024'>(
    initialPersisted.selectedYear
  );
  const [rktSubView, setRktSubView] = useState<'generator' | 'output' | 'upload'>(
    initialPersisted.rktSubView
  );
  const [rktItems, setRktItems] = useState<RktActionItem[]>(initialPersisted.rktItems);
  const [rkjmPlan, setRkjmPlan] = useState<RkjmDocumentPlan>(() => {
    const saved = loadPersistedRkjmPlan(initialPersisted.currentSchool.npsn);
    if (saved) return saved;
    return generateRkjmFromSchoolData(
      initialPersisted.currentSchool,
      initialPersisted.snpStandards,
      initialPersisted.raporIndicators,
      2026
    );
  });

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    savePersistedAppState({
      currentSchool,
      snpStandards,
      raporIndicators,
      arkasPrograms,
      rktDocuments,
      rktItems,
      selectedYear,
      activeTab,
      mutuSubView,
      analysisSubView,
      anggaranSubView,
      rktSubView,
    });
  }, [
    currentSchool,
    snpStandards,
    raporIndicators,
    arkasPrograms,
    rktDocuments,
    rktItems,
    selectedYear,
    activeTab,
    mutuSubView,
    analysisSubView,
    anggaranSubView,
    rktSubView,
  ]);

  useEffect(() => {
    savePersistedRkjmPlan(rkjmPlan);
  }, [rkjmPlan]);

  // Print Modal
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  // AI Prompt preset query trigger
  const [aiFocusPrompt, setAiFocusPrompt] = useState<string>('');

  const handleLogin = (nextSession: ArpSession) => {
    setSession(nextSession);
    try {
      window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
    } catch {
      // ignore storage errors
    }
  };

  const handleLogout = () => {
    setSession(null);
    try {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
  };

  const handleApplyNewRaporData = (
    newIndicators: RaporIndicator[],
    _releaseYear: string,
    schoolUpdates?: Partial<SchoolProfile>
  ) => {
    const nextSchool = schoolUpdates ? { ...currentSchool, ...schoolUpdates } : currentSchool;
    const syncedSnp = syncSnpScoresFromRapor(snpStandards, newIndicators);
    setRaporIndicators(newIndicators);
    if (schoolUpdates) {
      setCurrentSchool(nextSchool);
    }
    setSnpStandards(syncedSnp);
    setRktItems(generateRktFromRapor(newIndicators, nextSchool, '2026/2027').items);
    setRkjmPlan(generateRkjmFromSchoolData(nextSchool, syncedSnp, newIndicators, 2026));
  };

  const handleOpenRktGenerator = (
    customIndicators?: RaporIndicator[],
    schoolUpdates?: Partial<SchoolProfile>
  ) => {
    const nextIndicators =
      customIndicators && customIndicators.length > 0 ? customIndicators : raporIndicators;
    const nextSchool = schoolUpdates ? { ...currentSchool, ...schoolUpdates } : currentSchool;

    if (customIndicators && customIndicators.length > 0) {
      const syncedSnp = syncSnpScoresFromRapor(snpStandards, customIndicators);
      setRaporIndicators(customIndicators);
      setSnpStandards(syncedSnp);
      setRkjmPlan(generateRkjmFromSchoolData(nextSchool, syncedSnp, customIndicators, 2026));
    }
    if (schoolUpdates) {
      setCurrentSchool(nextSchool);
    }
    setRktItems(generateRktFromRapor(nextIndicators, nextSchool, '2026/2027').items);
    setRktSubView('generator');
    setActiveTab('rkt');
  };

  const handleNavigate = (tab: ActiveTab, subView?: 'snp' | 'rapor' | 'yoy') => {
    if (tab === 'peta-mutu' && subView) {
      setMutuSubView(subView);
    }
    setActiveTab(tab);
  };

  const handleSelectVersion = (nextVersion: AppVersion) => {
    setAppVersion(nextVersion);
    try {
      window.sessionStorage.setItem(VERSION_STORAGE_KEY, nextVersion);
    } catch {
      // ignore storage errors
    }
  };

  // Halaman Awal: Portal pilihan Versi 1 (ARP Mutu) & Versi 2 (SIPBD Offline)
  if (appVersion === 'portal') {
    return <LandingPortal onSelectVersion={(v) => handleSelectVersion(v)} />;
  }

  // Versi 2: SIPBD Offline HTML terlampir
  if (appVersion === 'v2') {
    return (
      <VersionTwoView
        onBackToPortal={() => handleSelectVersion('portal')}
        onSwitchToV1={() => handleSelectVersion('v1')}
      />
    );
  }

  // Unified single-door login gate (Versi 1)
  if (!session) {
    return (
      <SingleDoorLogin
        onLogin={handleLogin}
        onBackToPortal={() => handleSelectVersion('portal')}
      />
    );
  }

  // Overall Score & SNP Predicate calculation
  const overallCalc = calculateOverallSnpScore(snpStandards);

  const highestSnp = [...snpStandards].sort((a, b) => b.score - a.score)[0];
  const lowestSnp = [...snpStandards].sort((a, b) => a.score - b.score)[0];
  const prosesSnp = snpStandards.find((s) => s.code === 'PROSES');

  const handleToggleArkasStatus = (id: string) => {
    setArkasPrograms((prev) =>
      prev.map((prog) => {
        if (prog.id !== id) return prog;
        const nextStatus =
          prog.status === 'draft' ? 'approved' : prog.status === 'approved' ? 'in_arkas' : 'draft';
        return { ...prog, status: nextStatus };
      })
    );
  };

  const handleAddNewArkasProgram = (newProg: Omit<ArkasRecommendation, 'id'>) => {
    const item: ArkasRecommendation = {
      ...newProg,
      id: `ark-${Date.now()}`,
    };
    setArkasPrograms((prev) => [item, ...prev]);
  };

  const handleUploadRkt = (doc: Omit<RktDocument, 'id'>) => {
    const item: RktDocument = {
      ...doc,
      id: `rkt-${Date.now()}`,
    };
    setRktDocuments((prev) => [item, ...prev]);
  };

  const handleUpdateRktValidation = (
    id: string,
    status: 'Menunggu Validasi' | 'Disetujui' | 'Perlu Perbaikan',
    notes: string
  ) => {
    setRktDocuments((prev) =>
      prev.map((doc) => (doc.id === id ? { ...doc, status, supervisorNotes: notes } : doc))
    );
  };

  const handleTriggerAiFromOtherTab = (promptText: string) => {
    setAiFocusPrompt(promptText);
    setAnalysisSubView('ai-thinking');
    setActiveTab('analisis');
  };

  const handleUpdateProgramBudget = (id: string, newBudget: number) => {
    setArkasPrograms((prev) =>
      prev.map((p) => (p.id === id ? { ...p, estimatedBudget: newBudget } : p))
    );
  };

  const handleAddKurikulumItemToRkt = (newItem: RktActionItem) => {
    setRktItems((prev) => {
      if (prev.some((item) => item.programName === newItem.programName)) {
        return prev;
      }
      return [...prev, newItem];
    });
  };

  return (
    <div className="min-h-screen aurora-shell flex font-sans text-slate-900 overflow-x-hidden">
      {/* Left Colorful Aurora Gradient Navigation Sidebar */}
      <SidebarNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        schoolName={currentSchool.name}
      />

      {/* Right Aurora Pastel Cerah Rounded Content Workspace */}
      <div className="flex-1 min-w-0 aurora-workspace lg:rounded-l-[36px] min-h-screen flex flex-col shadow-[-14px_0_44px_rgba(30,20,90,0.2)]">
        {/* Top Bar inside Light Workspace */}
        <HeaderNav
          pageTitle={PAGE_TITLES[activeTab]}
          currentSchool={currentSchool}
          session={session}
          raporIndicators={raporIndicators}
          snpStandards={snpStandards}
          arkasPrograms={arkasPrograms}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarCollapsed((c) => !c)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigateSearchResult={handleNavigate}
          onOpenUploadRapor={() => setActiveTab('upload-rapor')}
          onPrintReport={() => setIsPrintModalOpen(true)}
          onOpenPortal={() => handleSelectVersion('portal')}
          onLogout={handleLogout}
        />

        {/* Main Scrollable Content */}
        <main className="flex-1 px-5 sm:px-8 pb-8 pt-2 w-full max-w-[1440px] mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardOverview
              school={currentSchool}
              standards={snpStandards}
              raporIndicators={raporIndicators}
              arkasPrograms={arkasPrograms}
              rktItems={rktItems}
              rktDocuments={rktDocuments}
              overallScore={overallCalc.averageScore}
              scaled7={overallCalc.scaled7}
              category={overallCalc.category}
              onUpdateSchool={(updates) => setCurrentSchool((prev) => ({ ...prev, ...updates }))}
              onNavigate={handleNavigate}
              onOpenRktGenerator={() => handleOpenRktGenerator()}
            />
          )}

          {activeTab !== 'dashboard' && (
            <SchoolHeaderCard
              school={currentSchool}
              overallScore={overallCalc.averageScore}
              scaled7={overallCalc.scaled7}
              category={overallCalc.category}
              compact={activeTab === 'analisis'}
              onUpdateSchool={(updates) => setCurrentSchool((prev) => ({ ...prev, ...updates }))}
            />
          )}

          {/* Step 1: Upload Rapor Pendidikan Terbaru */}
          {activeTab === 'upload-rapor' && (
            <UploadRaporPendidikanTab
              school={currentSchool}
              currentIndicators={raporIndicators}
              onApplyNewRaporData={handleApplyNewRaporData}
              onOpenRktGenerator={handleOpenRktGenerator}
            />
          )}

          {/* Step 2: Peta Mutu (8 SNP + Rapor Pendidikan & SPM) */}
          {activeTab === 'peta-mutu' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-extrabold text-slate-900">
                  Peta Mutu 8 Standar Nasional &amp; Rapor Pendidikan
                </h2>

                <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 shadow-xs rounded-xl w-fit">
                  <button
                    type="button"
                    onClick={() => setMutuSubView('snp')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                      mutuSubView === 'snp'
                        ? 'bg-[#40189D] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-950 hover:bg-[#F4F5FA]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Peta 8 Standar (SNP)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMutuSubView('yoy')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                      mutuSubView === 'yoy'
                        ? 'bg-[#40189D] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-950 hover:bg-[#F4F5FA]'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Tahun Lalu vs Terbaru &amp; Solusi ({raporIndicators.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMutuSubView('rapor')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                      mutuSubView === 'rapor'
                        ? 'bg-[#40189D] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-950 hover:bg-[#F4F5FA]'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Tabel Rapor Lengkap</span>
                  </button>
                </div>
              </div>

              {mutuSubView === 'snp' ? (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-5">
                      <RadarChart standards={snpStandards} />
                    </div>

                    <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-[24px] shadow-[0_6px_24px_rgba(30,27,75,0.05)] flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                          <div>
                            <h3 className="text-base font-extrabold text-slate-900">
                              Ringkasan Capaian 8 Standar Mutu
                            </h3>
                            <p className="text-xs text-slate-500">
                              Data bersumber dari Rapor Pendidikan aktif
                            </p>
                          </div>
                          <span className="text-xs font-bold text-emerald-700">
                            Capaian: {overallCalc.category}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-5 tabular-nums">
                          <div className="p-3.5 bg-[#1FD286]/10 rounded-2xl border border-[#1FD286]/25">
                            <span className="text-[11px] font-semibold text-emerald-800 block">
                              Tertinggi
                            </span>
                            <span className="text-sm font-extrabold text-emerald-700 block mt-0.5">
                              {highestSnp?.code} · {highestSnp?.score}
                            </span>
                            <span className="text-[11px] text-emerald-700/80">{highestSnp?.category}</span>
                          </div>

                          <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200">
                            <span className="text-[11px] font-semibold text-amber-800 block">
                              Prioritas Benahi
                            </span>
                            <span className="text-sm font-extrabold text-amber-700 block mt-0.5">
                              {lowestSnp?.code} · {lowestSnp?.score}
                            </span>
                            <span className="text-[11px] text-amber-700/80">Terendah SNP</span>
                          </div>

                          <div className="p-3.5 bg-[#47A8F5]/10 rounded-2xl border border-[#47A8F5]/25">
                            <span className="text-[11px] font-semibold text-sky-800 block">
                              Kualitas Proses
                            </span>
                            <span className="text-sm font-extrabold text-sky-700 block mt-0.5">
                              {prosesSnp?.score ?? '-'}
                            </span>
                            <span className="text-[11px] text-sky-700/80">Standar Proses</span>
                          </div>

                          <div className="p-3.5 bg-[#EFEBFB] rounded-2xl border border-[#40189D]/15">
                            <span className="text-[11px] font-semibold text-[#40189D] block">
                              Rata-Rata 8 SNP
                            </span>
                            <span className="text-sm font-extrabold text-[#40189D] block mt-0.5">
                              {overallCalc.averageScore} / 100
                            </span>
                            <span className="text-[11px] text-[#40189D]/80">Skala {overallCalc.scaled7}/7</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveTab('rkjm')}
                          className="text-xs font-bold text-[#40189D] hover:underline cursor-pointer"
                        >
                          Susun RKJM 4 Tahun dari Rapor &rarr;
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAnalysisSubView('rootcause');
                            setActiveTab('analisis');
                          }}
                          className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                        >
                          Lihat Laporan Analisis Mutu &rarr;
                        </button>
                      </div>
                    </div>
                  </div>

                  <SnpStandardsTab
                    standards={snpStandards}
                    selectedYear={selectedYear}
                    onYearChange={setSelectedYear}
                  />
                </div>
              ) : (
                <RaporPendidikanTab
                  key={mutuSubView}
                  indicators={raporIndicators}
                  standards={snpStandards}
                  school={currentSchool}
                  initialViewMode={mutuSubView === 'rapor' ? 'table' : 'yoy'}
                  onOpenAnalisis={() => setActiveTab('analisis')}
                  onOpenRktGenerator={() => handleOpenRktGenerator()}
                  onAddDiagnosisToRkt={handleAddKurikulumItemToRkt}
                  onOpenAiRecommendation={(code) =>
                    handleTriggerAiFromOtherTab(
                      `Berikan rekomendasi pembenahan mendalam untuk indikator Rapor Pendidikan ${code} ${currentSchool.name} beserta penyebab penurunan/stagnasi dan rencana tindak lanjut RKJM, RKT, dan ARKAS.`
                    )
                  }
                />
              )}
            </div>
          )}

          {/* Step 3: Analisis Rapor Pendidikan Terpadu */}
          {activeTab === 'analisis' && (
            <UnifiedAnalysisTab
              school={currentSchool}
              standards={snpStandards}
              raporIndicators={raporIndicators}
              rktItems={rktItems}
              aiFocusPrompt={aiFocusPrompt}
              onOpenRkjm={() => setActiveTab('rkjm')}
              onOpenRktGenerator={() => {
                setRktSubView('generator');
                setActiveTab('rkt');
              }}
              onOpenOfficialRktOutput={() => {
                setRktSubView('output');
                setActiveTab('rkt');
              }}
            />
          )}

          {/* Step 4b: RKJM (Rencana Kerja Jangka Menengah 4 Tahun) */}
          {activeTab === 'rkjm' && (
            <RkjmTab
              school={currentSchool}
              standards={snpStandards}
              raporIndicators={raporIndicators}
              rkjmPlan={rkjmPlan}
              onChangeRkjmPlan={setRkjmPlan}
              onSyncYear1ToRkt={(items) => setRktItems(items)}
              onOpenRktTab={() => {
                setRktSubView('generator');
                setActiveTab('rkt');
              }}
            />
          )}

          {/* Step 5: Program ARKAS 4.3.2 & Penyesuaian Anggaran BOSP */}
          {activeTab === 'anggaran' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-base font-extrabold text-slate-900">
                  Program ARKAS 4.3.2 &amp; Penyesuaian Anggaran ({arkasPrograms.length} Kegiatan)
                </h2>

                <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 shadow-xs rounded-xl w-fit">
                  <button
                    type="button"
                    onClick={() => setAnggaranSubView('arkas')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                      anggaranSubView === 'arkas'
                        ? 'bg-[#40189D] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-950 hover:bg-[#F4F5FA]'
                    }`}
                  >
                    <Coins className="w-3.5 h-3.5" />
                    <span>Rekomendasi ARKAS 4.3.2</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnggaranSubView('penyesuaian')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                      anggaranSubView === 'penyesuaian'
                        ? 'bg-[#40189D] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-950 hover:bg-[#F4F5FA]'
                    }`}
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>Penyesuaian Anggaran BOSP</span>
                  </button>
                </div>
              </div>

              {anggaranSubView === 'arkas' ? (
                <ArkasTab
                  programs={arkasPrograms}
                  onToggleStatus={handleToggleArkasStatus}
                  onAddNewProgram={handleAddNewArkasProgram}
                  onOpenAiArkasGenerator={() =>
                    handleTriggerAiFromOtherTab(
                      `Generate usulan program kegiatan baru yang berbasis ARKAS 4.3.2 untuk pembenahan Standar Sarana Prasarana dan Standar Proses ${currentSchool.name}.`
                    )
                  }
                />
              ) : (
                <PenyesuaianAnggaranTab
                  school={currentSchool}
                  programs={arkasPrograms}
                  onUpdateProgramBudget={handleUpdateProgramBudget}
                  onSyncToArkasPlan={() => setAnggaranSubView('arkas')}
                />
              )}
            </div>
          )}

          {/* Step 6: Pembuatan RKT, Format 9 Kolom & Verifikasi Pengawas */}
          {activeTab === 'rkt' && (
            <RktUploadTab
              documents={rktDocuments}
              school={currentSchool}
              indicators={raporIndicators}
              rktItems={rktItems}
              onRktItemsChange={setRktItems}
              onOpenOfficialOutput={() => setRktSubView('output')}
              onUploadNewDocument={handleUploadRkt}
              onUpdateValidationStatus={handleUpdateRktValidation}
              onTriggerAiRefinement={handleTriggerAiFromOtherTab}
              activeSubView={rktSubView}
              onChangeSubView={setRktSubView}
            />
          )}
        </main>

        {/* Clean Subtle Glass Footer inside Canvas */}
        <footer className="px-5 sm:px-8 py-4 border-t border-white/55 text-xs text-slate-600 print:hidden">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>
              <strong className="text-[#40189D]">ARP</strong> · Analisis Rapor Pendidikan, RKJM &amp; RKT oleh{' '}
              <strong className="text-slate-800">Hendy Firmansyah</strong>
            </span>
            <span className="text-[11px] text-slate-500 tabular-nums">
              {currentSchool.name} · NPSN {currentSchool.npsn}
            </span>
          </div>
        </footer>
      </div>

      {/* Print Modal */}
      <PrintReportModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        school={currentSchool}
        standards={snpStandards}
        raporIndicators={raporIndicators}
        overallScore={overallCalc.averageScore}
        category={overallCalc.category}
      />
    </div>
  );
}
