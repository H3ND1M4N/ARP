import {
  ARKAS_KEMENDIKDASMEN_VERSION,
  RaporIndicator,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from './petaMutuMath';
import { StorageLike } from './storagePersistence';

export type SoarDimension = 'strengths' | 'opportunities' | 'aspirations' | 'results';
export type SwotDimension = 'strengths' | 'weaknesses' | 'opportunities' | 'threats';

export interface SoarPoint {
  id: string;
  dimension: SoarDimension;
  title: string;
  evidence: string;
  metricLabel: string;
  irbTag?: string;
  isCustom?: boolean;
}

export interface SwotPoint {
  id: string;
  dimension: SwotDimension;
  title: string;
  evidence: string;
  metricLabel: string;
}

export interface IrbRow {
  id: string;
  raporCode: string;
  identifikasi: string;
  score: number;
  label: 'Baik' | 'Sedang' | 'Kurang';
  refleksi: string;
  benahiArkas: string;
  benahiNonArkas: string;
  arkasCode: string;
}

export interface ActivityInspirationItem {
  id: string;
  title: string;
  nuanceLabel: string;
  fundingBadge: 'Non-ARKAS (Rp 0)' | 'ARKAS 4.3.2 & Non-ARKAS';
  concreteActivities: string;
  relatedTarget: string;
}

export interface DeepLearningActivityGuide {
  sectionTitle: string;
  sectionSubtitle: string;
  inspirations: ActivityInspirationItem[];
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

export interface SwotMatrixData {
  schoolName: string;
  npsn: string;
  strengths: SwotPoint[];
  weaknesses: SwotPoint[];
  opportunities: SwotPoint[];
  threats: SwotPoint[];
}

export interface FrameworkScoreCard {
  id: 'irb-soar' | 'irb-swot' | 'soar' | 'swot';
  name: string;
  fitScore: number;
  summary: string;
  whenBestUsed: string;
  isRecommended: boolean;
}

export interface BestActionChoice {
  rank: number;
  title: string;
  rationale: string;
  linkedFrameworks: string;
  fundingType: 'ARKAS 4.3.2' | 'Non-ARKAS (Rp 0)';
  arkasCode?: string;
  targetOutcome: string;
  activityInspiration: string;
}

export interface IntegratedAiBestChoice {
  recommendedApproachTitle: string;
  confidenceLabel: string;
  executiveReason: string;
  activityGuide: DeepLearningActivityGuide;
  frameworkComparison: FrameworkScoreCard[];
  topBestActions: BestActionChoice[];
  narrativeSummary: string;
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

function isNonCostRkt(item: RktActionItem): boolean {
  return Boolean(
    item.isNonArkas || item.fundingSource === 'Non-Biaya' || Number(item.estimatedBudget || 0) === 0
  );
}

/**
 * Menghasilkan inspirasi bentuk kegiatan sekolah & kelas dengan pendekatan
 * Kurikulum Merdeka Deep Learning (hanya sebagai ide bentuk kegiatan nyata,
 * seperti budaya sekolah aman dan nyaman, proyek kontekstual, pembiasaan reflektif, dll).
 */
export function buildDeepLearningActivityGuide(
  school: SchoolProfile,
  standards: SnpStandardData[],
  raporIndicators: RaporIndicator[]
): DeepLearningActivityGuide {
  const safeStandards = Array.isArray(standards) ? standards : [];
  const safeIndicators = Array.isArray(raporIndicators) ? raporIndicators : [];
  const lowestInd = [...safeIndicators].sort((a, b) => a.score - b.score)[0];
  const secondInd = [...safeIndicators].sort((a, b) => a.score - b.score)[1];
  const lowestSnp = [...safeStandards].sort((a, b) => a.score - b.score)[0];

  const inspirations: ActivityInspirationItem[] = [
    {
      id: 'insp-budaya-aman-nyaman',
      title: 'Budaya Sekolah Aman, Nyaman & Ramah Anak',
      nuanceLabel: 'Menggembirakan · Lingkungan Positif',
      fundingBadge: 'Non-ARKAS (Rp 0)',
      concreteActivities: `Penyambutan pagi (Senyum-Sapa-Salam), deklarasi kelas anti-perundungan, program Sahabat Inklusi antar siswa, penataan ruang kelas bersih & pojok baca nyaman di ${school.name}.`,
      relatedTarget: secondInd
        ? `Mendukung ${secondInd.code} ${secondInd.name} & iklim belajar harian`
        : 'Iklim Keamanan, Kebinekaan & Inklusivitas',
    },
    {
      id: 'insp-kontekstual-nyata',
      title: 'Kegiatan Belajar Kontekstual & Proyek Karya Nyata',
      nuanceLabel: 'Bermakna · Mengaplikasi di Dunia Nyata',
      fundingBadge: 'ARKAS 4.3.2 & Non-ARKAS',
      concreteActivities: `Klinik numerasi/literasi berbasis aktivitas harian (simulasi belanja koperasi, ukur kebun sekolah, papan peraga dari bahan sekitar ${school.district}) dan proyek kokurikuler bersama orang tua.`,
      relatedTarget: lowestInd
        ? `Memperkuat ${lowestInd.code} ${lowestInd.name} tanpa hafalan`
        : 'Peningkatan Numerasi & Literasi Terapan',
    },
    {
      id: 'insp-pembiasaan-refleksi',
      title: 'Pembiasaan Refleksi Siswa & Kombel Berbagi Praktik Baik',
      nuanceLabel: 'Berkesadaran · Kebiasaan Harian & Kolaborasi',
      fundingBadge: 'Non-ARKAS (Rp 0)',
      concreteActivities: `Gerakan membaca senyap 15 menit, jurnal refleksi singkat siswa ("apa yang kupahami & ingin kutanyakan hari ini"), serta pertemuan Kombel dwi-mingguan guru saling berbagi ide kelas menyenangkan via Ruang GTK.`,
      relatedTarget: lowestSnp
        ? `Menunjang ${lowestSnp.name} & kualitas pendampingan guru`
        : 'Kualitas Pembelajaran & Kemitraan Guru',
    },
  ];

  return {
    sectionTitle: 'Inspirasi Bentuk Kegiatan · Pendekatan Kurikulum Merdeka Deep Learning',
    sectionSubtitle: `Contoh bentuk kegiatan sekolah dan kelas yang dapat dipilih untuk memperkaya RKT ${school.name} (seperti budaya sekolah aman dan nyaman, belajar kontekstual, serta pembiasaan positif).`,
    inspirations,
  };
}

export function buildIrbRows(
  standards: SnpStandardData[],
  raporIndicators: RaporIndicator[],
  rktItems: RktActionItem[]
): IrbRow[] {
  const safeStandards = Array.isArray(standards) ? standards : [];
  const safeIndicators = Array.isArray(raporIndicators) ? raporIndicators : [];
  const safeRktItems = Array.isArray(rktItems) ? rktItems : [];

  const lowestSnp = [...safeStandards].sort((a, b) => a.score - b.score)[0];
  const sortedIndicators = [...safeIndicators].sort((a, b) => a.score - b.score);
  const priorityIndicators = sortedIndicators.slice(0, 4);

  return priorityIndicators.map((ind) => {
    const relatedArkas = safeRktItems.find(
      (item) => item.raporCode === ind.code && !isNonCostRkt(item)
    );
    const relatedNonArkas = safeRktItems.find(
      (item) => item.raporCode === ind.code && isNonCostRkt(item)
    );

    const gap = Math.max(0, Number((80 - ind.score).toFixed(1)));
    const refleksiText =
      ind.score < 75
        ? `Capaian berada di skor ${ind.score.toFixed(1)} (${ind.label}, terpaut ${gap.toFixed(1)} poin dari ambang Baik 80,0) sehingga berkorelasi langsung dengan penguatan ${lowestSnp ? `${lowestSnp.name} (${lowestSnp.score.toFixed(1)})` : 'Standar Proses & Sarpras'}.`
        : `Capaian ${ind.score.toFixed(1)} (${ind.label}, tren ${ind.trend}) perlu dijaga konsistensinya melalui pendampingan guru dan keterlibatan aktif peserta didik.`;

    return {
      id: `irb-${ind.code}`,
      raporCode: ind.code,
      identifikasi: `${ind.code} · ${ind.name}`,
      score: ind.score,
      label: ind.label,
      refleksi: refleksiText,
      benahiArkas: relatedArkas
        ? relatedArkas.activityName
        : `Penguatan kompetensi guru & media pembelajaran untuk ${ind.name}`,
      benahiNonArkas: relatedNonArkas
        ? relatedNonArkas.activityName
        : `Diskusi Kombel & pembiasaan praktik baik ${ind.name} tanpa biaya (Rp 0)`,
      arkasCode: relatedArkas?.arkasCode || '04.06.05',
    };
  });
}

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

  const topStandards = sortedStandardsDesc.slice(0, 2);
  const topIndicators = sortedIndicatorsDesc.slice(0, 2);

  const strengths: SoarPoint[] = [
    ...topStandards.map((snp) => ({
      id: `s-snp-${snp.code}`,
      dimension: 'strengths' as const,
      title: `${snp.name} (${snp.code})`,
      evidence: `Capaian ${snp.category} pada nilai ${snp.score.toFixed(1)} (skala 7: ${snp.scale7.toFixed(2)}) menjadi modal utama penguatan mutu di ${school.name}.`,
      metricLabel: `${snp.score.toFixed(1)} / 100`,
      irbTag: 'Modal Refleksi PBD',
    })),
    ...topIndicators.map((ind) => ({
      id: `s-ind-${ind.code}`,
      dimension: 'strengths' as const,
      title: `${ind.code} · ${ind.name}`,
      evidence: `${ind.definition} Tren capaian: ${ind.trend} (${ind.delta}).`,
      metricLabel: `${ind.score.toFixed(1)} · ${ind.label}`,
      irbTag: 'Identifikasi Unggul',
    })),
    {
      id: 's-school-profile',
      dimension: 'strengths',
      title: `Dukungan SDM & Kurikulum (${school.curriculum})`,
      evidence: `Akreditasi ${school.accreditation} (${school.accreditationScore}), ${school.teachersCount} pendidik aktif, ${school.classesCount} rombel, serta akses ${school.internet}.`,
      metricLabel: `Akreditasi ${school.accreditation}`,
      irbTag: 'Kapasitas Sekolah',
    },
  ];

  const priorityStandards = sortedStandardsAsc.slice(0, 2);
  const priorityIndicators = sortedIndicatorsAsc.slice(0, 2);

  const opportunities: SoarPoint[] = [
    ...priorityIndicators.map((ind) => {
      const gap = Math.max(0, Number((80 - ind.score).toFixed(1)));
      return {
        id: `o-ind-${ind.code}`,
        dimension: 'opportunities' as const,
        title: `Peningkatan ${ind.code} · ${ind.name}`,
        evidence: `Tersedia ruang kenaikan ${gap.toFixed(1)} poin menuju kategori Baik (80,0) melalui kegiatan pembenahan terfokus dan pembiasaan kelas yang menyenangkan.`,
        metricLabel: `Gap ${gap.toFixed(1)} poin`,
        irbTag: 'I → R (PBD)',
      };
    }),
    ...priorityStandards.map((snp) => ({
      id: `o-snp-${snp.code}`,
      dimension: 'opportunities' as const,
      title: `Akselerasi ${snp.name} (${snp.code})`,
      evidence: `Berada di skor ${snp.score.toFixed(1)} dengan target ${snp.target.toFixed(1)}; dapat diatasi lewat sinergi ${ARKAS_KEMENDIKDASMEN_VERSION.appVersion} dan kegiatan swadaya Non-ARKAS Rp 0.`,
      metricLabel: `Target ${snp.target.toFixed(1)}`,
      irbTag: 'B (Benahi Terarah)',
    })),
    {
      id: 'o-kombel-non-cost',
      dimension: 'opportunities',
      title: 'Optimalisasi Kombel Guru & Ruang GTK (Non-Biaya)',
      evidence:
        'Pertemuan rutin Kombel intra-sekolah dan pemanfaatan materi Ruang GTK memungkinkan pengembangan variasi kegiatan kelas tanpa membebani anggaran BOS.',
      metricLabel: 'Non-ARKAS · Rp 0',
      irbTag: 'B (Benahi Non-Biaya)',
    },
  ];

  const lowestStd = sortedStandardsAsc[0];
  const lowestInd = sortedIndicatorsAsc[0];
  const targetSchoolAvg = Math.min(95, Number((avgSnp + 5.0).toFixed(1)));

  const aspirations: SoarPoint[] = [
    {
      id: 'a-avg-snp',
      dimension: 'aspirations',
      title: `Peningkatan Indeks Rata-Rata 8 SNP ke ${targetSchoolAvg.toFixed(1)}`,
      evidence: `Mendorong kenaikan dari rata-rata saat ini (${avgSnp.toFixed(1)}) lewat sinkronisasi program prioritas Rapor Pendidikan dan pengawasan berkala.`,
      metricLabel: `+5,0 poin/tahun`,
      irbTag: 'Visi Sekolah',
    },
    ...(lowestInd
      ? [
          {
            id: `a-ind-${lowestInd.code}`,
            dimension: 'aspirations' as const,
            title: `Penguatan ${lowestInd.code} ${lowestInd.name} ke Kategori Baik`,
            evidence: `Menaikkan capaian dari ${lowestInd.score.toFixed(1)} (${lowestInd.label}) menjadi minimal 75,0 dalam satu tahun ajaran lewat kegiatan kelas yang kontekstual.`,
            metricLabel: `Target >= 75,0`,
            irbTag: 'Target Benahi Utama',
          },
        ]
      : []),
    ...(lowestStd
      ? [
          {
            id: `a-snp-${lowestStd.code}`,
            dimension: 'aspirations' as const,
            title: `Pemenuhan Kesenjangan ${lowestStd.name}`,
            evidence: `Menutup selisih terhadap target ${lowestStd.target.toFixed(1)} secara bertahap pada TW I–TW IV untuk mendukung kenyamanan dan keselamatan belajar.`,
            metricLabel: `${lowestStd.score.toFixed(1)} → ${lowestStd.target.toFixed(1)}`,
            irbTag: 'Target 8 SNP',
          },
        ]
      : []),
    {
      id: 'a-balanced-rkt',
      dimension: 'aspirations',
      title: 'Keseimbangan RKT Berbayar (ARKAS) & Budaya Sekolah (Non-ARKAS)',
      evidence: `Menyelaraskan kegiatan berbiaya (${ARKAS_KEMENDIKDASMEN_VERSION.appVersion}) dengan budaya sekolah aman, nyaman, dan pembiasaan positif siswa tanpa biaya (Rp 0).`,
      metricLabel: 'ARKAS + Non-ARKAS',
      irbTag: 'Benahi Berkelanjutan',
    },
  ];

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
      evidence: `Seluruh program hasil refleksi IRB–PBD terhubung dengan format resmi 9 kolom RKT serta kode kegiatan ${ARKAS_KEMENDIKDASMEN_VERSION.appVersion}.`,
      metricLabel: `${safeRktItems.length} Kegiatan`,
      irbTag: 'Output B (Benahi)',
    },
    ...(sampleArkas
      ? [
          {
            id: 'r-arkas-execution',
            dimension: 'results' as const,
            title: `Realisasi Program ARKAS: ${sampleArkas.activityName}`,
            evidence: `Terjadwal pada ${(sampleArkas.quarterTimeline || []).join(', ') || 'TW1–TW4'} dengan kode rekening ${sampleArkas.arkasCode || '-'} (${sampleArkas.fundingSource}).`,
            metricLabel: `Rp ${totalArkasBudget.toLocaleString('id-ID')}`,
            irbTag: 'Belanja ARKAS 4.3.2',
          },
        ]
      : []),
    ...(sampleNonArkas
      ? [
          {
            id: 'r-non-arkas-execution',
            dimension: 'results' as const,
            title: `Dampak Kegiatan Swadaya: ${sampleNonArkas.activityName}`,
            evidence: `Berjalan sepanjang ${(sampleNonArkas.quarterTimeline || []).join(', ') || 'TW1–TW4'} dengan biaya Rp 0 sebagai penguat budaya sekolah dan kebiasaan belajar.`,
            metricLabel: 'Biaya Rp 0',
            irbTag: 'Benahi Non-ARKAS',
          },
        ]
      : []),
    {
      id: 'r-supervision-cycle',
      dimension: 'results',
      title: 'Evaluasi Keterlaksanaan & Supervisi Akademik Berkala',
      evidence: `Monitoring capaian TW II dan TW IV bersama Kepala Sekolah (${school.principal}) dan Pengawas Pembina menuju Rapor Pendidikan tahun berikutnya.`,
      metricLabel: 'TW I – TW IV',
      irbTag: 'Monitoring Mutu',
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

export function buildSwotMatrix(
  school: SchoolProfile,
  standards: SnpStandardData[],
  raporIndicators: RaporIndicator[],
  rktItems: RktActionItem[]
): SwotMatrixData {
  const safeStandards = Array.isArray(standards) ? standards : [];
  const safeIndicators = Array.isArray(raporIndicators) ? raporIndicators : [];
  const safeRktItems = Array.isArray(rktItems) ? rktItems : [];

  const sortedSnpDesc = [...safeStandards].sort((a, b) => b.score - a.score);
  const sortedSnpAsc = [...safeStandards].sort((a, b) => a.score - b.score);
  const sortedIndDesc = [...safeIndicators].sort((a, b) => b.score - a.score);
  const sortedIndAsc = [...safeIndicators].sort((a, b) => a.score - b.score);

  const topSnp = sortedSnpDesc.slice(0, 2);
  const lowSnp = sortedSnpAsc.slice(0, 2);
  const topInd = sortedIndDesc.slice(0, 2);
  const lowInd = sortedIndAsc.slice(0, 2);
  const nonCostCount = safeRktItems.filter((item) => isNonCostRkt(item)).length;

  const strengths: SwotPoint[] = [
    ...topSnp.map((s) => ({
      id: `swot-s-snp-${s.code}`,
      dimension: 'strengths' as const,
      title: `Keunggulan ${s.name} (${s.code})`,
      evidence: `Nilai ${s.score.toFixed(1)} (${s.category}) menjadi penopang utama stabilitas mutu ${school.name}.`,
      metricLabel: `${s.score.toFixed(1)} / 100`,
    })),
    ...topInd.map((i) => ({
      id: `swot-s-ind-${i.code}`,
      dimension: 'strengths' as const,
      title: `Capaian Baik pada ${i.code} · ${i.name}`,
      evidence: `Skor ${i.score.toFixed(1)} dengan tren ${i.trend} (${i.delta}) mendukung iklim budaya sekolah aman dan nyaman.`,
      metricLabel: `${i.score.toFixed(1)} · ${i.label}`,
    })),
  ];

  const weaknesses: SwotPoint[] = [
    ...lowSnp.map((s) => {
      const gap = Math.max(0, Number((s.target - s.score).toFixed(1)));
      return {
        id: `swot-w-snp-${s.code}`,
        dimension: 'weaknesses' as const,
        title: `Kesenjangan ${s.name} (${s.code})`,
        evidence: `Skor ${s.score.toFixed(1)} masih terpaut ${gap.toFixed(1)} poin di bawah target ${s.target.toFixed(1)} sehingga menjadi prioritas benahi.`,
        metricLabel: `Defisit ${gap.toFixed(1)} poin`,
      };
    }),
    ...lowInd.map((i) => ({
      id: `swot-w-ind-${i.code}`,
      dimension: 'weaknesses' as const,
      title: `Indikator Prioritas ${i.code} · ${i.name}`,
      evidence: `Berada pada skor ${i.score.toFixed(1)} (${i.label}), membutuhkan kegiatan pendampingan kelas serta dukungan orang tua/komite.`,
      metricLabel: `${i.score.toFixed(1)} · ${i.label}`,
    })),
  ];

  const opportunities: SwotPoint[] = [
    {
      id: 'swot-o-arkas',
      dimension: 'opportunities',
      title: `Sinkronisasi Anggaran ${ARKAS_KEMENDIKDASMEN_VERSION.appVersion}`,
      evidence: `Pemanfaatan BOSP Reguler dan pemetaan kode kegiatan T-1 mempermudah pengadaan sarana belajar & peningkatan kompetensi guru.`,
      metricLabel: 'BOSP T-1',
    },
    {
      id: 'swot-o-kombel',
      dimension: 'opportunities',
      title: `Ekosistem Ruang GTK, Kombel & ${nonCostCount} Aksi Non-ARKAS`,
      evidence: `Kolaborasi guru di Kombel memungkinkan variasi kegiatan pembelajaran dan budaya sekolah positif berjalan rutin dengan Rp 0.`,
      metricLabel: 'Swadaya Rp 0',
    },
    {
      id: 'swot-o-komite',
      dimension: 'opportunities',
      title: `Kemitraan Orang Tua & Lingkungan Sekitar (${school.city})`,
      evidence: `Dukungan orang tua dan komite sekolah di ${school.district} membuka peluang kegiatan kontekstual dan lingkungan belajar ramah anak.`,
      metricLabel: 'Kemitraan Sekolah',
    },
  ];

  const lowestInd = lowInd[0];
  const threats: SwotPoint[] = [
    {
      id: 'swot-t-stagnation',
      dimension: 'threats',
      title: lowestInd
        ? `Risiko Stagnasi Capaian ${lowestInd.code} di Tahun Mendatang`
        : 'Risiko Stagnasi Capaian Rapor Pendidikan',
      evidence: `Tanpa intervensi kegiatan yang konsisten sejak TW I, skor ${lowestInd ? `${lowestInd.name} (${lowestInd.score.toFixed(1)})` : 'prioritas'} berisiko tidak naik pada Rapor Pendidikan berikutnya.`,
      metricLabel: 'Risiko Mutu',
    },
    {
      id: 'swot-t-budget-mismatch',
      dimension: 'threats',
      title: 'Ketidakselarasan Belanja vs Akar Masalah PBD',
      evidence: `Pembelanjaan tanpa merujuk IRB Rapor Pendidikan dapat menguras BOSP untuk kegiatan rutin yang kurang berdampak pada mutu.`,
      metricLabel: 'Risiko Tata Kelola',
    },
    {
      id: 'swot-t-fatigue',
      dimension: 'threats',
      title: 'Beban Pelaksanaan SDM Pendidik',
      evidence: `Dengan ${school.teachersCount} guru dan ${school.classesCount} rombel, terlalu banyak program terpisah berisiko membebani guru jika tidak diprioritaskan.`,
      metricLabel: 'Kapasitas SDM',
    },
  ];

  return {
    schoolName: school.name,
    npsn: school.npsn,
    strengths,
    weaknesses,
    opportunities,
    threats,
  };
}

export function buildIntegratedStrategicSynthesis(
  school: SchoolProfile,
  standards: SnpStandardData[],
  raporIndicators: RaporIndicator[],
  rktItems: RktActionItem[]
): IntegratedAiBestChoice {
  const safeStandards = Array.isArray(standards) ? standards : [];
  const safeIndicators = Array.isArray(raporIndicators) ? raporIndicators : [];
  const safeRktItems = Array.isArray(rktItems) ? rktItems : [];

  const avgSnp =
    safeStandards.length > 0
      ? safeStandards.reduce((sum, s) => sum + Number(s.score || 0), 0) / safeStandards.length
      : 75;

  const sortedSnpAsc = [...safeStandards].sort((a, b) => a.score - b.score);
  const sortedSnpDesc = [...safeStandards].sort((a, b) => b.score - a.score);
  const sortedIndAsc = [...safeIndicators].sort((a, b) => a.score - b.score);

  const lowestSnp = sortedSnpAsc[0];
  const highestSnp = sortedSnpDesc[0];
  const lowestInd = sortedIndAsc[0];
  const secondLowInd = sortedIndAsc[1];

  const criticalCount = safeIndicators.filter((i) => i.score < 70).length;
  const needsUrgentFix = avgSnp < 72 || criticalCount >= 2;

  const activityGuide = buildDeepLearningActivityGuide(school, safeStandards, safeIndicators);

  const irbSoarFit = needsUrgentFix ? 94 : 96;
  const irbSwotFit = needsUrgentFix ? 91 : 86;
  const pureSoarFit = needsUrgentFix ? 81 : 88;
  const pureSwotFit = needsUrgentFix ? 84 : 79;

  const recommendedIsIrbSoar = irbSoarFit >= irbSwotFit;

  const frameworkComparison: FrameworkScoreCard[] = [
    {
      id: 'irb-soar',
      name: 'Terpadu IRB + SOAR (Rekomendasi Utama)',
      fitScore: irbSoarFit,
      summary: `Menggabungkan kompas pembenahan resmi PBD (IRB) dengan penguatan aspirasi berbasis kekuatan pada ${highestSnp ? highestSnp.name : 'kekuatan sekolah'} (SOAR).`,
      whenBestUsed:
        'Paling sesuai untuk menyusun RKT satu tahun penuh karena langsung menghubungkan indikator Rapor Pendidikan dengan aksi berbayar ARKAS 4.3.2 & swadaya Non-ARKAS.',
      isRecommended: recommendedIsIrbSoar,
    },
    {
      id: 'irb-swot',
      name: 'IRB + SWOT (Mitigasi Defisit & Risiko)',
      fitScore: irbSwotFit,
      summary: `Berfokus menutup kesenjangan ${lowestSnp ? lowestSnp.name : 'standar terendah'} dan risiko keterbatasan sarana/SDM.`,
      whenBestUsed:
        'Ideal sebagai pengaman (guardrail) saat meninjau kelayakan belanja BOSP agar tidak keluar dari prioritas akar masalah.',
      isRecommended: !recommendedIsIrbSoar,
    },
    {
      id: 'soar',
      name: 'SOAR Murni (Appreciative Inquiry)',
      fitScore: pureSoarFit,
      summary: 'Berorientasi pada visi jangka panjang, aspirasi warga sekolah, dan hasil terukur.',
      whenBestUsed: 'Cocok untuk rapat penyelarasan visi sekolah dan motivasi komunitas belajar guru.',
      isRecommended: false,
    },
    {
      id: 'swot',
      name: 'SWOT Murni (Audit Internal-Eksternal)',
      fitScore: pureSwotFit,
      summary: 'Memetakan faktor internal (S-W) dan tantangan eksternal (O-T) secara seimbang.',
      whenBestUsed: 'Cocok sebagai pemetaan awal akreditasi dan kesiapan sarana prasarana.',
      isRecommended: false,
    },
  ];

  const arkasPick = safeRktItems.find((i) => !isNonCostRkt(i));
  const nonArkasPick = safeRktItems.find((i) => isNonCostRkt(i));

  const topBestActions: BestActionChoice[] = [
    {
      rank: 1,
      title: arkasPick
        ? `${arkasPick.activityName}`
        : `Penguatan Kompetensi Guru & Sarana Belajar ${lowestInd ? lowestInd.name : 'Prioritas'}`,
      rationale: `Menjawab langsung temuan IRB (${lowestInd ? `${lowestInd.code} skor ${lowestInd.score.toFixed(1)}` : 'indikator prioritas'}) sekaligus menutup Weakness SWOT pada ${lowestSnp ? lowestSnp.name : 'Sarpras/Proses'}.`,
      linkedFrameworks: 'IRB · SOAR · SWOT',
      fundingType: 'ARKAS 4.3.2',
      arkasCode: arkasPick?.arkasCode || '03.03.02',
      targetOutcome: `Kenaikan skor ${lowestInd ? lowestInd.code : 'prioritas'} >= +6 poin di Rapor berikutnya`,
      activityInspiration: 'Inspirasi kegiatan: Klinik belajar kontekstual, alat peraga nyata, & pojok baca nyaman di kelas',
    },
    {
      rank: 2,
      title: nonArkasPick
        ? `${nonArkasPick.activityName}`
        : 'Pertemuan Kombel & Praktik Baik Pembelajaran Kontekstual (Ruang GTK)',
      rationale: `Memanfaatkan Strength SWOT (${highestSnp ? highestSnp.name : 'tata kelola guru'}) dan Opportunity SOAR melalui kolaborasi guru tanpa biaya BOS (Rp 0).`,
      linkedFrameworks: 'SOAR · IRB · SWOT',
      fundingType: 'Non-ARKAS (Rp 0)',
      targetOutcome: 'Keterlaksanaan pembelajaran bermakna & reflektif di seluruh kelas tiap bulan',
      activityInspiration: 'Inspirasi kegiatan: Jurnal refleksi singkat siswa, membaca senyap 15 menit, & berbagi ide di Kombel',
    },
    {
      rank: 3,
      title: secondLowInd
        ? `Penguatan Budaya Sekolah Aman & Nyaman untuk ${secondLowInd.code} · ${secondLowInd.name}`
        : 'Supervisi Akademik & Budaya Sekolah Aman Nyaman (TW I–IV)',
      rationale: `Mencegah Threat SWOT berupa stagnasi indikator sekunder (${secondLowInd ? `skor ${secondLowInd.score.toFixed(1)}` : 'iklim sekolah'}) dengan melibatkan orang tua dan siswa.`,
      linkedFrameworks: 'SWOT · IRB · SOAR',
      fundingType: 'Non-ARKAS (Rp 0)',
      targetOutcome: 'Seluruh indikator Rapor Pendidikan mencapai kategori Baik & lingkungan sekolah aman nyaman',
      activityInspiration: 'Inspirasi kegiatan: Budaya sekolah aman & nyaman, sapa pagi ramah anak, & Sahabat Inklusi',
    },
  ];

  const recommendedApproachTitle = recommendedIsIrbSoar
    ? 'Pilihan Terbaik AI: Sinergi Terpadu IRB + SOAR (Dikawal SWOT)'
    : 'Pilihan Terbaik AI: Sinergi Terpadu IRB + SWOT (Diperkuat SOAR)';

  const confidenceLabel = `Kesesuaian ${irbSoarFit}% untuk ${school.name}`;

  const executiveReason =
    `Berdasarkan kondisi nyata ${school.name} (rata-rata 8 SNP ${avgSnp.toFixed(1)}/100, standar terkuat ${highestSnp ? `${highestSnp.name} ${highestSnp.score.toFixed(1)}` : 'Pengelolaan'}, serta prioritas pada ${lowestInd ? `${lowestInd.code} ${lowestInd.name} (${lowestInd.score.toFixed(1)})` : 'indikator Rapor'}), pendekatan paling tepat adalah menyinergikan IRB + SOAR dengan pengaman risiko SWOT. Pendekatan Kurikulum Merdeka Deep Learning digunakan sebagai inspirasi ragam bentuk kegiatan konkret—seperti budaya sekolah aman dan nyaman, belajar kontekstual, dan pembiasaan reflektif.`;

  const narrativeSummary = [
    `REKOMENDASI PILIHAN TERBAIK AI — ${school.name.toUpperCase()} (NPSN: ${school.npsn})`,
    `Pendekatan Terpilih: ${recommendedApproachTitle} (${confidenceLabel})`,
    '',
    `Alasan Pemilihan:`,
    executiveReason,
    '',
    'Inspirasi Bentuk Kegiatan (Pendekatan Kurikulum Merdeka Deep Learning):',
    ...activityGuide.inspirations.map(
      (insp, idx) =>
        `${idx + 1}. ${insp.title} [${insp.nuanceLabel} · ${insp.fundingBadge}] — ${insp.concreteActivities}`
    ),
    '',
    '3 Aksi Prioritas RKT (Gabungan SOAR + IRB + SWOT):',
    ...topBestActions.map(
      (a) =>
        `${a.rank}. [${a.fundingType}${a.arkasCode ? ` · Kode ${a.arkasCode}` : ''}] ${a.title} — ${a.rationale} (${a.activityInspiration}; Target: ${a.targetOutcome})`
    ),
  ].join('\n');

  return {
    recommendedApproachTitle,
    confidenceLabel,
    executiveReason,
    activityGuide,
    frameworkComparison,
    topBestActions,
    narrativeSummary,
  };
}

export function formatSoarReportText(
  matrix: SoarMatrixData,
  customEntries: CustomSoarEntry[] = [],
  irbRows: IrbRow[] = [],
  swot?: SwotMatrixData,
  bestChoice?: IntegratedAiBestChoice
): string {
  const byDim = (dim: SoarDimension, base: SoarPoint[]) => {
    const extras = customEntries
      .filter((e) => e.npsn === matrix.npsn && e.dimension === dim)
      .map((e) => `- ${e.title} [${e.metricLabel || 'Catatan Sekolah'}]: ${e.evidence}`);
    const baseLines = base.map((p) => `- ${p.title} [${p.metricLabel}]: ${p.evidence}`);
    return [...baseLines, ...extras].join('\n');
  };

  const sections: string[] = [
    `LAPORAN ANALISIS TERPADU (SOAR + IRB + SWOT & PILIHAN TERBAIK AI)`,
    `Sekolah: ${matrix.schoolName} (NPSN: ${matrix.npsn})`,
    `Rata-Rata 8 SNP: ${matrix.overallSnpAverage.toFixed(1)} / 100`,
    '',
  ];

  if (bestChoice) {
    sections.push(bestChoice.narrativeSummary, '');
  }

  if (irbRows.length > 0) {
    sections.push(
      '=== ANALISIS IRB (IDENTIFIKASI - REFLEKSI - BENAHI) ===',
      ...irbRows.map(
        (r, i) =>
          `${i + 1}. [I] ${r.identifikasi} (${r.score.toFixed(1)} · ${r.label})\n   [R] ${r.refleksi}\n   [B-ARKAS ${r.arkasCode}] ${r.benahiArkas}\n   [B-Non-ARKAS Rp 0] ${r.benahiNonArkas}`
      ),
      ''
    );
  }

  sections.push(
    '=== MATRIKS SOAR ===',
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
    byDim('results', matrix.results)
  );

  if (swot) {
    const mapSwot = (items: SwotPoint[]) =>
      items.map((p) => `- ${p.title} [${p.metricLabel}]: ${p.evidence}`).join('\n');
    sections.push(
      '',
      '=== MATRIKS SWOT ===',
      'S (STRENGTHS):',
      mapSwot(swot.strengths),
      'W (WEAKNESSES):',
      mapSwot(swot.weaknesses),
      'O (OPPORTUNITIES):',
      mapSwot(swot.opportunities),
      'T (THREATS):',
      mapSwot(swot.threats)
    );
  }

  return sections.join('\n');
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
