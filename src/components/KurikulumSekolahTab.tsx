import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Copy,
  Download,
  GraduationCap,
  Layers,
  PlusCircle,
  RotateCcw,
  CalendarClock,
  ArrowRight,
  Sparkles,
  UploadCloud,
  FileText,
  Scale,
  AlertTriangle,
  Wand2,
  Loader2,
  FileCheck2,
} from 'lucide-react';
import { RaporIndicator, SchoolProfile, SnpStandardData } from '../data/simantapData';
import {
  buildKurikulumFromRapor,
  CurriculumPillarType,
  CurriculumStructureItem,
  curriculumStructureToRktItem,
  formatKspDocumentText,
  loadPersistedKspEdits,
  savePersistedKspEdits,
} from '../utils/kurikulumPbd';
import {
  analyzeOldCurriculumText,
  buildUpdatedKurikulumFromUpload,
  createUpdatedKspDocxBuffer,
  loadPersistedKspUploadBundle,
  ParsedOldCurriculum,
  parseUploadedCurriculumBuffer,
  PERMENDIKDASMEN_2026_REFERENCES,
  savePersistedKspUploadBundle,
  UpdatedKurikulumResult,
} from '../utils/kurikulumUpdater';
import { RktActionItem } from '../utils/petaMutuMath';
import { loadPersistedUnifiedReportDigest } from '../utils/unifiedQualityReport';

interface KurikulumSekolahTabProps {
  school: SchoolProfile;
  standards: SnpStandardData[];
  raporIndicators: RaporIndicator[];
  rktItems: RktActionItem[];
  onAddKurikulumItemToRkt: (item: RktActionItem) => void;
  onOpenRktTab: () => void;
  onLaunchAiThinking: (promptText: string) => void;
}

