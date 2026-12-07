import {
  ARKAS_KEMENDIKDASMEN_VERSION,
  RaporIndicator,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from './petaMutuMath';
import { StorageLike } from './storagePersistence';

export type SoarDimension = 'strengths' | 'opportunities' | 'aspirations' | 'results';

export interface SoarPoint {
  id: string;
  dimension: SoarDimension;
  title: string;
  evidence: string;
  metricLabel: string;
  actionLink?: string;
  isCustom?: boolean;
}

export interface SoarMatrixData {
  schoolName: string;
  npsn: string;
  overallSnpAverage: number;
  strengths: SoarPoint[];
  opportunities: SoarPoint[];
  aspirations: SoarPoint[];
  results: SoarPoint[];
}

export interface CustomSoarEntry {
  id: string;
  npsn: string;
  dimension: SoarDimension;
  title: string;
  evidence: string;
  metricLabel: string;
  createdAt: string;
}

export const ARP_SOAR_CUSTOM_STORAGE_KEY = 'arp_persisted_soar_entries_v1';

export function buildSoarMatrix(
  school: SchoolProfile,
  standards: SnpStandardData[],
  raporIndicators: RaporIndicator[],
  rktItems: RktActionItem[]
): SoarMatrixData {
  const safeStandards = Array.isArray(standards) ? standards : [];
  const safeIndicators = Array.isArray(raporIndicators) ? raporIndicators : [];
  const safeRktItems = Array.isArray(rktItems) ? rktItems : [];

  const avgSnp =
    safeStandards.length > 0
      ? Number(
          (
            safeStandards.reduce((sum, item) => sum + Number(item.score || 0), 0) /
            safeStandards.length
          ).toFixed(1)
        )
      : 0;

  const sortedStandardsDesc = [...safeStandards].sort((a, b) => b.score - a.score);
  const sortedStandardsAsc = [...safeStandards].sort((a, b) => a.score - b.score);

  const sortedIndicatorsDesc = [...safeIndicators].sort((a, b) => b.score - a.score);
  const sortedIndicatorsAsc = [...safeIndicators].sort((a, b) => a.score - b.score);

  // S — Strengths: top SNP standards + strongest Rapor indicators + institutional foundation
  const topStandards = sortedStandardsDesc.slice(0, 2);
  const topIndicators = sortedIndicatorsDesc.slice(0, 2);

  const strengths: SoarPoint[] = [
    ...topStandards.map((snp) => ({
      id: `s-snp-${snp.code}`,
      dimension: 'strengths' as const,
      title: `${snp.name} (${snp.code})`,
      evidence: `Capaian ${snp.category} pada nilai ${snp.score.toFixed(1)} (skala 7: ${snp.scale7.toFixed(2)}) menjadi penopang utama mutu ${school.name}.`,
      metricLabel: `${snp.score.toFixed(1)} / 100`,
    })),
    ...topIndicators.map((ind) => ({
      id: `s-ind-${ind.code}`,
      dimension: 'strengths' as const,
      title: `${ind.code} · ${ind.name}`,
      evidence: `${ind.definition} Tren capaian: ${ind.trend} (${ind.delta}).`,
      metricLabel: `${ind.score.toFixed(1)} · ${ind.label}`,
    })),
    {
      id: 's-school-profile',
      dimension: 'strengths',
      title: `Fondasi Kelembagaan ${school.curriculum}`,
      evidence: `Akreditasi ${school.accreditation} (${school.accreditationScore}) dengan ${school.teachersCount} pendidik, ${school.classesCount} rombel, dan dukungan jaringan ${school.internet}.`,
      metricLabel: `Akreditasi ${school.accreditation}`,
    },
  ];

  // O — Opportunities: lowest indicators + priority gaps + Kemendikdasmen & Kombel levers
  const priorityStandards = sortedStandardsAsc.slice(0, 2);
  const priorityIndicators = sortedIndicatorsAsc.slice(0, 2);

  const opportunities: SoarPoint[] = [
    ...priorityIndicators.map((ind) => {
      const gap = Math.max(0, Number((80 - ind.score).toFixed(1)));
      return {
        id: `o-ind-${ind.code}`,
        dimension: 'opportunities' as const,
        title: `Penguatan ${ind.code} · ${ind.name}`,
        evidence: `Masih tersedia ruang peningkatan sebesar ${gap.toFixed(1)} poin menuju ambang Baik (80,0) melalui pembelajaran kontekstual dan asesmen diagnostik.`,
        metricLabel: `Gap ${gap.toFixed(1)} poin`,
      };
    }),
    ...priorityStandards.map((snp) => ({
      id: `o-snp-${snp.code}`,
      dimension: 'opportunities' as const,
      title: `Akselerasi ${snp.name} (${snp.code})`,
      evidence: `Berada di skor ${snp.score.toFixed(1)} dengan target ${snp.target.toFixed(1)}; dapat diakselerasi lewat integrasi kode rekening ${ARKAS_KEMENDIKDASMEN_VERSION.appVersion} dan kegiatan Non-ARKAS Rp 0.`,
      metricLabel: `Target ${snp.target.toFixed(1)}`,
    })),
    {
      id: 'o-kombel-ruang-gtk',
      dimension: 'opportunities',
      title: 'Kolaborasi Kombel & Pemanfaatan Ruang GTK',
      evidence:
        'Optimalisasi Komunitas Belajar (Kombel) intra-sekolah dan ekosistem Ruang GTK memungkinkan peningkatan kompetensi guru secara berkelanjutan tanpa membebani anggaran BOS.',
      metricLabel: 'Non-ARKAS · Rp 0',
    },
  ];

  // A — Aspirations: concrete strategic ambitions over the academic year
  const lowestStd = sortedStandardsAsc[0];
  const lowestInd = sortedIndicatorsAsc[0];
  const targetSchoolAvg = Math.min(95, Number((avgSnp + 5.0).toFixed(1)));

  const aspirations: SoarPoint[] = [
    {
      id: 'a-avg-snp',
      dimension: 'aspirations',
      title: `Peningkatan Indeks Rata-Rata 8 SNP ke ${targetSchoolAvg.toFixed(1)}`,
      evidence: `Mendorong kenaikan terukur dari rata-rata saat ini (${avgSnp.toFixed(1)}) melalui sinkronisasi PBD pada RKT Tahun Anggaran 2026/2027.`,
      metricLabel: `+5,0 poin/tahun`,
    },
    ...(lowestInd
      ? [
          {
            id: `a-ind-${lowestInd.code}`,
            dimension: 'aspirations' as const,
            title: `Transformasi ${lowestInd.code} ${lowestInd.name} ke Kategori Baik`,
            evidence: `Menaikkan capaian dari ${lowestInd.score.toFixed(1)} (${lowestInd.label}) menjadi minimal 75,0 melalui pembiasaan harian dan pendampingan guru kelas.`,
            metricLabel: `Target >= 75,0`,
          },
        ]
      : []),
    ...(lowestStd
      ? [
          {
            id: `a-snp-${lowestStd.code}`,
            dimension: 'aspirations' as const,
            title: `Pemenuhan Kesenjangan ${lowestStd.name}`,
            evidence: `Menutup selisih terhadap target ${lowestStd.target.toFixed(1)} secara bertahap pada Triwulan I sampai Triwulan IV secara akuntabel.`,
            metricLabel: `${lowestStd.score.toFixed(1)} → ${lowestStd.target.toFixed(1)}`,
          },
        ]
      : []),
    {
      id: 'a-balanced-rkt',
      dimension: 'aspirations',
      title: 'Keseimbangan Program Berbiaya & Swadaya Non-Biaya',
      evidence: `Memastikan setiap program berbiaya ${ARKAS_KEMENDIKDASMEN_VERSION.appVersion} selalu didampingi budaya kerja swadaya Non-ARKAS yang berdampak langsung pada peserta didik.`,
      metricLabel: 'ARKAS + Non-ARKAS',
    },
  ];

  // R — Results: measurable outcomes anchored to RKT items (ARKAS & Non-ARKAS)
  const isNonCostRkt = (item: RktActionItem) =>
    Boolean(item.isNonArkas || item.fundingSource === 'Non-Biaya' || Number(item.estimatedBudget || 0) === 0);

  const arkasCount = safeRktItems.filter((item) => !isNonCostRkt(item)).length;
  const nonArkasCount = safeRktItems.filter((item) => isNonCostRkt(item)).length;
  const totalArkasBudget = safeRktItems.reduce(
    (sum, item) => sum + (!isNonCostRkt(item) ? Number(item.estimatedBudget || 0) : 0),
    0
  );

  const sampleArkas = safeRktItems.find((item) => !isNonCostRkt(item));
  const sampleNonArkas = safeRktItems.find((item) => isNonCostRkt(item));

  const results: SoarPoint[] = [
    {
      id: 'r-rkt-portfolio',
      dimension: 'results',
      title: `${safeRktItems.length} Rencana Aksi RKT Terpetakan (${arkasCount} ARKAS · ${nonArkasCount} Non-ARKAS)`,
      evidence: `Seluruh program hasil PBD telah terhubung dengan format resmi 9 kolom RKT dan kode kegiatan ${ARKAS_KEMENDIKDASMEN_VERSION.appVersion}.`,
      metricLabel: `${safeRktItems.length} Kegiatan`,
    },
    ...(sampleArkas
      ? [
          {
            id: 'r-arkas-execution',
            dimension: 'results' as const,
            title: `Realisasi Program ARKAS: ${sampleArkas.activityName}`,
            evidence: `Terjadwal pada ${(sampleArkas.quarterTimeline || []).join(', ') || 'TW1–TW4'} dengan kode rekening ${sampleArkas.arkasCode || '-'} (${sampleArkas.fundingSource}).`,
            metricLabel: `Rp ${totalArkasBudget.toLocaleString('id-ID')}`,
          },
        ]
      : []),
    ...(sampleNonArkas
      ? [
          {
            id: 'r-non-arkas-execution',
            dimension: 'results' as const,
            title: `Dampak Kegiatan Swadaya: ${sampleNonArkas.activityName}`,
            evidence: `Berjalan sepanjang ${(sampleNonArkas.quarterTimeline || []).join(', ') || 'TW1–TW4'} dengan biaya Rp 0 untuk penguatan budaya sekolah dan praktik mengajar.`,
            metricLabel: 'Biaya Rp 0',
          },
        ]
      : []),
    {
      id: 'r-supervision-cycle',
      dimension: 'results',
      title: 'Siklus Evaluasi Rapor Pendidikan & Supervisi Berkala',
      evidence: `Laporan evaluasi tengah semester (TW II) dan akhir tahun (TW IV) diverifikasi bersama Kepala Sekolah (${school.principal}) dan Pengawas Pembina.`,
      metricLabel: 'TW I – TW IV',
    },
  ];

  return {
    schoolName: school.name,
    npsn: school.npsn,
    overallSnpAverage: avgSnp,
    strengths,
    opportunities,
    aspirations,
    results,
  };
}

export function formatSoarReportText(
  matrix: SoarMatrixData,
  customEntries: CustomSoarEntry[] = []
): string {
  const byDim = (dim: SoarDimension, base: SoarPoint[]) => {
    const extras = customEntries
      .filter((e) => e.npsn === matrix.npsn && e.dimension === dim)
      .map((e) => `- ${e.title} [${e.metricLabel || 'Catatan Sekolah'}]: ${e.evidence}`);
    const baseLines = base.map((p) => `- ${p.title} [${p.metricLabel}]: ${p.evidence}`);
    return [...baseLines, ...extras].join('\n');
  };

  return [
    `ANALISIS SOAR SATUAN PENDIDIKAN`,
    `Sekolah: ${matrix.schoolName} (NPSN: ${matrix.npsn})`,
    `Rata-Rata 8 SNP: ${matrix.overallSnpAverage.toFixed(1)} / 100`,
    '',
    '1. STRENGTHS (KEKUATAN)',
    byDim('strengths', matrix.strengths),
    '',
    '2. OPPORTUNITIES (PELUANG)',
    byDim('opportunities', matrix.opportunities),
    '',
    '3. ASPIRATIONS (ASPIRASI)',
    byDim('aspirations', matrix.aspirations),
    '',
    '4. RESULTS (HASIL TERUKUR)',
    byDim('results', matrix.results),
  ].join('\n');
}

export function loadCustomSoarEntries(storage?: StorageLike | null): CustomSoarEntry[] {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return [];

  try {
    const raw = store.getItem(ARP_SOAR_CUSTOM_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomSoarEntry =>
        item &&
        typeof item.id === 'string' &&
        typeof item.npsn === 'string' &&
        typeof item.title === 'string' &&
        (item.dimension === 'strengths' ||
          item.dimension === 'opportunities' ||
          item.dimension === 'aspirations' ||
          item.dimension === 'results')
    );
  } catch {
    return [];
  }
}

export function saveCustomSoarEntries(
  entries: CustomSoarEntry[],
  storage?: StorageLike | null
): boolean {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return false;

  try {
    store.setItem(ARP_SOAR_CUSTOM_STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}
