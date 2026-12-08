import React, { useEffect, useState } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  FileCheck,
  TrendingUp,
  Calendar,
  Sparkles,
  Building2,
  Search,
  Layers,
} from 'lucide-react';
import { RaporIndicator, SchoolProfile } from '../data/simantapData';
import { ExtractedRaporIndicatorRow, validateRaporUpload } from '../utils/petaMutuMath';
import { parseRaporFileBuffer } from '../utils/raporFileParser';
import {
  loadPersistedRaporUploadState,
  savePersistedRaporUploadState,
} from '../utils/storagePersistence';

export interface RaporSchoolUpdatePayload {
  npsn: string;
  name: string;
  level: string;
  status: 'Negeri' | 'Swasta';
  address: string;
  district: string;
  city: string;
  province: string;
}

interface UploadRaporPendidikanTabProps {
  school: SchoolProfile;
  currentIndicators: RaporIndicator[];
  onApplyNewRaporData: (
    newIndicators: RaporIndicator[],
    releaseYear: string,
    schoolUpdates?: Partial<SchoolProfile>
  ) => void;
  onOpenRktGenerator?: (indicators?: RaporIndicator[], schoolUpdates?: Partial<SchoolProfile>) => void;
}

export interface UploadHistoryItem {
  id: string;
  filename: string;
  schoolLabel: string;
  releaseYear: string;
  uploadDate: string;
  uploadedBy: string;
  fileSize: string;
  status: 'Tersinkronisasi' | 'Arsip';
  summaryDelta: string;
}

const INDICATOR_DEFAULTS: Record<string, { name: string; definition: string; priorityOrder: number }> = {
  'A.1': {
    name: 'Kemampuan Literasi',
    definition:
      'Persentase peserta didik yang mencapai kompetensi minimum dalam membaca dan memahami teks informasi serta fiksi.',
    priorityOrder: 2,
  },
  'A.2': {
    name: 'Kemampuan Numerasi',
    definition:
      'Persentase peserta didik yang mencapai batas minimal kecakapan matematika, logika berpikir, dan analisis kuantitatif.',
    priorityOrder: 1,
  },
  'A.3': {
    name: 'Karakter Peserta Didik',
    definition:
      'Penerapan profil Pelajar Pancasila: beriman, mandiri, gotong royong, bernalar kritis, dan kreatif.',
    priorityOrder: 5,
  },
  'D.1': {
    name: 'Kualitas Pembelajaran',
    definition:
      'Keteraturan suasana kelas, interaksi pembelajaran aktif, dan penerapan umpan balik konstruktif guru.',
    priorityOrder: 3,
  },
  'D.4': {
    name: 'Iklim Keamanan Satuan Pendidikan',
    definition:
      'Bebas dari perundungan (bullying), kekerasan fisik/verbal, serta bebas dari narkoba dan diskriminasi.',
    priorityOrder: 7,
  },
  'D.8': {
    name: 'Iklim Kebinekaan',
    definition:
      'Toleransi agama dan budaya, komitmen kebangsaan, dan kesetaraan hak seluruh warga satuan pendidikan.',
    priorityOrder: 6,
  },
  'D.10': {
    name: 'Iklim Inklusivitas & Disabilitas',
    definition:
      'Layanan bagi peserta didik berkebutuhan khusus dan fasilitas ramah anak disabilitas.',
    priorityOrder: 4,
  },
  'E.2': {
    name: 'Proporsi Pemanfaatan Sumber Daya untuk Peningkatan Mutu',
    definition:
      'Proporsi pembelanjaan dana BOSP untuk pengembangan perpustakaan, peningkatan kompetensi PTK, dan pembelajaran.',
    priorityOrder: 8,
  },
};

