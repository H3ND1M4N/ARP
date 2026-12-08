import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  TrendingUp,
  Layers,
} from 'lucide-react';
import { SnpStandardData } from '../data/simantapData';

interface SnpStandardsTabProps {
  standards: SnpStandardData[];
  selectedYear: '2026' | '2025' | '2024';
  onYearChange: (year: '2026' | '2025' | '2024') => void;
}

export const SnpStandardsTab: React.FC<SnpStandardsTabProps> = ({
  standards,
  selectedYear,
  onYearChange,
}) => {
  const [expandedStandardId, setExpandedStandardId] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const toggleExpand = (id: string) => {
    setExpandedStandardId(expandedStandardId === id ? null : id);
  };

  const filteredStandards = standards.filter((std) => {
    if (filterCategory === 'all') return true;
    return std.category === filterCategory;
  });

  return (
    <div className="space-y-4">
      {/* Controls & Filter Bar */}
      <div className="bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-white/80 shadow-lg shadow-indigo-950/15 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Layers className="w-4 h-4 text-indigo-600" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">Rincian 8 Standar Nasional Pendidikan</h3>
            <p className="text-xs text-slate-500">Klik kartu standar untuk melihat indikator</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-medium">
            {(['2026', '2025', '2024'] as const).map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => onYearChange(yr)}
                className={`px-3 py-1 rounded-md transition tabular-nums ${
                  selectedYear === yr
                    ? 'bg-white text-slate-900 font-semibold shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {yr}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter kategori SNP"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 focus:outline-none focus:border-slate-400"
          >
            <option value="all">Semua Kategori</option>
            <option value="Sangat Baik">Sangat Baik (≥ 85)</option>
            <option value="Baik">Baik (70 - 84)</option>
            <option value="Cukup">Cukup (55 - 69)</option>
            <option value="Kurang">Kurang (&lt; 55)</option>
          </select>
        </div>
      </div>

      {/* Grid of 8 Standards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 tabular-nums">
        {filteredStandards.map((std, idx) => {
          const isExpanded = expandedStandardId === std.id;
          const currentScore =
            selectedYear === '2026' ? std.score : selectedYear === '2025' ? std.score2025 : std.score2024;
          const delta = (std.score - std.score2025).toFixed(1);
          const isPositiveDelta = Number(delta) >= 0;

          return (
            <div
              key={std.id}
              className={`bg-white/95 backdrop-blur-md rounded-2xl border transition overflow-hidden shadow-lg shadow-indigo-950/10 ${
                isExpanded ? 'border-indigo-400 ring-2 ring-indigo-300/40' : 'border-white/80 hover:border-indigo-200'
              }`}
            >
              {/* Card Header */}
              <div
                onClick={() => toggleExpand(std.id)}
                className="p-5 cursor-pointer hover:bg-indigo-50/40 transition"
              >
                <div className="flex items-start justify-between gap-3 mb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-7 h-7 rounded-lg text-white font-bold text-xs flex items-center justify-center font-mono shadow-xs"
                      style={{ backgroundColor: std.color }}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 leading-tight">
                        {std.name} <span className="text-slate-400 font-medium">({std.code})</span>
                      </h4>
                      <span className="text-[11px] text-slate-500">Target SNP {std.target}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`text-xl font-bold ${
                        currentScore >= 80
                          ? 'text-emerald-600'
                          : currentScore >= 70
                          ? 'text-slate-900'
                          : 'text-amber-600'
                      }`}
                    >
                      {currentScore}
                    </span>
                    <span className="text-[11px] text-slate-400 ml-0.5">/100</span>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full bg-slate-100 rounded-full h-1.5 my-2.5 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${currentScore}%`,
                      backgroundColor: std.color,
                    }}
                  />
                </div>

                {/* Metadata Footer */}
                <div className="flex items-center justify-between text-xs pt-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold ${
                        std.category === 'Sangat Baik'
                          ? 'text-emerald-700'
                          : std.category === 'Baik'
                          ? 'text-blue-700'
                          : std.category === 'Cukup'
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {std.category}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="text-slate-500 font-mono text-[11px]">
                      Skala {((currentScore / 100) * 7).toFixed(2)}/7
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-slate-500">
                    <span className="flex items-center gap-1 text-[11px]">
                      <TrendingUp className={`w-3 h-3 ${isPositiveDelta ? 'text-emerald-600' : 'text-rose-600'}`} />
                      <span className={isPositiveDelta ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
                        {isPositiveDelta ? `+${delta}` : delta} vs 2025
                      </span>
                    </span>
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>
              </div>

              {/* Collapsible Indicators Detail */}
              {isExpanded && (
                <div className="px-5 pb-4 pt-3 bg-slate-50/70 border-t border-slate-100 space-y-2">
                  {std.indicators.map((ind) => (
                    <div
                      key={ind.code}
                      className="bg-white p-3 rounded-xl border border-slate-200/80 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          <span className="font-mono font-semibold text-slate-700 text-[11px]">
                            {ind.code}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">{ind.name}</p>
                            <p className="text-slate-500 text-[11px] mt-0.5">{ind.description}</p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-bold text-slate-900">{ind.score}</span>
                          <span className="text-[10px] text-slate-400 block">Target {ind.target}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
