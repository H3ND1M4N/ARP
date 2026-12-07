import React, { useEffect, useState } from 'react';
import {
  Layers,
  FileText,
  Coins,
  UploadCloud,
  Building2,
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
    <div className="min-h-screen bg-slate-100/70 text-slate-800 flex flex-col font-sans">
      {/* Header Nav */}
      <HeaderNav
        currentSchool={currentSchool}
        session={session}
        onOpenUploadRapor={() => setActiveTab('upload-rapor')}
        onPrintReport={() => setIsPrintModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 w-full flex-1">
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
          className="bg-white p-1.5 rounded-2xl border border-slate-200/90 shadow-2xs mb-6 flex items-center gap-1 overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => setActiveTab('upload-rapor')}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'upload-rapor'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-emerald-800 hover:bg-emerald-50'
            }`}
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            <span>1. Upload Rapor (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('peta-mutu')}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'peta-mutu'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-4 h-4 text-amber-400" />
            <span>2. Peta Mutu &amp; Rapor</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analisis')}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'analisis'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Compass className="w-4 h-4 text-amber-500" />
            <span>3. Analisis Mutu &amp; AI</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('kurikulum')}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'kurikulum'
                ? 'bg-indigo-700 text-white shadow-xs'
                : 'text-indigo-800 hover:bg-indigo-50'
            }`}
          >
            <GraduationCap className="w-4 h-4 text-indigo-400" />
            <span>4. Kurikulum Sekolah (KSP)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('anggaran')}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'anggaran'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Coins className="w-4 h-4 text-emerald-400" />
            <span>5. Program &amp; Anggaran</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('rkt')}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition ${
              activeTab === 'rkt'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <UploadCloud className="w-4 h-4 text-indigo-400" />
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
          <div className="space-y-6">
            {/* Compact Sub-View Switcher */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">
                  {currentSchool.name} · NPSN {currentSchool.npsn}
                </p>
                <h2 className="text-base font-bold text-slate-900">
                  Peta Mutu 8 Standar Nasional &amp; Rapor Pendidikan
                </h2>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => setMutuSubView('snp')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                    mutuSubView === 'snp'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  <span>Peta 8 Standar (SNP)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMutuSubView('rapor')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                    mutuSubView === 'rapor'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 text-blue-400" />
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
                  <div className="lg:col-span-7 bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div>
                          <h3 className="text-base font-bold text-slate-900">
                            Ringkasan Capaian Standar Mutu Pendidikan
                          </h3>
                          <p className="text-xs text-slate-500">
                            Evaluasi komprehensif berdasarkan 8 Standar Nasional Pendidikan (SNP)
                          </p>
                        </div>
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Tingkat Capaian: {overallCalc.category}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-4 tabular-nums">
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <span className="text-[10px] uppercase font-bold text-slate-500 block">
                            Standar Tertinggi
                          </span>
                          <span className="text-sm font-bold text-emerald-700 block mt-0.5">
                            {highestSnp?.code} ({highestSnp?.score})
                          </span>
                          <span className="text-[10px] text-slate-500">{highestSnp?.category}</span>
                        </div>

                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <span className="text-[10px] uppercase font-bold text-slate-500 block">
                            Standar Terendah
                          </span>
                          <span className="text-sm font-bold text-amber-700 block mt-0.5">
                            {lowestSnp?.code} ({lowestSnp?.score})
                          </span>
                          <span className="text-[10px] text-slate-500">Prioritas pembenahan</span>
                        </div>

                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <span className="text-[10px] uppercase font-bold text-slate-500 block">
                            Kualitas Proses
                          </span>
                          <span className="text-sm font-bold text-blue-700 block mt-0.5">
                            Proses ({prosesSnp?.score ?? '-'})
                          </span>
                          <span className="text-[10px] text-slate-500">Berbasis Rapor</span>
                        </div>

                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                          <span className="text-[10px] uppercase font-bold text-slate-500 block">
                            Rata-Rata Sekolah
                          </span>
                          <span className="text-sm font-bold text-slate-800 block mt-0.5">
                            {overallCalc.averageScore} / 100
                          </span>
                          <span className="text-[10px] text-slate-500">Sumber Rapor Aktif</span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">
                        Data mutu {currentSchool.name} (NPSN: {currentSchool.npsn}) bersumber tunggal dari berkas Rapor Pendidikan yang diunggah. Lanjutkan ke menu Kurikulum Sekolah (KSP) atau Analisis Mutu &amp; AI untuk menyusun tindak lanjut kepala sekolah &amp; pengawas.
                      </p>
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab('kurikulum')}
                        className="text-xs font-bold text-indigo-700 hover:text-indigo-800 hover:underline"
                      >
                        Susun Kurikulum Sekolah (KSP) Berbasis Rapor &gt;
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAnalysisSubView('rootcause');
                          setActiveTab('analisis');
                        }}
                        className="text-xs font-bold text-blue-700 hover:text-blue-800 hover:underline"
                      >
                        Buka Analisis Mutu &amp; Akar Masalah &gt;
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

        {/* Step 3: Analisis Mutu & AI Terpadu */}
        {activeTab === 'analisis' && (
          <UnifiedAnalysisTab
            school={currentSchool}
            standards={snpStandards}
            raporIndicators={raporIndicators}
            rktItems={rktItems}
            subView={analysisSubView}
            onChangeSubView={setAnalysisSubView}
            aiFocusPrompt={aiFocusPrompt}
            onLaunchAiThinking={handleTriggerAiFromOtherTab}
            onSelectActionToArkas={() => {
              setAnggaranSubView('arkas');
              setActiveTab('anggaran');
            }}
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
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500">
                  {currentSchool.name} · {currentSchool.studentsCount} Siswa · {arkasPrograms.length} Usulan Program
                </p>
                <h2 className="text-base font-bold text-slate-900">
                  Perencanaan Program ARKAS 4.3.2 &amp; Penyesuaian Anggaran Sekolah
                </h2>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => setAnggaranSubView('arkas')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                    anggaranSubView === 'arkas'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Rekomendasi ARKAS 4.3.2</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAnggaranSubView('penyesuaian')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                    anggaranSubView === 'penyesuaian'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5 text-teal-400" />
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

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 py-8 px-4 sm:px-6 border-t border-slate-800 text-xs mt-12">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-white text-sm">
                ARP • Aplikasi Rekomendasi & Peta Mutu Sekolah by Hendy Firmansyah
              </p>
              <p className="text-[11px] text-slate-400">
                Sistem Analitik Manajemen Mutu & Penyesuaian Anggaran Sekolah Mandiri
              </p>
            </div>
          </div>

          <div className="text-center md:text-right text-[11px] text-slate-400">
            <p>
              Aplikasi personal dikembangkan oleh <span className="text-amber-400 font-bold">Hendy Firmansyah</span> (hendy.HF@gmail.com)
            </p>
            <p className="text-slate-500 mt-0.5">
              {currentSchool.name} • NPSN: {currentSchool.npsn} • {currentSchool.district}, {currentSchool.city}
            </p>
          </div>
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