export const UploadRaporPendidikanTab: React.FC<UploadRaporPendidikanTabProps> = ({
  school,
  currentIndicators,
  onApplyNewRaporData,
  onOpenRktGenerator,
}) => {
  const [initialUploadState] = useState(() =>
    loadPersistedRaporUploadState([
      {
        id: 'hist-1',
        filename: `Rapor_Pendidikan_${school.npsn}_Tahun_2025_2026.xlsx`,
        schoolLabel: `${school.name} (${school.npsn})`,
        releaseYear: '2025/2026',
        uploadDate: '24 Agustus 2025, 10:14 WIB',
        uploadedBy: school.principal || 'Pengguna ARP',
        fileSize: '1.8 MB',
        status: 'Tersinkronisasi',
        summaryDelta: '+3.2 Rata-rata SPM',
      },
    ])
  );

  const [selectedFileMeta, setSelectedFileMeta] = useState<{ name: string; size: number } | null>(
    initialUploadState.pendingFileMeta
  );
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<RaporIndicator[] | null>(
    initialUploadState.pendingPreviewData
  );
  const [previewSchool, setPreviewSchool] = useState<RaporSchoolUpdatePayload | null>(
    initialUploadState.pendingPreviewSchool
  );
  const [selectedReleaseYear, setSelectedReleaseYear] = useState<string>(
    initialUploadState.selectedReleaseYear
  );
  const [syncSuccessNotice, setSyncSuccessNotice] = useState<string | null>(null);
  const [parseMetaSummary, setParseMetaSummary] = useState<{
    parserUsed: string;
    sheetNames: string[];
    rawRowsCount: number;
  } | null>(null);
  const [pointFilter, setPointFilter] = useState<'all' | 'main' | 'sub'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [uploadHistory, setUploadHistory] = useState<UploadHistoryItem[]>(
    initialUploadState.uploadHistory
  );

  useEffect(() => {
    savePersistedRaporUploadState({
      uploadHistory,
      selectedReleaseYear,
      pendingFileMeta: previewData && previewSchool ? selectedFileMeta : null,
      pendingPreviewSchool: previewData && previewSchool ? previewSchool : null,
      pendingPreviewData: previewData && previewSchool ? previewData : null,
    });
  }, [uploadHistory, selectedReleaseYear, selectedFileMeta, previewSchool, previewData]);

  const sampleIndicators: RaporIndicator[] = [
    {
      code: 'A.1',
      name: 'Kemampuan Literasi',
      score: 84.6,
      previousScore: 78.4,
      label: 'Baik',
      sourceLabel: 'Baik',
      trend: 'Meningkat',
      delta: '+6.2',
      color: '#16a34a',
      definition: INDICATOR_DEFAULTS['A.1'].definition,
      priorityOrder: 2,
      isSubIndicator: false,
      sheetName: 'Contoh Rapor',
    },
    {
      code: 'A.2',
      name: 'Kemampuan Numerasi',
      score: 73.8,
      previousScore: 62.1,
      label: 'Baik',
      sourceLabel: 'Baik',
      trend: 'Meningkat',
      delta: '+11.7',
      color: '#16a34a',
      definition: INDICATOR_DEFAULTS['A.2'].definition,
      priorityOrder: 1,
      isSubIndicator: false,
      sheetName: 'Contoh Rapor',
    },
    {
      code: 'A.3',
      name: 'Karakter Peserta Didik',
      score: 85.2,
      previousScore: 81.2,
      label: 'Baik',
      sourceLabel: 'Baik',
      trend: 'Meningkat',
      delta: '+4.0',
      color: '#16a34a',
      definition: INDICATOR_DEFAULTS['A.3'].definition,
      priorityOrder: 5,
      isSubIndicator: false,
      sheetName: 'Contoh Rapor',
    },
    {
      code: 'D.1',
      name: 'Kualitas Pembelajaran',
      score: 78.4,
      previousScore: 72.8,
      label: 'Baik',
      sourceLabel: 'Baik',
      trend: 'Meningkat',
      delta: '+5.6',
      color: '#16a34a',
      definition: INDICATOR_DEFAULTS['D.1'].definition,
      priorityOrder: 3,
      isSubIndicator: false,
      sheetName: 'Contoh Rapor',
    },
    {
      code: 'D.4',
      name: 'Iklim Keamanan Satuan Pendidikan',
      score: 91.0,
      previousScore: 88.5,
      label: 'Baik',
      sourceLabel: 'Baik',
      trend: 'Meningkat',
      delta: '+2.5',
      color: '#16a34a',
      definition: INDICATOR_DEFAULTS['D.4'].definition,
      priorityOrder: 7,
      isSubIndicator: false,
      sheetName: 'Contoh Rapor',
    },
    {
      code: 'D.8',
      name: 'Iklim Kebinekaan',
      score: 87.2,
      previousScore: 84.0,
      label: 'Baik',
      sourceLabel: 'Baik',
      trend: 'Meningkat',
      delta: '+3.2',
      color: '#16a34a',
      definition: INDICATOR_DEFAULTS['D.8'].definition,
      priorityOrder: 6,
      isSubIndicator: false,
      sheetName: 'Contoh Rapor',
    },
    {
      code: 'D.10',
      name: 'Iklim Inklusivitas & Disabilitas',
      score: 74.5,
      previousScore: 66.5,
      label: 'Baik',
      sourceLabel: 'Baik',
      trend: 'Meningkat',
      delta: '+8.0',
      color: '#16a34a',
      definition: INDICATOR_DEFAULTS['D.10'].definition,
      priorityOrder: 4,
      isSubIndicator: false,
      sheetName: 'Contoh Rapor',
    },
  ];

  const toRaporIndicatorFromExtracted = (
    item: ExtractedRaporIndicatorRow,
    index: number,
    isSameSchool: boolean
  ): RaporIndicator => {
    const baseMatch = item.code.toUpperCase().match(/^([A-E]\.\d+)/);
    const baseCode = baseMatch ? baseMatch[1] : item.code.toUpperCase();
    const meta = INDICATOR_DEFAULTS[item.code] || INDICATOR_DEFAULTS[baseCode];

    const resolvedName =
      (item.name && item.name.trim()) ||
      (item.code === baseCode ? meta?.name : undefined) ||
      `Indikator ${item.code}`;

    // Respect exact category/label written inside the uploaded file before numeric thresholds
    const resolvedLabel: 'Baik' | 'Sedang' | 'Kurang' =
      item.label || (item.score >= 70 ? 'Baik' : item.score >= 55 ? 'Sedang' : 'Kurang');

    const color =
      resolvedLabel === 'Baik' ? '#16a34a' : resolvedLabel === 'Sedang' ? '#eab308' : '#dc2626';

    const oldMatch = isSameSchool ? currentIndicators.find((c) => c.code === item.code) : undefined;
    const prevFromFile = item.previousScore !== undefined ? item.previousScore : null;

    let resolvedDelta = item.delta;
    if (!resolvedDelta) {
      if (prevFromFile !== null) {
        const diff = Number((item.score - prevFromFile).toFixed(2));
        resolvedDelta = diff > 0 ? `+${diff}` : `${diff}`;
      } else if (oldMatch) {
        const diff = Number((item.score - oldMatch.score).toFixed(2));
        resolvedDelta = diff > 0 ? `+${diff}` : `${diff}`;
      } else {
        resolvedDelta = '0';
      }
    }

    const numericDelta = Number(resolvedDelta.replace(',', '.').replace(/[^0-9.+-]/g, ''));
    const trend: 'Meningkat' | 'Stabil' | 'Menurun' =
      !Number.isNaN(numericDelta) && numericDelta > 0
        ? 'Meningkat'
        : !Number.isNaN(numericDelta) && numericDelta < 0
        ? 'Menurun'
        : 'Stabil';

    const resolvedDefinition =
      (item.definition && item.definition.trim()) ||
      (item.code === baseCode && meta?.definition) ||
      `Poin indikator ${item.code} (${resolvedName}) diambil langsung dari berkas Rapor Pendidikan${
        item.sheetName ? ` pada lembar "${item.sheetName}"` : ''
      }.`;

    return {
      code: item.code,
      name: resolvedName,
      score: item.score,
      previousScore: prevFromFile,
      label: resolvedLabel,
      sourceLabel: item.sourceLabel || resolvedLabel,
      trend,
      delta: resolvedDelta,
      color,
      definition: resolvedDefinition,
      priorityOrder: meta?.priorityOrder ?? 10 + index,
      sheetName: item.sheetName,
      rowNumber: item.rowNumber,
      isSubIndicator: item.isSubIndicator ?? /^[A-E]\.\d+\.\d+/i.test(item.code),
      dimensionName: item.dimensionName,
      extraDetails: item.extraDetails,
    };
  };

  const processUploadedFile = async (file: File) => {
    setSelectedFileMeta({ name: file.name, size: file.size });
    setValidationError(null);
    setSyncSuccessNotice(null);
    setPointFilter('all');
    setSearchQuery('');
    setIsProcessing(true);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const extracted = await parseRaporFileBuffer(arrayBuffer, file.name);
      const parsedSchoolInfo: Partial<RaporSchoolUpdatePayload> = extracted.schoolInfo;

      // Extract filename hints only if sheet did not explicitly define name/NPSN
      const npsnInName = file.name.match(/(?:^|\D)(\d{8})(?:\D|$)/)?.[1];
      const baseTitle = file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[_-]+/g, ' ')
        .replace(/\b(rapor|pendidikan|rilis|tahun|kemendikdasmen|\d{8}|\d{4})\b/gi, '')
        .trim();

      const resolvedNpsn = parsedSchoolInfo.npsn || npsnInName || school.npsn;
      const resolvedName =
        parsedSchoolInfo.name ||
        (baseTitle.length >= 5 ? baseTitle.toUpperCase() : school.name);

      const isSameSchool =
        resolvedNpsn.trim() === school.npsn.trim() &&
        resolvedName.trim().toUpperCase() === school.name.trim().toUpperCase();

      const resolvedSchool: RaporSchoolUpdatePayload = {
        npsn: resolvedNpsn,
        name: resolvedName,
        level: parsedSchoolInfo.level || (isSameSchool ? school.level : 'SD/SMP/SMA'),
        status: parsedSchoolInfo.status || school.status,
        address: parsedSchoolInfo.address || (isSameSchool ? school.address : '-'),
        district: parsedSchoolInfo.district || (isSameSchool ? school.district : '-'),
        city: parsedSchoolInfo.city || (isSameSchool ? school.city : '-'),
        province: parsedSchoolInfo.province || (isSameSchool ? school.province : '-'),
      };

      const parsedIndicators: RaporIndicator[] = extracted.indicators.map((item, idx) =>
        toRaporIndicatorFromExtracted(item, idx, isSameSchool)
      );

      if (parsedIndicators.length === 0) {
        setValidationError(
          `Berkas "${file.name}" terbaca (${extracted.rawRowsCount} baris), namun tidak ditemukan baris indikator maupun skor Rapor Pendidikan. Pastikan berkas memuat kode/nama indikator dan kolom Skor/Nilai.`
        );
        setPreviewData(null);
        setPreviewSchool(null);
        setParseMetaSummary(null);
        setIsProcessing(false);
        return;
      }

      const validation = validateRaporUpload(resolvedSchool.npsn, parsedIndicators.length, 1);
      if (!validation.isValid) {
        setValidationError(validation.error || 'Validasi berkas gagal.');
        setPreviewData(null);
        setPreviewSchool(null);
        setParseMetaSummary(null);
        setIsProcessing(false);
        return;
      }

      setParseMetaSummary({
        parserUsed: extracted.parserUsed,
        sheetNames: extracted.sheetNames || [],
        rawRowsCount: extracted.rawRowsCount,
      });
      setPreviewSchool(resolvedSchool);
      setPreviewData(parsedIndicators);
    } catch (err) {
      console.error('Gagal membaca berkas Rapor Pendidikan:', err);
      setValidationError(
        err instanceof Error && err.message
          ? err.message
          : 'Berkas tidak dapat dibaca. Pastikan format berupa .xlsx, .xls, .csv, atau .pdf yang valid.'
      );
      setPreviewData(null);
      setPreviewSchool(null);
      setParseMetaSummary(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileSelection = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processUploadedFile(file);
  };

  const handleDropZoneDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processUploadedFile(file);
  };

  const handleLoadSampleFile = () => {
    const sampleFilename = 'Rapor_Pendidikan_20536850_SDN_SISIR_03_2026.xlsx';
    setSelectedFileMeta({ name: sampleFilename, size: 0 });
    setValidationError(null);
    setPointFilter('all');
    setSearchQuery('');
    setIsProcessing(true);

    setTimeout(() => {
      setIsProcessing(false);
      const nextSchool: RaporSchoolUpdatePayload = {
        npsn: '20536850',
        name: 'SD NEGERI SISIR 03 BATU',
        level: 'SD',
        status: 'Negeri',
        address: 'Jl. Imam Bonjol Atas No. 14',
        district: 'Kec. Batu',
        city: 'Kota Batu',
        province: 'Provinsi Jawa Timur',
      };
      setParseMetaSummary({
        parserUsed: 'contoh-bawaan',
        sheetNames: ['Contoh Rapor'],
        rawRowsCount: sampleIndicators.length,
      });
      setPreviewSchool(nextSchool);
      setPreviewData(sampleIndicators);
    }, 350);
  };

  const commitUploadedHistory = (
    targetSchool: RaporSchoolUpdatePayload,
    targetIndicators: RaporIndicator[]
  ) => {
    const avgNew =
      targetIndicators.reduce((acc, item) => acc + item.score, 0) /
      Math.max(1, targetIndicators.length);
    const avgOld =
      currentIndicators.reduce((acc, item) => acc + item.score, 0) /
      Math.max(1, currentIndicators.length);
    const deltaAvg = Number((avgNew - avgOld).toFixed(2));

    const newHist: UploadHistoryItem = {
      id: `hist-${Date.now()}`,
      filename: selectedFileMeta
        ? selectedFileMeta.name
        : `Rapor_Pendidikan_${targetSchool.npsn}.xlsx`,
      schoolLabel: `${targetSchool.name} (${targetSchool.npsn})`,
      releaseYear: selectedReleaseYear,
      uploadDate: 'Hari ini, ' + new Date().toLocaleTimeString('id-ID') + ' WIB',
      uploadedBy: 'Pengguna ARP',
      fileSize:
        selectedFileMeta && selectedFileMeta.size > 0
          ? `${(selectedFileMeta.size / (1024 * 1024)).toFixed(2)} MB`
          : '1.2 MB',
      status: 'Tersinkronisasi',
      summaryDelta: `${targetIndicators.length} Poin • ${deltaAvg >= 0 ? '+' : ''}${deltaAvg} Rata-rata`,
    };

    const nextHistory: UploadHistoryItem[] = [
      newHist,
      ...uploadHistory.map((h) => ({ ...h, status: 'Arsip' as const })),
    ];
    setUploadHistory(nextHistory);
    savePersistedRaporUploadState({
      uploadHistory: nextHistory,
      selectedReleaseYear,
      pendingFileMeta: null,
      pendingPreviewSchool: null,
      pendingPreviewData: null,
    });
  };

  const handleApplySync = () => {
    if (!previewData || !previewSchool) return;

    const validation = validateRaporUpload(previewSchool.npsn, previewData.length, 1);
    if (!validation.isValid) {
      setValidationError(validation.error || 'NPSN harus berupa 8 digit angka.');
      return;
    }

    onApplyNewRaporData(previewData, selectedReleaseYear, {
      npsn: previewSchool.npsn.trim(),
      name: previewSchool.name.trim(),
      level: previewSchool.level.trim() || 'SD',
      status: previewSchool.status,
      address: previewSchool.address.trim(),
      district: previewSchool.district.trim(),
      city: previewSchool.city.trim(),
      province: previewSchool.province.trim(),
    });

    commitUploadedHistory(previewSchool, previewData);
    setSyncSuccessNotice(
      `Sumber mutlak diperbarui ke ${previewSchool.name} (NPSN: ${previewSchool.npsn}) dengan ${previewData.length} poin detail dari berkas — seluruh 8 SNP, Rapor Pendidikan, Analisis Mutu, Kurikulum, dan RKT telah disinkronkan!`
    );
    setPreviewData(null);
    setPreviewSchool(null);
    setSelectedFileMeta(null);
    setParseMetaSummary(null);

    setTimeout(() => {
      setSyncSuccessNotice(null);
    }, 7000);
  };

  const activeRows = previewData || currentIndicators;
  const mainPointsCount = activeRows.filter((ind) => !ind.isSubIndicator && !/^[A-E]\.\d+\.\d+/i.test(ind.code)).length;
  const subPointsCount = activeRows.length - mainPointsCount;
  const filteredRows = activeRows.filter((ind) => {
    const isSub = Boolean(ind.isSubIndicator || /^[A-E]\.\d+\.\d+/i.test(ind.code));
    if (pointFilter === 'main' && isSub) return false;
    if (pointFilter === 'sub' && !isSub) return false;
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
      {/* Clean Top Guide Card */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-white/80 shadow-xl shadow-indigo-950/15 overflow-hidden">
        <div className="h-1.5 w-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-indigo-500" />
        <div className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold text-emerald-700 block">
            Sumber Data Mutlak · Format .xlsx, .xlsm, .xls, .csv, atau .pdf
          </span>
          <h3 className="text-base font-bold mt-0.5 text-slate-900">
            Unggah Berkas Rapor Pendidikan Sekolah
          </h3>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Seluruh poin indikator, sub-indikator, nilai desimal persis, skor tahun lalu, delta, capaian, dan definisi pada berkas yang Anda unggah menjadi referensi mutlak di seluruh aplikasi.
          </p>
        </div>

        <div className="bg-gradient-to-br from-emerald-50 to-teal-50 px-4 py-3 rounded-xl border border-emerald-200 text-xs shrink-0 flex items-center gap-2.5 tabular-nums">
          <FileCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <div>
            <span className="text-[11px] text-emerald-700 font-semibold block">Sekolah Aktif</span>
            <span className="font-bold text-slate-900 block leading-tight">{school.name}</span>
            <span className="font-mono text-slate-600 text-[11px]">
              NPSN {school.npsn} · {currentIndicators.length} Poin
            </span>
          </div>
        </div>
        </div>
      </div>

      {/* Sync Success Alert */}
      {syncSuccessNotice && (
        <div className="p-4 rounded-xl bg-emerald-50/95 backdrop-blur-md border border-emerald-300 text-emerald-900 text-xs flex items-center gap-2.5 shadow-lg animate-fadeIn">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="font-medium">{syncSuccessNotice}</span>
        </div>
      )}

      {/* Upload and Preview Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload Form Card */}
        <div className="lg:col-span-4 bg-white/95 backdrop-blur-md p-5 rounded-2xl border border-white/80 shadow-xl shadow-indigo-950/15 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3 gap-2">
              <div className="flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-amber-600" />
                <h4 className="text-sm font-bold text-slate-900">Formulir Unggah Berkas</h4>
              </div>
              <button
                type="button"
                onClick={handleLoadSampleFile}
                className="text-[11px] font-bold text-blue-700 hover:text-blue-800 bg-blue-50 px-2.5 py-1 rounded-md border border-blue-200 flex items-center gap-1 transition"
              >
                <Sparkles className="w-3 h-3 text-blue-600" />
                <span>Contoh Berkas</span>
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Pilih Rilis / Tahun Rapor Pendidikan</label>
                <select
                  value={selectedReleaseYear}
                  onChange={(e) => setSelectedReleaseYear(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium focus:outline-none focus:border-amber-500"
                >
                  <option value="2026/2027 (Rilis Terbaru)">Tahun 2026/2027 (Rilis Asesmen Nasional Terbaru)</option>
                  <option value="2025/2026 (Rilis Reguler)">Tahun 2025/2026 (Rilis Reguler Sebelumnya)</option>
                  <option value="2024/2025 (Arsip Mutu)">Tahun 2024/2025 (Arsip Mutu)</option>
                </select>
              </div>

              {/* Drag and Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDropZoneDrop}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition ${
                  isDragging
                    ? 'border-amber-500 bg-amber-50/70'
                    : 'border-slate-300 hover:border-amber-500 bg-slate-50/60'
                }`}
              >
                <input
                  type="file"
                  id="rapor-file"
                  onChange={handleFileSelection}
                  accept=".xlsx,.xlsm,.xls,.csv,.pdf"
                  className="hidden"
                />
                <label htmlFor="rapor-file" className="cursor-pointer block">
                  <FileSpreadsheet className="w-9 h-9 text-emerald-600 mx-auto mb-2" />
                  <p className="font-bold text-slate-800 text-sm break-all">
                    {selectedFileMeta ? selectedFileMeta.name : 'Pilih Berkas Rapor Pendidikan'}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {selectedFileMeta
                      ? `Ukuran berkas: ${(selectedFileMeta.size / (1024 * 1024)).toFixed(2)} MB • Siap disinkronkan`
                      : 'Format didukung: Excel (.xlsx / .xls), CSV, atau PDF hasil unduh Rapor Pendidikan'}
                  </p>
                </label>
              </div>

              {/* Validation Error if any */}
              {validationError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{validationError}</span>
                </div>
              )}

              {/* Processing Spinner */}
              {isProcessing && (
                <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
                  <span>Membaca semua lembar kerja, indikator, sub-indikator, &amp; nilai persis...</span>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 mt-4">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200/80 text-[11px] text-slate-600 space-y-1">
              <span className="font-bold text-slate-800 block">Jaminan Akurasi Berkas Rapor:</span>
              <p>• Nilai desimal, label capaian, skor tahun lalu, dan perubahan (delta) diambil utuh tanpa pembulatan paksa atau penggantian contoh.</p>
              <p>• Seluruh dimensi A, B, C, D, E beserta sub-indikatornya (mis. A.1.1, D.1.2) diekstrak lengkap lintas sheet.</p>
            </div>
          </div>
        </div>

        {/* Preview of Parsed Data or Current State */}
        <div className="lg:col-span-8 bg-white/95 backdrop-blur-md p-5 rounded-2xl border border-white/80 shadow-xl shadow-indigo-950/15 flex flex-col justify-between space-y-4">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-3 border-b border-slate-100">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  {previewData
                    ? `Pratinjau Data Berkas (${previewData.length} Poin Ditemukan)`
                    : `Data Rapor Pendidikan Terpasang (${currentIndicators.length} Poin Aktif)`}
                </h4>
                <p className="text-xs text-slate-500">
                  {previewData
                    ? 'Semua poin, nilai, dan keterangan hasil pembacaan berkas ditampilkan lengkap sebelum disinkronkan.'
                    : 'Unggah berkas Rapor Pendidikan di sebelah kiri untuk memperbarui seluruh data sekolah.'}
                </p>
              </div>

              {previewData && (
                <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-800 border border-amber-300 shrink-0">
                  Siap Disinkronkan
                </span>
              )}
            </div>

            {parseMetaSummary && previewData && (
              <div className="mb-3 px-3 py-2 rounded-xl bg-emerald-50/80 border border-emerald-200 text-[11px] text-emerald-900 flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-bold flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-emerald-600" />
                  Total {previewData.length} Poin ({mainPointsCount} Indikator Utama · {subPointsCount} Sub-Indikator)
                </span>
                {parseMetaSummary.sheetNames.length > 0 && (
                  <span className="text-emerald-800">
                    Sheet dibaca: <strong>{parseMetaSummary.sheetNames.join(', ')}</strong>
                  </span>
                )}
                <span className="text-emerald-700">
                  Baris dipindai: {parseMetaSummary.rawRowsCount}
                </span>
              </div>
            )}

            {/* Editable School Identity Extracted from File */}
            {previewSchool && (
              <div className="mb-4 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-amber-950">
                  <Building2 className="w-4 h-4 text-amber-600" />
                  <span>Identitas Sekolah Hasil Pembacaan Berkas (Dapat Disesuaikan):</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2 lg:col-span-2">
                    <label htmlFor="preview-school-name" className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      Nama Satuan Pendidikan
                    </label>
                    <input
                      id="preview-school-name"
                      type="text"
                      value={previewSchool.name}
                      onChange={(e) =>
                        setPreviewSchool((prev) => (prev ? { ...prev, name: e.target.value } : prev))
                      }
                      className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-lg font-bold text-slate-900 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="preview-school-npsn" className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      NPSN (8 Digit)
                    </label>
                    <input
                      id="preview-school-npsn"
                      type="text"
                      value={previewSchool.npsn}
                      onChange={(e) =>
                        setPreviewSchool((prev) => (prev ? { ...prev, npsn: e.target.value } : prev))
                      }
                      className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-lg font-mono font-bold text-slate-900 focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="preview-school-district" className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      Kecamatan &amp; Kota/Kab
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="preview-school-district"
                        type="text"
                        value={previewSchool.district}
                        onChange={(e) =>
                          setPreviewSchool((prev) => (prev ? { ...prev, district: e.target.value } : prev))
                        }
                        placeholder="Kecamatan"
                        className="w-1/2 px-2 py-1.5 bg-white border border-amber-300 rounded-lg text-slate-800 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={previewSchool.city}
                        onChange={(e) =>
                          setPreviewSchool((prev) => (prev ? { ...prev, city: e.target.value } : prev))
                        }
                        placeholder="Kota/Kab"
                        className="w-1/2 px-2 py-1.5 bg-white border border-amber-300 rounded-lg text-slate-800 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="preview-school-province" className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      Provinsi &amp; Alamat
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="preview-school-province"
                        type="text"
                        value={previewSchool.province}
                        onChange={(e) =>
                          setPreviewSchool((prev) => (prev ? { ...prev, province: e.target.value } : prev))
                        }
                        placeholder="Provinsi"
                        className="w-1/2 px-2 py-1.5 bg-white border border-amber-300 rounded-lg text-slate-800 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={previewSchool.address}
                        onChange={(e) =>
                          setPreviewSchool((prev) => (prev ? { ...prev, address: e.target.value } : prev))
                        }
                        placeholder="Alamat"
                        className="w-1/2 px-2 py-1.5 bg-white border border-amber-300 rounded-lg text-slate-800 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="preview-school-level" className="block text-[10px] font-bold text-slate-600 mb-0.5">
                      Jenjang &amp; Status
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        id="preview-school-level"
                        type="text"
                        value={previewSchool.level}
                        onChange={(e) =>
                          setPreviewSchool((prev) => (prev ? { ...prev, level: e.target.value } : prev))
                        }
                        className="w-1/2 px-2 py-1.5 bg-white border border-amber-300 rounded-lg text-slate-800 font-semibold focus:outline-none"
                      />
                      <select
                        value={previewSchool.status}
                        onChange={(e) =>
                          setPreviewSchool((prev) =>
                            prev ? { ...prev, status: e.target.value as 'Negeri' | 'Swasta' } : prev
                          )
                        }
                        className="w-1/2 px-2 py-1.5 bg-white border border-amber-300 rounded-lg text-slate-800 font-semibold focus:outline-none"
                      >
                        <option value="Negeri">Negeri</option>
                        <option value="Swasta">Swasta</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPointFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                    pointFilter === 'all'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Semua ({activeRows.length})
                </button>
                <button
                  type="button"
                  onClick={() => setPointFilter('main')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                    pointFilter === 'main'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Utama ({mainPointsCount})
                </button>
                {subPointsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setPointFilter('sub')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                      pointFilter === 'sub'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    Sub-Indikator ({subPointsCount})
                  </button>
                )}
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kode / nama poin..."
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-indigo-400"
                />
              </div>
            </div>

            {/* Full Detail Indicator Table (All Points Preserved Verbatim) */}
            <div className="overflow-x-auto max-h-[460px] overflow-y-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-100 sticky top-0 z-10 border-b border-slate-200 text-slate-700 font-bold text-[11px] uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">Kode</th>
                    <th className="py-2.5 px-3">Nama Poin &amp; Rincian Asli Berkas</th>
                    <th className="py-2.5 px-3 text-center">Skor Lalu</th>
                    <th className="py-2.5 px-3 text-center">Skor Berkas</th>
                    <th className="py-2.5 px-3 text-center">Delta</th>
                    <th className="py-2.5 px-3 text-right">Capaian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {filteredRows.map((ind) => {
                    const isSub = Boolean(ind.isSubIndicator || /^[A-E]\.\d+\.\d+/i.test(ind.code));
                    const prevVal =
                      ind.previousScore !== null && ind.previousScore !== undefined
                        ? ind.previousScore
                        : '—';
                    const deltaNum = Number(String(ind.delta).replace(',', '.').replace(/[^0-9.+-]/g, ''));
                    const isPos = !Number.isNaN(deltaNum) && deltaNum > 0;
                    const isNeg = !Number.isNaN(deltaNum) && deltaNum < 0;
                    const displayLabel = ind.sourceLabel || ind.label;

                    return (
                      <tr
                        key={ind.code}
                        className={`hover:bg-slate-50/90 transition ${isSub ? 'bg-slate-50/40' : 'bg-white'}`}
                      >
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900 align-top whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded border ${
                              isSub
                                ? 'bg-indigo-50 border-indigo-200 text-indigo-800 text-[11px]'
                                : 'bg-slate-100 border-slate-300 text-slate-900'
                            }`}
                          >
                            {ind.code}
                          </span>
                          <span className="block text-[10px] font-sans font-semibold text-slate-500 mt-1">
                            {isSub ? 'Sub-Indikator' : 'Utama'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <p className="font-semibold text-slate-900 leading-snug">{ind.name}</p>
                          {ind.definition && (
                            <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                              {ind.definition}
                            </p>
                          )}
                          {(ind.sheetName || ind.extraDetails) && (
                            <div className="flex flex-wrap gap-1.5 mt-1 text-[10px]">
                              {ind.sheetName && (
                                <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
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
                        <td className="py-2.5 px-3 text-center text-slate-500 font-mono align-top">
                          {prevVal}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-extrabold text-slate-950 align-top text-sm">
                          {ind.score}
                        </td>
                        <td className="py-2.5 px-3 text-center align-top whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-0.5 font-mono font-bold ${
                              isPos ? 'text-emerald-700' : isNeg ? 'text-rose-700' : 'text-slate-500'
                            }`}
                          >
                            <TrendingUp className="w-3 h-3" />
                            {ind.delta}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right align-top">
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
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Action Bar */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500">
              Menampilkan {filteredRows.length} dari {activeRows.length} poin berkas
              {previewData ? ' siap disinkronkan' : ' aktif saat ini'}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {previewData ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewData(null);
                      setPreviewSchool(null);
                      setSelectedFileMeta(null);
                      setParseMetaSummary(null);
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
                  >
                    Batal
                  </button>

                  {onOpenRktGenerator && (
                    <button
                      type="button"
                      onClick={() => {
                        if (previewSchool) {
                          onApplyNewRaporData(previewData, selectedReleaseYear, previewSchool);
                          commitUploadedHistory(previewSchool, previewData);
                        }
                        const appliedSchool = previewSchool || undefined;
                        const appliedData = previewData;
                        setPreviewData(null);
                        setPreviewSchool(null);
                        setSelectedFileMeta(null);
                        setParseMetaSummary(null);
                        onOpenRktGenerator(appliedData, appliedSchool);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 font-bold text-xs flex items-center gap-1.5 transition"
                      title="Sinkronkan berkas ini dan langsung buat RKT otomatis"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Sinkron &amp; Buat RKT</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleApplySync}
                    className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-amber-600/20 transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Terapkan Sinkronisasi ({previewData.length} Poin)</span>
                  </button>
                </>
              ) : (
                onOpenRktGenerator && (
                  <button
                    type="button"
                    onClick={() => onOpenRktGenerator(currentIndicators)}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition shadow-xs"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-slate-950" />
                    <span>Buat RKT Otomatis dari Rapor Ini</span>
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Synchronization History */}
      <div className="bg-white/95 backdrop-blur-md p-5 rounded-2xl border border-white/80 shadow-xl shadow-indigo-950/15">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-600" />
            <h4 className="text-sm font-bold text-slate-900">Riwayat Sumber Berkas Rapor Pendidikan</h4>
          </div>
          <span className="text-xs text-slate-500 font-mono">{uploadHistory.length} Riwayat Terdaftar</span>
        </div>

        <div className="space-y-3">
          {uploadHistory.map((item) => (
            <div
              key={item.id}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
            >
              <div className="flex items-start gap-3">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900 text-xs">{item.filename}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-0.5">
                    <span className="font-semibold text-slate-700">{item.schoolLabel}</span>
                    <span>•</span>
                    <span>Rilis: {item.releaseYear}</span>
                    <span>•</span>
                    <span>Diunggah: {item.uploadDate}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-emerald-700 font-bold bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[11px]">
                  {item.summaryDelta}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    item.status === 'Tersinkronisasi'
                      ? 'bg-blue-100 text-blue-800 border border-blue-200'
                      : 'bg-slate-200 text-slate-700 border border-slate-300'
                  }`}
                >
                  {item.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
