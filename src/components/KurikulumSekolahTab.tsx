import React, { useEffect, useMemo, useState } from 'react';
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
import { RktActionItem } from '../utils/petaMutuMath';

interface KurikulumSekolahTabProps {
  school: SchoolProfile;
  standards: SnpStandardData[];
  raporIndicators: RaporIndicator[];
  rktItems: RktActionItem[];
  onAddKurikulumItemToRkt: (item: RktActionItem) => void;
  onOpenRktTab: () => void;
  onLaunchAiThinking: (promptText: string) => void;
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

  const [vision, setVision] = useState<string>(blueprint.defaultVision);
  const [missionsText, setMissionsText] = useState<string>(defaultMissionsJoined);
  const [goalsText, setGoalsText] = useState<string>(defaultGoalsJoined);
  const [syncedIds, setSyncedIds] = useState<string[]>([]);
  const [pillarFilter, setPillarFilter] = useState<'Semua' | CurriculumPillarType>('Semua');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Load persisted per-NPSN KSP edits whenever active school changes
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
  }, [
    school.npsn,
    blueprint.defaultVision,
    defaultMissionsJoined,
    defaultGoalsJoined,
  ]);

  // Persist edits automatically
  useEffect(() => {
    savePersistedKspEdits({
      npsn: school.npsn,
      vision,
      missionsText,
      goalsText,
      syncedActionIds: syncedIds,
    });
  }, [school.npsn, vision, missionsText, goalsText, syncedIds]);

  const filteredStructures = useMemo(() => {
    if (pillarFilter === 'Semua') return blueprint.learningStructures;
    return blueprint.learningStructures.filter((st) => st.pillar === pillarFilter);
  }, [blueprint.learningStructures, pillarFilter]);

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3500);
  };

  const handleCopyKsp = async () => {
    const docText = formatKspDocumentText(blueprint, school, vision, missionsText, goalsText);
    try {
      await navigator.clipboard.writeText(docText);
      showToast('Draf Kurikulum Satuan Pendidikan (KSP) berhasil disalin ke clipboard.');
    } catch {
      showToast('Gagal menyalin otomatis. Gunakan tombol Unduh Draf KSP (.txt).');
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
      (item) =>
        item.programName === newRktItem.programName ||
        syncedIds.includes(struct.id)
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
    for (const struct of blueprint.learningStructures) {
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
        ? `${addedCount} program pengorganisasian kurikulum ditambahkan ke RKT.`
        : 'Seluruh program pengorganisasian kurikulum sudah tersinkron di RKT.'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-indigo-700">Kurikulum Satuan Pendidikan (KSP / KOSP)</span>
              <span aria-hidden="true">·</span>
              <span>TA {blueprint.academicYear}</span>
              <span aria-hidden="true">·</span>
              <span>{blueprint.curriculumName}</span>
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              Kurikulum Sekolah Berbasis Rapor Pendidikan — {school.name}
            </h2>
            <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">
              Disusun khusus bagi Kepala Sekolah dan Pengawas Pembina agar analisis Rapor Pendidikan &amp; 8 SNP langsung terhubung ke Visi-Misi, Pengorganisasian Pembelajaran (Intrakurikuler, Kokurikuler, Ekstrakurikuler &amp; Budaya Sekolah), Jadwal Supervisi, dan RKT sekolah.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyKsp}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5 text-slate-500" />
              <span>Salin Draf KSP</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadKspTxt}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>Unduh KSP (.txt)</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onLaunchAiThinking(
                  `Sebagai Pengawas Sekolah Pembina, telaah keselarasan Kurikulum Sekolah (KSP) ${school.name} (NPSN ${school.npsn}) dengan capaian Rapor Pendidikan dan rekomendasikan penyempurnaan modul pembelajaran serta supervisi akademik.`
                )
              }
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Telaah AI Pengawas</span>
            </button>
          </div>
        </div>

        {statusNotice && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusNotice}</span>
          </div>
        )}
      </div>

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

        <p className="text-xs sm:text-sm text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-200">
          {blueprint.characteristicsSummary}
        </p>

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
                Mencakup Intrakurikuler, Kokurikuler (Projek Profil), dan Ekstrakurikuler &amp; Budaya Sekolah (dengan inspirasi kegiatan Deep Learning praktis).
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

        {/* Filter segmented control */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
          {(['Semua', 'Intrakurikuler', 'Kokurikuler (Projek Profil)', 'Ekstrakurikuler & Budaya Sekolah'] as const).map(
            (pillar) => (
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
            )
          )}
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
                    <span className="font-semibold text-indigo-700">
                      {struct.pillar}
                    </span>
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
  );
};
