import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  TrendingUp,
  Target,
  Award,
  AlertTriangle,
  ShieldAlert,
  Plus,
  Trash2,
  Copy,
  Check,
  FileDown,
  Sparkles,
  ArrowRight,
  FileSpreadsheet,
  RotateCw,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import {
  RaporIndicator,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from '../utils/petaMutuMath';
import { buildDeterministicRootCauseAnalysis } from '../utils/aiRootCauseFallback';
import {
  buildIntegratedStrategicSynthesis,
  buildIrbRows,
  buildSoarMatrix,
  buildSwotMatrix,
  CustomSoarEntry,
  formatSoarReportText,
  loadCustomSoarEntries,
  saveCustomSoarEntries,
  SoarDimension,
  SoarPoint,
  SwotDimension,
} from '../utils/soarAnalysis';

interface SoarAnalysisTabProps {
  school: SchoolProfile;
  standards: SnpStandardData[];
  raporIndicators: RaporIndicator[];
  rktItems: RktActionItem[];
  onOpenRktGenerator: () => void;
  onOpenOfficialRktOutput: () => void;
  onLaunchAiThinking: (promptText: string) => void;
  embeddedView?: 'ai-choice' | 'matrices';
}

type IntegratedViewFilter = 'all' | 'ai-choice' | 'irb' | 'soar' | 'swot';

const SOAR_META: Record<
  SoarDimension,
  {
    code: string;
    label: string;
    subtitle: string;
    accentText: string;
    headerSurface: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  strengths: {
    code: 'S',
    label: 'Strengths · Kekuatan Sekolah',
    subtitle: 'Aset mutu 8 SNP tertinggi, indikator Rapor Pendidikan unggul, dan modal kelembagaan aktif.',
    accentText: 'text-emerald-700',
    headerSurface: 'bg-emerald-50/70 border-b border-slate-200',
    icon: Target,
  },
  opportunities: {
    code: 'O',
    label: 'Opportunities · Peluang Pengembangan',
    subtitle: 'Celah peningkatan indikator prioritas, dukungan Ruang GTK, Kombel, dan skema Non-ARKAS.',
    accentText: 'text-sky-700',
    headerSurface: 'bg-sky-50/70 border-b border-slate-200',
    icon: TrendingUp,
  },
  aspirations: {
    code: 'A',
    label: 'Aspirations · Aspirasi & Visi Mutu',
    subtitle: 'Sasaran transformasi tahunan untuk menaikkan capaian standar dan keseimbangan anggaran.',
    accentText: 'text-amber-700',
    headerSurface: 'bg-amber-50/70 border-b border-slate-200',
    icon: Compass,
  },
  results: {
    code: 'R',
    label: 'Results · Hasil Terukur & Target',
    subtitle: 'Keluaran konkret rencana kerja RKT, kode kegiatan ARKAS 4.3.2, dan dampak Non-ARKAS Rp 0.',
    accentText: 'text-indigo-700',
    headerSurface: 'bg-indigo-50/70 border-b border-slate-200',
    icon: Award,
  },
};

const SWOT_META: Record<
  SwotDimension,
  {
    code: string;
    label: string;
    subtitle: string;
    accentText: string;
    headerSurface: string;
    icon: React.FC<{ className?: string }>;
  }
> = {
  strengths: {
    code: 'S',
    label: 'Strengths · Kekuatan Internal',
    subtitle: 'Standar Nasional Pendidikan dan indikator Rapor Pendidikan dengan performa terbaik.',
    accentText: 'text-emerald-700',
    headerSurface: 'bg-emerald-50/70 border-b border-slate-200',
    icon: Target,
  },
  weaknesses: {
    code: 'W',
    label: 'Weaknesses · Kelemahan Internal',
    subtitle: 'Defisit capaian SNP terhadap target dan indikator yang masih berstatus Sedang atau Kurang.',
    accentText: 'text-amber-700',
    headerSurface: 'bg-amber-50/70 border-b border-slate-200',
    icon: AlertTriangle,
  },
  opportunities: {
    code: 'O',
    label: 'Opportunities · Peluang Eksternal',
    subtitle: 'Dukungan BOSP ARKAS 4.3.2, ekosistem Ruang GTK, Kombel, serta kemitraan komite sekolah.',
    accentText: 'text-sky-700',
    headerSurface: 'bg-sky-50/70 border-b border-slate-200',
    icon: TrendingUp,
  },
  threats: {
    code: 'T',
    label: 'Threats · Tantangan & Risiko',
    subtitle: 'Risiko stagnasi kompetensi, belanja tidak tepat sasaran, dan beban implementasi SDM.',
    accentText: 'text-rose-700',
    headerSurface: 'bg-rose-50/70 border-b border-slate-200',
    icon: ShieldAlert,
  },
};

export const SoarAnalysisTab: React.FC<SoarAnalysisTabProps> = ({
  school,
  standards,
  raporIndicators,
  rktItems,
  onOpenRktGenerator,
  onOpenOfficialRktOutput,
  onLaunchAiThinking,
  embeddedView,
}) => {
  const [viewFilter, setViewFilter] = useState<IntegratedViewFilter>('all');
  const [soarDimFilter, setSoarDimFilter] = useState<'all' | SoarDimension>('all');
  const [customEntries, setCustomEntries] = useState<CustomSoarEntry[]>(() =>
    loadCustomSoarEntries()
  );
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newDimension, setNewDimension] = useState<SoarDimension>('aspirations');
  const [newTitle, setNewTitle] = useState('');
  const [newEvidence, setNewEvidence] = useState('');
  const [newMetricLabel, setNewMetricLabel] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [isAiRunning, setIsAiRunning] = useState(false);
  const [liveAiVerdict, setLiveAiVerdict] = useState<string | null>(null);
  const [liveAiModel, setLiveAiModel] = useState<string>('Gemini 4 Flash');
  const aiReqIdRef = useRef<number>(0);

  useEffect(() => {
    saveCustomSoarEntries(customEntries);
  }, [customEntries]);

  const matrix = useMemo(
    () => buildSoarMatrix(school, standards, raporIndicators, rktItems),
    [school, standards, raporIndicators, rktItems]
  );

  const irbRows = useMemo(
    () => buildIrbRows(standards, raporIndicators, rktItems),
    [standards, raporIndicators, rktItems]
  );

  const swotMatrix = useMemo(
    () => buildSwotMatrix(school, standards, raporIndicators, rktItems),
    [school, standards, raporIndicators, rktItems]
  );

  const aiBestChoice = useMemo(
    () => buildIntegratedStrategicSynthesis(school, standards, raporIndicators, rktItems),
    [school, standards, raporIndicators, rktItems]
  );

  const schoolCustomEntries = useMemo(
    () => customEntries.filter((entry) => entry.npsn === school.npsn),
    [customEntries, school.npsn]
  );

  const getPointsForSoarDimension = (dim: SoarDimension): SoarPoint[] => {
    const base = matrix[dim];
    const extras: SoarPoint[] = schoolCustomEntries
      .filter((entry) => entry.dimension === dim)
      .map((entry) => ({
        id: entry.id,
        dimension: entry.dimension,
        title: entry.title,
        evidence: entry.evidence,
        metricLabel: entry.metricLabel || 'Catatan Sekolah',
        irbTag: 'Input Sekolah',
        isCustom: true,
      }));
    return [...base, ...extras];
  };

  const handleAddEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    const evidence = newEvidence.trim();
    if (!title || !evidence) {
      setFormError('Judul poin SOAR dan uraian rencana/bukti wajib diisi.');
      return;
    }

    const nextItem: CustomSoarEntry = {
      id: `soar-custom-${Date.now()}`,
      npsn: school.npsn,
      dimension: newDimension,
      title,
      evidence,
      metricLabel: newMetricLabel.trim() || 'Inisiatif Sekolah',
      createdAt: new Date().toISOString(),
    };

    const updated = [...customEntries, nextItem];
    setCustomEntries(updated);
    saveCustomSoarEntries(updated);
    setNewTitle('');
    setNewEvidence('');
    setNewMetricLabel('');
    setFormError(null);
    setIsAddOpen(false);
  };

  const handleDeleteEntry = (id: string) => {
    const updated = customEntries.filter((entry) => entry.id !== id);
    setCustomEntries(updated);
    saveCustomSoarEntries(updated);
  };

  const handleCopyIntegratedReport = () => {
    const text = formatSoarReportText(
      matrix,
      schoolCustomEntries,
      irbRows,
      swotMatrix,
      aiBestChoice
    );
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    const text = formatSoarReportText(
      matrix,
      schoolCustomEntries,
      irbRows,
      swotMatrix,
      aiBestChoice
    );
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `Analisis_Terpadu_SOAR_IRB_SWOT_${school.npsn}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleRunLiveAiSelection = async () => {
    const reqId = ++aiReqIdRef.current;
    setIsAiRunning(true);

    const promptText =
      `Bandingkan hasil analisis SOAR, IRB (Identifikasi-Refleksi-Benahi), dan SWOT dengan pendekatan Kurikulum Merdeka Pembelajaran Mendalam (Deep Learning) Update 2026 untuk ${school.name} (NPSN ${school.npsn}). ` +
      `Pilihkan strategi mana yang PALING BAIK dan PALING SESUAI dengan kondisi nyata sekolah ini (rata-rata SNP ${matrix.overallSnpAverage.toFixed(1)}), ` +
      `serta petakan prinsip Berkesadaran, Bermakna, Menggembirakan dan urutan prioritas aksi RKT berbasis ARKAS 4.3.2 dan Non-ARKAS (Rp 0).`;

    const payload = {
      schoolName: school.name,
      npsn: school.npsn,
      snpScores: standards.map((s) => ({
        code: s.code,
        name: s.name,
        score: Number(s.score ?? 0),
        scale7: Number(s.scale7 ?? 0),
        category: s.category,
      })),
      raporPendidikan: raporIndicators.map((r) => ({
        code: r.code,
        name: r.name,
        score: Number(r.score ?? 0),
        label: r.label,
      })),
      userQuery: promptText,
    };

    const applyLocalVerdict = () => {
      if (aiReqIdRef.current !== reqId) return;
      const detailedRoot = buildDeterministicRootCauseAnalysis(payload);
      setLiveAiVerdict(`${aiBestChoice.narrativeSummary}\n\n${detailedRoot}`);
      setLiveAiModel('Analitik Mutu Terpadu (Sintesis SOAR + IRB + SWOT)');
    };

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 11500);

    try {
      const response = await fetch('/api/ai/peta-mutu-analisis', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      if (!response.ok || !contentType.toLowerCase().includes('application/json')) {
        applyLocalVerdict();
        return;
      }

      const data = await response.json();
      if (aiReqIdRef.current !== reqId) return;

      if (data && data.success && data.analysis) {
        setLiveAiVerdict(data.analysis);
        setLiveAiModel(data.modelUsed || 'Gemini 4 Flash');
      } else {
        applyLocalVerdict();
      }
    } catch {
      applyLocalVerdict();
    } finally {
      window.clearTimeout(timeoutId);
      if (aiReqIdRef.current === reqId) {
        setIsAiRunning(false);
      }
    }
  };

  const visibleSoarDims: SoarDimension[] =
    soarDimFilter === 'all'
      ? ['strengths', 'opportunities', 'aspirations', 'results']
      : [soarDimFilter];

  const totalArkasBudget = rktItems.reduce((sum, item) => {
    const isNonCost = Boolean(
      item.isNonArkas || item.fundingSource === 'Non-Biaya' || Number(item.estimatedBudget || 0) === 0
    );
    return sum + (!isNonCost ? Number(item.estimatedBudget || 0) : 0);
  }, 0);

  const showAiChoice =
    embeddedView === 'ai-choice' || (!embeddedView && (viewFilter === 'all' || viewFilter === 'ai-choice'));
  const showIrb =
    embeddedView === 'matrices' || (!embeddedView && (viewFilter === 'all' || viewFilter === 'irb'));
  const showSoar =
    embeddedView === 'matrices' || (!embeddedView && (viewFilter === 'all' || viewFilter === 'soar'));
  const showSwot =
    embeddedView === 'matrices' || (!embeddedView && (viewFilter === 'all' || viewFilter === 'swot'));

  return (
    <div className="space-y-6">
      {/* Compact toolbar when embedded in UnifiedAnalysisTab matrices view */}
      {embeddedView === 'matrices' && (
        <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 tabular-nums">
            <span>
              Rata-Rata 8 SNP: <strong className="text-slate-900">{matrix.overallSnpAverage.toFixed(1)} / 100</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Fokus IRB: <strong className="text-slate-900">{irbRows.length} Indikator</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Estimasi RKT: <strong className="text-slate-900">Rp {totalArkasBudget.toLocaleString('id-ID')}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsAddOpen((prev) => !prev)}
              className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Poin SOAR</span>
            </button>

            <button
              type="button"
              onClick={handleCopyIntegratedReport}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin' : 'Salin Laporan'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadTxt}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Unduh (.txt)</span>
            </button>
          </div>
        </div>
      )}

      {/* Standalone Header Summary Card (when not embedded) */}
      {!embeddedView && (
      <section className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-slate-500">
              {school.name} · NPSN {school.npsn} · Analisis Mutu Terpadu
            </p>
            <h2 className="text-xl font-bold text-slate-900 mt-1">
              Analisis Terpadu SOAR, IRB (PBD) &amp; SWOT + Pilihan Terbaik AI
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
              Menggabungkan kerangka apresiatif SOAR, siklus resmi Identifikasi–Refleksi–Benahi (IRB) Rapor Pendidikan, dan audit SWOT sehingga AI dapat menyeleksi strategi paling tepat untuk sekolah Anda.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsAddOpen((prev) => !prev)}
              className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Poin SOAR</span>
            </button>

            <button
              type="button"
              onClick={handleCopyIntegratedReport}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Tersalin' : 'Salin Laporan'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadTxt}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Unduh (.txt)</span>
            </button>

            <button
              type="button"
              onClick={handleRunLiveAiSelection}
              disabled={isAiRunning}
              className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {isAiRunning ? (
                <RotateCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>{isAiRunning ? 'Menelaah...' : 'Pilihan Terbaik AI'}</span>
            </button>
          </div>
        </div>

        {/* Clean Summary Metric Strip (Tabular Figures) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-100">
          <div>
            <span className="text-xs text-slate-500 block">Rata-Rata 8 SNP</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums mt-0.5 block">
              {matrix.overallSnpAverage.toFixed(1)} / 100
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Fokus IRB Prioritas</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums mt-0.5 block">
              {irbRows.length} Indikator
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Matriks SOAR &amp; SWOT</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums mt-0.5 block">
              {getPointsForSoarDimension('strengths').length +
                getPointsForSoarDimension('opportunities').length +
                getPointsForSoarDimension('aspirations').length +
                getPointsForSoarDimension('results').length}{' '}
              SOAR ·{' '}
              {swotMatrix.strengths.length +
                swotMatrix.weaknesses.length +
                swotMatrix.opportunities.length +
                swotMatrix.threats.length}{' '}
              SWOT
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Estimasi RKT Terkait</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums mt-0.5 block">
              Rp {totalArkasBudget.toLocaleString('id-ID')}
            </span>
          </div>
        </div>

        {/* Interactive Framework Section Filter */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter Kerangka Analisis"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewFilter === 'all'}
              onClick={() => setViewFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                viewFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua Terpadu
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewFilter === 'ai-choice'}
              onClick={() => setViewFilter('ai-choice')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                viewFilter === 'ai-choice'
                  ? 'bg-white text-amber-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pilihan Terbaik AI
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewFilter === 'irb'}
              onClick={() => setViewFilter('irb')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                viewFilter === 'irb'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              IRB (PBD)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewFilter === 'soar'}
              onClick={() => setViewFilter('soar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                viewFilter === 'soar'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Matriks SOAR
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewFilter === 'swot'}
              onClick={() => setViewFilter('swot')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                viewFilter === 'swot'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Matriks SWOT
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={onOpenRktGenerator}
              className="font-semibold text-slate-700 hover:text-slate-900 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Kelola RKT</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenOfficialRktOutput}
              className="font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Output RKT 9 Kolom</span>
            </button>
          </div>
        </div>
      </section>
      )}

      {/* Optional Add Custom SOAR Entry Form */}
      {isAddOpen && (
        <section className="bg-white rounded-2xl border border-slate-200 p-6">
          <h3 className="text-sm font-bold text-slate-900 mb-3">
            Tambahkan Catatan / Inisiatif SOAR Sekolah
          </h3>
          <form onSubmit={handleAddEntry} className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-3">
              <label
                htmlFor="soar-dimension-select"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Dimensi SOAR
              </label>
              <select
                id="soar-dimension-select"
                value={newDimension}
                onChange={(e) => setNewDimension(e.target.value as SoarDimension)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-500"
              >
                <option value="strengths">Strengths (Kekuatan)</option>
                <option value="opportunities">Opportunities (Peluang)</option>
                <option value="aspirations">Aspirations (Aspirasi)</option>
                <option value="results">Results (Hasil Terukur)</option>
              </select>
            </div>

            <div className="md:col-span-6">
              <label
                htmlFor="soar-title-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Judul Poin Strategis
              </label>
              <input
                id="soar-title-input"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Contoh: Klinik Numerasi Sore Berbasis Komite Sekolah"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-500"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="soar-metric-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Target / Indikator (Opsional)
              </label>
              <input
                id="soar-metric-input"
                type="text"
                value={newMetricLabel}
                onChange={(e) => setNewMetricLabel(e.target.value)}
                placeholder="Contoh: Non-ARKAS · TW II"
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-500"
              />
            </div>

            <div className="md:col-span-12">
              <label
                htmlFor="soar-evidence-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Uraian Bukti / Rencana Pelaksanaan
              </label>
              <textarea
                id="soar-evidence-input"
                rows={2}
                value={newEvidence}
                onChange={(e) => setNewEvidence(e.target.value)}
                placeholder="Jelaskan kondisi pendukung, pihak terlibat, atau target perubahan yang diharapkan..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-slate-500 resize-none"
              />
            </div>

            {formError && (
              <div className="md:col-span-12 text-xs font-medium text-rose-700">
                {formError}
              </div>
            )}

            <div className="md:col-span-12 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsAddOpen(false);
                  setFormError(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg border border-slate-200"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                Simpan ke Matriks SOAR
              </button>
            </div>
          </form>
        </section>
      )}

      {/* 1. AI BEST-FIT STRATEGIC SELECTION (SOAR + IRB + SWOT) */}
      {showAiChoice && (
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="bg-slate-900 text-white px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-amber-300">
                Keputusan Strategis AI · {aiBestChoice.confidenceLabel}
              </p>
              <h3 className="text-lg font-bold text-white mt-0.5">
                {aiBestChoice.recommendedApproachTitle}
              </h3>
              <p className="text-xs text-slate-300 mt-1.5 max-w-3xl leading-relaxed">
                {aiBestChoice.executiveReason.replace(/\*\*/g, '')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleRunLiveAiSelection}
                disabled={isAiRunning}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {isAiRunning ? (
                  <RotateCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{isAiRunning ? 'Menyusun...' : 'Telaah Mendalam AI'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onLaunchAiThinking(
                    `Evaluasi gabungan analisis SOAR, IRB, dan SWOT untuk ${school.name} serta jelaskan mengapa strategi terbaik perlu diprioritaskan pada RKT ARKAS 4.3.2 dan Non-ARKAS.`
                  )
                }
                className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs border border-slate-700 transition whitespace-nowrap shrink-0"
              >
                Buka di Asisten AI Thinking
              </button>
            </div>
          </div>

          {/* Deep Learning Kurikulum Merdeka Update 2026 Lens */}
          <div className="p-6 border-b border-slate-200 bg-slate-50/60">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-4">
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  {aiBestChoice.deepLearning2026.frameworkTitle}
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  {aiBestChoice.deepLearning2026.pedagogicalShiftNote}
                </p>
              </div>
              <p className="text-xs text-slate-600 shrink-0">
                Dimensi Lulusan Prioritas:{' '}
                <strong className="text-slate-900">
                  {aiBestChoice.deepLearning2026.targetGraduateDimensions.slice(0, 4).join(' · ')}
                </strong>
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {aiBestChoice.deepLearning2026.pillars.map((pillar) => (
                <div
                  key={pillar.key}
                  className="bg-white rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-bold text-slate-900">
                      {pillar.title} ({pillar.englishLabel})
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-indigo-700">
                      {pillar.learningExperience}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {pillar.classroomPractice}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Framework Comparison Table */}
          <div className="p-6 border-b border-slate-200">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
              Perbandingan Kesesuaian Kerangka Analisis (SOAR · IRB · SWOT)
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Pendekatan Analisis</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Skor Kesesuaian</th>
                    <th className="py-2.5 px-4 font-semibold">Alasan &amp; Keunggulan</th>
                    <th className="py-2.5 pl-4 font-semibold">Status Seleksi AI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {aiBestChoice.frameworkComparison.map((fw) => (
                    <tr
                      key={fw.id}
                      className={fw.isRecommended ? 'bg-amber-50/50' : 'hover:bg-slate-50/70'}
                    >
                      <td className="py-3 pr-4 font-bold text-slate-900 whitespace-nowrap">
                        {fw.name}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {fw.fitScore}%
                      </td>
                      <td className="py-3 px-4 text-slate-600 leading-relaxed">
                        <span className="text-slate-800 font-medium">{fw.summary}</span>{' '}
                        <span>{fw.whenBestUsed}</span>
                      </td>
                      <td className="py-3 pl-4 whitespace-nowrap font-semibold">
                        {fw.isRecommended ? (
                          <span className="text-emerald-700 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Pilihan Terbaik AI</span>
                          </span>
                        ) : (
                          <span className="text-slate-500">Pendukung</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top 3 AI-Selected Best Actions */}
          <div className="p-6">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
              3 Langkah Paling Sesuai Pilihan AI (Sinkron SOAR + IRB + SWOT + Deep Learning 2026)
            </h4>
            <ul className="divide-y divide-slate-100">
              {aiBestChoice.topBestActions.map((act) => (
                <li
                  key={act.rank}
                  className="py-3.5 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-start justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        Prioritas #{act.rank}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-semibold ${
                          act.fundingType === 'ARKAS 4.3.2'
                            ? 'text-indigo-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {act.fundingType}
                        {act.arkasCode ? ` · Kode ${act.arkasCode}` : ''}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Kerangka: {act.linkedFrameworks}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-700 font-medium">{act.deepLearningTag}</span>
                    </div>
                    <h5 className="text-sm font-bold text-slate-900">{act.title}</h5>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{act.rationale}</p>
                  </div>

                  <div className="text-xs text-slate-700 md:text-right shrink-0 md:max-w-xs">
                    <span className="text-slate-400 block text-[11px]">Target Dampak</span>
                    <span className="font-semibold text-slate-900">{act.targetOutcome}</span>
                  </div>
                </li>
              ))}
            </ul>

            {liveAiVerdict && (
              <div className="mt-5 pt-5 border-t border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Ringkasan Telaah AI ({liveAiModel})</span>
                  </span>
                </div>
                <div className="whitespace-pre-line bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-800 leading-relaxed">
                  {liveAiVerdict}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. IRB (IDENTIFIKASI - REFLEKSI - BENAHI) PBD TABLE */}
      {showIrb && (
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Layers className="w-5 h-5 text-indigo-700 shrink-0" />
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Analisis IRB (Identifikasi · Refleksi · Benahi — PBD Rapor Pendidikan)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Siklus resmi Kemendikdasmen yang menghubungkan capaian indikator terendah dengan langkah pembenahan ARKAS 4.3.2 dan Non-ARKAS Rp 0.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
              {irbRows.length} siklus prioritas
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-white">
                  <th className="py-3 px-6 font-semibold">I · Identifikasi (Indikator)</th>
                  <th className="py-3 px-4 font-semibold text-right">Skor</th>
                  <th className="py-3 px-4 font-semibold">R · Refleksi (Akar Masalah)</th>
                  <th className="py-3 px-4 font-semibold">B · Benahi Berbayar (ARKAS 4.3.2)</th>
                  <th className="py-3 px-6 font-semibold">B · Benahi Swadaya (Non-ARKAS)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {irbRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-6 font-bold text-slate-900">
                      {row.identifikasi}
                      <span className="block text-[11px] font-normal text-slate-500 mt-0.5">
                        Status: {row.label} · {row.deepLearningFocus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {row.score.toFixed(1)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 leading-relaxed min-w-[220px]">
                      {row.refleksi}
                    </td>
                    <td className="py-3.5 px-4 text-slate-800 leading-relaxed min-w-[200px]">
                      <span className="font-mono text-[11px] font-semibold text-indigo-700 block mb-0.5">
                        Kode {row.arkasCode}
                      </span>
                      {row.benahiArkas}
                    </td>
                    <td className="py-3.5 px-6 text-slate-800 leading-relaxed min-w-[200px]">
                      <span className="font-mono text-[11px] font-semibold text-emerald-700 block mb-0.5">
                        Non-ARKAS · Rp 0
                      </span>
                      {row.benahiNonArkas}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* 3. SOAR 2x2 MATRIX */}
      {showSoar && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Matriks SOAR (Strengths, Opportunities, Aspirations, Results)
              </h3>
              <p className="text-xs text-slate-500">
                Terhubung dengan siklus IRB PBD untuk mendorong peningkatan mutu berbasis kekuatan.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter Dimensi SOAR"
              className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={soarDimFilter === 'all'}
                onClick={() => setSoarDimFilter('all')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  soarDimFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua (2×2)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={soarDimFilter === 'strengths'}
                onClick={() => setSoarDimFilter('strengths')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  soarDimFilter === 'strengths'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Strengths (S)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={soarDimFilter === 'opportunities'}
                onClick={() => setSoarDimFilter('opportunities')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  soarDimFilter === 'opportunities'
                    ? 'bg-white text-sky-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Opportunities (O)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={soarDimFilter === 'aspirations'}
                onClick={() => setSoarDimFilter('aspirations')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  soarDimFilter === 'aspirations'
                    ? 'bg-white text-amber-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Aspirations (A)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={soarDimFilter === 'results'}
                onClick={() => setSoarDimFilter('results')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                  soarDimFilter === 'results'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Results (R)
              </button>
            </div>
          </div>

          <div
            className={`grid gap-6 ${
              visibleSoarDims.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
            }`}
          >
            {visibleSoarDims.map((dim) => {
              const meta = SOAR_META[dim];
              const IconComponent = meta.icon;
              const items = getPointsForSoarDimension(dim);

              return (
                <section
                  key={dim}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col"
                >
                  <div className={`px-6 py-4 ${meta.headerSurface}`}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <IconComponent className={`w-5 h-5 ${meta.accentText} shrink-0`} />
                        <div>
                          <h4 className={`text-sm sm:text-base font-bold ${meta.accentText}`}>
                            {meta.label}
                          </h4>
                          <p className="text-xs text-slate-600 mt-0.5">{meta.subtitle}</p>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums shrink-0">
                        {items.length} poin
                      </span>
                    </div>
                  </div>

                  <ul className="divide-y divide-slate-100 flex-1">
                    {items.map((point, index) => (
                      <li key={point.id} className="px-6 py-4 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                            <span className="font-mono font-semibold text-slate-700 tabular-nums">
                              {meta.code}{index + 1}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-slate-700">
                              {point.metricLabel}
                            </span>
                            {point.irbTag && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-slate-600">{point.irbTag}</span>
                              </>
                            )}
                          </div>
                          <h5 className="text-sm font-bold text-slate-900 leading-snug">
                            {point.title}
                          </h5>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {point.evidence}
                          </p>
                        </div>

                        {point.isCustom && (
                          <button
                            type="button"
                            onClick={() => handleDeleteEntry(point.id)}
                            aria-label={`Hapus poin ${point.title}`}
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. SWOT 2x2 MATRIX */}
      {showSwot && (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Matriks SWOT (Strengths, Weaknesses, Opportunities, Threats)
            </h3>
            <p className="text-xs text-slate-500">
              Audit faktor internal dan eksternal satuan pendidikan untuk pengendalian risiko mutu serta belanja BOSP.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {(['strengths', 'weaknesses', 'opportunities', 'threats'] as SwotDimension[]).map(
              (dim) => {
                const meta = SWOT_META[dim];
                const IconComponent = meta.icon;
                const items = swotMatrix[dim];

                return (
                  <section
                    key={`swot-${dim}`}
                    className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col"
                  >
                    <div className={`px-6 py-4 ${meta.headerSurface}`}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <IconComponent className={`w-5 h-5 ${meta.accentText} shrink-0`} />
                          <div>
                            <h4 className={`text-sm sm:text-base font-bold ${meta.accentText}`}>
                              {meta.label}
                            </h4>
                            <p className="text-xs text-slate-600 mt-0.5">{meta.subtitle}</p>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums shrink-0">
                          {items.length} poin
                        </span>
                      </div>
                    </div>

                    <ul className="divide-y divide-slate-100 flex-1">
                      {items.map((point, index) => (
                        <li key={point.id} className="px-6 py-4">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                            <span className="font-mono font-semibold text-slate-700 tabular-nums">
                              {meta.code}{index + 1}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-slate-700">
                              {point.metricLabel}
                            </span>
                          </div>
                          <h5 className="text-sm font-bold text-slate-900 leading-snug">
                            {point.title}
                          </h5>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {point.evidence}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              }
            )}
          </div>
        </div>
      )}
    </div>
  );
};
