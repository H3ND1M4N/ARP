import React, { useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  BrainCircuit,
  Send,
  Copy,
  Check,
  RotateCw,
  FileDown,
  Layers,
  CheckCircle2,
  AlertCircle,
  Lightbulb,
} from 'lucide-react';
import { SchoolProfile, SnpStandardData, RaporIndicator } from '../data/simantapData';
import { buildDeterministicRootCauseAnalysis } from '../utils/aiRootCauseFallback';

interface AiThinkingAssistantTabProps {
  school: SchoolProfile;
  standards: SnpStandardData[];
  raporIndicators: RaporIndicator[];
  initialQuery?: string;
}

export const AiThinkingAssistantTab: React.FC<AiThinkingAssistantTabProps> = ({
  school,
  standards,
  raporIndicators,
  initialQuery = '',
}) => {
  const [query, setQuery] = useState(
    initialQuery ||
      `Analisis akar masalah capaian numerasi & sarpras ${school.name}, lalu berikan inspirasi bentuk kegiatan (seperti budaya sekolah aman dan nyaman, belajar kontekstual, dan Kombel) untuk RKT ARKAS 4.3.2 & Non-ARKAS`
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);
  const [modelUsed, setModelUsed] = useState<string>('Gemini 4 Flash (Analisis Terpadu)');
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastAutoQueryRef = useRef<string>('');
  const latestRequestIdRef = useRef<number>(0);

  // Preset query prompts
  const presets = [
    {
      label: 'Inspirasi Budaya Sekolah Aman & Nyaman',
      prompt:
        `Berikan inspirasi bentuk kegiatan nyata dengan pendekatan Kurikulum Merdeka Deep Learning (seperti budaya sekolah aman dan nyaman, program anti-perundungan, pojok baca ramah anak, dan Sahabat Inklusi) untuk ${school.name} yang dapat masuk RKT Non-ARKAS Rp 0 maupun ARKAS 4.3.2.`,
    },
    {
      label: 'Inspirasi Kegiatan Numerasi Kontekstual',
      prompt:
        `Susun diagnosis akar masalah Numerasi & Sarpras ${school.name}, serta berikan contoh bentuk kegiatan pembelajaran kontekstual & Kombel Guru tanpa membebani biaya BOS (Non-ARKAS Rp 0) dan opsi ARKAS 4.3.2.`,
    },
    {
      label: 'Program RKT 1 Tahun & 8 SNP',
      prompt:
        `Buatkan rangkuman strategi pemenuhan 8 SNP untuk ${school.name} lengkap dengan inspirasi kegiatan harian siswa/guru dan pemetaan kode rekening ARKAS 4.3.2.`,
    },
  ];

  const handleGenerate = async (queryText?: string) => {
    const textToSend = (queryText ?? query).trim();
    if (!textToSend) return;

    const requestId = ++latestRequestIdRef.current;
    setIsGenerating(true);
    setErrorMsg(null);

    const payload = {
      schoolName: school?.name || 'SD NEGERI GUNUNGSARI 04 BATU',
      npsn: school?.npsn || '20536900',
      snpScores: (standards || []).map((s) => ({
        code: s.code,
        name: s.name,
        score: Number(s.score ?? 0),
        scale7: Number(s.scale7 ?? 0),
        category: s.category,
      })),
      raporPendidikan: (raporIndicators || []).map((r) => ({
        code: r.code,
        name: r.name,
        score: Number(r.score ?? 0),
        label: r.label,
      })),
      userQuery: textToSend,
    };

    const applyLocalFallbackAnalysis = () => {
      if (latestRequestIdRef.current !== requestId) return;
      const localAnalysis = buildDeterministicRootCauseAnalysis(payload);
      setAnalysisResult(localAnalysis);
      setModelUsed('Analitik Mutu Terpadu (Mode Mandiri Offline/Lokal)');
      setErrorMsg(null);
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
        applyLocalFallbackAnalysis();
        return;
      }

      const data = await response.json();
      if (latestRequestIdRef.current !== requestId) return;

      if (data && data.success && data.analysis) {
        setAnalysisResult(data.analysis);
        setModelUsed(data.modelUsed || 'Gemini 4 Flash (Analisis Terpadu)');
        setErrorMsg(null);
      } else {
        applyLocalFallbackAnalysis();
      }
    } catch {
      applyLocalFallbackAnalysis();
    } finally {
      window.clearTimeout(timeoutId);
      if (latestRequestIdRef.current === requestId) {
        setIsGenerating(false);
      }
    }
  };

  useEffect(() => {
    const trimmed = initialQuery.trim();
    if (trimmed && trimmed !== lastAutoQueryRef.current) {
      lastAutoQueryRef.current = trimmed;
      setQuery(trimmed);
      void handleGenerate(trimmed);
    }
  }, [initialQuery]);

  const handleCopy = () => {
    if (analysisResult) {
      navigator.clipboard.writeText(analysisResult);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* High Thinking Mode Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 text-white p-6 rounded-2xl border border-slate-800 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-white shrink-0 shadow-lg shadow-orange-950/50">
              <BrainCircuit className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-400 text-slate-950 uppercase font-mono">
                  High Thinking Mode
                </span>
                <span className="text-xs text-amber-300 font-mono">Model: Gemini 4 Flash</span>
              </div>
              <h3 className="text-xl font-bold mt-1 text-white">
                Konsultasi & Analisis Mutu Cerdas Personal by Hendy Firmansyah
              </h3>
              <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                Asisten AI menggunakan penalaran terpadu untuk mengurai interkoneksi kompleks antara 8 Standar Nasional Pendidikan, indikator Rapor Pendidikan, dan regulasi anggaran ARKAS.
              </p>
            </div>
          </div>

          <div className="bg-slate-900/80 px-4 py-2.5 rounded-xl border border-slate-700 text-xs shrink-0 text-slate-300">
            <span className="text-slate-400 block text-[10px] uppercase font-bold">Basis Data Terpadu:</span>
            <span className="font-semibold text-amber-400">
              8 SNP • Rapor Pendidikan • Juknis ARKAS 4.3.2
            </span>
          </div>
        </div>
      </div>

      {/* Preset Quick Prompts */}
      <div>
        <p className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
          Pilihan Topik Analisis Cepat:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {presets.map((p, idx) => (
            <button
              key={idx}
              onClick={() => {
                setQuery(p.prompt);
                handleGenerate(p.prompt);
              }}
              className="p-3 bg-white hover:bg-amber-50/60 border border-slate-200 hover:border-amber-300 rounded-xl text-left text-xs transition shadow-2xs group"
            >
              <div className="flex items-center gap-1.5 text-amber-600 font-bold mb-1">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500 group-hover:scale-110 transition" />
                <span>{p.label}</span>
              </div>
              <p className="text-[11px] text-slate-600 line-clamp-2">{p.prompt}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Input Form Card */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <label className="block text-xs font-bold text-slate-800 mb-2">
          Instruksi Khusus untuk Asisten AI (Thinking Level: High):
        </label>
        <div className="relative">
          <textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            rows={3}
            placeholder="Tuliskan fokus analisis yang Anda butuhkan (misal: strategi penguatan sarana TIK, penyusunan RKT 2027)..."
            className="w-full p-3.5 text-sm bg-slate-50 border border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 pr-28 resize-none"
          />
          <button
            onClick={() => handleGenerate()}
            disabled={isGenerating || !query.trim()}
            className="absolute right-2.5 bottom-3 px-4 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-bold text-xs rounded-lg shadow-md shadow-amber-600/20 transition disabled:opacity-50 flex items-center gap-1.5"
          >
            {isGenerating ? (
              <>
                <RotateCw className="w-3.5 h-3.5 animate-spin" />
                <span>Menganalisis...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Jalankan AI</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Error state */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Thinking Indicator Animation */}
      {isGenerating && (
        <div className="bg-slate-900 text-white p-6 rounded-2xl border border-slate-800 animate-pulse space-y-3">
          <div className="flex items-center gap-2.5 text-amber-400">
            <BrainCircuit className="w-5 h-5 animate-spin" />
            <span className="font-bold text-sm">Gemini 4 Flash sedang melakukan penalaran mendalam...</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-400 pl-7">
            <p>1. Menautkan 8 Standar Nasional Pendidikan (SNP) dengan rapor numerasi {school.name}...</p>
            <p>2. Mengidentifikasi rantai kausalitas antara Standar Sarpras (62.4) dan Standar Proses (68.1)...</p>
            <p>3. Merumuskan kode rekening ARKAS 4.3.2 Kemendikdasmen dan opsi Kombel non-biaya...</p>
          </div>
        </div>
      )}

      {/* Generated Analysis Result Card */}
      {analysisResult && !isGenerating && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden animate-fadeIn">
          {/* Output Card Header */}
          <div className="bg-slate-900 text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              <div>
                <h4 className="font-bold text-sm text-white">
                  Laporan Telaah Mutu & Rekomendasi RKT
                </h4>
                <p className="text-[11px] text-slate-400">
                  Dihasilkan melalui model: <strong className="text-amber-400">{modelUsed}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition border border-slate-700"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Tersalin' : 'Salin Laporan'}</span>
              </button>
            </div>
          </div>

          {/* Formatted Markdown Content Body */}
          <div className="p-6 text-sm text-slate-800 leading-relaxed font-sans prose prose-slate max-w-none space-y-4">
            <div className="whitespace-pre-line bg-slate-50/70 p-5 rounded-xl border border-slate-200 text-slate-800 text-xs sm:text-sm font-sans leading-relaxed">
              {analysisResult}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
