import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  AlertTriangle,
  CheckCircle,
  Sparkles,
  Search,
  Table2,
  LayoutGrid,
  GitCompareArrows,
  PlusCircle,
  CheckCircle2,
} from 'lucide-react';
import { RaporIndicator, SchoolProfile, SnpStandardData } from '../data/simantapData';
import { RktActionItem } from '../utils/petaMutuMath';
import {
  buildRktActionFromDiagnosis,
  buildYoyComparisonSummary,
  YoyIndicatorDiagnosis,
} from '../utils/yoyDiagnosis';

interface RaporPendidikanTabProps {
  indicators: RaporIndicator[];
  standards?: SnpStandardData[];
  school?: SchoolProfile;
  initialViewMode?: 'yoy' | 'table' | 'cards';
  onOpenAiRecommendation: (indicatorCode: string) => void;
  onOpenAnalisis?: () => void;
  onOpenRktGenerator?: () => void;
  onAddDiagnosisToRkt?: (item: RktActionItem) => void;
}

export const RaporPendidikanTab: React.FC<RaporPendidikanTabProps> = ({
  indicators,
  standards = [],
  school,
  initialViewMode = 'yoy',
  onOpenAiRecommendation,
  onOpenAnalisis,
  onOpenRktGenerator,
  onAddDiagnosisToRkt,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'main' | 'sub' | 'warning'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'yoy' | 'table' | 'cards'>(initialViewMode);
  const [addedCodes, setAddedCodes] = useState<string[]>([]);

  const isSubCode = (ind: RaporIndicator) =>
    Boolean(ind.isSubIndicator || /^[A-E]\.\d+\.\d+/i.test(ind.code));

  const mainCount = indicators.filter((ind) => !isSubCode(ind)).length;
  const subCount = indicators.length - mainCount;
  const baikCount = indicators.filter((ind) => ind.label === 'Baik').length;
  const needFixCount = Math.max(0, indicators.length - baikCount);

  const yoySummary = useMemo(
    () => buildYoyComparisonSummary(indicators, standards),
    [indicators, standards]
  );

  const diagByCode = useMemo(() => {
    const map = new Map<string, YoyIndicatorDiagnosis>();
    for (const d of yoySummary.diagnoses) {
      map.set(d.code, d);
    }
    return map;
  }, [yoySummary.diagnoses]);

  const isWarningIndicator = (ind: RaporIndicator) => {
    const diag = diagByCode.get(ind.code);
    return (
      ind.label === 'Sedang' ||
      ind.label === 'Kurang' ||
      diag?.status === 'Menurun' ||
      diag?.status === 'Stagnan'
    );
  };

  const attentionCount = indicators.filter(isWarningIndicator).length;

  const filteredIndicators = indicators.filter((ind) => {
    const sub = isSubCode(ind);
    const diag = diagByCode.get(ind.code);
    const isWarning = isWarningIndicator(ind);

    if (filterMode === 'main' && sub) return false;
    if (filterMode === 'sub' && !sub) return false;
    if (filterMode === 'warning' && !isWarning) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        ind.code.toLowerCase().includes(q) ||
        ind.name.toLowerCase().includes(q) ||
        ind.definition.toLowerCase().includes(q) ||
        (diag?.apaPenyebabnya || '').toLowerCase().includes(q) ||
        (ind.sourceLabel || '').toLowerCase().includes(q) ||
        (ind.sheetName || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handlePushToRkt = (diag: YoyIndicatorDiagnosis, preferNonCost: boolean) => {
    if (!onAddDiagnosisToRkt || !school) {
      onOpenAiRecommendation(diag.code);
      return;
    }
    const rktItem = buildRktActionFromDiagnosis(diag, school, preferNonCost);
    onAddDiagnosisToRkt(rktItem);
    setAddedCodes((prev) => (prev.includes(diag.code) ? prev : [...prev, diag.code]));
  };

  return (
    <div className="space-y-5">
      {/* Clean High-Contrast Summary Header */}
      <div className="bg-white rounded-[24px] shadow-[0_6px_24px_rgba(30,27,75,0.05)] p-5 sm:p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-extrabold text-slate-900">
            Rapor Pendidikan: Tahun Kemarin vs Terbaru, Penyebab &amp; Cara Mengatasi ({indicators.length} Poin)
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Menampilkan seluruh nilai persis dari berkas Rapor Pendidikan, selisih kenaikan/penurunan dari tahun sebelumnya, akar penyebabnya, serta langkah konkret pembenahannya di kelas, Non-ARKAS (Rp 0), dan ARKAS.
          </p>
          {(onOpenAnalisis || onOpenRktGenerator) && (
            <div className="flex flex-wrap items-center gap-2 mt-3.5">
              {onOpenAnalisis && (
                <button
                  type="button"
                  onClick={onOpenAnalisis}
                  className="px-3.5 py-2 rounded-xl bg-[#40189D] hover:bg-[#32127D] text-white text-xs font-bold shadow-xs transition whitespace-nowrap cursor-pointer"
                >
                  Buka Analisis Mutu Terpadu &rarr;
                </button>
              )}
              {onOpenRktGenerator && (
                <button
                  type="button"
                  onClick={onOpenRktGenerator}
                  className="px-3.5 py-2 rounded-xl bg-[#EFEBFB] hover:bg-[#e4dcf8] text-[#40189D] text-xs font-bold transition whitespace-nowrap cursor-pointer"
                >
                  Generate RKT Otomatis &rarr;
                </button>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F4F5FA] p-3.5 rounded-2xl text-xs shrink-0 tabular-nums w-full lg:w-auto">
          <div className="text-center px-2">
            <span className="text-[11px] font-medium text-slate-500 block">Rata-Rata Berkas</span>
            <span className="text-lg font-extrabold text-[#40189D]">{yoySummary.averageCurrentScore}</span>
          </div>
          <div className="text-center px-2 border-l border-slate-200">
            <span className="text-[11px] font-medium text-slate-500 block">Tahun Kemarin</span>
            <span className="text-lg font-extrabold text-slate-700">
              {yoySummary.averagePreviousScore !== null ? yoySummary.averagePreviousScore : '—'}
            </span>
          </div>
          <div className="text-center px-2 border-l border-slate-200">
            <span className="text-[11px] font-medium text-emerald-700 block">Naik / Baik</span>
            <span className="text-lg font-extrabold text-emerald-700">
              {yoySummary.meningkatCount} / {baikCount}
            </span>
          </div>
          <div className="text-center px-2 border-l border-slate-200">
            <span className="text-[11px] font-medium text-rose-700 block">Turun / Stagnan</span>
            <span className="text-lg font-extrabold text-rose-700">
              {yoySummary.menurunCount + yoySummary.stagnanCount}
            </span>
          </div>
        </div>
      </div>

      {/* Filter, Search, and View Switcher Toolbar */}
      <div className="bg-white rounded-[20px] shadow-[0_6px_24px_rgba(30,27,75,0.05)] p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              filterMode === 'all'
                ? 'bg-[#40189D] text-white shadow-xs'
                : 'bg-[#F4F5FA] text-slate-700 hover:bg-slate-200'
            }`}
          >
            Semua ({indicators.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('warning')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              filterMode === 'warning'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            Perlu Perhatian ({attentionCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('main')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              filterMode === 'main'
                ? 'bg-[#40189D] text-white shadow-xs'
                : 'bg-[#F4F5FA] text-slate-700 hover:bg-slate-200'
            }`}
          >
            Utama ({mainCount})
          </button>
          {subCount > 0 && (
            <button
              type="button"
              onClick={() => setFilterMode('sub')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                filterMode === 'sub'
                  ? 'bg-[#40189D] text-white shadow-xs'
                  : 'bg-[#F4F5FA] text-slate-700 hover:bg-slate-200'
              }`}
            >
              Sub ({subCount})
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari indikator atau penyebab..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F4F5FA] border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:border-[#40189D]"
            />
          </div>

          <div className="flex items-center p-1 bg-[#F4F5FA] rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('yoy')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                viewMode === 'yoy'
                  ? 'bg-white text-[#40189D] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitCompareArrows className="w-3.5 h-3.5" />
              <span>Banding &amp; Solusi</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-[#40189D] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Tabel Berkas</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-[#40189D] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Kartu</span>
            </button>
          </div>
        </div>
      </div>

      {/* View 1: Year-over-Year Comparison + Causes + Actionable Solutions */}
      {viewMode === 'yoy' && (
        <div className="space-y-4">
          {filteredIndicators.map((ind) => {
            const diag = diagByCode.get(ind.code);
            if (!diag) return null;
            const isAdded = addedCodes.includes(diag.code);

            return (
              <div
                key={ind.code}
                className="bg-white rounded-[22px] p-5 shadow-[0_6px_24px_rgba(30,27,75,0.05)] space-y-4"
              >
                {/* Header Row: Code, Name, Previous -> Current, Diff, Status */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-extrabold text-[#40189D] bg-[#EFEBFB] px-2.5 py-0.5 rounded-lg">
                        {diag.code}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {diag.dimensionLabel}
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          diag.categoryLabel === 'Baik'
                            ? 'text-emerald-700'
                            : diag.categoryLabel === 'Sedang'
                              ? 'text-amber-700'
                              : 'text-rose-700'
                        }`}
                      >
                        · Predikat: {ind.sourceLabel || diag.categoryLabel}
                      </span>
                    </div>
                    <h4 className="text-sm sm:text-base font-extrabold text-slate-900">
                      {diag.name}
                    </h4>
                  </div>

                  {/* Score Comparison Pill-free Strip */}
                  <div className="flex flex-wrap items-center gap-4 bg-[#F4F5FA] px-4 py-2.5 rounded-2xl tabular-nums shrink-0">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 block">
                        Tahun Kemarin
                      </span>
                      <span className="text-base font-extrabold font-mono text-slate-700">
                        {diag.previousScore !== null ? diag.previousScore : '—'}
                      </span>
                    </div>

                    <span className="text-slate-400 font-bold">&rarr;</span>

                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 block">
                        Data Terbaru
                      </span>
                      <span
                        className={`text-base font-extrabold font-mono ${
                          diag.categoryLabel === 'Baik'
                            ? 'text-emerald-700'
                            : diag.categoryLabel === 'Sedang'
                              ? 'text-amber-600'
                              : 'text-rose-700'
                        }`}
                      >
                        {diag.currentScore}
                      </span>
                    </div>

                    <div className="pl-3 border-l border-slate-200 flex items-center gap-1.5">
                      {diag.status === 'Menurun' ? (
                        <TrendingDown className="w-4 h-4 text-rose-600" />
                      ) : diag.status === 'Meningkat' ? (
                        <TrendingUp className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Minus className="w-4 h-4 text-amber-600" />
                      )}
                      <div>
                        <span
                          className={`text-xs font-extrabold font-mono block ${
                            diag.status === 'Menurun'
                              ? 'text-rose-700'
                              : diag.status === 'Meningkat'
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {diag.diffText} ({diag.status})
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          Target Th. Depan: {diag.targetTahunDepan}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Causes & 3 Actionable Solutions */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                  <div className="lg:col-span-5 bg-amber-50/70 rounded-2xl p-4 space-y-1.5">
                    <span className="text-[11px] font-extrabold text-amber-900 block">
                      Apa Penyebabnya?
                    </span>
                    <p className="text-slate-700 leading-relaxed">{diag.apaPenyebabnya}</p>
                    <p className="text-[11px] text-amber-900/90 pt-1">
                      <strong>Dampak ke Sekolah:</strong> {diag.dampakSekolah}
                    </p>
                  </div>

                  <div className="lg:col-span-7 bg-[#F4F5FA] rounded-2xl p-4 space-y-2.5">
                    <span className="text-[11px] font-extrabold text-[#40189D] block">
                      Bagaimana Cara Mengatasinya?
                    </span>
                    <div className="space-y-1.5 text-slate-700 leading-relaxed">
                      <p>
                        <strong className="text-slate-900">1. Pembelajaran di Kelas:</strong>{' '}
                        {diag.langkahPembelajaran}
                      </p>
                      <p>
                        <strong className="text-teal-800">2. Tanpa Biaya / Non-ARKAS (Rp 0):</strong>{' '}
                        {diag.langkahNonArkas}
                      </p>
                      <p>
                        <strong className="text-[#40189D]">
                          3. Program ARKAS ({diag.arkasCode}):
                        </strong>{' '}
                        {diag.langkahArkas}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handlePushToRkt(diag, false)}
                          className="px-3 py-1.5 rounded-xl bg-[#40189D] hover:bg-[#32127D] text-white text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                        >
                          {isAdded ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Tersinkron ke RKT</span>
                            </>
                          ) : (
                            <>
                              <PlusCircle className="w-3.5 h-3.5" />
                              <span>Masukkan Solusi ke RKT</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handlePushToRkt(diag, true)}
                          className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold transition cursor-pointer"
                        >
                          + Tambah Aksi Rp 0 ke RKT
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenAiRecommendation(diag.code)}
                        className="text-[11px] font-bold text-[#40189D] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Perdalam di Analisis AI</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* View 2: Comprehensive Full-Fidelity Audit Table */}
      {viewMode === 'table' && (
        <div className="bg-white rounded-[20px] shadow-[0_6px_24px_rgba(30,27,75,0.05)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-[#F4F5FA] border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-4">Nama Indikator / Sub-Indikator &amp; Definisi Berkas</th>
                  <th className="py-3 px-4 text-center">Skor Terbaru</th>
                  <th className="py-3 px-4 text-center">Tahun Kemarin</th>
                  <th className="py-3 px-4 text-center">Selisih</th>
                  <th className="py-3 px-4 text-center">Capaian File</th>
                  <th className="py-3 px-4 text-right">Solusi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filteredIndicators.map((ind) => {
                  const sub = isSubCode(ind);
                  const diag = diagByCode.get(ind.code);
                  const isWarning = ind.label === 'Sedang' || ind.label === 'Kurang';
                  const displayLabel = ind.sourceLabel || ind.label;
                  const diffVal = diag?.diff ?? null;
                  const isPos = diffVal !== null && diffVal > 0;
                  const isNeg = diffVal !== null && diffVal < 0;

                  return (
                    <tr
                      key={ind.code}
                      className={`hover:bg-[#F4F5FA]/70 transition ${
                        sub ? 'bg-slate-50/40' : 'bg-white'
                      }`}
                    >
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <span
                          className={`font-mono font-bold px-2 py-0.5 rounded ${
                            sub
                              ? 'bg-[#EFEBFB] text-[#40189D] text-[11px]'
                              : 'bg-slate-100 text-slate-900'
                          }`}
                        >
                          {ind.code}
                        </span>
                        <span className="block text-[10px] font-semibold text-slate-500 mt-1">
                          {sub ? 'Sub-Indikator' : 'Utama'}
                        </span>
                      </td>

                      <td className="py-3 px-4 align-top max-w-md">
                        <p className="font-bold text-slate-900 text-xs leading-snug">{ind.name}</p>
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                          {ind.definition}
                        </p>
                      </td>

                      <td className="py-3 px-4 text-center align-top">
                        <span
                          className={`text-base font-extrabold font-mono ${
                            ind.label === 'Baik'
                              ? 'text-emerald-700'
                              : ind.label === 'Sedang'
                              ? 'text-amber-600'
                              : 'text-rose-700'
                          }`}
                        >
                          {ind.score}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center font-mono text-slate-600 align-top">
                        {diag?.previousScore !== null && diag?.previousScore !== undefined
                          ? diag.previousScore
                          : '—'}
                      </td>

                      <td className="py-3 px-4 text-center align-top whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-0.5 font-mono font-bold ${
                            isPos
                              ? 'text-emerald-700'
                              : isNeg
                              ? 'text-rose-700'
                              : 'text-slate-500'
                          }`}
                        >
                          <TrendingUp className="w-3 h-3" />
                          {diag?.diffText ?? ind.delta}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-center align-top">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            ind.label === 'Baik'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ind.label === 'Sedang'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {displayLabel}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right align-top">
                        <button
                          type="button"
                          onClick={() => onOpenAiRecommendation(ind.code)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition whitespace-nowrap cursor-pointer ${
                            isWarning
                              ? 'bg-amber-500 hover:bg-amber-400 text-white'
                              : 'bg-[#EFEBFB] hover:bg-[#e4dcf8] text-[#40189D]'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Solusi</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View 3: Grid of Full-Detail Indicator Cards */}
      {viewMode === 'cards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 tabular-nums">
          {filteredIndicators.map((ind) => {
            const sub = isSubCode(ind);
            const diag = diagByCode.get(ind.code);
            const isWarning = ind.label === 'Sedang' || ind.label === 'Kurang';
            const displayLabel = ind.sourceLabel || ind.label;
            const isNeg = diag?.diff !== null && diag?.diff !== undefined && diag.diff < 0;

            return (
              <div
                key={ind.code}
                className={`bg-white rounded-[20px] p-5 border shadow-[0_6px_24px_rgba(30,27,75,0.05)] flex flex-col justify-between transition ${
                  isWarning
                    ? 'border-amber-200 hover:border-amber-300'
                    : 'border-slate-100 hover:border-[#40189D]/25'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-[#40189D]">{ind.code}</span>
                      {sub && (
                        <span className="px-1.5 py-0.5 rounded bg-[#EFEBFB] text-[#40189D] text-[10px] font-bold">
                          Sub
                        </span>
                      )}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        ind.label === 'Baik'
                          ? 'text-emerald-700'
                          : ind.label === 'Sedang'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {ind.label === 'Baik' ? (
                        <CheckCircle className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {isWarning ? `Benahi (${displayLabel})` : displayLabel}
                    </span>
                  </div>

                  <h4 className="text-sm font-bold text-slate-900 leading-snug">{ind.name}</h4>

                  <div className="my-3 flex items-baseline gap-1.5">
                    <span
                      className={`text-2xl font-extrabold font-mono ${
                        ind.label === 'Baik' ? 'text-emerald-700' : isWarning ? 'text-amber-600' : 'text-rose-700'
                      }`}
                    >
                      {ind.score}
                    </span>
                    <span className="text-xs text-slate-400">/ 100</span>
                    {diag?.previousScore !== null && diag?.previousScore !== undefined && (
                      <span className="text-[11px] text-slate-500 ml-1 font-mono">
                        (Th. Lalu: {diag.previousScore})
                      </span>
                    )}
                    <span
                      className={`text-xs font-semibold ml-auto flex items-center gap-0.5 font-mono ${
                        isNeg ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      {diag?.diffText ?? ind.delta}
                    </span>
                  </div>

                  <div className="w-full bg-slate-100 rounded-full h-1.5 mb-3 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(0, ind.score))}%`,
                        backgroundColor: ind.label === 'Baik' ? '#16a34a' : '#d97706',
                      }}
                    />
                  </div>

                  {diag && (
                    <p className="text-[11px] text-slate-600 leading-relaxed mb-3 line-clamp-3">
                      <strong className="text-slate-800">Penyebab &amp; Solusi:</strong> {diag.apaPenyebabnya}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenAiRecommendation(ind.code)}
                  className={`w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    isWarning
                      ? 'bg-amber-500 hover:bg-amber-400 text-white shadow-xs'
                      : 'bg-[#EFEBFB] hover:bg-[#e4dcf8] text-[#40189D]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Analisis Solusi {ind.code}</span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
