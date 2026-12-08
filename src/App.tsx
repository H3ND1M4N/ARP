import React, { useEffect, useState } from 'react';
import {
  Layers,
  FileText,
  Coins,
  UploadCloud,
  FileSpreadsheet,
  Wallet,
  Compass,
  GraduationCap,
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
  loadPersistedAppState,
  PersistedActiveTab,
  savePersistedAppState,
} from './utils/storagePersistence';
import { HeaderNav } from './components/HeaderNav';
import { SchoolHeaderCard } from './components/SchoolHeaderCard';
import { RadarChart } from './components/RadarChart';
import { SnpStandardsTab } from './components/SnpStandardsTab';
import { RaporPendidikanTab } from './components/RaporPendidikanTab';
import { UploadRaporPendidikanTab } from './components/UploadRaporPendidikanTab';
import { UnifiedAnalysisTab, AnalysisSubView } from './components/UnifiedAnalysisTab';
import { KurikulumSekolahTab } from './components/KurikulumSekolahTab';
import { ArkasTab } from './components/ArkasTab';
import { PenyesuaianAnggaranTab } from './components/PenyesuaianAnggaranTab';
import { RktUploadTab } from './components/RktUploadTab';
import { PrintReportModal } from './components/PrintReportModal';
import { SingleDoorLogin, ArpSession } from './components/SingleDoorLogin';

export type ActiveTab = PersistedActiveTab;

const AUTH_STORAGE_KEY = 'arp_single_door_user';

