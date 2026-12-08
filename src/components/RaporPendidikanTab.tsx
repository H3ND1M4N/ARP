import React, { useState } from 'react';
import {
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Sparkles,
  Search,
  Table2,
  LayoutGrid,
} from 'lucide-react';
import { RaporIndicator } from '../data/simantapData';

interface RaporPendidikanTabProps {
  indicators: RaporIndicator[];
  onOpenAiRecommendation: (indicatorCode: string) => void;
  onOpenKurikulum?: () => void;
  onOpenRktGenerator?: () => void;
}

export const RaporPendidikanTab: React.FC<RaporPendidikanTabProps> = ({
  indicators,
  onOpenAiRecommendation,
  onOpenKurikulum,
  onOpenRktGenerator,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'main' | 'sub' | 'warning'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'cards'>(() =>
    indicators.length > 10 ? 'table' : 'cards'
  );

  const isSubCode = (ind: RaporIndicator) =>
    Boolean(ind.isSubIndicator || /^[A-E]\.\d+\.\d+/i.test(ind.code));

  const mainCount = indicators.filter((ind) => !isSubCode(ind)).length;
  const subCount = indicators.length - mainCount;
  const baikCount = indicators.filter((ind) => ind.label === 'Baik').length;
  const needFixCount = Math.max(0, indicators.length - baikCount);

  const filteredIndicators = indicators.filter((ind) => {
    const sub = isSubCode(ind);
    const isWarning = ind.label === 'Sedang' || ind.label === 'Kurang';
    if (filterMode === 'main' && sub) return false;
    if (filterMode === 'sub' && !sub) return false;
    if (filterMode === 'warning' && !isWarning) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        ind.code.toLowerCase().includes(q) ||
        ind.name.toLowerCase().includes(q) ||
        ind.definition.toLowerCase().includes(q) ||
        (ind.sourceLabel || '').toLowerCase().includes(q) ||
        (ind.sheetName || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Clean High-Contrast Summary Header */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-white/80 shadow-xl shadow-indigo-950/15 p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Rincian Lengkap Indikator Rapor Pendidikan &amp; SPM ({indicators.length} Poin Berkas)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Menampilkan seluruh indikator utama dan sub-indikator sesuai nilai persis dari berkas Rapor Pendidikan yang diunggah.
          </p>
          {(onOpenKurikulum || onOpenRktGenerator) && (
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {onOpenKurikulum && (
                <button
                  type="button"
                  onClick={onOpenKurikulum}
                  className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs font-bold shadow-xs transition whitespace-nowrap"
                >
                  Susun Kurikulum (KSP) dari Rapor &rarr;
                </button>
              )}
              {onOpenRktGenerator && (
                <button
                  type="button"
                  onClick={onOpenRktGenerator}
                  className="px-3.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold transition whitespace-nowrap"
                >
                  Generate RKT Otomatis &rarr;
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-emerald-50 to-amber-50 px-4 py-3 rounded-xl border border-slate-200/80 text-xs shrink-0 tabular-nums">
          <div className="text-center pr-4 border-r border-slate-200">
            <span className="text-[11px] font-medium text-indigo-800 block">Total Poin Berkas</span>
            <span className="text-lg font-extrabold text-indigo-700">{indicators.length} Poin</span>
          </div>
          <div className="text-center pr-4 border-r border-slate-200">
            <span className="text-[11px] font-medium text-emerald-800 block">Capaian Baik</span>
            <span className="text-lg font-extrabold text-emerald-700">{baikCount} Poin</span>
          </div>
          <div className="text-center">
            <span className="text-[11px] font-medium text-amber-800 block">Perlu Peningkatan</span>
            <span className="text-lg font-extrabold text-amber-700">{needFixCount} Poin</span>
          </div>
        </div>
      </div>

      {/* Filter, Search, and View Switcher Toolbar */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-white/80 shadow-lg shadow-indigo-950/15 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              filterMode === 'all'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Semua Poin ({indicators.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('main')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              filterMode === 'main'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Indikator Utama ({mainCount})
          </button>
          {subCount > 0 && (
            <button
              type="button"
              onClick={() => setFilterMode('sub')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                filterMode === 'sub'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Sub-Indikator ({subCount})
            </button>
          )}
          <button
            type="button"
            onClick={() => setFilterMode('warning')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              filterMode === 'warning'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
            }`}
          >
            Butuh Benahi ({needFixCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode atau nama poin..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition ${
                viewMode === 'table'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Tabel Lengkap</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1 transition ${
                viewMode === 'cards'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Kartu Detail</span>
            </button>
          </div>
        </div>
      </div>

      {/* View 1: Comprehensive Full-Fidelity Audit Table */}
      {viewMode === 'table' ? (
        <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-white/80 shadow-xl shadow-indigo-950/15 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Kode</th>
                  <th className="py-3 px-4">Nama Indikator / Sub-Indikator &amp; Definisi Berkas</th>
                  <th className="py-3 px-4 text-center">Skor Berkas</th>
                  <th className="py-3 px-4 text-center">Skor Lalu</th>
                  <th className="py-3 px-4 text-center">Delta</th>
                  <th className="py-3 px-4 text-center">Capaian File</th>
                  <th className="py-3 px-4 text-right">Solusi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filteredIndicators.map((ind) => {
                  const sub = isSubCode(ind);
                  const isWarning = ind.label === 'Sedang' || ind.label === 'Kurang';
                  const deltaNum = Number(String(ind.delta).replace(',', '.').replace(/[^0-9.+-]/g, ''));
                  const isPos = !Number.isNaN(deltaNum) && deltaNum > 0;
                  const isNeg = !Number.isNaN(deltaNum) && deltaNum < 0;
                  const displayLabel = ind.sourceLabel || ind.label;

                  return (
                    <tr
                      key={ind.code}
                      className={`hover:bg-slate-50/90 transition ${
                        sub ? 'bg-slate-50/50' : 'bg-white'
                      }`}
                    >
                      <td className="py-3 px-4 align-top whitespace-nowrap">
                        <span
                          className={`font-mono font-bold px-2 py-0.5 rounded border ${
                            sub
                              ? 'bg-indigo-50 border-indigo-200 text-indigo-800 text-[11px]'
                              : 'bg-slate-100 border-slate-300 text-slate-900'
                          }`}
                        >
                          {ind.code}
                        </span>
                        <span className="block text-[10px] font-semibold text-slate-500 mt-1">
                          {sub ? 'Sub-Indikator' : 'Indikator Utama'}
                        </span>
                      </td>

                      <td className="py-3 px-4 align-top max-w-md">
                        <p className="font-bold text-slate-900 text-xs leading-snug">{ind.name}</p>
                        <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                          {ind.definition}
                        </p>
                        {(ind.sheetName || ind.dimensionName || ind.extraDetails) && (
                          <div className="flex flex-wrap gap-1.5 mt-1.5 text-[10px]">
                            {ind.dimensionName && (
                              <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200">
                                {ind.dimensionName}
                              </span>
                            )}
                            {ind.sheetName && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                Sheet: {ind.sheetName}
                                {ind.rowNumber ? ` (Br. ${ind.rowNumber})` : ''}
                              </span>
                            )}
                            {ind.extraDetails &&
                              Object.entries(ind.extraDetails).map(([k, v]) => (
                                <span
                                  key={k}
                                  className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200"
                                >
                                  {k}: {v}
                                </span>
                              ))}
                          </div>
                        )}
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
                        {ind.previousScore !== null && ind.previousScore !== undefined
                          ? ind.previousScore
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
                          {ind.delta}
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
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 transition whitespace-nowrap ${
                            isWarning
                              ? 'bg-amber-500 hover:bg-amber-400 text-white'
                              : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800'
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
      ) : (
        /* View 2: Grid of Full-Detail Indicator Cards */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 tabular-nums">
          {filteredIndicators.map((ind) => {
            const sub = isSubCode(ind);
            const isWarning = ind.label === 'Sedang' || ind.label === 'Kurang';
            const displayLabel = ind.sourceLabel || ind.label;
            const deltaNum = Number(String(ind.delta).replace(',', '.').replace(/[^0-9.+-]/g, ''));
            const isNeg = !Number.isNaN(deltaNum) && deltaNum < 0;

            return (
              <div
                key={ind.code}
                className={`bg-white/95 backdrop-blur-md rounded-2xl p-5 border shadow-lg shadow-indigo-950/15 flex flex-col justify-between transition ${
                  isWarning
                    ? 'border-amber-300 border-l-4 border-l-amber-500'
                    : 'border-white/80 border-l-4 border-l-emerald-500 hover:border-emerald-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-indigo-700">{ind.code}</span>
                      {sub && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">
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
                    {ind.previousScore !== null && ind.previousScore !== undefined && (
                      <span className="text-[11px] text-slate-500 ml-1 font-mono">
                        (Lalu: {ind.previousScore})
                      </span>
                    )}
                    <span
                      className={`text-xs font-semibold ml-auto flex items-center gap-0.5 font-mono ${
                        isNeg ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      {ind.delta}
                    </span>
                  </div>

                  {/* Score bar */}
                  <div className="w-full bg-slate-100 rounded-full h-1.5 mb-3 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(0, ind.score))}%`,
                        backgroundColor: ind.label === 'Baik' ? '#16a34a' : '#d97706',
                      }}
                    />
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed mb-3">{ind.definition}</p>

                  {(ind.sheetName || ind.extraDetails) && (
                    <div className="flex flex-wrap gap-1 mb-3 text-[10px]">
                      {ind.sheetName && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {ind.sheetName}
                        </span>
                      )}
                      {ind.extraDetails &&
                        Object.entries(ind.extraDetails).map(([k, v]) => (
                          <span
                            key={k}
                            className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200"
                          >
                            {k}: {v}
                          </span>
                        ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenAiRecommendation(ind.code)}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                    isWarning
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white shadow-xs'
                      : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800'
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

