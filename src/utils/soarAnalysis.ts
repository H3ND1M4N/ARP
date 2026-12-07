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
  deepLearningFocus: string;
}

export interface DeepLearningPillar {
  key: 'berkesadaran' | 'bermakna' | 'menggembirakan';
  title: string;
  englishLabel: string;
  classroomPractice: string;
  learningExperience: 'Memahami' | 'Mengaplikasi' | 'Merefleksi';
}

export interface DeepLearning2026Profile {
  frameworkTitle: string;
  targetGraduateDimensions: string[];
  pillars: DeepLearningPillar[];
  pedagogicalShiftNote: string;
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
  deepLearningTag: string;
}

export interface IntegratedAiBestChoice {
  recommendedApproachTitle: string;
  confidenceLabel: string;
  executiveReason: string;
  deepLearning2026: DeepLearning2026Profile;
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

export const GRADUATE_DIMENSIONS_2026 = [
  'Keimanan & Ketakwaan',
  'Kewargaan',
  'Penalaran Kritis',
  'Kreativitas',
  'Kolaborasi',
  'Kemandirian',
  'Kesehatan',
  'Komunikasi',
] as const;

function isNonCostRkt(item: RktActionItem): boolean {
  return Boolean(
    item.isNonArkas || item.fundingSource === 'Non-Biaya' || Number(item.estimatedBudget || 0) === 0
  );
}

export function buildDeepLearningProfile(
  school: SchoolProfile,
  standards: SnpStandardData[],
  raporIndicators: RaporIndicator[]
): DeepLearning2026Profile {
  const safeStandards = Array.isArray(standards) ? standards : [];
  const safeIndicators = Array.isArray(raporIndicators) ? raporIndicators : [];
  const lowestInd = [...safeIndicators].sort((a, b) => a.score - b.score)[0];
  const secondInd = [...safeIndicators].sort((a, b) => a.score - b.score)[1];
  const lowestSnp = [...safeStandards].sort((a, b) => a.score - b.score)[0];

  const targetGraduateDimensions: string[] = [];
  if (safeIndicators.some((i) => (i.code === 'A.2' || i.code === 'A.1') && i.score < 78)) {
    targetGraduateDimensions.push('Penalaran Kritis', 'Kreativitas', 'Komunikasi');
  } else {
    targetGraduateDimensions.push('Penalaran Kritis', 'Kreativitas');
  }
  if (safeIndicators.some((i) => (i.code === 'D.10' || i.code === 'D.8') && i.score < 78)) {
    targetGraduateDimensions.push('Kewargaan', 'Kolaborasi');
  } else {
    targetGraduateDimensions.push('Kolaborasi');
  }
  targetGraduateDimensions.push('Kemandirian', 'Keimanan & Ketakwaan', 'Kesehatan');

  const uniqueDimensions = Array.from(new Set(targetGraduateDimensions)).slice(0, 6);

  const pillars: DeepLearningPillar[] = [
    {
      key: 'berkesadaran',
      title: 'Berkesadaran',
      englishLabel: 'Mindful Learning',
      learningExperience: 'Merefleksi',
      classroomPractice: `Membangun kesadaran tujuan belajar, asesmen diagnostik awal, dan refleksi metakognitif siswa pada ${lowestInd ? `${lowestInd.code} ${lowestInd.name}` : 'pembelajaran inti'} melalui supervisi & Kombel ${school.name}.`,
    },
    {
      key: 'bermakna',
      title: 'Bermakna',
      englishLabel: 'Meaningful Learning',
      learningExperience: 'Mengaplikasi',
      classroomPractice: `Mengaitkan konsep kurikulum dengan konteks nyata ${school.district} & ${school.city} lewat inkuiri, pembelajaran berbasis proyek (PjBL), dan alat peraga kontekstual untuk menutup kesenjangan ${lowestSnp ? lowestSnp.name : 'Standar Proses'}.`,
    },
    {
      key: 'menggembirakan',
      title: 'Menggembirakan',
      englishLabel: 'Joyful Learning',
      learningExperience: 'Memahami',
      classroomPractice: `Menciptakan lingkungan kelas inklusif, aman, dan interaktif (${secondInd ? secondInd.name : 'iklim pembelajaran'}) dengan pemanfaatan Ruang GTK & media ajar digital agar rasa ingin tahu siswa bertumbuh.`,
    },
  ];

  return {
    frameworkTitle: 'Kurikulum Merdeka · Pembelajaran Mendalam (Deep Learning) Update 2026',
    targetGraduateDimensions: uniqueDimensions,
    pillars,
    pedagogicalShiftNote: `Transformasi kelas ${school.name} dari hafalan materi menuju siklus Memahami → Mengaplikasi → Merefleksi dengan 4 kerangka pendukung (Praktik Pedagogis, Lingkungan Belajar Inklusif, Kemitraan Orang Tua/Komite, dan Pemanfaatan Digital).`,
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
        ? `Capaian ${ind.score.toFixed(1)} (${ind.label}, selisih ${gap.toFixed(1)} poin) mencerminkan perlunya pergeseran dari pengajaran prosedural ke Pembelajaran Mendalam (Memahami–Mengaplikasi–Merefleksi) serta penguatan ${lowestSnp ? `${lowestSnp.name} (${lowestSnp.score.toFixed(1)})` : 'Standar Proses & Sarpras'}.`
        : `Capaian ${ind.score.toFixed(1)} (${ind.label}, tren ${ind.trend}) perlu diperkaya lewat praktik inkuiri Berkesadaran–Bermakna–Menggembirakan agar berdampak pada Penalaran Kritis peserta didik.`;

    const deepLearningFocus =
      ind.code === 'A.2'
        ? 'Bermakna & Penalaran Kritis (Mengaplikasi konteks nyata)'
        : ind.code === 'A.1'
          ? 'Berkesadaran & Komunikasi (Memahami–Merefleksi bacaan)'
          : ind.code === 'D.10' || ind.code === 'D.8'
            ? 'Menggembirakan & Kewargaan Inklusif (Lingkungan Belajar Aman)'
            : 'Memahami–Mengaplikasi–Merefleksi & Kolaborasi';

    return {
      id: `irb-${ind.code}`,
      raporCode: ind.code,
      identifikasi: `${ind.code} · ${ind.name}`,
      score: ind.score,
      label: ind.label,
      refleksi: refleksiText,
      benahiArkas: relatedArkas
        ? relatedArkas.activityName
        : `Penguatan perangkat ajar Pembelajaran Mendalam & media kontekstual untuk ${ind.name}`,
      benahiNonArkas: relatedNonArkas
        ? relatedNonArkas.activityName
        : `Lesson study & peer-coaching Kombel berbasis Deep Learning 2026 untuk ${ind.name} (Rp 0)`,
      arkasCode: relatedArkas?.arkasCode || '04.06.05',
      deepLearningFocus,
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
      evidence: `Capaian ${snp.category} pada nilai ${snp.score.toFixed(1)} (skala 7: ${snp.scale7.toFixed(2)}) menjadi fondasi kuat implementasi Kurikulum Merdeka Deep Learning 2026 di ${school.name}.`,
      metricLabel: `${snp.score.toFixed(1)} / 100`,
      irbTag: 'Modal Refleksi PBD',
    })),
    ...topIndicators.map((ind) => ({
      id: `s-ind-${ind.code}`,
      dimension: 'strengths' as const,
      title: `${ind.code} · ${ind.name}`,
      evidence: `${ind.definition} Tren capaian: ${ind.trend} (${ind.delta}), mendukung iklim belajar Menggembirakan (Joyful Learning).`,
      metricLabel: `${ind.score.toFixed(1)} · ${ind.label}`,
      irbTag: 'Identifikasi Unggul',
    })),
    {
      id: 's-school-profile',
      dimension: 'strengths',
      title: `Kesiapan ${school.curriculum} & Ekosistem Digital`,
      evidence: `Akreditasi ${school.accreditation} (${school.accreditationScore}), ${school.teachersCount} pendidik, ${school.classesCount} rombel, dan dukungan ${school.internet} untuk pemanfaatan Ruang GTK & asesmen digital.`,
      metricLabel: `Akreditasi ${school.accreditation}`,
      irbTag: 'Kerangka Digital 2026',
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
        title: `Transformasi Deep Learning pada ${ind.code} · ${ind.name}`,
        evidence: `Tersedia peluang peningkatan ${gap.toFixed(1)} poin menuju ambang Baik (80,0) melalui pendekatan Bermakna (kontekstual), inkuiri, dan siklus Memahami–Mengaplikasi–Merefleksi.`,
        metricLabel: `Gap ${gap.toFixed(1)} poin`,
        irbTag: 'I → R (Deep Learning 2026)',
      };
    }),
    ...priorityStandards.map((snp) => ({
      id: `o-snp-${snp.code}`,
      dimension: 'opportunities' as const,
      title: `Akselerasi ${snp.name} (${snp.code})`,
      evidence: `Berada di skor ${snp.score.toFixed(1)} dengan target ${snp.target.toFixed(1)}; selaras dengan alokasi ${ARKAS_KEMENDIKDASMEN_VERSION.appVersion} dan praktik pedagogis kolaboratif Non-ARKAS Rp 0.`,
      metricLabel: `Target ${snp.target.toFixed(1)}`,
      irbTag: 'B (Benahi Terarah)',
    })),
    {
      id: 'o-kombel-ruang-gtk',
      dimension: 'opportunities',
      title: 'Kombel Lesson Study & Kemitraan Belajar (Ruang GTK 2026)',
      evidence:
        'Pemanfaatan Kombel intra-sekolah dan modul Pembelajaran Mendalam di Ruang GTK mendorong perancangan modul ajar Berkesadaran–Bermakna–Menggembirakan tanpa beban biaya BOS.',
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
      evidence: `Mendorong kenaikan dari rata-rata saat ini (${avgSnp.toFixed(1)}) lewat sinkronisasi IRB Rapor Pendidikan dan 8 Dimensi Profil Lulusan Kurikulum Merdeka 2026.`,
      metricLabel: `+5,0 poin/tahun`,
      irbTag: 'Visi Deep Learning 2026',
    },
    ...(lowestInd
      ? [
          {
            id: `a-ind-${lowestInd.code}`,
            dimension: 'aspirations' as const,
            title: `Penguatan Penalaran Kritis pada ${lowestInd.code} ${lowestInd.name}`,
            evidence: `Menaikkan capaian dari ${lowestInd.score.toFixed(1)} (${lowestInd.label}) menjadi minimal 75,0 dengan menggeser metode kelas ke pengalaman Memahami, Mengaplikasi, dan Merefleksi.`,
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
            evidence: `Menutup selisih terhadap target ${lowestStd.target.toFixed(1)} secara bertahap pada TW I–TW IV untuk mendukung lingkungan pembelajaran yang aman, inklusif, dan bermakna.`,
            metricLabel: `${lowestStd.score.toFixed(1)} → ${lowestStd.target.toFixed(1)}`,
            irbTag: 'Target 8 SNP',
          },
        ]
      : []),
    {
      id: 'a-balanced-rkt',
      dimension: 'aspirations',
      title: 'Sinergi Belanja ARKAS 4.3.2 & Budaya Belajar Non-ARKAS',
      evidence: `Setiap pengadaan media/pelatihan (${ARKAS_KEMENDIKDASMEN_VERSION.appVersion}) diikuti praktik refleksi guru & pembiasaan siswa harian (Rp 0) agar pembelajaran benar-benar berkesadaran dan menggembirakan.`,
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
      evidence: `Seluruh program hasil IRB–PBD & Deep Learning 2026 terhubung dengan format resmi 9 kolom RKT serta kode kegiatan ${ARKAS_KEMENDIKDASMEN_VERSION.appVersion}.`,
      metricLabel: `${safeRktItems.length} Kegiatan`,
      irbTag: 'Output B (Benahi)',
    },
    ...(sampleArkas
      ? [
          {
            id: 'r-arkas-execution',
            dimension: 'results' as const,
            title: `Realisasi Program ARKAS: ${sampleArkas.activityName}`,
            evidence: `Terjadwal pada ${(sampleArkas.quarterTimeline || []).join(', ') || 'TW1–TW4'} dengan kode rekening ${sampleArkas.arkasCode || '-'} (${sampleArkas.fundingSource}) untuk menunjang praktik Mengaplikasi.`,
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
            evidence: `Berjalan sepanjang ${(sampleNonArkas.quarterTimeline || []).join(', ') || 'TW1–TW4'} dengan biaya Rp 0 guna membudayakan pembelajaran Berkesadaran & Menggembirakan.`,
            metricLabel: 'Biaya Rp 0',
            irbTag: 'Benahi Non-ARKAS',
          },
        ]
      : []),
    {
      id: 'r-supervision-cycle',
      dimension: 'results',
      title: 'Evaluasi 8 Dimensi Profil Lulusan & Supervisi Akademik',
      evidence: `Observasi kelas berbasis Pembelajaran Mendalam di TW II dan TW IV diverifikasi Kepala Sekolah (${school.principal}) bersama Pengawas Pembina.`,
      metricLabel: 'TW I – TW IV',
      irbTag: 'Monitoring Mutu 2026',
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
      evidence: `Nilai ${s.score.toFixed(1)} (${s.category}) memperkuat kesiapan tata kelola pembelajaran Kurikulum Merdeka 2026 di ${school.name}.`,
      metricLabel: `${s.score.toFixed(1)} / 100`,
    })),
    ...topInd.map((i) => ({
      id: `swot-s-ind-${i.code}`,
      dimension: 'strengths' as const,
      title: `Capaian Baik pada ${i.code} · ${i.name}`,
      evidence: `Skor ${i.score.toFixed(1)} dengan tren ${i.trend} (${i.delta}) menjadi modal budaya sekolah aman & menggembirakan.`,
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
        evidence: `Skor ${s.score.toFixed(1)} masih terpaut ${gap.toFixed(1)} poin di bawah target ${s.target.toFixed(1)}; ruang praktik inkuiri dan media ajar bermakna perlu diperkuat.`,
        metricLabel: `Defisit ${gap.toFixed(1)} poin`,
      };
    }),
    ...lowInd.map((i) => ({
      id: `swot-w-ind-${i.code}`,
      dimension: 'weaknesses' as const,
      title: `Prioritas Deep Learning ${i.code} · ${i.name}`,
      evidence: `Berada pada skor ${i.score.toFixed(1)} (${i.label}), menandakan perlunya asesmen diagnostik berkala dan pendampingan Penalaran Kritis–Komunikasi.`,
      metricLabel: `${i.score.toFixed(1)} · ${i.label}`,
    })),
  ];

  const opportunities: SwotPoint[] = [
    {
      id: 'swot-o-arkas',
      dimension: 'opportunities',
      title: `Sinkronisasi Anggaran ${ARKAS_KEMENDIKDASMEN_VERSION.appVersion}`,
      evidence: `Pemanfaatan BOSP Reguler dan pemetaan kode kegiatan T-1 mempermudah pengadaan perangkat ajar Deep Learning & bimtek guru.`,
      metricLabel: 'BOSP T-1',
    },
    {
      id: 'swot-o-kombel',
      dimension: 'opportunities',
      title: `Kebijakan Deep Learning 2026 & ${nonCostCount} Aksi Non-ARKAS`,
      evidence: `Panduan Kemendikdasmen via Ruang GTK dan Kombel memungkinkan lesson study Memahami–Mengaplikasi–Merefleksi berjalan rutin dengan Rp 0.`,
      metricLabel: 'Swadaya Rp 0',
    },
    {
      id: 'swot-o-komite',
      dimension: 'opportunities',
      title: `Kemitraan Orang Tua & Konteks Lokal ${school.city}`,
      evidence: `Proyek kokurikuler lintas mapel dapat menggandeng orang tua dan komunitas ${school.district} agar belajar lebih bermakna.`,
      metricLabel: 'Kemitraan Belajar',
    },
  ];

  const lowestInd = lowInd[0];
  const threats: SwotPoint[] = [
    {
      id: 'swot-t-stagnation',
      dimension: 'threats',
      title: lowestInd
        ? `Risiko Pembelajaran Dangkal (Surface Learning) pada ${lowestInd.code}`
        : 'Risiko Pembelajaran Dangkal (Surface Learning)',
      evidence: `Tanpa perubahan pedagogi menuju Penalaran Kritis sejak TW I, skor ${lowestInd ? `${lowestInd.name} (${lowestInd.score.toFixed(1)})` : 'prioritas'} berisiko stagnan pada asesmen nasional berikutnya.`,
      metricLabel: 'Risiko Pedagogis',
    },
    {
      id: 'swot-t-budget-mismatch',
      dimension: 'threats',
      title: 'Ketidakselarasan Belanja vs Akar Masalah PBD',
      evidence: `Pembelanjaan tanpa merujuk IRB Rapor Pendidikan dapat menguras BOSP untuk kegiatan seremonial tanpa menaikkan 8 Dimensi Profil Lulusan.`,
      metricLabel: 'Risiko Tata Kelola',
    },
    {
      id: 'swot-t-fatigue',
      dimension: 'threats',
      title: 'Beban Administrasi vs Waktu Refleksi Guru',
      evidence: `Dengan ${school.teachersCount} guru dan ${school.classesCount} rombel, tanpa penyederhanaan RPP/modul ajar Berkesadaran, guru berisiko kembali ke ceramah satu arah.`,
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

  const deepLearning2026 = buildDeepLearningProfile(school, safeStandards, safeIndicators);

  const irbSoarFit = needsUrgentFix ? 95 : 97;
  const irbSwotFit = needsUrgentFix ? 91 : 86;
  const pureSoarFit = needsUrgentFix ? 82 : 89;
  const pureSwotFit = needsUrgentFix ? 84 : 79;

  const recommendedIsIrbSoar = irbSoarFit >= irbSwotFit;

  const frameworkComparison: FrameworkScoreCard[] = [
    {
      id: 'irb-soar',
      name: 'Terpadu IRB + SOAR · Deep Learning 2026 (Rekomendasi Utama)',
      fitScore: irbSoarFit,
      summary: `Menggabungkan kompas pembenahan resmi PBD (IRB) dengan transformasi kelas Berkesadaran–Bermakna–Menggembirakan (SOAR) bertumpu pada ${highestSnp ? highestSnp.name : 'kekuatan sekolah'}.`,
      whenBestUsed:
        'Paling sesuai untuk menyusun RKT satu tahun penuh karena menyatukan indikator Rapor Pendidikan, 8 Dimensi Profil Lulusan 2026, serta aksi ARKAS 4.3.2 & Non-ARKAS.',
      isRecommended: recommendedIsIrbSoar,
    },
    {
      id: 'irb-swot',
      name: 'IRB + SWOT (Mitigasi Risiko & Surface Learning)',
      fitScore: irbSwotFit,
      summary: `Berfokus menutup defisit ${lowestSnp ? lowestSnp.name : 'standar terendah'} dan mencegah pembelajaran dangkal pada ${lowestInd ? lowestInd.code : 'indikator utama'}.`,
      whenBestUsed:
        'Ideal sebagai pengaman (guardrail) saat meninjau kelayakan belanja BOSP agar anggaran langsung memperkuat kualitas pedagogi dan sarana belajar.',
      isRecommended: !recommendedIsIrbSoar,
    },
    {
      id: 'soar',
      name: 'SOAR Murni (Appreciative Inquiry)',
      fitScore: pureSoarFit,
      summary: 'Berorientasi pada visi jangka panjang, aspirasi guru, dan hasil terukur.',
      whenBestUsed: 'Cocok untuk rapat motivasi Kombel dan penyelarasan visi Kurikulum Merdeka.',
      isRecommended: false,
    },
    {
      id: 'swot',
      name: 'SWOT Murni (Audit Internal-Eksternal)',
      fitScore: pureSwotFit,
      summary: 'Memetakan faktor internal (S-W) dan risiko eksternal (O-T) secara seimbang.',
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
        : `Penguatan Perangkat Ajar Deep Learning & Media Kontekstual ${lowestInd ? lowestInd.name : 'Numerasi'}`,
      rationale: `Menjawab langsung temuan IRB (${lowestInd ? `${lowestInd.code} skor ${lowestInd.score.toFixed(1)}` : 'indikator prioritas'}), menutup Weakness SWOT pada ${lowestSnp ? lowestSnp.name : 'Sarpras/Proses'}, dan mendorong pengalaman Mengaplikasi yang bermakna.`,
      linkedFrameworks: 'IRB · SOAR · SWOT',
      fundingType: 'ARKAS 4.3.2',
      arkasCode: arkasPick?.arkasCode || '03.03.02',
      targetOutcome: `Kenaikan skor ${lowestInd ? lowestInd.code : 'prioritas'} >= +6 poin & penguatan Penalaran Kritis`,
      deepLearningTag: 'Bermakna · Mengaplikasi · Penalaran Kritis',
    },
    {
      rank: 2,
      title: nonArkasPick
        ? `${nonArkasPick.activityName}`
        : 'Kombel Lesson Study Deep Learning: Asesmen Diagnostik, Refleksi & Ruang GTK',
      rationale: `Memanfaatkan Strength SWOT (${highestSnp ? highestSnp.name : 'tata kelola guru'}) dan Opportunity SOAR tanpa biaya BOS (Rp 0) untuk membudayakan siklus Memahami–Mengaplikasi–Merefleksi.`,
      linkedFrameworks: 'SOAR · IRB · SWOT',
      fundingType: 'Non-ARKAS (Rp 0)',
      targetOutcome: '100% guru menerapkan modul ajar Berkesadaran & Menggembirakan tiap bulan',
      deepLearningTag: 'Berkesadaran · Merefleksi · Kolaborasi',
    },
    {
      rank: 3,
      title: secondLowInd
        ? `Proyek Kokurikuler & Lingkungan Belajar Inklusif untuk ${secondLowInd.code} · ${secondLowInd.name}`
        : 'Supervisi Klinis Pembelajaran Mendalam & Pengawasan Mutu (TW I–IV)',
      rationale: `Mencegah Threat SWOT berupa pembelajaran dangkal pada indikator sekunder (${secondLowInd ? `skor ${secondLowInd.score.toFixed(1)}` : 'iklim belajar'}) dengan melibatkan kemitraan orang tua dan komite sekolah.`,
      linkedFrameworks: 'SWOT · IRB · SOAR',
      fundingType: 'Non-ARKAS (Rp 0)',
      targetOutcome: 'Seluruh indikator Rapor Pendidikan mencapai kategori Baik & profil Kewargaan menguat',
      deepLearningTag: 'Menggembirakan · Kemitraan · Kewargaan',
    },
  ];

  const recommendedApproachTitle = recommendedIsIrbSoar
    ? 'Pilihan Terbaik AI: Sinergi IRB + SOAR · Kurikulum Merdeka Deep Learning 2026'
    : 'Pilihan Terbaik AI: Sinergi IRB + SWOT · Kurikulum Merdeka Deep Learning 2026';

  const confidenceLabel = `Kesesuaian ${irbSoarFit}% untuk ${school.name}`;

  const executiveReason =
    `Berdasarkan analisis data ${school.name} (rata-rata 8 SNP ${avgSnp.toFixed(1)}/100, standar terkuat ${highestSnp ? `${highestSnp.name} ${highestSnp.score.toFixed(1)}` : 'Pengelolaan'}, serta prioritas pada ${lowestInd ? `${lowestInd.code} ${lowestInd.name} (${lowestInd.score.toFixed(1)})` : 'indikator Rapor'}), pendekatan terbaik adalah menyinergikan IRB + SOAR (dengan pengendali risiko SWOT) melalui lensa Pembelajaran Mendalam (Deep Learning) Kurikulum Merdeka Update 2026: Berkesadaran, Bermakna, dan Menggembirakan menuju 8 Dimensi Profil Lulusan.`;

  const narrativeSummary = [
    `REKOMENDASI PILIHAN TERBAIK AI (KURIKULUM MERDEKA DEEP LEARNING 2026) — ${school.name.toUpperCase()} (NPSN: ${school.npsn})`,
    `Pendekatan Terpilih: ${recommendedApproachTitle} (${confidenceLabel})`,
    `Fokus Dimensi Lulusan 2026: ${deepLearning2026.targetGraduateDimensions.join(', ')}`,
    '',
    `Alasan Pemilihan:`,
    executiveReason,
    '',
    '3 Aksi Paling Sesuai (Gabungan SOAR + IRB + SWOT + Deep Learning 2026):',
    ...topBestActions.map(
      (a) =>
        `${a.rank}. [${a.fundingType}${a.arkasCode ? ` · Kode ${a.arkasCode}` : ''} · ${a.deepLearningTag}] ${a.title} — ${a.rationale} (Target: ${a.targetOutcome})`
    ),
  ].join('\n');

  return {
    recommendedApproachTitle,
    confidenceLabel,
    executiveReason,
    deepLearning2026,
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
    `LAPORAN ANALISIS TERPADU (SOAR + IRB + SWOT · KURIKULUM MERDEKA DEEP LEARNING 2026)`,
    `Sekolah: ${matrix.schoolName} (NPSN: ${matrix.npsn})`,
    `Rata-Rata 8 SNP: ${matrix.overallSnpAverage.toFixed(1)} / 100`,
    '',
  ];

  if (bestChoice) {
    sections.push(bestChoice.narrativeSummary, '');
  }

  if (irbRows.length > 0) {
    sections.push(
      '=== ANALISIS IRB (IDENTIFIKASI - REFLEKSI - BENAHI · DEEP LEARNING 2026) ===',
      ...irbRows.map(
        (r, i) =>
          `${i + 1}. [I] ${r.identifikasi} (${r.score.toFixed(1)} · ${r.label})\n   [DL 2026] ${r.deepLearningFocus}\n   [R] ${r.refleksi}\n   [B-ARKAS ${r.arkasCode}] ${r.benahiArkas}\n   [B-Non-ARKAS Rp 0] ${r.benahiNonArkas}`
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
