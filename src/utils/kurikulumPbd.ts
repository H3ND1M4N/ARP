import {
  ARKAS_KEMENDIKDASMEN_VERSION,
  RaporIndicator,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from './petaMutuMath';
import { StorageLike } from './storagePersistence';

export type CurriculumPillarType =
  | 'Intrakurikuler'
  | 'Kokurikuler (Projek Profil)'
  | 'Ekstrakurikuler & Budaya Sekolah';

export interface CurriculumStructureItem {
  id: string;
  pillar: CurriculumPillarType;
  raporCode: string;
  raporName: string;
  title: string;
  learningFocus: string;
  activityInspiration: string;
  scheduleLabel: string;
  personInCharge: string;
  fundingType: 'ARKAS 4.3.2' | 'Non-ARKAS (Rp 0)';
  arkasCode: string;
  estimatedBudget: number;
}

export interface SupervisionScheduleItem {
  id: string;
  quarter: 'TW1' | 'TW2' | 'TW3' | 'TW4';
  periodLabel: string;
  focusArea: string;
  supervisorRole: string;
  evidenceOutput: string;
}

export interface KurikulumBlueprint {
  schoolName: string;
  npsn: string;
  academicYear: string;
  curriculumName: string;
  characteristicsSummary: string;
  strengthHighlights: string[];
  priorityNeeds: string[];
  defaultVision: string;
  defaultMissions: string[];
  defaultGoals: string[];
  learningStructures: CurriculumStructureItem[];
  supervisionPlan: SupervisionScheduleItem[];
}

export interface PersistedKspEdits {
  npsn: string;
  vision: string;
  missionsText: string;
  goalsText: string;
  syncedActionIds: string[];
  updatedAt: string;
}

export const ARP_KSP_STORAGE_KEY = 'arp_persisted_ksp_v1';

export function buildKurikulumFromRapor(
  school: SchoolProfile,
  standards: SnpStandardData[],
  raporIndicators: RaporIndicator[],
  academicYear = '2026/2027'
): KurikulumBlueprint {
  const safeStandards = Array.isArray(standards) ? standards : [];
  const safeIndicators = Array.isArray(raporIndicators) ? raporIndicators : [];

  const sortedIndAsc = [...safeIndicators].sort((a, b) => a.score - b.score);
  const sortedIndDesc = [...safeIndicators].sort((a, b) => b.score - a.score);
  const sortedSnpDesc = [...safeStandards].sort((a, b) => b.score - a.score);
  const sortedSnpAsc = [...safeStandards].sort((a, b) => a.score - b.score);

  const lowestInd = sortedIndAsc[0];
  const secondLowInd = sortedIndAsc[1];
  const topInd = sortedIndDesc[0];
  const secondTopInd = sortedIndDesc[1];
  const topSnp = sortedSnpDesc[0];
  const lowSnp = sortedSnpAsc[0];

  const avgSnp =
    safeStandards.length > 0
      ? (
          safeStandards.reduce((sum, s) => sum + Number(s.score || 0), 0) / safeStandards.length
        ).toFixed(1)
      : '75.0';

  const characteristicsSummary =
    `${school.name} (NPSN: ${school.npsn}, ${school.status}, Akreditasi ${school.accreditation}) melayani ${school.studentsCount} peserta didik dalam ${school.classesCount} rombongan belajar dengan ${school.teachersCount} pendidik di ${school.district}, ${school.city}. Berdasarkan Rapor Pendidikan & Peta Mutu (rata-rata 8 SNP ${avgSnp}/100), kekuatan utama sekolah berada pada ${topInd ? `${topInd.code} ${topInd.name} (${topInd.score})` : 'iklim sekolah aman'} dan ${topSnp ? `${topSnp.name} (${topSnp.score.toFixed(1)})` : 'pengelolaan sekolah'}, sedangkan pengembangan kurikulum diprioritaskan pada ${lowestInd ? `${lowestInd.code} ${lowestInd.name} (${lowestInd.score})` : 'numerasi'} serta ${lowSnp ? `${lowSnp.name} (${lowSnp.score.toFixed(1)})` : 'sarana belajar'}.`;

  const strengthHighlights = [
    topInd
      ? `${topInd.code} ${topInd.name} mencapai kategori ${topInd.sourceLabel || topInd.label} (${topInd.score}, tren ${topInd.trend}).`
      : 'Lingkungan satuan pendidikan kondusif dan aman untuk belajar.',
    secondTopInd
      ? `${secondTopInd.code} ${secondTopInd.name} berada di skor ${secondTopInd.score} (${secondTopInd.sourceLabel || secondTopInd.label}).`
      : 'Budaya toleransi dan kebinekaan warga sekolah terjaga baik.',
    topSnp
      ? `${topSnp.name} memperoleh capaian terbaik (${topSnp.score.toFixed(1)}/100) sebagai penopang tata kelola kurikulum.`
      : 'Tata kelola satuan pendidikan berjalan tertib.',
  ];

  const priorityNeeds = [
    lowestInd
      ? `Penguatan ${lowestInd.code} ${lowestInd.name} (skor ${lowestInd.score} · ${lowestInd.sourceLabel || lowestInd.label}) melalui pembelajaran kontekstual & asesmen formatif.`
      : 'Penguatan kompetensi numerasi & literasi dasar peserta didik.',
    secondLowInd
      ? `Pembenahan ${secondLowInd.code} ${secondLowInd.name} (skor ${secondLowInd.score} · ${secondLowInd.sourceLabel || secondLowInd.label}) lewat budaya sekolah inklusif.`
      : 'Penguatan iklim inklusivitas dan layanan ramah anak.',
    lowSnp
      ? `Optimalisasi ${lowSnp.name} (${lowSnp.score.toFixed(1)} terhadap target ${lowSnp.target.toFixed(1)}) secara bertahap lewat RKT ARKAS 4.3.2 & swadaya.`
      : 'Optimalisasi sarana prasarana & media pembelajaran kelas.',
  ];

  const defaultVision = `Terwujudnya peserta didik ${school.name} yang berakhlak mulia, cakap literasi-numerasi, bernalar kritis, dan bertumbuh dalam budaya sekolah yang aman, nyaman, dan inklusif.`;

  const defaultMissions = [
    `Menyelenggarakan pembelajaran intrakurikuler aktif & terdiferensiasi untuk meningkatkan capaian ${lowestInd ? lowestInd.name : 'numerasi dan literasi'}.`,
    `Menguatkan budaya sekolah aman, nyaman, bebas perundungan, dan inklusif sebagai wujud karakter warga sekolah ${school.district}.`,
    `Mengoptimalkan Komunitas Belajar (Kombel) guru dan pemanfaatan Ruang GTK untuk inovasi perangkat ajar tanpa membebani biaya.`,
    `Menjalin kemitraan aktif orang tua, komite sekolah, dan pengawas pembina dalam pemantauan mutu dan proyek kokurikuler siswa.`,
  ];

  const defaultGoals = [
    `Meningkatkan skor ${lowestInd ? `${lowestInd.code} ${lowestInd.name}` : 'indikator terendah'} minimal +6 poin pada Rapor Pendidikan tahun berikutnya.`,
    `Memastikan 100% guru menyusun modul ajar berdiferensiasi dan asesmen diagnostik awal semester pada Tahun Ajaran ${academicYear}.`,
    `Menumbuhkan pembiasaan literasi-numerasi harian dan budaya sekolah ramah anak di seluruh rombongan belajar (${school.classesCount} rombel).`,
  ];

  const learningStructures: CurriculumStructureItem[] = [
    {
      id: 'ksp-intra-numerasi',
      pillar: 'Intrakurikuler',
      raporCode: lowestInd?.code || 'A.2',
      raporName: lowestInd?.name || 'Kemampuan Numerasi',
      title: `Penajaman Intrakurikuler & Asesmen Diagnostik (${lowestInd?.code || 'A.2'} · ${lowestInd?.name || 'Numerasi'})`,
      learningFocus: `Integrasi soal pemecahan masalah nyata lintas mata pelajaran, pembiasaan umpan balik formatif, dan pendampingan siswa sesuai level capaian Rapor (${lowestInd ? lowestInd.score : '62.1'}).`,
      activityInspiration: 'Inspirasi Deep Learning: Klinik belajar kontekstual memakai alat peraga & situasi sehari-hari siswa (simulasi belanja koperasi/kebun sekolah).',
      scheduleLabel: 'Sepanjang Semester 1 & 2 (Mingguan)',
      personInCharge: 'Wakasek Kurikulum & Guru Kelas',
      fundingType: 'ARKAS 4.3.2',
      arkasCode: '03.03.02',
      estimatedBudget: 3500000,
    },
    {
      id: 'ksp-intra-literasi',
      pillar: 'Intrakurikuler',
      raporCode: 'A.1',
      raporName: 'Kemampuan Literasi',
      title: 'Penguatan Literasi Terpadu & Pojok Baca Interaktif di Setiap Kelas',
      learningFocus: 'Membaca pemahaman teks informasi & sastra sebelum materi inti, serta pengayaan koleksi buku non-teks di perpustakaan dan pojok baca.',
      activityInspiration: 'Inspirasi Deep Learning: Gerakan membaca senyap 15 menit & diskusi cerita bermakna antar teman.',
      scheduleLabel: 'Harian / TW1 – TW4',
      personInCharge: 'Tim Literasi & Pengelola Perpustakaan',
      fundingType: 'ARKAS 4.3.2',
      arkasCode: '02.02.01',
      estimatedBudget: 4000000,
    },
    {
      id: 'ksp-koku-kontekstual',
      pillar: 'Kokurikuler (Projek Profil)',
      raporCode: secondLowInd?.code || 'D.10',
      raporName: secondLowInd?.name || 'Iklim Inklusivitas & Lingkungan Belajar',
      title: `Proyek Kokurikuler Lintas Mapel: Lingkungan Belajar Nyaman & Kearifan ${school.city}`,
      learningFocus: `Menjembatani penguatan karakter dan peningkatan ${secondLowInd ? secondLowInd.name : 'inklusivitas'} lewat kolaborasi proyek siswa, guru, dan orang tua.`,
      activityInspiration: 'Inspirasi Deep Learning: Pameran karya siswa ramah anak, kampanye Sahabat Inklusi, & proyek sosial lingkungan sekolah.',
      scheduleLabel: 'TW2 & TW4 (Blok Projek Semester)',
      personInCharge: 'Koordinator Kokurikuler & Komite',
      fundingType: 'Non-ARKAS (Rp 0)',
      arkasCode: 'NON-ARKAS',
      estimatedBudget: 0,
    },
    {
      id: 'ksp-ekstra-budaya',
      pillar: 'Ekstrakurikuler & Budaya Sekolah',
      raporCode: 'D.4',
      raporName: 'Budaya Sekolah Aman, Nyaman & Kebinekaan',
      title: 'Budaya Sekolah Aman Nyaman, Ekstrakurikuler Ramah Anak & Kombel Refleksi Guru',
      learningFocus: 'Menjaga keterpaduan pembiasaan positif di luar jam inti agar iklim sekolah tetap aman, bebas perundungan, dan mendukung kesejahteraan siswa.',
      activityInspiration: 'Inspirasi Deep Learning: Senyum-Sapa-Salam pagi, jurnal refleksi mingguan siswa, & Kombel guru dwi-mingguan via Ruang GTK.',
      scheduleLabel: 'Harian & Dwi-Mingguan (TW1 – TW4)',
      personInCharge: 'Kepala Sekolah, Guru & Tim TPPK',
      fundingType: 'Non-ARKAS (Rp 0)',
      arkasCode: 'NON-ARKAS',
      estimatedBudget: 0,
    },
  ];

  const supervisionPlan: SupervisionScheduleItem[] = [
    {
      id: 'sup-tw1',
      quarter: 'TW1',
      periodLabel: 'Triwulan I (Januari – Maret)',
      focusArea: `Penyelarasan Dokumen KSP/KOSP ${academicYear}, Asesmen Diagnostik Awal & Penetapan Prioritas PBD`,
      supervisorRole: `Kepala Sekolah (${school.principal}) & Pengawas Pembina (${school.supervisor})`,
      evidenceOutput: 'Dokumen KSP disahkan, hasil pemetaan diagnostik kelas, & jadwal Kombel semester genap.',
    },
    {
      id: 'sup-tw2',
      quarter: 'TW2',
      periodLabel: 'Triwulan II (April – Juni)',
      focusArea: `Supervisi Klinis Kelas Fokus ${lowestInd?.code || 'A.2'} & Keterlaksanaan Budaya Sekolah Aman Nyaman`,
      supervisorRole: 'Kepala Sekolah & Tim Kurikulum bersama Pengawas Wilayah',
      evidenceOutput: 'Instrumen observasi pembelajaran, catatan umpan balik guru, & dokumentasi projek kokurikuler.',
    },
    {
      id: 'sup-tw3',
      quarter: 'TW3',
      periodLabel: 'Triwulan III (Juli – September)',
      focusArea: 'Review Awal Tahun Ajaran Baru, Efektivitas Pojok Baca / Media Ajar ARKAS 4.3.2 & Persiapan ANBK',
      supervisorRole: 'Kepala Sekolah & Koordinator Kombel Sekolah',
      evidenceOutput: 'Laporan kesiapan perangkat ajar semester ganjil & rekap pemanfaatan sarana belajar.',
    },
    {
      id: 'sup-tw4',
      quarter: 'TW4',
      periodLabel: 'Triwulan IV (Oktober – Desember)',
      focusArea: 'Evaluasi Ketercapaian Kurikulum, Audit Dampak terhadap SPM/Rapor Pendidikan & Bahan RKT Tahun Berikutnya',
      supervisorRole: 'Kepala Sekolah, Komite Sekolah & Pengawas Pembina',
      evidenceOutput: 'Berita acara evaluasi KSP, tindak lanjut RKT T+1, & laporan umpan balik orang tua.',
    },
  ];

  return {
    schoolName: school.name,
    npsn: school.npsn,
    academicYear,
    curriculumName: school.curriculum || 'Kurikulum Merdeka',
    characteristicsSummary,
    strengthHighlights,
    priorityNeeds,
    defaultVision,
    defaultMissions,
    defaultGoals,
    learningStructures,
    supervisionPlan,
  };
}

export function curriculumStructureToRktItem(
  item: CurriculumStructureItem,
  raporIndicators: RaporIndicator[]
): RktActionItem {
  const matched = raporIndicators.find(
    (r) => r.code.toUpperCase() === item.raporCode.toUpperCase()
  );
  const currentScore = matched?.score ?? 68;
  const isNonArkas = item.fundingType === 'Non-ARKAS (Rp 0)' || item.estimatedBudget === 0;

  return {
    id: `rkt-ksp-${item.id}-${Date.now()}`,
    raporCode: item.raporCode,
    raporName: item.raporName,
    currentScore,
    category: currentScore >= 70 ? 'Baik' : currentScore >= 55 ? 'Sedang' : 'Kurang',
    priorityLevel: currentScore < 70 ? 'Prioritas Utama (P1)' : 'Prioritas Lanjutan (P2)',
    rootCause: `Kebutuhan penyelarasan Kurikulum (${item.pillar}) berdasarkan capaian ${item.raporCode} ${item.raporName}.`,
    programName: `Kurikulum (${item.pillar}): ${item.title}`,
    activityName: `${item.title} — ${item.activityInspiration.replace(/^Inspirasi Deep Learning:\s*/i, '')}`,
    arkasCode: isNonArkas ? 'NON-ARKAS' : item.arkasCode,
    targetIndicator: item.learningFocus,
    estimatedBudget: isNonArkas ? 0 : item.estimatedBudget,
    fundingSource: isNonArkas ? 'Non-Biaya' : 'BOS Reguler',
    isNonArkas,
    quarterTimeline:
      item.pillar === 'Kokurikuler (Projek Profil)' ? ['TW2', 'TW4'] : ['TW1', 'TW2', 'TW3', 'TW4'],
    personInCharge: item.personInCharge,
    notes: isNonArkas
      ? `Sinkron Kurikulum Sekolah (KSP) Non-ARKAS Rp 0`
      : `Sinkron Kurikulum Sekolah (KSP) · ${ARKAS_KEMENDIKDASMEN_VERSION.appVersion}`,
  };
}

export function formatKspDocumentText(
  blueprint: KurikulumBlueprint,
  school: SchoolProfile,
  vision: string,
  missionsText: string,
  goalsText: string
): string {
  return [
    `DOKUMEN KERANGKA KURIKULUM SATUAN PENDIDIKAN (KSP / KOSP)`,
    `BERBASIS RAPOR PENDIDIKAN & PERENCANAAN BERBASIS DATA (PBD)`,
    `================================================================`,
    `Satuan Pendidikan : ${school.name}`,
    `NPSN              : ${school.npsn}`,
    `Tahun Ajaran      : ${blueprint.academicYear}`,
    `Kurikulum Acuan   : ${blueprint.curriculumName}`,
    `Kepala Sekolah    : ${school.principal} (NIP. ${school.principalNip || '-'})`,
    `Pengawas Pembina  : ${school.supervisor} (NIP. ${school.supervisorNip || '-'})`,
    '',
    `I. ANALISIS KARAKTERISTIK SATUAN PENDIDIKAN`,
    blueprint.characteristicsSummary,
    '',
    `Kekuatan Rapor & SNP:`,
    ...blueprint.strengthHighlights.map((s, i) => `${i + 1}. ${s}`),
    '',
    `Prioritas Pembenahan Kurikulum:`,
    ...blueprint.priorityNeeds.map((n, i) => `${i + 1}. ${n}`),
    '',
    `II. VISI, MISI, DAN TUJUAN SATUAN PENDIDIKAN`,
    `Visi:`,
    vision,
    '',
    `Misi:`,
    missionsText,
    '',
    `Tujuan Sekolah:`,
    goalsText,
    '',
    `III. PENGORGANISASIAN PEMBELAJARAN (INTRAKURIKULER, KOKURIKULER & BUDAYA SEKOLAH)`,
    ...blueprint.learningStructures.map(
      (st, i) =>
        `${i + 1}. [${st.pillar}] ${st.title}\n` +
        `   - Kaitan Rapor: ${st.raporCode} · ${st.raporName}\n` +
        `   - Fokus Kurikulum: ${st.learningFocus}\n` +
        `   - ${st.activityInspiration}\n` +
        `   - Jadwal & PJ: ${st.scheduleLabel} | ${st.personInCharge}\n` +
        `   - Pendanaan RKT: ${st.fundingType}${st.fundingType === 'ARKAS 4.3.2' ? ` (Kode ${st.arkasCode} · Rp ${st.estimatedBudget.toLocaleString('id-ID')})` : ''}`
    ),
    '',
    `IV. JADWAL SUPERVISI AKADEMIK & PENDAMPINGAN PENGAWAS PEMBINA`,
    ...blueprint.supervisionPlan.map(
      (sup) =>
        `- ${sup.periodLabel}: ${sup.focusArea}\n` +
        `  Pelaksana: ${sup.supervisorRole} | Bukti Fisik: ${sup.evidenceOutput}`
    ),
  ].join('\n');
}

export function loadPersistedKspEdits(
  npsn: string,
  storage?: StorageLike | null
): PersistedKspEdits | null {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return null;

  try {
    const raw = store.getItem(`${ARP_KSP_STORAGE_KEY}_${npsn}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedKspEdits>;
    if (!parsed || typeof parsed.vision !== 'string') return null;
    return {
      npsn,
      vision: parsed.vision,
      missionsText: typeof parsed.missionsText === 'string' ? parsed.missionsText : '',
      goalsText: typeof parsed.goalsText === 'string' ? parsed.goalsText : '',
      syncedActionIds: Array.isArray(parsed.syncedActionIds) ? parsed.syncedActionIds : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function savePersistedKspEdits(
  edits: Omit<PersistedKspEdits, 'updatedAt'>,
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
    const payload: PersistedKspEdits = {
      ...edits,
      updatedAt: new Date().toISOString(),
    };
    store.setItem(`${ARP_KSP_STORAGE_KEY}_${edits.npsn}`, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
