import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  TrendingUp,
  Target,
  Award,
  Plus,
  Trash2,
  Copy,
  Check,
  FileDown,
  Sparkles,
  ArrowRight,
  FileSpreadsheet,
} from 'lucide-react';
import {
  RaporIndicator,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from '../utils/petaMutuMath';
import {
  buildSoarMatrix,
  CustomSoarEntry,
  formatSoarReportText,
  loadCustomSoarEntries,
  saveCustomSoarEntries,
  SoarDimension,
  SoarPoint,
} from '../utils/soarAnalysis';

interface SoarAnalysisTabProps {
  school: SchoolProfile;
  standards: SnpStandardData[];
  raporIndicators: RaporIndicator[];
  rktItems: RktActionItem[];
  onOpenRktGenerator: () => void;
  onOpenOfficialRktOutput: () => void;
  onLaunchAiThinking: (promptText: string) => void;
}

const DIMENSION_META: Record<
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
    icon: ShieldIcon,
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

function ShieldIcon({ className }: { className?: string }) {
  return <Target className={className} />;
}

export const SoarAnalysisTab: React.FC<SoarAnalysisTabProps> = ({
  school,
  standards,
  raporIndicators,
  rktItems,
  onOpenRktGenerator,
  onOpenOfficialRktOutput,
  onLaunchAiThinking,
}) => {
  const [selectedDimension, setSelectedDimension] = useState<'all' | SoarDimension>('all');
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

  useEffect(() => {
    saveCustomSoarEntries(customEntries);
  }, [customEntries]);

  const matrix = useMemo(
    () => buildSoarMatrix(school, standards, raporIndicators, rktItems),
    [school, standards, raporIndicators, rktItems]
  );

  const schoolCustomEntries = useMemo(
    () => customEntries.filter((entry) => entry.npsn === school.npsn),
    [customEntries, school.npsn]
  );

  const getPointsForDimension = (dim: SoarDimension): SoarPoint[] => {
    const base = matrix[dim];
    const extras: SoarPoint[] = schoolCustomEntries
      .filter((entry) => entry.dimension === dim)
      .map((entry) => ({
        id: entry.id,
        dimension: entry.dimension,
        title: entry.title,
        evidence: entry.evidence,
        metricLabel: entry.metricLabel || 'Catatan Sekolah',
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

  const handleCopyMatrix = () => {
    const text = formatSoarReportText(matrix, schoolCustomEntries);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    const text = formatSoarReportText(matrix, schoolCustomEntries);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `Analisis_SOAR_${school.npsn}_${school.name.replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const visibleDimensions: SoarDimension[] =
    selectedDimension === 'all'
      ? ['strengths', 'opportunities', 'aspirations', 'results']
      : [selectedDimension];

  const totalArkasBudget = rktItems.reduce((sum, item) => {
    const isNonCost = Boolean(
      item.isNonArkas || item.fundingSource === 'Non-Biaya' || Number(item.estimatedBudget || 0) === 0
    );
    return sum + (!isNonCost ? Number(item.estimatedBudget || 0) : 0);
  }, 0);

  return (
    <div className="space-y-6">
      {/* Header Summary Card */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-3xl">
            <p className="text-xs font-medium text-slate-500">
              {school.name} · NPSN {school.npsn} · Perencanaan Strategis Berbasis Kekuatan
            </p>
            <h2 className="text-xl font-bold text-slate-900 mt-1">
              Analisis SOAR (Strengths, Opportunities, Aspirations, Results)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5 leading-relaxed">
              Pemetaan strategis berbasis kekuatan nyata sekolah untuk merumuskan peluang pembenahan Rapor Pendidikan, aspirasi capaian 8 SNP, dan hasil terukur dalam RKT serta ARKAS 4.3.2.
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
              onClick={handleCopyMatrix}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'Tersalin' : 'Salin Ringkasan'}</span>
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
              onClick={() =>
                onLaunchAiThinking(
                  `Susun strategi SOAR (Strengths, Opportunities, Aspirations, Results) untuk ${school.name} berdasarkan capaian 8 SNP dan Rapor Pendidikan guna mengoptimalkan program ARKAS 4.3.2 serta kegiatan Non-ARKAS.`
                )
              }
              className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Analisis AI SOAR</span>
            </button>
          </div>
        </div>

        {/* Clean Summary Metric Strip (Tabular Figures, Single Level) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-5 border-t border-slate-100">
          <div>
            <span className="text-xs text-slate-500 block">Rata-Rata 8 SNP</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums mt-0.5 block">
              {matrix.overallSnpAverage.toFixed(1)} / 100
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Kekuatan &amp; Peluang</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums mt-0.5 block">
              {getPointsForDimension('strengths').length} S · {getPointsForDimension('opportunities').length} O
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Aspirasi &amp; Hasil</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums mt-0.5 block">
              {getPointsForDimension('aspirations').length} A · {getPointsForDimension('results').length} R
            </span>
          </div>
          <div>
            <span className="text-xs text-slate-500 block">Estimasi RKT Terkait</span>
            <span className="text-lg font-bold text-slate-900 tabular-nums mt-0.5 block">
              Rp {totalArkasBudget.toLocaleString('id-ID')}
            </span>
          </div>
        </div>

        {/* Interactive Dimension Filter Segmented Control */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter Dimensi SOAR"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedDimension === 'all'}
              onClick={() => setSelectedDimension('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                selectedDimension === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua Dimensi (2×2)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedDimension === 'strengths'}
              onClick={() => setSelectedDimension('strengths')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                selectedDimension === 'strengths'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Strengths (S)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedDimension === 'opportunities'}
              onClick={() => setSelectedDimension('opportunities')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                selectedDimension === 'opportunities'
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Opportunities (O)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedDimension === 'aspirations'}
              onClick={() => setSelectedDimension('aspirations')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                selectedDimension === 'aspirations'
                  ? 'bg-white text-amber-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Aspirations (A)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedDimension === 'results'}
              onClick={() => setSelectedDimension('results')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                selectedDimension === 'results'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Results (R)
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

      {/* SOAR 2x2 Matrix Grid */}
      <div
        className={`grid gap-6 ${
          visibleDimensions.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
        }`}
      >
        {visibleDimensions.map((dim) => {
          const meta = DIMENSION_META[dim];
          const IconComponent = meta.icon;
          const items = getPointsForDimension(dim);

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
                      <h3 className={`text-sm sm:text-base font-bold ${meta.accentText}`}>
                        {meta.label}
                      </h3>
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
                        {point.isCustom && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-600">Input Sekolah</span>
                          </>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 leading-snug">
                        {point.title}
                      </h4>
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
  );
};
