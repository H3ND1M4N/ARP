import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  Download,
  CheckCircle2,
  Loader2,
  FileText,
  ArrowRight,
  RotateCw,
  TrendingUp,
  TrendingDown,
  Minus,
  GitCompareArrows,
  Target,
  BookOpen,
  X,
} from 'lucide-react';
import {
  RaporIndicator,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from '../utils/petaMutuMath';
import { buildDeterministicRootCauseAnalysis } from '../utils/aiRootCauseFallback';
import {
  buildUnifiedCurriculumReport,
  createCurriculumReportDocxBuffer,
  loadPersistedUnifiedReportDigest,
  savePersistedUnifiedReportDigest,
} from '../utils/unifiedQualityReport';
import { buildYoyComparisonSummary } from '../utils/yoyDiagnosis';

export type AnalysisSubView = 'ai-choice' | 'matrices' | 'rootcause' | 'ai-thinking';

interface UnifiedAnalysisTabProps {
  school: SchoolProfile;
  standards: SnpStandardData[];
  raporIndicators: RaporIndicator[];
  rktItems: RktActionItem[];
  subView?: AnalysisSubView;
  onChangeSubView?: (next: AnalysisSubView) => void;
  aiFocusPrompt: string;
  onLaunchAiThinking?: (promptText: string) => void;
  onSelectActionToArkas?: () => void;
  onOpenRkjm?: () => void;
  onOpenRktGenerator: () => void;
  onOpenOfficialRktOutput: () => void;
}

type AnalysisPanelView = 'yoy' | 'strategy' | 'report';

export const UnifiedAnalysisTab: React.FC<UnifiedAnalysisTabProps> = ({
  school,
  standards,
  raporIndicators,
  rktItems,
  aiFocusPrompt,
  onOpenRkjm,
  onOpenRktGenerator,
  onOpenOfficialRktOutput,
}) => {
  const report = useMemo(
    () =>
      buildUnifiedCurriculumReport(
        school,
        standards,
        raporIndicators,
        rktItems,
        '2026/2027'
      ),
    [school, standards, raporIndicators, rktItems]
  );

  const yoySummary = useMemo(
    () => buildYoyComparisonSummary(raporIndicators, standards),
    [raporIndicators, standards]
  );

  const [panelView, setPanelView] = useState<AnalysisPanelView>('yoy');
  const [aiNarrative, setAiNarrative] = useState<string | null>(() => {
    const saved = loadPersistedUnifiedReportDigest(school.npsn);
    return saved?.aiRefinedNarrative || null;
  });
  const [showAiPanel, setShowAiPanel] = useState<boolean>(false);
  const [aiModelLabel, setAiModelLabel] = useState<string>('Gemini 4 Flash');
  const [isRefiningAi, setIsRefiningAi] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const lastAutoPromptRef = useRef<string>('');
  const latestReqRef = useRef<number>(0);

  useEffect(() => {
    const saved = loadPersistedUnifiedReportDigest(school.npsn);
    setAiNarrative(saved?.aiRefinedNarrative || null);
  }, [school.npsn]);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3500);
  };

  const handleRefineWithAi = async (customFocus?: string) => {
    const reqId = ++latestReqRef.current;
    setIsRefiningAi(true);
    setShowAiPanel(true);

    const promptToSend =
      customFocus?.trim() ||
      `Susun analisis mendalam Rapor Pendidikan untuk ${school.name} (NPSN ${school.npsn}) berdasarkan perbandingan skor tahun kemarin vs terbaru, 8 SNP, akar penyebab setiap indikator rendah/stagnan, serta langkah pembenahan paling efektif untuk RKJM 4 Tahun, RKT, dan ARKAS 4.3.2.`;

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
      userQuery: promptToSend,
    };

    const applyLocalFallback = () => {
      if (latestReqRef.current !== reqId) return;
      const fallbackText = buildDeterministicRootCauseAnalysis(payload);
      setAiNarrative(fallbackText);
      setAiModelLabel('Analitik Mutu Terpadu');
      savePersistedUnifiedReportDigest(school.npsn, {
        characteristicsSummary: report.characteristicsDigestForKsp,
        aiRefinedNarrative: fallbackText,
      });
    };

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);

    try {
      const resp = await fetch('/api/ai/peta-mutu-analisis', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!resp.ok || !contentType.toLowerCase().includes('application/json')) {
        applyLocalFallback();
        return;
      }
      const data = await resp.json();
      if (latestReqRef.current !== reqId) return;
      if (data?.success && data?.analysis) {
        setAiNarrative(data.analysis);
        setAiModelLabel(data.modelUsed || 'Gemini 4 Flash');
        savePersistedUnifiedReportDigest(school.npsn, {
          characteristicsSummary: report.characteristicsDigestForKsp,
          aiRefinedNarrative: data.analysis,
        });
      } else {
        applyLocalFallback();
      }
    } catch {
      applyLocalFallback();
    } finally {
      window.clearTimeout(timeoutId);
      if (latestReqRef.current === reqId) {
        setIsRefiningAi(false);
      }
    }
  };

  useEffect(() => {
    const trimmed = aiFocusPrompt.trim();
    if (trimmed && trimmed !== lastAutoPromptRef.current) {
      lastAutoPromptRef.current = trimmed;
      void handleRefineWithAi(trimmed);
    }
  }, [aiFocusPrompt]);

  const handleCopyFullReport = async () => {
    const fullText = aiNarrative
      ? `${report.fullChapterText}\n\n=== CATATAN PENAJAMAN AI PENGAWAS ===\n${aiNarrative}`
      : report.fullChapterText;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      showNotice('Laporan analisis Rapor Pendidikan berhasil disalin ke clipboard.');
    } catch {
      showNotice('Gunakan tombol Word (.docx) atau Teks (.txt) untuk menyimpan laporan.');
    }
  };

  const handleDownloadDocx = async () => {
    const enrichedReport = aiNarrative
      ? { ...report, aiRefinedNarrative: aiNarrative }
      : report;
    const bytes = await createCurriculumReportDocxBuffer(enrichedReport, school);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const cleanName = school.name.replace(/[^a-zA-Z0-9]+/g, '_');
    link.download = `Laporan_Analisis_Rapor_${cleanName}_${school.npsn}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice(`File Laporan_Analisis_Rapor_${cleanName}_${school.npsn}.docx berhasil diunduh.`);
  };

  const handleDownloadTxt = () => {
    const fullText = aiNarrative
      ? `${report.fullChapterText}\n\n=== CATATAN PENAJAMAN AI PENGAWAS ===\n${aiNarrative}`
      : report.fullChapterText;
    const blob = new Blob([fullText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const cleanName = school.name.replace(/[^a-zA-Z0-9]+/g, '_');
    link.download = `Laporan_Analisis_Rapor_${cleanName}_${school.npsn}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice(`File Laporan_Analisis_Rapor_${cleanName}_${school.npsn}.txt berhasil diunduh.`);
  };

  const topUrgent = yoySummary.topUrgentFixes[0];
  const attentionCount = yoySummary.menurunCount + yoySummary.stagnanCount;

  return (
    <div className="space-y-4">
      {/* Compact Header Toolbar + View Switcher (1 tight card, zero wasted height) */}
      <div className="bg-white rounded-[20px] shadow-[0_4px_18px_rgba(30,27,75,0.04)] px-4 sm:px-5 py-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
              Analisis Rapor Pendidikan &amp; Solusi Tindak Lanjut
            </h2>
            <p className="text-xs text-slate-500 tabular-nums mt-0.5">
              {raporIndicators.length} Indikator Rapor · Rata-rata 8 SNP{' '}
              <strong className="text-[#40189D]">{report.overallSnpAverage.toFixed(1)}/100</strong> ·{' '}
              {report.confidenceLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleRefineWithAi()}
              disabled={isRefiningAi}
              className="px-3.5 py-2 rounded-xl bg-[#40189D] hover:bg-[#32127D] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {isRefiningAi ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : aiNarrative ? (
                <RotateCw className="w-3.5 h-3.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>
                {isRefiningAi
                  ? 'Menganalisis...'
                  : aiNarrative
                    ? 'Perbarui Analisis AI'
                    : 'Analisis Mendalam AI'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleDownloadDocx}
              className="px-3 py-2 rounded-xl border border-[#40189D]/20 bg-[#EFEBFB]/70 hover:bg-[#EFEBFB] text-[#40189D] text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Word (.docx)</span>
            </button>

            <button
              type="button"
              onClick={handleCopyFullReport}
              className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-[#F4F5FA] text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{copied ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>
        </div>

        {/* Sub-view Switcher & Quick Workflow Links */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F4F5FA] rounded-xl">
            <button
              type="button"
              onClick={() => setPanelView('yoy')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                panelView === 'yoy'
                  ? 'bg-white text-[#40189D] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitCompareArrows className="w-3.5 h-3.5" />
              <span>Banding YoY &amp; Penyebab</span>
            </button>
            <button
              type="button"
              onClick={() => setPanelView('strategy')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                panelView === 'strategy'
                  ? 'bg-white text-[#40189D] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Akar Masalah &amp; Aksi</span>
            </button>
            <button
              type="button"
              onClick={() => setPanelView('report')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                panelView === 'report'
                  ? 'bg-white text-[#40189D] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Naskah Laporan</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {aiNarrative && !showAiPanel && (
              <button
                type="button"
                onClick={() => setShowAiPanel(true)}
                className="px-2.5 py-1.5 rounded-lg bg-[#EFEBFB] text-[#40189D] font-bold flex items-center gap-1 cursor-pointer hover:bg-[#e5defb] transition"
              >
                <Sparkles className="w-3 h-3" />
                <span>Lihat Hasil AI</span>
              </button>
            )}
            {onOpenRkjm && (
              <button
                type="button"
                onClick={onOpenRkjm}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#40189D]/40 text-slate-700 font-semibold flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
              >
                <span>Susun RKJM</span>
                <ArrowRight className="w-3 h-3 text-[#40189D]" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenRktGenerator}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-[#40189D]/40 text-slate-700 font-semibold flex items-center gap-1 cursor-pointer transition whitespace-nowrap"
            >
              <span>Buat RKT</span>
              <ArrowRight className="w-3 h-3 text-[#40189D]" />
            </button>
          </div>
        </div>

        {statusNotice && (
          <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}
      </div>

      {/* Compact 4-Metric Rapor Pulse Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 tabular-nums">
        <div className="bg-white rounded-[18px] px-4 py-3 shadow-[0_4px_16px_rgba(30,27,75,0.04)] flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-medium text-slate-500 block">Rata-Rata Rapor</span>
            <span className="text-xl font-extrabold text-[#40189D]">
              {yoySummary.averageCurrentScore}
            </span>
          </div>
          <span className="text-[11px] font-mono text-slate-500 text-right">
            Lalu {yoySummary.averagePreviousScore ?? '—'}
          </span>
        </div>

        <div className="bg-white rounded-[18px] px-4 py-3 shadow-[0_4px_16px_rgba(30,27,75,0.04)] flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-medium text-slate-500 block">Skor Meningkat</span>
            <span className="text-xl font-extrabold text-emerald-600">
              {yoySummary.meningkatCount}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-emerald-700 text-right">
            dari {raporIndicators.length} poin
          </span>
        </div>

        <div className="bg-white rounded-[18px] px-4 py-3 shadow-[0_4px_16px_rgba(30,27,75,0.04)] flex items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-medium text-slate-500 block">Perlu Perhatian</span>
            <span className="text-xl font-extrabold text-amber-600">{attentionCount}</span>
          </div>
          <span className="text-[11px] font-semibold text-rose-700 text-right">
            {yoySummary.menurunCount} turun · {yoySummary.stagnanCount} stagnan
          </span>
        </div>

        <div className="bg-white rounded-[18px] px-4 py-3 shadow-[0_4px_16px_rgba(30,27,75,0.04)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[11px] font-medium text-slate-500 block">Prioritas Utama</span>
            <span className="text-base font-extrabold text-slate-900 truncate block">
              {topUrgent ? `${topUrgent.code} (${topUrgent.currentScore})` : '—'}
            </span>
          </div>
          <span className="text-[11px] font-mono font-bold text-[#40189D] shrink-0">
            {topUrgent ? topUrgent.diffText : ''}
          </span>
        </div>
      </div>

      {/* Collapsible AI Deepened Narrative (only shown when triggered or reopened) */}
      {(showAiPanel || isRefiningAi) && (
        <section className="bg-white rounded-[20px] border border-[#40189D]/20 shadow-[0_4px_18px_rgba(64,24,157,0.08)] p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#40189D] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              <span>Penajaman Analisis AI Pengawas</span>
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-slate-500">{aiModelLabel}</span>
              <button
                type="button"
                onClick={() => setShowAiPanel(false)}
                aria-label="Tutup panel AI"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-[#F4F5FA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          {isRefiningAi ? (
            <div className="py-4 flex items-center gap-2 text-xs text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-[#40189D]" />
              <span>Menyusun analisis penyebab &amp; solusi Rapor Pendidikan...</span>
            </div>
          ) : (
            <div className="text-xs sm:text-sm text-slate-700 whitespace-pre-line leading-relaxed max-h-72 overflow-y-auto pr-1">
              {aiNarrative}
            </div>
          )}
        </section>
      )}

      {/* VIEW 1: Banding YoY & Penyebab (Default — Crisp Single-Elevation Table) */}
      {panelView === 'yoy' && (
        <section className="bg-white rounded-[20px] shadow-[0_4px_18px_rgba(30,27,75,0.04)] overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Perbandingan Data Tahun Kemarin vs Terbaru, Penyebab &amp; Cara Mengatasi
              </h3>
              <p className="text-[11px] text-slate-500">
                Menampilkan selisih tiap indikator Rapor Pendidikan, akar penyebabnya, dan langkah pembenahan ARKAS &amp; Non-ARKAS (Rp 0).
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-[#40189D] tabular-nums">
              Rata-rata: {yoySummary.averagePreviousScore ?? '—'} &rarr; {yoySummary.averageCurrentScore}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-[#F4F5FA] border-b border-slate-200/80 text-[11px] font-bold text-slate-600">
                <tr>
                  <th className="py-2.5 px-4">Indikator Rapor</th>
                  <th className="py-2.5 px-2.5 text-center whitespace-nowrap">Th. Lalu</th>
                  <th className="py-2.5 px-2.5 text-center whitespace-nowrap">Terbaru</th>
                  <th className="py-2.5 px-2.5 text-center whitespace-nowrap">Selisih</th>
                  <th className="py-2.5 px-3.5">Apa Penyebabnya?</th>
                  <th className="py-2.5 px-4">Cara Mengatasinya (ARKAS &amp; Rp 0)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {yoySummary.diagnoses.map((d) => (
                  <tr key={d.code} className="align-top hover:bg-[#F4F5FA]/50 transition">
                    <td className="py-2.5 px-4 min-w-[170px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-extrabold text-[#40189D]">{d.code}</span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          · {d.categoryLabel}
                        </span>
                      </div>
                      <p className="font-bold text-slate-900 leading-snug mt-0.5">{d.name}</p>
                    </td>
                    <td className="py-2.5 px-2.5 text-center font-mono text-slate-500 whitespace-nowrap">
                      {d.previousScore !== null ? d.previousScore : '—'}
                    </td>
                    <td className="py-2.5 px-2.5 text-center font-mono font-extrabold text-slate-900 whitespace-nowrap">
                      {d.currentScore}
                    </td>
                    <td className="py-2.5 px-2.5 text-center font-mono font-bold whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-0.5 ${
                          d.status === 'Menurun'
                            ? 'text-rose-700'
                            : d.status === 'Meningkat'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {d.status === 'Menurun' ? (
                          <TrendingDown className="w-3 h-3" />
                        ) : d.status === 'Meningkat' ? (
                          <TrendingUp className="w-3 h-3" />
                        ) : (
                          <Minus className="w-3 h-3" />
                        )}
                        {d.diffText}
                      </span>
                    </td>
                    <td className="py-2.5 px-3.5 text-[11px] text-slate-600 leading-relaxed min-w-[230px]">
                      {d.apaPenyebabnya}
                    </td>
                    <td className="py-2.5 px-4 text-[11px] text-slate-700 leading-relaxed min-w-[250px] space-y-1">
                      <p>
                        <strong className="text-[#40189D]">ARKAS ({d.arkasCode}):</strong> {d.langkahArkas}
                      </p>
                      <p>
                        <strong className="text-teal-700">Rp 0:</strong> {d.langkahNonArkas}
                      </p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* VIEW 2: Akar Masalah & Strategi Terbaik (Compact 2-Column Split) */}
      {panelView === 'strategy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="bg-white rounded-[20px] shadow-[0_4px_18px_rgba(30,27,75,0.04)] p-4 sm:p-5 space-y-3">
            <div className="pb-2.5 border-b border-slate-100">
              <h3 className="text-sm font-extrabold text-slate-900">
                Diagnosis Akar Masalah (PBD)
              </h3>
              <p className="text-[11px] text-slate-500">
                Fokus pembenahan dari indikator Rapor Pendidikan terendah hingga hulu 8 SNP.
              </p>
            </div>
            <div className="divide-y divide-slate-100">
              {report.rootCauses.map((rc) => (
                <div key={rc.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1 tabular-nums">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900">{rc.issueIndicator}</span>
                    <span className="font-mono font-bold text-[#40189D] shrink-0">
                      {rc.currentScore} &rarr; {rc.targetScore}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    <strong>Akar:</strong> {rc.rootCauses[0]?.factor || 'Penguatan proses pembelajaran'}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white rounded-[20px] shadow-[0_4px_18px_rgba(30,27,75,0.04)] p-4 sm:p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="pb-2.5 border-b border-slate-100">
                <h3 className="text-sm font-extrabold text-slate-900">
                  {report.selectedMethodologyTitle}
                </h3>
                <p className="text-[11px] text-slate-500">{report.methodologyRationale}</p>
              </div>
              <div className="divide-y divide-slate-100">
                {report.bestChoice.topBestActions.map((act) => (
                  <div key={act.rank} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900">
                        #{act.rank}. {act.title}
                      </span>
                      <span className="text-[11px] font-mono font-semibold text-[#40189D] shrink-0">
                        {act.fundingType}
                        {act.arkasCode ? ` · ${act.arkasCode}` : ''}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600">{act.targetOutcome}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
              {onOpenRkjm && (
                <button
                  type="button"
                  onClick={onOpenRkjm}
                  className="px-3.5 py-2 rounded-xl bg-[#40189D] hover:bg-[#32127D] text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <span>Susun RKJM 4 Tahun</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onOpenRktGenerator}
                className="px-3.5 py-2 rounded-xl bg-[#EFEBFB] hover:bg-[#e5defb] text-[#40189D] text-xs font-bold transition cursor-pointer"
              >
                Buka Generator RKT
              </button>
              <button
                type="button"
                onClick={onOpenOfficialRktOutput}
                className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-[#F4F5FA] text-slate-700 text-xs font-semibold transition cursor-pointer"
              >
                Output RKT (9 Kolom)
              </button>
            </div>
          </section>
        </div>
      )}

      {/* VIEW 3: Naskah Laporan Lengkap (Clean Single Card, Compact Spacing) */}
      {panelView === 'report' && (
        <article className="bg-white rounded-[20px] shadow-[0_4px_18px_rgba(30,27,75,0.04)] p-4 sm:p-6 space-y-4">
          <header className="pb-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                Laporan Analisis Mutu Rapor Pendidikan ({school.name})
              </h3>
              <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                TA {report.academicYear} · NPSN {school.npsn}
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadTxt}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-[#F4F5FA] text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <span>Unduh Teks (.txt)</span>
            </button>
          </header>

          <div className="divide-y divide-slate-100">
            {report.sections.map((section) => (
              <section key={section.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                <h4 className="text-xs sm:text-sm font-extrabold text-slate-900">
                  {section.numberLabel} {section.title}
                </h4>
                <div className="space-y-1.5 text-xs text-slate-700 leading-relaxed text-justify">
                  {section.paragraphs.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>
                <ul className="pt-1 space-y-1 text-[11px] text-slate-600">
                  {section.keyHighlights.map((hl, idx) => (
                    <li key={idx} className="flex items-start gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </article>
      )}
    </div>
  );
};