export default function App() {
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
      activeTab: 'peta-mutu',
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
  const [mutuSubView, setMutuSubView] = useState<'snp' | 'rapor'>(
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
    setRaporIndicators(newIndicators);
    if (schoolUpdates) {
      setCurrentSchool(nextSchool);
    }
    setSnpStandards((prev) => syncSnpScoresFromRapor(prev, newIndicators));
    setRktItems(generateRktFromRapor(newIndicators, nextSchool, '2026/2027').items);
  };

  const handleOpenRktGenerator = (
    customIndicators?: RaporIndicator[],
    schoolUpdates?: Partial<SchoolProfile>
  ) => {
    const nextIndicators =
      customIndicators && customIndicators.length > 0 ? customIndicators : raporIndicators;
    const nextSchool = schoolUpdates ? { ...currentSchool, ...schoolUpdates } : currentSchool;

    if (customIndicators && customIndicators.length > 0) {
      setRaporIndicators(customIndicators);
      setSnpStandards((prev) => syncSnpScoresFromRapor(prev, customIndicators));
    }
    if (schoolUpdates) {
      setCurrentSchool(nextSchool);
    }
    setRktItems(generateRktFromRapor(nextIndicators, nextSchool, '2026/2027').items);
    setRktSubView('generator');
    setActiveTab('rkt');
  };

  // Unified single-door login gate
  if (!session) {
    return <SingleDoorLogin onLogin={handleLogin} />;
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
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-blue-800 to-teal-700 text-slate-800 flex flex-col font-sans relative overflow-x-hidden">
      {/* Full-color vibrant radial glows across canvas */}
      <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-28 -left-24 w-[28rem] h-[28rem] rounded-full bg-fuchsia-500/35 blur-3xl" />
        <div className="absolute top-16 -right-24 w-[26rem] h-[26rem] rounded-full bg-amber-400/25 blur-3xl" />
        <div className="absolute bottom-1/4 -left-20 w-[26rem] h-[26rem] rounded-full bg-cyan-400/25 blur-3xl" />
        <div className="absolute -bottom-24 right-1/4 w-[28rem] h-[28rem] rounded-full bg-emerald-400/30 blur-3xl" />
      </div>

      {/* Header Nav */}
      <HeaderNav
        currentSchool={currentSchool}
        session={session}
        onOpenUploadRapor={() => setActiveTab('upload-rapor')}
        onPrintReport={() => setIsPrintModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-6 w-full flex-1">
        {/* School Identity Header Card */}
        <SchoolHeaderCard
          school={currentSchool}
          overallScore={overallCalc.averageScore}
          scaled7={overallCalc.scaled7}
          category={overallCalc.category}
          onUpdateSchool={(updates) => setCurrentSchool((prev) => ({ ...prev, ...updates }))}
        />

        {/* Streamlined 6-Step Supervisor & Principal Workflow Nav */}
        <nav
          aria-label="Navigasi Alur Kerja Mutu & Kurikulum"
          className="bg-slate-950/60 backdrop-blur-md p-1.5 rounded-2xl border border-white/20 shadow-lg mb-6 flex items-center gap-1 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => setActiveTab('upload-rapor')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'upload-rapor'
                ? 'bg-gradient-to-r from-emerald-400 to-teal-300 text-slate-950 shadow-md'
                : 'text-white/85 hover:text-white hover:bg-white/15'
            }`}
          >
            <FileSpreadsheet className={`w-4 h-4 ${activeTab === 'upload-rapor' ? 'text-slate-950' : 'text-emerald-300'}`} />
            <span>1. Upload Rapor (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('peta-mutu')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'peta-mutu'
                ? 'bg-gradient-to-r from-amber-300 via-orange-300 to-rose-300 text-slate-950 shadow-md'
                : 'text-white/85 hover:text-white hover:bg-white/15'
            }`}
          >
            <Layers className={`w-4 h-4 ${activeTab === 'peta-mutu' ? 'text-slate-950' : 'text-amber-300'}`} />
            <span>2. Peta Mutu &amp; Rapor</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analisis')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'analisis'
                ? 'bg-gradient-to-r from-fuchsia-400 to-pink-300 text-slate-950 shadow-md'
                : 'text-white/85 hover:text-white hover:bg-white/15'
            }`}
          >
            <Compass className={`w-4 h-4 ${activeTab === 'analisis' ? 'text-slate-950' : 'text-fuchsia-300'}`} />
            <span>3. Analisis Mutu &amp; AI</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('kurikulum')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'kurikulum'
                ? 'bg-gradient-to-r from-sky-300 to-cyan-300 text-slate-950 shadow-md'
                : 'text-white/85 hover:text-white hover:bg-white/15'
            }`}
          >
            <GraduationCap className={`w-4 h-4 ${activeTab === 'kurikulum' ? 'text-slate-950' : 'text-sky-300'}`} />
            <span>4. Kurikulum Sekolah (KSP)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('anggaran')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'anggaran'
                ? 'bg-gradient-to-r from-lime-300 to-emerald-300 text-slate-950 shadow-md'
                : 'text-white/85 hover:text-white hover:bg-white/15'
            }`}
          >
            <Coins className={`w-4 h-4 ${activeTab === 'anggaran' ? 'text-slate-950' : 'text-lime-300'}`} />
            <span>5. Program &amp; Anggaran</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('rkt')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'rkt'
                ? 'bg-gradient-to-r from-violet-300 to-indigo-300 text-slate-950 shadow-md'
                : 'text-white/85 hover:text-white hover:bg-white/15'
            }`}
          >
            <UploadCloud className={`w-4 h-4 ${activeTab === 'rkt' ? 'text-slate-950' : 'text-violet-300'}`} />
            <span>6. RKT &amp; Output Resmi</span>
          </button>
        </nav>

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
            {/* Compact High-Contrast Sub-View Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold text-white drop-shadow-xs">
                Peta Mutu 8 Standar Nasional &amp; Rapor Pendidikan
              </h2>

              <div className="flex items-center gap-1 p-1 bg-white/95 backdrop-blur-md border border-white/70 shadow-md rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => setMutuSubView('snp')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                    mutuSubView === 'snp'
                      ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Peta 8 Standar (SNP)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMutuSubView('rapor')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                    mutuSubView === 'rapor'
                      ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Rapor Pendidikan &amp; SPM ({raporIndicators.length})</span>
                </button>
              </div>
            </div>

            {mutuSubView === 'snp' ? (
              <div className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Interactive Radar Chart */}
                  <div className="lg:col-span-5">
                    <RadarChart standards={snpStandards} />
                  </div>

                  {/* Right Column: Key SNP Summary Metrics */}
                  <div className="lg:col-span-7 bg-white/95 backdrop-blur-md p-5 sm:p-6 rounded-2xl border border-white/80 shadow-xl shadow-indigo-950/15 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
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
                        <div className="p-3 bg-emerald-50/90 rounded-xl border border-emerald-200">
                          <span className="text-[11px] font-semibold text-emerald-800 block">
                            Tertinggi
                          </span>
                          <span className="text-sm font-extrabold text-emerald-700 block mt-0.5">
                            {highestSnp?.code} · {highestSnp?.score}
                          </span>
                          <span className="text-[11px] text-emerald-700/80">{highestSnp?.category}</span>
                        </div>

                        <div className="p-3 bg-amber-50/90 rounded-xl border border-amber-200">
                          <span className="text-[11px] font-semibold text-amber-800 block">
                            Prioritas Benahi
                          </span>
                          <span className="text-sm font-extrabold text-amber-700 block mt-0.5">
                            {lowestSnp?.code} · {lowestSnp?.score}
                          </span>
                          <span className="text-[11px] text-amber-700/80">Terendah SNP</span>
                        </div>

                        <div className="p-3 bg-sky-50/90 rounded-xl border border-sky-200">
                          <span className="text-[11px] font-semibold text-sky-800 block">
                            Kualitas Proses
                          </span>
                          <span className="text-sm font-extrabold text-sky-700 block mt-0.5">
                            {prosesSnp?.score ?? '-'}
                          </span>
                          <span className="text-[11px] text-sky-700/80">Standar Proses</span>
                        </div>

                        <div className="p-3 bg-indigo-50/90 rounded-xl border border-indigo-200">
                          <span className="text-[11px] font-semibold text-indigo-800 block">
                            Rata-Rata 8 SNP
                          </span>
                          <span className="text-sm font-extrabold text-indigo-700 block mt-0.5">
                            {overallCalc.averageScore} / 100
                          </span>
                          <span className="text-[11px] text-indigo-700/80">Skala {overallCalc.scaled7}/7</span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-200/80 flex items-center justify-between flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveTab('kurikulum')}
                        className="text-xs font-bold text-indigo-700 hover:text-indigo-900 hover:underline"
                      >
                        Susun Kurikulum (KSP) Berbasis Rapor &rarr;
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnalysisSubView('rootcause');
                          setActiveTab('analisis');
                        }}
                        className="text-xs font-bold text-teal-700 hover:text-teal-900 hover:underline"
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
                indicators={raporIndicators}
                onOpenKurikulum={() => setActiveTab('kurikulum')}
                onOpenRktGenerator={() => handleOpenRktGenerator()}
                onOpenAiRecommendation={(code) =>
                  handleTriggerAiFromOtherTab(
                    `Berikan rekomendasi pembenahan mendalam untuk indikator Rapor Pendidikan ${code} ${currentSchool.name} beserta integrasi Kurikulum (KSP) dan kegiatan ARKAS.`
                  )
                }
              />
            )}
          </div>
        )}

        {/* Step 3: Analisis Mutu Terpadu (Satu Laporan Terbaik Pilihan AI untuk Bab Kurikulum) */}
        {activeTab === 'analisis' && (
          <UnifiedAnalysisTab
            school={currentSchool}
            standards={snpStandards}
            raporIndicators={raporIndicators}
            rktItems={rktItems}
            aiFocusPrompt={aiFocusPrompt}
            onOpenKurikulum={() => setActiveTab('kurikulum')}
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

        {/* Step 4: Kurikulum Sekolah (KSP / KOSP) */}
        {activeTab === 'kurikulum' && (
          <KurikulumSekolahTab
            school={currentSchool}
            standards={snpStandards}
            raporIndicators={raporIndicators}
            rktItems={rktItems}
            onAddKurikulumItemToRkt={handleAddKurikulumItemToRkt}
            onOpenRktTab={() => {
              setRktSubView('generator');
              setActiveTab('rkt');
            }}
            onLaunchAiThinking={handleTriggerAiFromOtherTab}
          />
        )}

        {/* Step 5: Program ARKAS 4.3.2 & Penyesuaian Anggaran BOSP */}
        {activeTab === 'anggaran' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold text-white drop-shadow-xs">
                Program ARKAS 4.3.2 &amp; Penyesuaian Anggaran ({arkasPrograms.length} Kegiatan)
              </h2>

              <div className="flex items-center gap-1 p-1 bg-white/95 backdrop-blur-md border border-white/70 shadow-md rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => setAnggaranSubView('arkas')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                    anggaranSubView === 'arkas'
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5" />
                  <span>Rekomendasi ARKAS 4.3.2</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAnggaranSubView('penyesuaian')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap ${
                    anggaranSubView === 'penyesuaian'
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-950 hover:bg-slate-100'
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

      {/* Frosted Contrast Footer */}
      <footer className="relative z-10 bg-slate-950/75 backdrop-blur-md text-slate-200 py-4 px-4 sm:px-6 border-t border-white/15 text-xs mt-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            <strong className="text-amber-300">ARP</strong> · Peta Mutu, Kurikulum &amp; RKT oleh{' '}
            <strong className="text-white">Hendy Firmansyah</strong>
          </span>
          <span className="text-[11px] text-sky-200 tabular-nums">
            {currentSchool.name} · NPSN {currentSchool.npsn}
          </span>
        </div>
      </footer>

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