type KurikulumSubView = 'draft' | 'upload-edit';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export const KurikulumSekolahTab: React.FC<KurikulumSekolahTabProps> = ({
  school,
  standards,
  raporIndicators,
  rktItems,
  onAddKurikulumItemToRkt,
  onOpenRktTab,
  onLaunchAiThinking,
}) => {
  const blueprint = useMemo(
    () => buildKurikulumFromRapor(school, standards, raporIndicators, '2026/2027'),
    [school, standards, raporIndicators]
  );

  const defaultMissionsJoined = useMemo(
    () => blueprint.defaultMissions.map((m, idx) => `${idx + 1}. ${m}`).join('\n'),
    [blueprint.defaultMissions]
  );
  const defaultGoalsJoined = useMemo(
    () => blueprint.defaultGoals.map((g, idx) => `${idx + 1}. ${g}`).join('\n'),
    [blueprint.defaultGoals]
  );

  const [subView, setSubView] = useState<KurikulumSubView>('upload-edit');
  const [vision, setVision] = useState<string>(blueprint.defaultVision);
  const [missionsText, setMissionsText] = useState<string>(defaultMissionsJoined);
  const [goalsText, setGoalsText] = useState<string>(defaultGoalsJoined);
  const [syncedIds, setSyncedIds] = useState<string[]>([]);
  const [pillarFilter, setPillarFilter] = useState<'Semua' | CurriculumPillarType>('Semua');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Upload & Update 2026 States
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [parsedOldKsp, setParsedOldKsp] = useState<ParsedOldCurriculum | null>(null);
  const [updatedKspResult, setUpdatedKspResult] = useState<UpdatedKurikulumResult | null>(null);
  const [manualOldText, setManualOldText] = useState<string>('');
  const [showManualInput, setShowManualInput] = useState<boolean>(false);
  const [isUpdatingKsp, setIsUpdatingKsp] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [appliedReportDigest, setAppliedReportDigest] = useState<{
    characteristicsSummary: string;
    aiRefinedNarrative?: string;
    updatedAt: string;
  } | null>(() => loadPersistedUnifiedReportDigest(school.npsn));

  // Load persisted per-NPSN KSP edits, applied quality report, & uploaded old curriculum refinement whenever school changes
  useEffect(() => {
    const saved = loadPersistedKspEdits(school.npsn);
    if (saved) {
      setVision(saved.vision || blueprint.defaultVision);
      setMissionsText(saved.missionsText || defaultMissionsJoined);
      setGoalsText(saved.goalsText || defaultGoalsJoined);
      setSyncedIds(saved.syncedActionIds || []);
    } else {
      setVision(blueprint.defaultVision);
      setMissionsText(defaultMissionsJoined);
      setGoalsText(defaultGoalsJoined);
      setSyncedIds([]);
    }

    const savedBundle = loadPersistedKspUploadBundle(school.npsn);
    if (savedBundle) {
      setParsedOldKsp(savedBundle.parsedOld);
      setUpdatedKspResult(savedBundle.updatedResult);
    } else {
      setParsedOldKsp(null);
      setUpdatedKspResult(null);
    }

    const digest = loadPersistedUnifiedReportDigest(school.npsn);
    setAppliedReportDigest(digest);
    if (digest) {
      setSubView('draft');
    }
  }, [
    school.npsn,
    blueprint.defaultVision,
    defaultMissionsJoined,
    defaultGoalsJoined,
  ]);

  // Persist KSP edits automatically
  useEffect(() => {
    savePersistedKspEdits({
      npsn: school.npsn,
      vision,
      missionsText,
      goalsText,
      syncedActionIds: syncedIds,
    });
  }, [school.npsn, vision, missionsText, goalsText, syncedIds]);

  const activeStructures = useMemo(() => {
    return updatedKspResult?.deepLearningStructures || blueprint.learningStructures;
  }, [updatedKspResult, blueprint.learningStructures]);

  const filteredStructures = useMemo(() => {
    if (pillarFilter === 'Semua') return activeStructures;
    return activeStructures.filter((st) => st.pillar === pillarFilter);
  }, [activeStructures, pillarFilter]);

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 4000);
  };

  const runServerOrLocalRefinement = async (
    parsed: ParsedOldCurriculum,
    pdfBase64?: string
  ) => {
    setIsUpdatingKsp(true);
    setUploadError(null);

    const localBaseline = buildUpdatedKurikulumFromUpload(
      parsed,
      school,
      standards,
      raporIndicators
    );

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 16000);

    try {
      const resp = await fetch('/api/ai/kurikulum-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          school,
          standards,
          raporIndicators,
          filename: parsed.filename,
          fileType: parsed.fileType,
          extractedText: parsed.fullText,
          pdfBase64,
        }),
        signal: controller.signal,
      });

      const contentType = resp.headers.get('content-type') || '';
      let finalResult: UpdatedKurikulumResult = localBaseline;

      if (resp.ok && contentType.toLowerCase().includes('application/json')) {
        const data = await resp.json();
        if (data?.success && data?.result) {
          finalResult = data.result;
        }
      }

      setParsedOldKsp(parsed);
      setUpdatedKspResult(finalResult);
      savePersistedKspUploadBundle({
        npsn: school.npsn,
        parsedOld: parsed,
        updatedResult: finalResult,
      });
      showToast(
        `Dokumen "${parsed.filename}" selesai diaudit dan disempurnakan sesuai Rapor Pendidikan & Permendikdasmen 13/2025.`
      );
    } catch {
      setParsedOldKsp(parsed);
      setUpdatedKspResult(localBaseline);
      savePersistedKspUploadBundle({
        npsn: school.npsn,
        parsedOld: parsed,
        updatedResult: localBaseline,
      });
      showToast(
        `Dokumen "${parsed.filename}" selesai disempurnakan dengan acuan Puskurjar 2026 & Rapor Pendidikan.`
      );
    } finally {
      window.clearTimeout(timeoutId);
      setIsUpdatingKsp(false);
    }
  };

  const handleUploadOldCurriculumFile = async (file: File) => {
    setUploadError(null);
    const lower = file.name.toLowerCase();
    const allowedExt = ['.docx', '.pdf', '.txt', '.md', '.html', '.htm'];
    if (!allowedExt.some((ext) => lower.endsWith(ext))) {
      setUploadError('Format berkas belum didukung. Unggah dokumen .docx (Word), .pdf, atau .txt/.md.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parseUploadedCurriculumBuffer(buffer, file.name);
      const pdfBase64 =
        lower.endsWith('.pdf') && buffer.byteLength <= 7_000_000
          ? arrayBufferToBase64(buffer)
          : undefined;
      await runServerOrLocalRefinement(parsed, pdfBase64);
    } catch (err: any) {
      setUploadError(
        err?.message ||
          'Berkas kurikulum gagal dibaca. Pastikan berkas .docx tidak terenkripsi password atau gunakan opsi tempel teks.'
      );
    }
  };

  const handleLoadSampleOldCurriculum = async () => {
    const sampleText = [
      `KURIKULUM OPERASIONAL SATUAN PENDIDIKAN (KOSP) TAHUN AJARAN 2023/2024`,
      `${school.name} · NPSN ${school.npsn}`,
      `Dasar Hukum: Permendikbudristek No. 12 Tahun 2024 & P5 Profil Pelajar Pancasila`,
      `Visi:`,
      `Terwujudnya peserta didik yang beriman, cerdas, terampil, dan peduli lingkungan.`,
      `Misi:`,
      `1. Melaksanakan pembelajaran intrakurikuler sesuai capaian pembelajaran.`,
      `2. Melaksanakan Projek Penguatan Profil Pelajar Pancasila (P5) tema Gaya Hidup Berkelanjutan dan Kewirausahaan.`,
      `3. Mengembangkan ekstrakurikuler pramuka dan olahraga.`,
      `Tujuan:`,
      `1. Tercapainya ketuntasan belajar siswa di semua kelas.`,
      `2. Terlaksananya P5 minimal dua kali setahun.`,
    ].join('\n');

    setManualOldText(sampleText);
    const parsed = analyzeOldCurriculumText(
      sampleText,
      `KOSP_Lama_${school.npsn}_2023.docx`,
      'docx'
    );
    await runServerOrLocalRefinement(parsed);
  };

  const handleProcessManualText = async () => {
    if (manualOldText.trim().length < 20) {
      setUploadError('Tempelkan isi dokumen kurikulum lama minimal 20 karakter untuk diaudit.');
      return;
    }
    const parsed = analyzeOldCurriculumText(
      manualOldText,
      `Kurikulum_Lama_${school.npsn}.txt`,
      'manual'
    );
    await runServerOrLocalRefinement(parsed);
  };

  const handleApplyRefinementToActiveKsp = () => {
    if (!updatedKspResult) return;
    setVision(updatedKspResult.refinedVision);
    setMissionsText(
      updatedKspResult.refinedMissions.map((m, i) => `${i + 1}. ${m}`).join('\n')
    );
    setGoalsText(
      updatedKspResult.refinedGoals.map((g, i) => `${i + 1}. ${g}`).join('\n')
    );
    setSubView('draft');
    showToast(
      'Hasil penyempurnaan Visi, Misi, Tujuan & Struktur Pembelajaran Mendalam 2026 telah diterapkan ke Draf KSP aktif.'
    );
  };

  const handleDownloadUpdatedDocx = async () => {
    const resultToExport =
      updatedKspResult ||
      buildUpdatedKurikulumFromUpload(
        analyzeOldCurriculumText(vision + '\n' + missionsText, 'KSP_Aktif.txt', 'txt'),
        school,
        standards,
        raporIndicators
      );

    const effectiveVision = updatedKspResult ? updatedKspResult.refinedVision : vision;
    const effectiveMissions = updatedKspResult
      ? updatedKspResult.refinedMissions.map((m, i) => `${i + 1}. ${m}`).join('\n')
      : missionsText;
    const effectiveGoals = updatedKspResult
      ? updatedKspResult.refinedGoals.map((g, i) => `${i + 1}. ${g}`).join('\n')
      : goalsText;

    const bytes = await createUpdatedKspDocxBuffer(
      school,
      effectiveVision,
      effectiveMissions,
      effectiveGoals,
      resultToExport,
      '2026/2027'
    );

    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const cleanName = school.name.replace(/[^a-zA-Z0-9]+/g, '_');
    link.download = `KSP_Update_2026_${cleanName}_${school.npsn}.docx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`File Word KSP_Update_2026_${cleanName}_${school.npsn}.docx berhasil diunduh.`);
  };

  const handleCopyKsp = async () => {
    const docText = formatKspDocumentText(blueprint, school, vision, missionsText, goalsText);
    try {
      await navigator.clipboard.writeText(docText);
      showToast('Draf Kurikulum Satuan Pendidikan (KSP) berhasil disalin ke clipboard.');
    } catch {
      showToast('Gagal menyalin otomatis. Gunakan tombol Unduh Draf KSP (.docx / .txt).');
    }
  };

  const handleDownloadKspTxt = () => {
    const docText = formatKspDocumentText(blueprint, school, vision, missionsText, goalsText);
    const blob = new Blob([docText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const cleanName = school.name.replace(/[^a-zA-Z0-9]+/g, '_');
    link.download = `KSP_${cleanName}_${school.npsn}_2026_2027.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`File KSP_${cleanName}_${school.npsn}_2026_2027.txt berhasil diunduh.`);
  };

  const handleResetToRaporDraft = () => {
    setVision(blueprint.defaultVision);
    setMissionsText(defaultMissionsJoined);
    setGoalsText(defaultGoalsJoined);
    showToast('Visi, Misi & Tujuan dikembalikan ke draf otomatis berbasis Rapor Pendidikan aktif.');
  };

  const handleSyncToRkt = (struct: CurriculumStructureItem) => {
    const newRktItem = curriculumStructureToRktItem(struct, raporIndicators);
    const alreadyInRkt = rktItems.some(
      (item) => item.programName === newRktItem.programName || syncedIds.includes(struct.id)
    );
    if (!alreadyInRkt) {
      onAddKurikulumItemToRkt(newRktItem);
    }
    if (!syncedIds.includes(struct.id)) {
      setSyncedIds((prev) => [...prev, struct.id]);
    }
    showToast(`"${struct.title}" disinkronkan ke daftar RKT (${struct.fundingType}).`);
  };

  const handleSyncAllToRkt = () => {
    let addedCount = 0;
    const nextSynced = [...syncedIds];
    for (const struct of activeStructures) {
      const candidate = curriculumStructureToRktItem(struct, raporIndicators);
      const exists =
        rktItems.some((item) => item.programName === candidate.programName) ||
        nextSynced.includes(struct.id);
      if (!exists) {
        onAddKurikulumItemToRkt(candidate);
        addedCount += 1;
      }
      if (!nextSynced.includes(struct.id)) {
        nextSynced.push(struct.id);
      }
    }
    setSyncedIds(nextSynced);
    showToast(
      addedCount > 0
        ? `${addedCount} program struktur kurikulum ditambahkan ke RKT.`
        : 'Seluruh program pengorganisasian kurikulum sudah tersinkron di RKT.'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Card & Mode Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-indigo-700">
                Kurikulum Satuan Pendidikan (KSP)
              </span>
              <span aria-hidden="true">·</span>
              <span>Pedoman Permendikdasmen No. 13 Tahun 2025 &amp; Puskurjar 2026</span>
              <span aria-hidden="true">·</span>
              <span>TA {blueprint.academicYear}</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              Pemutakhiran &amp; Penyusunan Kurikulum Sekolah — {school.name}
            </h2>
            <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">
              Unggah dokumen kurikulum sekolah lama (KOSP/K13) untuk diaudit, disunting, dan dimutakhirkan otomatis dengan capaian Rapor Pendidikan aktif serta struktur Kurikulum Pembelajaran Mendalam (Deep Learning) sesuai pedoman Pusat Kurikulum Kemendikdasmen 2026.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadUpdatedDocx}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Unduh KSP (.docx Word)</span>
            </button>

            <button
              type="button"
              onClick={handleCopyKsp}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5 text-slate-500" />
              <span>Salin Draf</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onLaunchAiThinking(
                  `Sebagai Pengawas Sekolah Pembina mengacu Permendikdasmen No. 13 Tahun 2025 dan Pusat Kurikulum Update 2026, telaah keselarasan Kurikulum Sekolah (KSP) ${school.name} (NPSN ${school.npsn}) dengan Pembelajaran Mendalam (Deep Learning), 8 Dimensi Profil Lulusan, dan Rapor Pendidikan.`
                )
              }
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Telaah AI Pengawas</span>
            </button>
          </div>
        </div>

        {/* Sub-menu switcher */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Mode Pengelolaan Kurikulum Sekolah"
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'upload-edit'}
              onClick={() => setSubView('upload-edit')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                subView === 'upload-edit'
                  ? 'bg-indigo-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Upload &amp; Sempurnakan Kurikulum Lama (Update 2026)</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={subView === 'draft'}
              onClick={() => setSubView('draft')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap ${
                subView === 'draft'
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Editor Draf KSP Sekolah &amp; Supervisi</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadKspTxt}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline whitespace-nowrap"
          >
            Unduh versi teks (.txt) &rarr;
          </button>
        </div>

        {statusNotice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}
      </div>

      {/* SUB-VIEW 1: UPLOAD & SEMPURNAKAN KURIKULUM LAMA */}
      {subView === 'upload-edit' && (
        <div className="space-y-6">
          {/* Pedoman Permendikdasmen & Puskurjar 2026 */}
          <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Scale className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    Acuan Resmi Pusat Kurikulum Kemendikdasmen Update 2026
                  </p>
                  <h3 className="text-base font-bold text-white mt-0.5">
                    Standar Audit &amp; Penyuntingan Kurikulum Lama ke Struktur Pembelajaran Mendalam
                  </h3>
                </div>
              </div>
              <span className="text-xs font-mono text-emerald-300 shrink-0">
                Permendikdasmen No. 13/2025 · Kepmendikdasmen 126 &amp; 127/P/2025
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700 space-y-1">
                <span className="font-bold text-amber-300 block">
                  1. Permendikdasmen No. 13 Tahun 2025
                </span>
                <p className="text-slate-300 leading-relaxed">
                  Pembaruan Kurikulum Merdeka (perubahan Permendikbudristek 12/2024) menuju Kurikulum Satuan Pendidikan (KSP) dan penguatan 8 Dimensi Profil Lulusan.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700 space-y-1">
                <span className="font-bold text-sky-300 block">
                  2. Pembelajaran Mendalam (Kepmen 126/P/2025)
                </span>
                <p className="text-slate-300 leading-relaxed">
                  Prinsip Berkesadaran, Bermakna, Menggembirakan melalui 4 Olahan Holistik (Olah Pikir, Hati, Rasa, Raga) serta Kokurikuler berbasis pengalaman nyata.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700 space-y-1">
                <span className="font-bold text-emerald-300 block">
                  3. Koding/AI &amp; Rapor (Kepmen 127/P/2025)
                </span>
                <p className="text-slate-300 leading-relaxed">
                  Opsi mata pelajaran pilihan Koding &amp; Kecerdasan Artifisial bertahap serta penyelarasan langsung dengan indikator terendah Rapor Pendidikan &amp; RKT.
                </p>
              </div>
            </div>
          </div>

          {/* Upload Zone Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Unggah Dokumen Kurikulum Sekolah Lama (.docx / .pdf / .txt)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pilih file KOSP/KTSP/K13 lama sekolah Anda. Sistem &amp; AI Pengawas akan mengaudit, mengedit, dan memutakhirkannya sesuai Rapor Pendidikan {school.name}.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleLoadSampleOldCurriculum}
                  disabled={isUpdatingKsp}
                  className="px-3 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold transition whitespace-nowrap disabled:opacity-60"
                >
                  Muat Contoh KOSP Lama (Era P5)
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualInput((prev) => !prev)}
                  className="px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition whitespace-nowrap"
                >
                  {showManualInput ? 'Tutup Input Teks' : 'Tempel Teks Manual'}
                </button>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.pdf,.txt,.md,.html,.htm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleUploadOldCurriculumFile(file);
                }
                e.target.value = '';
              }}
            />

            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) {
                  void handleUploadOldCurriculumFile(file);
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className="border-2 border-dashed border-slate-300 hover:border-indigo-500 bg-slate-50/70 hover:bg-indigo-50/30 rounded-2xl p-6 text-center cursor-pointer transition space-y-2"
            >
              <div className="w-11 h-11 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto">
                {isUpdatingKsp ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <UploadCloud className="w-5 h-5" />
                )}
              </div>
              <p className="text-sm font-bold text-slate-900">
                {isUpdatingKsp
                  ? 'Sedang menganalisis & menyempurnakan kurikulum ke Update 2026...'
                  : 'Klik untuk memilih file KOSP/Kurikulum Lama (.docx, .pdf, .txt)'}
              </p>
              <p className="text-xs text-slate-500">
                Atau seret dan lepas berkas ke area ini. Teks hasil baca akan dipadukan dengan Rapor Pendidikan {school.name}.
              </p>
            </div>

            {showManualInput && (
              <div className="space-y-2 pt-2">
                <label
                  htmlFor="manual-old-ksp-textarea"
                  className="block text-xs font-bold text-slate-800"
                >
                  Tempel Isi Kurikulum Sekolah Lama (Visi, Misi, Tujuan, atau Struktur Program):
                </label>
                <textarea
                  id="manual-old-ksp-textarea"
                  rows={5}
                  value={manualOldText}
                  onChange={(e) => setManualOldText(e.target.value)}
                  placeholder="Tempel cuplikan dokumen KOSP/K13 lama di sini..."
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs text-slate-800 bg-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleProcessManualText}
                    disabled={isUpdatingKsp}
                    className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-600 text-white text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-60"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Audit &amp; Sempurnakan Teks Kurikulum</span>
                  </button>
                </div>
              </div>
            )}

            {uploadError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>

          {/* Parsed & Refined Result Section */}
          {parsedOldKsp && updatedKspResult && (
            <div className="space-y-6">
              {/* Banner Action to Apply or Download */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-800 font-semibold">
                    <FileCheck2 className="w-4 h-4 text-emerald-600" />
                    <span>Dokumen Terbaca: {parsedOldKsp.filename}</span>
                    <span aria-hidden="true">·</span>
                    <span>Terdeteksi: {parsedOldKsp.detectedEra}</span>
                    <span aria-hidden="true">·</span>
                    <span>Mesin: {updatedKspResult.modelUsed}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    Hasil Audit &amp; Penyempurnaan Kurikulum Siap Diterapkan
                  </h3>
                  <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {updatedKspResult.editorialNarrative}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleApplyRefinementToActiveKsp}
                    className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Terapkan ke Editor Draf KSP</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadUpdatedDocx}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 transition whitespace-nowrap"
                  >
                    <Download className="w-4 h-4 text-amber-400" />
                    <span>Unduh Hasil Edit (.docx)</span>
                  </button>
                </div>
              </div>

              {/* 1. Audit Checklist */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
                <h4 className="text-sm font-bold text-slate-900">
                  1. Hasil Audit Kesenjangan Kurikulum Lama vs Regulasi 2026 &amp; Rapor Pendidikan
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                        <th className="py-2.5 px-3 font-semibold">Aspek KSP</th>
                        <th className="py-2.5 px-3 font-semibold">Temuan Dokumen Lama</th>
                        <th className="py-2.5 px-3 font-semibold">Pedoman Puskurjar 2026</th>
                        <th className="py-2.5 px-3 font-semibold">Penyempurnaan Otomatis</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {updatedKspResult.auditItems.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3 font-bold text-slate-900 align-top">
                            {item.aspect}
                            <span
                              className={`block mt-1 w-fit px-2 py-0.5 rounded text-[10px] font-bold ${
                                item.status === 'Wajib Diperbarui'
                                  ? 'bg-amber-100 text-amber-900'
                                  : item.status === 'Perlu Pemutakhiran'
                                    ? 'bg-sky-100 text-sky-900'
                                    : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-slate-600 align-top">
                            {item.beforeCondition}
                          </td>
                          <td className="py-3 px-3 text-indigo-800 font-medium align-top">
                            {item.regulatoryReference}
                          </td>
                          <td className="py-3 px-3 text-emerald-800 align-top">
                            {item.afterRecommendation}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 2. Before vs After Comparison */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
                <h4 className="text-sm font-bold text-slate-900">
                  2. Perubahan &amp; Penyuntingan Kurikulum (Sebelum vs Sesudah Update 2026)
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {updatedKspResult.beforeAfterSummary.map((row, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-200 p-4 space-y-2.5 bg-slate-50/50"
                    >
                      <h5 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                        {row.aspek}
                      </h5>
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-600">
                        <strong className="text-slate-700 block mb-0.5">Kurikulum Lama:</strong>
                        {row.kurikulumLama}
                      </div>
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                        <strong className="text-emerald-800 block mb-0.5">
                          Hasil Edit &amp; Pembaruan 2026:
                        </strong>
                        {row.kurikulumUpdate2026}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3. Refined Vision, Missions, Goals + 8 Dimensi & 4 Olahan Holistik */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
                  <h4 className="text-sm font-bold text-slate-900">
                    3. Draf Visi, Misi &amp; Tujuan Hasil Penyempurnaan
                  </h4>
                  <div className="space-y-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-indigo-50/50 border border-indigo-200">
                      <strong className="text-indigo-900 block mb-1">Visi Sekolah Update 2026:</strong>
                      <p className="text-slate-800 leading-relaxed">{updatedKspResult.refinedVision}</p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <strong className="text-slate-900 block mb-1">Misi Sekolah Disempurnakan:</strong>
                      <ol className="list-decimal list-inside space-y-1 text-slate-700">
                        {updatedKspResult.refinedMissions.map((m, idx) => (
                          <li key={idx}>{m}</li>
                        ))}
                      </ol>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <strong className="text-slate-900 block mb-1">Tujuan Sekolah TA 2026/2027:</strong>
                      <ol className="list-decimal list-inside space-y-1 text-slate-700">
                        {updatedKspResult.refinedGoals.map((g, idx) => (
                          <li key={idx}>{g}</li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
                  <h4 className="text-sm font-bold text-slate-900">
                    4. Kerangka Pembelajaran Mendalam (8 Dimensi &amp; 4 Olahan)
                  </h4>
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      8 Dimensi Profil Lulusan (Permendikdasmen 13/2025):
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      {updatedKspResult.eightGraduateDimensions.map((dim, idx) => (
                        <div
                          key={idx}
                          className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 font-medium"
                        >
                          {idx + 1}. {dim}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      4 Olahan Holistik Deep Learning:
                    </p>
                    <div className="space-y-1.5 text-xs">
                      {updatedKspResult.fourHolisticPillars.map((pil) => (
                        <div
                          key={pil.title}
                          className="p-2.5 rounded-lg bg-indigo-50/40 border border-indigo-100"
                        >
                          <strong className="text-indigo-900">{pil.title}:</strong>{' '}
                          <span className="text-slate-700">{pil.focus}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Updated Learning Structures ready to Sync to RKT */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      5. Struktur Kurikulum Update 2026 Siap Kirim ke RKT (Termasuk Opsi Koding/AI)
                    </h4>
                    <p className="text-xs text-slate-500">
                      Seluruh struktur di bawah terhubung dengan Rapor Pendidikan {school.name} dan pedoman Puskurjar 2026.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSyncAllToRkt}
                    className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
                  >
                    <PlusCircle className="w-3.5 h-3.5" />
                    <span>Kirim Semua ke RKT</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {updatedKspResult.deepLearningStructures.map((struct) => {
                    const isSynced =
                      syncedIds.includes(struct.id) ||
                      rktItems.some((item) => item.programName.includes(struct.title));
                    const isNonArkas = struct.fundingType === 'Non-ARKAS (Rp 0)';

                    return (
                      <div
                        key={struct.id}
                        className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3 bg-white"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-semibold text-indigo-700">{struct.pillar}</span>
                            <span className="text-slate-500 font-mono">
                              Rapor {struct.raporCode} ·{' '}
                              <strong className={isNonArkas ? 'text-emerald-700' : 'text-amber-700'}>
                                {struct.fundingType}
                              </strong>
                            </span>
                          </div>
                          <h5 className="text-sm font-bold text-slate-900">{struct.title}</h5>
                          <p className="text-xs text-slate-600 leading-relaxed">{struct.learningFocus}</p>
                          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                            {struct.activityInspiration}
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                          <span className="text-[11px] text-slate-500">{struct.scheduleLabel}</span>
                          {isSynced ? (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-xs flex items-center gap-1 whitespace-nowrap">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Tersinkron ke RKT</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSyncToRkt(struct)}
                              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center gap-1.5 transition whitespace-nowrap"
                            >
                              <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
                              <span>Kirim ke RKT</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Reference footnote when no file uploaded yet */}
          {!parsedOldKsp && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 text-xs text-slate-600 space-y-2">
              <strong className="text-slate-800 block">Referensi Regulasi Pusat Kurikulum 2026 yang Digunakan:</strong>
              <ul className="list-disc list-inside space-y-1">
                {PERMENDIKDASMEN_2026_REFERENCES.map((ref, idx) => (
                  <li key={idx}>{ref}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* SUB-VIEW 2: EDITOR DRAF KSP SEKOLAH & SUPERVISI */}
      {subView === 'draft' && (
        <div className="space-y-6">
          {/* Section I: Analisis Karakteristik Satuan Pendidikan */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  I. Analisis Karakteristik Satuan Pendidikan (Berbasis Rapor Pendidikan &amp; 8 SNP)
                </h3>
              </div>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                NPSN {school.npsn}
              </span>
            </div>

            <div className="space-y-3">
              {appliedReportDigest ? (
                <div className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      Disinkronkan dari Laporan Analisis Mutu Terpadu (Pilihan Terbaik AI)
                    </span>
                    <span className="text-[11px] font-mono text-emerald-700">
                      Siap Masuk Bab I KSP
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed">
                    {appliedReportDigest.characteristicsSummary}
                  </p>
                  {appliedReportDigest.aiRefinedNarrative && (
                    <div className="pt-2 border-t border-emerald-200/70 text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                      <strong className="text-emerald-900 block mb-1">
                        Tambahan Penajaman Narasi AI Pengawas:
                      </strong>
                      {appliedReportDigest.aiRefinedNarrative}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-200">
                  {blueprint.characteristicsSummary}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Kekuatan Utama Sekolah (Modal Awal KSP)
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {blueprint.strengthHighlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900">
                  Prioritas Pembenahan Kurikulum &amp; Layanan Belajar
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700">
                  {blueprint.priorityNeeds.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-amber-200 text-amber-900 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Section II: Visi, Misi & Tujuan (Editable & Auto-Saved per NPSN) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-indigo-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    II. Visi, Misi &amp; Tujuan Sekolah (Draf Selaras Rapor — Dapat Diedit)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Perubahan otomatis tersimpan di peramban untuk {school.name} (NPSN {school.npsn}).
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleResetToRaporDraft}
                className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                <span>Reset ke Draf Rapor</span>
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="ksp-vision-input"
                  className="block text-xs font-bold text-slate-800 mb-1.5"
                >
                  Visi Satuan Pendidikan
                </label>
                <textarea
                  id="ksp-vision-input"
                  rows={2}
                  value={vision}
                  onChange={(e) => setVision(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-800 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="ksp-missions-input"
                    className="block text-xs font-bold text-slate-800 mb-1.5"
                  >
                    Misi Sekolah (1 baris per poin)
                  </label>
                  <textarea
                    id="ksp-missions-input"
                    rows={5}
                    value={missionsText}
                    onChange={(e) => setMissionsText(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-300 text-xs text-slate-800 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 leading-relaxed"
                  />
                </div>

                <div>
                  <label
                    htmlFor="ksp-goals-input"
                    className="block text-xs font-bold text-slate-800 mb-1.5"
                  >
                    Tujuan Sekolah Tahun Ajaran {blueprint.academicYear}
                  </label>
                  <textarea
                    id="ksp-goals-input"
                    rows={5}
                    value={goalsText}
                    onChange={(e) => setGoalsText(e.target.value)}
                    className="w-full p-3 rounded-xl border border-slate-300 text-xs text-slate-800 bg-slate-50/70 focus:bg-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 leading-relaxed"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section III: Pengorganisasian Pembelajaran Kurikulum Merdeka + Sync ke RKT */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-start gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    III. Pengorganisasian Pembelajaran &amp; Integrasi Langsung ke RKT
                  </h3>
                  <p className="text-xs text-slate-500">
                    Intrakurikuler, Kokurikuler (8 Dimensi Profil Lulusan), dan Ekstrakurikuler &amp; Budaya Sekolah (Permendikdasmen 13/2025).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleSyncAllToRkt}
                  className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Kirim Semua ke RKT</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenRktTab}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
                >
                  <span>Lihat di RKT ({rktItems.length})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
              {(
                [
                  'Semua',
                  'Intrakurikuler',
                  'Kokurikuler (Projek Profil)',
                  'Ekstrakurikuler & Budaya Sekolah',
                ] as const
              ).map((pillar) => (
                <button
                  key={pillar}
                  type="button"
                  onClick={() => setPillarFilter(pillar)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                    pillarFilter === pillar
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {pillar}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredStructures.map((struct) => {
                const isSynced =
                  syncedIds.includes(struct.id) ||
                  rktItems.some((item) => item.programName.includes(struct.title));
                const isNonArkas = struct.fundingType === 'Non-ARKAS (Rp 0)';

                return (
                  <div
                    key={struct.id}
                    className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3 bg-white hover:border-slate-300 transition"
                  >
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="font-semibold text-indigo-700">{struct.pillar}</span>
                        <span className="text-slate-500 font-mono">
                          Rapor {struct.raporCode} ·{' '}
                          <strong className={isNonArkas ? 'text-emerald-700' : 'text-amber-700'}>
                            {struct.fundingType}
                          </strong>
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 leading-snug">
                        {struct.title}
                      </h4>

                      <p className="text-xs text-slate-600 leading-relaxed">
                        {struct.learningFocus}
                      </p>

                      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                        {struct.activityInspiration}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="text-slate-500 text-[11px]">
                        <span>{struct.scheduleLabel}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="text-slate-700 font-medium">{struct.personInCharge}</span>
                      </div>

                      {isSynced ? (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-xs flex items-center gap-1 whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Tersinkron ke RKT</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSyncToRkt(struct)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center gap-1.5 transition whitespace-nowrap"
                        >
                          <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
                          <span>Kirim ke RKT</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section IV: Jadwal Supervisi Akademik Kepala Sekolah & Pengawas Pembina */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CalendarClock className="w-4 h-4 text-amber-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    IV. Rencana Supervisi Akademik &amp; Pendampingan Pengawas Pembina (TW I – IV)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Kepala Sekolah: <strong className="text-slate-700">{school.principal}</strong> · Pengawas Pembina:{' '}
                    <strong className="text-slate-700">{school.supervisor}</strong>
                  </p>
                </div>
              </div>
              <Layers className="w-4 h-4 text-slate-400 hidden sm:block" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                    <th className="py-2.5 px-3 font-semibold w-40">Periode</th>
                    <th className="py-2.5 px-3 font-semibold">Fokus Supervisi &amp; Penjaminan Mutu</th>
                    <th className="py-2.5 px-3 font-semibold">Pelaksana</th>
                    <th className="py-2.5 px-3 font-semibold">Bukti Fisik / Output</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {blueprint.supervisionPlan.map((sup) => (
                    <tr key={sup.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 font-bold text-slate-900 align-top whitespace-nowrap">
                        {sup.periodLabel}
                      </td>
                      <td className="py-3 px-3 text-slate-700 align-top leading-relaxed">
                        {sup.focusArea}
                      </td>
                      <td className="py-3 px-3 text-slate-600 align-top">
                        {sup.supervisorRole}
                      </td>
                      <td className="py-3 px-3 text-emerald-800 align-top">
                        <span className="inline-flex items-start gap-1.5">
                          <ClipboardCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{sup.evidenceOutput}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
