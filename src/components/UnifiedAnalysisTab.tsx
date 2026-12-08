import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Copy,
  Check,
  Download,
  GraduationCap,
  CheckCircle2,
  Loader2,
  BookOpen,
  FileText,
  ArrowRight,
  RotateCw,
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
  onOpenKurikulum?: () => void;
  onOpenRktGenerator: () => void;
  onOpenOfficialRktOutput: () => void;
}

export const UnifiedAnalysisTab: React.FC<UnifiedAnalysisTabProps> = ({
  school,
  standards,
  raporIndicators,
  rktItems,
  aiFocusPrompt,
  onOpenKurikulum,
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

  const [aiNarrative, setAiNarrative] = useState<string | null>(() => {
    const saved = loadPersistedUnifiedReportDigest(school.npsn);
    return saved?.aiRefinedNarrative || null;
  });
  const [aiModelLabel, setAiModelLabel] = useState<string>('Gemini 4 Flash · Sintesis Mutu Terpadu');
  const [isRefiningAi, setIsRefiningAi] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const lastAutoPromptRef = useRef<string>('');
  const latestReqRef = useRef<number>(0);

  // Sync persisted AI narrative when active school changes
  useEffect(() => {
    const saved = loadPersistedUnifiedReportDigest(school.npsn);
    setAiNarrative(saved?.aiRefinedNarrative || null);
  }, [school.npsn]);

  const showNotice = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 4000);
  };

  const handleRefineWithAi = async (customFocus?: string) => {
    const reqId = ++latestReqRef.current;
    setIsRefiningAi(true);

    const promptToSend =
      customFocus?.trim() ||
      `Susun naskah laporan analisis mutu komprehensif untuk dimasukkan langsung ke Bab I (Analisis Karakteristik Satuan Pendidikan) Kurikulum Sekolah ${school.name} (NPSN ${school.npsn}) berdasarkan capaian Rapor Pendidikan, 8 SNP, PBD-SOAR-SWOT terpadu, serta struktur Pembelajaran Mendalam (Permendikdasmen 13/2025) dan RKT ARKAS 4.3.2.`;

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
      setAiModelLabel('Analitik Mutu Terpadu (Mode Mandiri)');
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

  const handleCopyFullChapter = async () => {
    const fullText = aiNarrative
      ? `${report.fullChapterText}\n\n=== CATATAN PENAJAMAN AI PENGAWAS ===\n${aiNarrative}`
      : report.fullChapterText;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
      showNotice('Naskah lengkap Bab Analisis Mutu berhasil disalin ke clipboard.');
    } catch {
      showNotice('Gunakan tombol Unduh Laporan (.docx / .txt) untuk menyimpan naskah.');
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
    link.download = `Bab_Analisis_Mutu_Kurikulum_${cleanName}_${school.npsn}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice(`File Word Bab_Analisis_Mutu_Kurikulum_${cleanName}_${school.npsn}.docx berhasil diunduh.`);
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
    link.download = `Laporan_Analisis_Mutu_Kurikulum_${cleanName}_${school.npsn}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showNotice(`File teks Laporan_Analisis_Mutu_Kurikulum_${cleanName}_${school.npsn}.txt berhasil diunduh.`);
  };

  const handleApplyToKurikulum = () => {
    savePersistedUnifiedReportDigest(school.npsn, {
      characteristicsSummary: report.characteristicsDigestForKsp,
      aiRefinedNarrative: aiNarrative || undefined,
    });
    showNotice(
      `Laporan Analisis Mutu diterapkan ke Bab Karakteristik Kurikulum Sekolah (${school.name}).`
    );
    if (onOpenKurikulum) {
      onOpenKurikulum();
    }
  };

  return (
    <div className="space-y-5">
      {/* Executive Header — Single Comprehensive Best-Fit AI Analysis */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-white/80 shadow-xl shadow-indigo-950/15 overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-emerald-400" />
        <div className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs text-indigo-700 font-semibold">
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-600" />
              <span>Pilihan Terbaik AI · Analisis Mutu Terpadu</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              {report.selectedMethodologyTitle}
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
              {report.methodologyRationale}
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              {school.name} · NPSN {school.npsn} · {report.confidenceLabel} · Rata-rata 8 SNP{' '}
              <strong className="text-indigo-700">{report.overallSnpAverage.toFixed(1)}/100</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleApplyToKurikulum}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition whitespace-nowrap"
            >
              <GraduationCap className="w-4 h-4 text-emerald-100" />
              <span>Masukkan ke Bab Kurikulum (KSP)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadDocx}
              className="px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-900 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-indigo-600" />
              <span>Unduh Laporan (.docx Word)</span>
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleRefineWithAi()}
              disabled={isRefiningAi}
              className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-semibold flex items-center gap-1.5 transition disabled:opacity-60 whitespace-nowrap"
            >
              {isRefiningAi ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RotateCw className="w-3.5 h-3.5" />
              )}
              <span>
                {isRefiningAi
                  ? 'Menyempurnakan Narasi AI...'
                  : aiNarrative
                    ? 'Perbarui Narasi AI (Gemini 4 Flash)'
                    : 'Perdalam Narasi Laporan dengan AI'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleCopyFullChapter}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium flex items-center gap-1.5 transition whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
              <span>{copied ? 'Tersalin' : 'Salin Naskah Lengkap'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadTxt}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 font-medium flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-slate-400" />
              <span>Unduh (.txt)</span>
            </button>
          </div>

          <span className="text-slate-400 text-[11px]">
            8 SNP + Rapor Pendidikan + Akar Masalah + SOAR &amp; SWOT
          </span>
        </div>

        {statusNotice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}
        </div>
      </div>

      {/* Main Formal Report Card Ready for School Curriculum Chapter */}
      <article className="bg-white/95 backdrop-blur-md rounded-2xl border border-white/80 shadow-xl shadow-indigo-950/15 p-5 sm:p-7 space-y-6">
        <header className="pb-4 border-b border-slate-100 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-700 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
              Naskah Siap Masuk Bab I Kurikulum Sekolah (KSP)
            </span>
            <span className="font-mono tabular-nums">TA {report.academicYear}</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900">
            {report.chapterTitle}
          </h3>
        </header>

        <div className="divide-y divide-slate-100 space-y-6">
          {report.sections.map((section) => (
            <section
              key={section.id}
              className="pt-5 first:pt-0 space-y-3"
            >
              <h4 className="text-sm sm:text-base font-bold text-slate-900">
                {section.numberLabel} {section.title}
              </h4>

              <div className="space-y-2.5 text-xs sm:text-sm text-slate-700 leading-relaxed text-justify">
                {section.paragraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/70">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Poin Kunci untuk Bab Kurikulum
                </p>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {section.keyHighlights.map((hl, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{hl}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ))}
        </div>

        {/* Optional AI Deepened Narrative Block */}
        {aiNarrative && (
          <section className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 sm:p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-bold text-indigo-950 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <span>Catatan Penajaman Narasi AI Pengawas</span>
              </h4>
              <span className="text-[11px] font-mono text-indigo-700">{aiModelLabel}</span>
            </div>
            <div className="text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed">
              {aiNarrative}
            </div>
          </section>
        )}

        {/* Next Workflow Links */}
        <footer className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleApplyToKurikulum}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-indigo-600/20 transition whitespace-nowrap"
          >
            <span>Lanjut ke 4. Kurikulum Sekolah (KSP)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenRktGenerator}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition whitespace-nowrap"
            >
              Buka Generator RKT
            </button>
            <button
              type="button"
              onClick={onOpenOfficialRktOutput}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition whitespace-nowrap"
            >
              Output RKT (9 Kolom)
            </button>
          </div>
        </footer>
      </article>
    </div>
  );
};
