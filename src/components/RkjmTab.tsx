import React, { useMemo, useState } from 'react';
import {
  CalendarRange,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  ArrowRight,
  Trash2,
  Check,
  Target,
  TrendingUp,
  Coins,
} from 'lucide-react';
import {
  ARKAS_KEMENDIKDASMEN_CATALOG,
  RaporIndicator,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from '../utils/petaMutuMath';
import {
  convertRkjmYear1ToRktItems,
  createRkjmDocxBuffer,
  createRkjmExcelBuffer,
  generateRkjmFromSchoolData,
  RkjmDocumentPlan,
  RkjmProgramItem,
} from '../utils/rkjmGenerator';

interface RkjmTabProps {
  school: SchoolProfile;
  standards: SnpStandardData[];
  raporIndicators: RaporIndicator[];
  rkjmPlan: RkjmDocumentPlan;
  onChangeRkjmPlan: (nextPlan: RkjmDocumentPlan) => void;
  onSyncYear1ToRkt: (items: RktActionItem[]) => void;
  onOpenRktTab: () => void;
}

export const RkjmTab: React.FC<RkjmTabProps> = ({
  school,
  standards,
  raporIndicators,
  rkjmPlan,
  onChangeRkjmPlan,
  onSyncYear1ToRkt,
  onOpenRktTab,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Add program modal state
  const [newSnpCode, setNewSnpCode] = useState('SARPRAS');
  const [newProgram, setNewProgram] = useState('');
  const [newSasaran, setNewSasaran] = useState('');
  const [newAkar, setNewAkar] = useState('');
  const [newKeg1, setNewKeg1] = useState('');
  const [newKeg2, setNewKeg2] = useState('');
  const [newKeg3, setNewKeg3] = useState('');
  const [newKeg4, setNewKeg4] = useState('');
  const [newBudget1, setNewBudget1] = useState(3000000);
  const [newSumber, setNewSumber] = useState<RkjmProgramItem['sumberDana']>('BOS Reguler');
  const [newArkasCode, setNewArkasCode] = useState('03.03.02');

  const notify = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);

  const stats = useMemo(() => {
    const items = rkjmPlan.items;
    const totalBudget4Yr = items.reduce((s, it) => s + (Number(it.estimasiAnggaran4Tahun) || 0), 0);
    const totalBudgetYr1 = items.reduce((s, it) => s + (Number(it.estimasiTahun1) || 0), 0);
    const avgBaseline =
      items.length > 0
        ? Math.round((items.reduce((s, it) => s + it.skorAwal, 0) / items.length) * 10) / 10
        : 0;
    const avgTarget4 =
      items.length > 0
        ? Math.round((items.reduce((s, it) => s + it.targetTahun4, 0) / items.length) * 10) / 10
        : 0;

    return {
      totalPrograms: items.length,
      totalBudget4Yr,
      totalBudgetYr1,
      avgBaseline,
      avgTarget4,
    };
  }, [rkjmPlan.items]);

  const handleRegenerateFromRapor = () => {
    const fresh = generateRkjmFromSchoolData(school, standards, raporIndicators, rkjmPlan.startYear);
    onChangeRkjmPlan(fresh);
    setEditingId(null);
    notify(`RKJM 4 Tahun (${fresh.periodLabel}) berhasil disusun ulang sesuai data Rapor Pendidikan & 8 SNP terbaru.`);
  };

  const handleUpdateItem = (id: string, patch: Partial<RkjmProgramItem>) => {
    onChangeRkjmPlan({
      ...rkjmPlan,
      updatedAt: new Date().toISOString(),
      items: rkjmPlan.items.map((it) => {
        if (it.id !== id) return it;
        const merged = { ...it, ...patch };
        if (patch.estimasiTahun1 !== undefined && patch.estimasiAnggaran4Tahun === undefined) {
          merged.estimasiAnggaran4Tahun = Math.max(0, Number(patch.estimasiTahun1) || 0) * 4;
        }
        return merged;
      }),
    });
  };

  const handleDeleteItem = (id: string) => {
    onChangeRkjmPlan({
      ...rkjmPlan,
      updatedAt: new Date().toISOString(),
      items: rkjmPlan.items.filter((it) => it.id !== id),
    });
    notify('Program strategis RKJM dihapus dari daftar.');
  };

  const handleAddProgram = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProgram.trim()) return;
    const matchedSnp = standards.find((s) => s.code === newSnpCode) || standards[0];
    const baseScore = matchedSnp ? matchedSnp.score : 70;
    const isNonCost = newSumber === 'Non-Biaya (Swadaya)' || newBudget1 <= 0;

    const item: RkjmProgramItem = {
      id: `rkjm-custom-${Date.now()}`,
      snpCode: newSnpCode,
      snpName: matchedSnp?.name || newSnpCode,
      raporCode: 'A.1 / D.1',
      sasaranStrategis: newSasaran.trim() || `Penguatan mutu ${matchedSnp?.name || newSnpCode}`,
      namaProgram: newProgram.trim(),
      akarMasalah: newAkar.trim() || 'Kebutuhan peningkatan capaian standar sekolah secara bertahap.',
      skorAwal: baseScore,
      targetTahun1: Math.min(99, Math.round((baseScore + 2.5) * 10) / 10),
      targetTahun2: Math.min(99, Math.round((baseScore + 5.0) * 10) / 10),
      targetTahun3: Math.min(99, Math.round((baseScore + 7.5) * 10) / 10),
      targetTahun4: Math.min(99, Math.round((baseScore + 10.0) * 10) / 10),
      kegiatanTahun1: newKeg1.trim() || 'Pemetaan awal & pelaksanaan program tahap fondasi.',
      kegiatanTahun2: newKeg2.trim() || 'Penguatan implementasi & supervisi berkala.',
      kegiatanTahun3: newKeg3.trim() || 'Akselerasi mutu & berbagi praktik baik.',
      kegiatanTahun4: newKeg4.trim() || 'Pemantapan standar unggul berkelanjutan.',
      estimasiTahun1: isNonCost ? 0 : Number(newBudget1) || 0,
      estimasiAnggaran4Tahun: isNonCost ? 0 : (Number(newBudget1) || 0) * 4,
      sumberDana: newSumber,
      arkasCode: isNonCost ? 'NON-ARKAS' : newArkasCode.trim() || '03.03.02',
      penanggungJawab: school.principal || 'Kepala Sekolah',
    };

    onChangeRkjmPlan({
      ...rkjmPlan,
      updatedAt: new Date().toISOString(),
      items: [item, ...rkjmPlan.items],
    });
    setNewProgram('');
    setNewSasaran('');
    setNewAkar('');
    setNewKeg1('');
    setNewKeg2('');
    setNewKeg3('');
    setNewKeg4('');
    setShowAddModal(false);
    notify(`Program "${item.namaProgram}" ditambahkan ke RKJM 4 Tahun.`);
  };

  const handleSyncToRkt = () => {
    const rktItems = convertRkjmYear1ToRktItems(rkjmPlan, raporIndicators, school);
    onSyncYear1ToRkt(rktItems);
    notify(`Tahun 1 RKJM (${rktItems.length} program) berhasil diturunkan ke draf RKT Tahun Ini.`);
  };

  const handleExportExcel = async () => {
    const bytes = await createRkjmExcelBuffer(rkjmPlan, school);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const clean = school.name.replace(/[^a-zA-Z0-9]+/g, '_');
    a.download = `RKJM_4_Tahun_${clean}_${rkjmPlan.periodLabel}.xlsx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('File Excel RKJM 4 Tahun (.xlsx) berhasil diunduh.');
  };

  const handleExportDocx = async () => {
    const bytes = await createRkjmDocxBuffer(rkjmPlan, school);
    const blob = new Blob([bytes.buffer as ArrayBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const clean = school.name.replace(/[^a-zA-Z0-9]+/g, '_');
    a.download = `Dokumen_RKJM_4_Tahun_${clean}_${rkjmPlan.periodLabel}.docx`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify('Dokumen Word RKJM 4 Tahun (.docx) berhasil diunduh.');
  };

  const y1 = rkjmPlan.startYear;

  return (
    <div className="space-y-6">
      {/* Top 4 KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="bg-[#4E2FE0] text-white rounded-[20px] p-5 shadow-[0_10px_24px_rgba(78,47,224,0.22)] flex items-center justify-between gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <CalendarRange className="w-5 h-5" />
          </div>
          <div className="text-right">
            <span className="text-xs text-white/85 block">Periode RKJM</span>
            <span className="text-2xl font-extrabold block mt-0.5">{rkjmPlan.periodLabel}</span>
          </div>
        </div>

        <div className="bg-[#47A8F5] text-white rounded-[20px] p-5 shadow-[0_10px_24px_rgba(71,168,245,0.22)] flex items-center justify-between gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div className="text-right">
            <span className="text-xs text-white/90 block">Program Strategis</span>
            <span className="text-2xl font-extrabold block mt-0.5">{stats.totalPrograms} Program</span>
          </div>
        </div>

        <div className="bg-[#1FD286] text-white rounded-[20px] p-5 shadow-[0_10px_24px_rgba(31,210,134,0.22)] flex items-center justify-between gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="text-right">
            <span className="text-xs text-white/90 block">Target Rata-Rata Th. 4</span>
            <span className="text-2xl font-extrabold block mt-0.5">
              {stats.avgBaseline} &rarr; {stats.avgTarget4}
            </span>
          </div>
        </div>

        <div className="bg-[#92D037] text-white rounded-[20px] p-5 shadow-[0_10px_24px_rgba(146,208,55,0.22)] flex items-center justify-between gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
            <Coins className="w-5 h-5" />
          </div>
          <div className="text-right min-w-0">
            <span className="text-xs text-white/90 block">Pagu Tahun 1 (Siap RKT)</span>
            <span className="text-lg font-extrabold block mt-0.5 truncate">
              {formatRupiah(stats.totalBudgetYr1)}
            </span>
          </div>
        </div>
      </div>

      {/* Main Header & Controls Card */}
      <div className="bg-white rounded-[24px] p-5 sm:p-6 shadow-[0_6px_24px_rgba(30,27,75,0.05)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1.5 flex-1">
            <span className="text-xs font-bold text-[#40189D] block">
              Rencana Kerja Jangka Menengah (4 Tahun) · Berbasis Rapor Pendidikan &amp; 8 SNP
            </span>
            <h2 className="text-lg font-extrabold text-slate-900">
              Peta Jalan Mutu {school.name} ({rkjmPlan.periodLabel})
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
              {rkjmPlan.visiSingkat}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleSyncToRkt}
              className="px-4 py-2 rounded-xl bg-[#40189D] hover:bg-[#32127D] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <span>Turunkan Tahun 1 ke RKT</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onOpenRktTab}
              className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-[#F4F5FA] text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              Buka Tab RKT
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRegenerateFromRapor}
              className="px-3.5 py-2 rounded-xl bg-[#EFEBFB] hover:bg-[#e4dcf8] text-[#40189D] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Susun Ulang dari Rapor Aktif</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Program Strategis</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Unduh Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={handleExportDocx}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-[#F4F5FA] text-slate-800 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#40189D]" />
              <span>Unduh Word (.docx)</span>
            </button>
          </div>
        </div>

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
        )}
      </div>

      {/* 4-Year Roadmap Editable Table */}
      <div className="bg-white rounded-[24px] shadow-[0_6px_24px_rgba(30,27,75,0.05)] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              Matriks Program &amp; Target Capaian 4 Tahun ({y1}–{y1 + 4})
            </h3>
            <p className="text-xs text-slate-500">
              Klik ikon pensil pada baris program untuk menyesuaikan target skor tahunan, rincian kegiatan Tahun 1–4, maupun estimasi anggaran.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-[#40189D] tabular-nums">
            Total 4 Thn: {formatRupiah(stats.totalBudget4Yr)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-[#F4F5FA] border-b border-slate-200 text-slate-700 font-bold text-[11px]">
              <tr>
                <th className="py-3.5 px-4 w-[110px]">Standar</th>
                <th className="py-3.5 px-4">Program Strategis &amp; Akar Masalah</th>
                <th className="py-3.5 px-4 w-[180px]">Target Skor 4 Thn</th>
                <th className="py-3.5 px-4">Tahapan Kegiatan (Tahun 1 &ndash; 4)</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Anggaran &amp; Sumber</th>
                <th className="py-3.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {rkjmPlan.items.map((item) => {
                const isEditing = editingId === item.id;
                return (
                  <tr key={item.id} className="hover:bg-[#F4F5FA]/60 align-top transition">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono font-bold text-[#40189D] block">{item.snpCode}</span>
                      <span className="text-[11px] text-slate-500 block mt-0.5">
                        {item.raporCode}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 block mt-0.5">
                        {item.arkasCode}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 max-w-[260px]">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={item.namaProgram}
                            onChange={(e) => handleUpdateItem(item.id, { namaProgram: e.target.value })}
                            className="w-full p-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-900"
                          />
                          <textarea
                            rows={2}
                            value={item.sasaranStrategis}
                            onChange={(e) => handleUpdateItem(item.id, { sasaranStrategis: e.target.value })}
                            className="w-full p-1.5 rounded-lg border border-slate-300 text-[11px] text-slate-700"
                          />
                        </div>
                      ) : (
                        <>
                          <p className="font-bold text-slate-900 leading-snug">{item.namaProgram}</p>
                          <p className="text-[11px] text-slate-600 mt-1">{item.sasaranStrategis}</p>
                          <p className="text-[11px] text-amber-900 bg-amber-50/80 rounded-lg px-2.5 py-1.5 mt-1.5 leading-snug">
                            <strong>Akar Masalah:</strong> {item.akarMasalah}
                          </p>
                        </>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      {isEditing ? (
                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                          {(['targetTahun1', 'targetTahun2', 'targetTahun3', 'targetTahun4'] as const).map(
                            (field, idx) => (
                              <label key={field} className="block">
                                <span className="text-[10px] text-slate-500">Th.{idx + 1}</span>
                                <input
                                  type="number"
                                  step="0.5"
                                  min={0}
                                  max={100}
                                  value={item[field]}
                                  onChange={(e) =>
                                    handleUpdateItem(item.id, { [field]: Number(e.target.value) })
                                  }
                                  className="w-full p-1 text-center rounded border border-slate-300 text-xs font-mono"
                                />
                              </label>
                            )
                          )}
                        </div>
                      ) : (
                        <div className="space-y-1 text-[11px]">
                          <div className="flex items-center justify-between text-slate-500">
                            <span>Awal</span>
                            <span className="font-mono font-bold text-slate-800">{item.skorAwal}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Th.1 ({y1})</span>
                            <span className="font-mono font-bold text-[#40189D]">{item.targetTahun1}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Th.2 ({y1 + 1})</span>
                            <span className="font-mono font-bold text-sky-700">{item.targetTahun2}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-slate-500">Th.3 ({y1 + 2})</span>
                            <span className="font-mono font-bold text-teal-700">{item.targetTahun3}</span>
                          </div>
                          <div className="flex items-center justify-between pt-0.5 border-t border-slate-100">
                            <span className="font-semibold text-emerald-800">Th.4 ({y1 + 3})</span>
                            <span className="font-mono font-extrabold text-emerald-700">{item.targetTahun4}</span>
                          </div>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-[11px] space-y-1.5 max-w-[280px]">
                      {isEditing ? (
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            value={item.kegiatanTahun1}
                            onChange={(e) => handleUpdateItem(item.id, { kegiatanTahun1: e.target.value })}
                            placeholder="Kegiatan Tahun 1"
                            className="w-full p-1 rounded border border-slate-300 text-[11px]"
                          />
                          <input
                            type="text"
                            value={item.kegiatanTahun2}
                            onChange={(e) => handleUpdateItem(item.id, { kegiatanTahun2: e.target.value })}
                            placeholder="Kegiatan Tahun 2"
                            className="w-full p-1 rounded border border-slate-300 text-[11px]"
                          />
                          <input
                            type="text"
                            value={item.kegiatanTahun3}
                            onChange={(e) => handleUpdateItem(item.id, { kegiatanTahun3: e.target.value })}
                            placeholder="Kegiatan Tahun 3"
                            className="w-full p-1 rounded border border-slate-300 text-[11px]"
                          />
                          <input
                            type="text"
                            value={item.kegiatanTahun4}
                            onChange={(e) => handleUpdateItem(item.id, { kegiatanTahun4: e.target.value })}
                            placeholder="Kegiatan Tahun 4"
                            className="w-full p-1 rounded border border-slate-300 text-[11px]"
                          />
                        </div>
                      ) : (
                        <>
                          <p><strong className="text-[#40189D]">Th 1:</strong> {item.kegiatanTahun1}</p>
                          <p><strong className="text-slate-700">Th 2:</strong> {item.kegiatanTahun2}</p>
                          <p><strong className="text-slate-700">Th 3:</strong> {item.kegiatanTahun3}</p>
                          <p><strong className="text-emerald-700">Th 4:</strong> {item.kegiatanTahun4}</p>
                        </>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {isEditing ? (
                        <div className="space-y-1">
                          <input
                            type="number"
                            step={500000}
                            min={0}
                            value={item.estimasiTahun1}
                            onChange={(e) =>
                              handleUpdateItem(item.id, { estimasiTahun1: Number(e.target.value) })
                            }
                            className="w-28 p-1 text-right rounded border border-slate-300 font-mono text-xs"
                          />
                          <span className="block text-[10px] text-slate-400">Anggaran/Tahun (Rp)</span>
                        </div>
                      ) : (
                        <div>
                          <span className="font-mono font-extrabold text-slate-900 block">
                            {item.estimasiTahun1 === 0 ? 'Rp 0 (Non-ARKAS)' : formatRupiah(item.estimasiTahun1)}
                          </span>
                          <span className="text-[11px] text-slate-500 block">
                            4 Thn: {formatRupiah(item.estimasiAnggaran4Tahun)}
                          </span>
                          <span className="text-[10px] font-semibold text-[#40189D] block mt-0.5">
                            {item.sumberDana}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingId(isEditing ? null : item.id)}
                          aria-label={isEditing ? 'Simpan baris RKJM' : 'Edit baris RKJM'}
                          className="p-1.5 rounded-lg bg-[#F4F5FA] hover:bg-[#EFEBFB] text-[#40189D] transition cursor-pointer"
                        >
                          {isEditing ? <Check className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          aria-label="Hapus baris RKJM"
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Strategic Program Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-[24px] shadow-2xl max-w-xl w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Tambah Program Strategis RKJM (4 Tahun)
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <form onSubmit={handleAddProgram} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Standar Nasional (SNP)</label>
                  <select
                    value={newSnpCode}
                    onChange={(e) => setNewSnpCode(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-[#F4F5FA] border border-slate-200 font-semibold"
                  >
                    {standards.map((s) => (
                      <option key={s.id} value={s.code}>
                        {s.code} — {s.name} ({s.score})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Sumber Pembiayaan</label>
                  <select
                    value={newSumber}
                    onChange={(e) => setNewSumber(e.target.value as RkjmProgramItem['sumberDana'])}
                    className="w-full p-2.5 rounded-xl bg-[#F4F5FA] border border-slate-200 font-semibold"
                  >
                    <option value="BOS Reguler">BOS Reguler</option>
                    <option value="BOS Kinerja">BOS Kinerja</option>
                    <option value="APBD / DAK">APBD / DAK</option>
                    <option value="Non-Biaya (Swadaya)">Non-Biaya (Swadaya Rp 0)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Nama Program Strategis 4 Tahun</label>
                <input
                  type="text"
                  required
                  value={newProgram}
                  onChange={(e) => setNewProgram(e.target.value)}
                  placeholder="Contoh: Digitalisasi Perpustakaan & Kelas Numerasi Interaktif"
                  className="w-full p-2.5 rounded-xl bg-[#F4F5FA] border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Sasaran Strategis</label>
                <input
                  type="text"
                  value={newSasaran}
                  onChange={(e) => setNewSasaran(e.target.value)}
                  placeholder="Contoh: 100% kelas memiliki sudut baca dan media numerasi digital"
                  className="w-full p-2.5 rounded-xl bg-[#F4F5FA] border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Akar Masalah Rapor</label>
                <input
                  type="text"
                  value={newAkar}
                  onChange={(e) => setNewAkar(e.target.value)}
                  placeholder="Contoh: Rasio perangkat baca & media manipulatif belum sebanding"
                  className="w-full p-2.5 rounded-xl bg-[#F4F5FA] border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Fokus Kegiatan Tahun 1</label>
                  <input
                    type="text"
                    value={newKeg1}
                    onChange={(e) => setNewKeg1(e.target.value)}
                    placeholder="Tahap pembenahan awal..."
                    className="w-full p-2.5 rounded-xl bg-[#F4F5FA] border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Fokus Kegiatan Tahun 2–4</label>
                  <input
                    type="text"
                    value={newKeg2}
                    onChange={(e) => {
                      setNewKeg2(e.target.value);
                      setNewKeg3(e.target.value);
                      setNewKeg4(e.target.value);
                    }}
                    placeholder="Penguatan & stabilisasi mutu..."
                    className="w-full p-2.5 rounded-xl bg-[#F4F5FA] border border-slate-200"
                  />
                </div>
              </div>

              {newSumber !== 'Non-Biaya (Swadaya)' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kode ARKAS 4.3.2</label>
                    <select
                      value={newArkasCode}
                      onChange={(e) => setNewArkasCode(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-[#F4F5FA] border border-slate-200 font-mono"
                    >
                      {ARKAS_KEMENDIKDASMEN_CATALOG.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} — {c.standardLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Estimasi Anggaran Tahun 1 (Rp)</label>
                    <input
                      type="number"
                      step={500000}
                      min={0}
                      value={newBudget1}
                      onChange={(e) => setNewBudget1(Number(e.target.value))}
                      className="w-full p-2.5 rounded-xl bg-[#F4F5FA] border border-slate-200 font-mono"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#40189D] hover:bg-[#32127D] text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Simpan ke RKJM</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
