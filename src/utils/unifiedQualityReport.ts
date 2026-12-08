import JSZip from 'jszip';
import {
  ARKAS_KEMENDIKDASMEN_VERSION,
  RaporIndicator,
  RootCauseItem,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from './petaMutuMath';
import { buildDynamicRootCauses } from './rootCauseDynamic';
import {
  buildIntegratedStrategicSynthesis,
  buildIrbRows,
  buildSoarMatrix,
  buildSwotMatrix,
  IntegratedAiBestChoice,
} from './soarAnalysis';
import {
  EIGHT_GRADUATE_DIMENSIONS,
  FOUR_HOLISTIC_PILLARS,
  PERMENDIKDASMEN_2026_REFERENCES,
} from './kurikulumUpdater';
import { StorageLike } from './storagePersistence';

export const ARP_UNIFIED_CURRICULUM_REPORT_KEY = 'arp_unified_curriculum_report_v1';

export interface UnifiedReportSection {
  id: string;
  numberLabel: string;
  title: string;
  paragraphs: string[];
  keyHighlights: string[];
}

export interface UnifiedCurriculumReport {
  schoolName: string;
  npsn: string;
  academicYear: string;
  selectedMethodologyTitle: string;
  confidenceLabel: string;
  methodologyRationale: string;
  overallSnpAverage: number;
  chapterTitle: string;
  sections: UnifiedReportSection[];
  rootCauses: RootCauseItem[];
  bestChoice: IntegratedAiBestChoice;
  fullChapterText: string;
  characteristicsDigestForKsp: string;
  aiRefinedNarrative?: string;
  updatedAt: string;
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildUnifiedCurriculumReport(
  school: SchoolProfile,
  standards: SnpStandardData[],
  raporIndicators: RaporIndicator[],
  rktItems: RktActionItem[],
  academicYear = '2026/2027'
): UnifiedCurriculumReport {
  const safeStandards = Array.isArray(standards) ? standards : [];
  const safeIndicators = Array.isArray(raporIndicators) ? raporIndicators : [];
  const safeRktItems = Array.isArray(rktItems) ? rktItems : [];

  const bestChoice = buildIntegratedStrategicSynthesis(
    school,
    safeStandards,
    safeIndicators,
    safeRktItems
  );
  const soarMatrix = buildSoarMatrix(school, safeStandards, safeIndicators, safeRktItems);
  const swotMatrix = buildSwotMatrix(school, safeStandards, safeIndicators, safeRktItems);
  const irbRows = buildIrbRows(safeStandards, safeIndicators, safeRktItems);
  const rootCauses = buildDynamicRootCauses(school, safeStandards, safeIndicators);

  const avgSnp = soarMatrix.overallSnpAverage;
  const sortedSnpDesc = [...safeStandards].sort((a, b) => b.score - a.score);
  const sortedSnpAsc = [...safeStandards].sort((a, b) => a.score - b.score);
  const sortedIndDesc = [...safeIndicators].sort((a, b) => b.score - a.score);
  const sortedIndAsc = [...safeIndicators].sort((a, b) => a.score - b.score);

  const highestSnp = sortedSnpDesc[0];
  const lowestSnp = sortedSnpAsc[0];
  const topInd = sortedIndDesc[0];
  const secondTopInd = sortedIndDesc[1];
  const lowestInd = sortedIndAsc[0];
  const secondLowInd = sortedIndAsc[1];
  const baikCount = safeIndicators.filter((i) => i.label === 'Baik').length;
  const needFixCount = Math.max(0, safeIndicators.length - baikCount);

  const section1Paragraphs = [
    `${school.name} (NPSN: ${school.npsn}, status ${school.status}, Akreditasi ${school.accreditation} dengan skor ${school.accreditationScore}) merupakan satuan pendidikan jenjang ${school.level} yang berlokasi di ${school.address}, Desa ${school.village}, ${school.district}, ${school.city}, ${school.province}. Pada Tahun Ajaran ${academicYear}, sekolah melayani ${school.studentsCount} peserta didik dalam ${school.classesCount} rombongan belajar yang diampu oleh ${school.teachersCount} pendidik.`,
    `Berdasarkan pemetaan mutu 8 Standar Nasional Pendidikan (SNP), rata-rata indeks mutu sekolah mencapai ${avgSnp.toFixed(1)}/100. Kekuatan kelembagaan paling menonjol berada pada ${highestSnp ? `${highestSnp.name} (skor ${highestSnp.score.toFixed(1)})` : 'Standar Pengelolaan'}, sedangkan pemenuhan standar yang paling membutuhkan penguatan adalah ${lowestSnp ? `${lowestSnp.name} (skor ${lowestSnp.score.toFixed(1)} terhadap target ${lowestSnp.target.toFixed(1)})` : 'Standar Sarana dan Prasarana'}.`,
  ];

  const section2Paragraphs = [
    `Hasil Rapor Pendidikan aktif menunjukkan ${baikCount} dari ${safeIndicators.length} indikator utama telah mencapai predikat Baik, dengan capaian tertinggi pada ${topInd ? `${topInd.code} ${topInd.name} (${topInd.score.toFixed(1)} · ${topInd.trend})` : 'iklim keamanan sekolah'}${secondTopInd ? ` diikuti ${secondTopInd.code} ${secondTopInd.name} (${secondTopInd.score.toFixed(1)})` : ''}. Sementara itu, terdapat ${needFixCount} indikator yang masih memerlukan intervensi terarah agar melampaui standar pelayanan minimal.`,
    `Penelusuran akar masalah (Root Cause Analysis PBD) mengidentifikasi prioritas pembenahan utama pada ${lowestInd ? `${lowestInd.code} ${lowestInd.name} (skor ${lowestInd.score.toFixed(1)}, kategori ${lowestInd.label})` : 'indikator prioritas'}${secondLowInd ? ` dan ${secondLowInd.code} ${secondLowInd.name} (skor ${secondLowInd.score.toFixed(1)})` : ''}. Akar penyebab tidak berdiri sendiri pada capaian hasil belajar siswa, melainkan berhulu pada ketersediaan media/alat peraga pembelajaran kontekstual (${lowestSnp?.name || 'Standar Sarpras'}), variasi asesmen diagnostik awal di kelas (Standar Proses), serta optimalisasi berbagi praktik baik guru melalui Komunitas Belajar (Kombel) dan Ruang GTK.`,
  ];

  const section3Paragraphs = [
    `Melalui sintesis seluruh kerangka analisis mutu (Identifikasi-Refleksi-Benahi PBD, penguatan aspirasi SOAR, serta pengaman risiko SWOT), AI merekomendasikan pendekatan tunggal paling efektif bagi ${school.name}: "${bestChoice.recommendedApproachTitle}" (${bestChoice.confidenceLabel}).`,
    `Kekuatan internal (${soarMatrix.strengths.slice(0, 2).map((s) => s.title).join(' dan ')}) dimanfaatkan sebagai modal utama untuk mengangkat peluang perbaikan (${soarMatrix.opportunities.slice(0, 2).map((o) => o.title).join(' dan ')}), sekaligus memitigasi risiko ${swotMatrix.threats[0]?.title || 'stagnasi kompetensi'} dan ${swotMatrix.threats[1]?.title || 'ketidakselarasan belanja BOSP'} melalui kombinasi program berbiaya ARKAS 4.3.2 dan budaya sekolah tanpa biaya (Rp 0).`,
  ];

  const section4Paragraphs = [
    `Mengacu pada Permendikdasmen Nomor 13 Tahun 2025, Kepmendikdasmen Nomor 126/P/2025 tentang Pembelajaran Mendalam (Deep Learning), dan Kepmendikdasmen Nomor 127/P/2025, analisis mutu di atas diterjemahkan langsung ke dalam Kurikulum Satuan Pendidikan (KSP) ${school.name} agar pembelajaran berlangsung secara berkesadaran (mindful), bermakna (meaningful), dan menggembirakan (joyful) melalui 4 Olahan Holistik (Olah Pikir, Olah Hati, Olah Rasa, dan Olah Raga).`,
    `Pengorganisasian pembelajaran difokuskan pada tiga pilar saling terkait: (1) Intrakurikuler yang menajamkan literasi-numerasi kontekstual dan asesmen formatif untuk mengatasi ${lowestInd ? `${lowestInd.code} ${lowestInd.name}` : 'capaian terendah'}, disertai pengenalan bertahap muatan pilihan Koding & Kecerdasan Artifisial (KKA); (2) Kokurikuler berbasis pengalaman nyata lintas mata pelajaran yang terukur untuk menumbuhkan 8 Dimensi Profil Lulusan (${EIGHT_GRADUATE_DIMENSIONS.slice(0, 4).join(', ')}, dll.); dan (3) Ekstrakurikuler serta pembiasaan Budaya Sekolah Aman, Nyaman, dan Ramah Anak secara rutin.`,
  ];

  const arkasActions = bestChoice.topBestActions.filter((a) => a.fundingType === 'ARKAS 4.3.2');
  const nonArkasActions = bestChoice.topBestActions.filter((a) => a.fundingType !== 'ARKAS 4.3.2');

  const section5Paragraphs = [
    `Agar analisis mutu dalam dokumen kurikulum ini terlaksana efektif sepanjang Tahun Ajaran ${academicYear}, seluruh prioritas diturunkan ke dalam Rencana Kerja Tahunan (RKT) yang memadukan penganggaran ${ARKAS_KEMENDIKDASMEN_VERSION.appVersion} dan kegiatan swadaya Non-ARKAS (Rp 0).`,
    `Program terfokus meliputi: ${arkasActions.map((a) => `${a.title} [Kode ARKAS ${a.arkasCode || '03.03.02'}]`).join('; ') || 'pengadaan media belajar kontekstual'}; serta penguatan tanpa biaya: ${nonArkasActions.map((a) => a.title).join('; ') || 'pertemuan Kombel guru dan budaya sekolah aman nyaman'}. Keterlaksanaan kurikulum dan RKT dievaluasi berkala pada Triwulan I–IV oleh Kepala Sekolah (${school.principal || '-'}) bersama Pengawas Pembina (${school.supervisor || '-'}).`,
  ];

  const sections: UnifiedReportSection[] = [
    {
      id: 'sec-profil-snp',
      numberLabel: '1.1',
      title: 'Profil Satuan Pendidikan & Pemetaan Mutu 8 SNP',
      paragraphs: section1Paragraphs,
      keyHighlights: [
        `Rata-rata 8 SNP: ${avgSnp.toFixed(1)}/100 (${highestSnp ? `Tertinggi ${highestSnp.code} ${highestSnp.score.toFixed(1)}` : ''})`,
        `Fokus Pembenahan SNP: ${lowestSnp ? `${lowestSnp.name} (${lowestSnp.score.toFixed(1)} / Target ${lowestSnp.target.toFixed(1)})` : '-'}`,
        `Kapasitas Sekolah: ${school.studentsCount} Siswa · ${school.classesCount} Rombel · ${school.teachersCount} Pendidik`,
      ],
    },
    {
      id: 'sec-rapor-akar-masalah',
      numberLabel: '1.2',
      title: 'Capaian Rapor Pendidikan & Diagnosis Akar Masalah (PBD)',
      paragraphs: section2Paragraphs,
      keyHighlights: rootCauses.map(
        (rc) =>
          `${rc.issueIndicator} (Skor ${rc.currentScore} → Target ${rc.targetScore}): ${rc.rootCauses[0]?.factor || 'Penguatan proses & sarana'}`
      ),
    },
    {
      id: 'sec-sintesis-strategis',
      numberLabel: '1.3',
      title: 'Sintesis Strategis Terpadu (IRB, SOAR & Pengaman Risiko SWOT)',
      paragraphs: section3Paragraphs,
      keyHighlights: [
        ...irbRows.slice(0, 2).map(
          (r) => `[IRB ${r.raporCode}] ${r.identifikasi}: ${r.benahiArkas}`
        ),
        `Mitigasi Risiko Utama: ${swotMatrix.threats[0]?.title || 'Kawal dampak Rapor tiap triwulan'}`,
      ],
    },
    {
      id: 'sec-implikasi-kurikulum',
      numberLabel: '1.4',
      title: 'Implikasi terhadap Pengembangan Kurikulum Sekolah (Permendikdasmen 13/2025 & Deep Learning)',
      paragraphs: section4Paragraphs,
      keyHighlights: [
        `Prinsip Belajar: Berkesadaran (Mindful), Bermakna (Meaningful), Menggembirakan (Joyful)`,
        `4 Olahan Holistik: ${FOUR_HOLISTIC_PILLARS.map((p) => p.title).join(', ')}`,
        `8 Dimensi Profil Lulusan: ${EIGHT_GRADUATE_DIMENSIONS.join(', ')}`,
      ],
    },
    {
      id: 'sec-tindak-lanjut-rkt',
      numberLabel: '1.5',
      title: 'Rencana Tindak Lanjut RKT (ARKAS 4.3.2 & Non-ARKAS Rp 0) dan Supervisi',
      paragraphs: section5Paragraphs,
      keyHighlights: bestChoice.topBestActions.map(
        (a) =>
          `Prioritas #${a.rank} (${a.fundingType}${a.arkasCode ? ` · ${a.arkasCode}` : ''}): ${a.title} — ${a.targetOutcome}`
      ),
    },
  ];

  const chapterTitle = `BAB I. ANALISIS KARAKTERISTIK & KONDISI MUTU SATUAN PENDIDIKAN (${school.name.toUpperCase()})`;

  const fullChapterText = [
    chapterTitle,
    `Kurikulum Satuan Pendidikan (KSP) Tahun Ajaran ${academicYear} · NPSN ${school.npsn}`,
    `Pendekatan Terpilih AI: ${bestChoice.recommendedApproachTitle} (${bestChoice.confidenceLabel})`,
    '================================================================================',
    '',
    ...sections.flatMap((sec) => [
      `${sec.numberLabel} ${sec.title}`,
      ...sec.paragraphs,
      'Poin Kunci untuk Dokumen Kurikulum:',
      ...sec.keyHighlights.map((h) => `- ${h}`),
      '',
    ]),
    'Landasan Regulasi Rujukan:',
    ...PERMENDIKDASMEN_2026_REFERENCES.map((r, idx) => `${idx + 1}. ${r}`),
  ].join('\n');

  const characteristicsDigestForKsp = [
    section1Paragraphs.join(' '),
    section2Paragraphs[1],
    section4Paragraphs[0],
  ].join('\n\n');

  return {
    schoolName: school.name,
    npsn: school.npsn,
    academicYear,
    selectedMethodologyTitle: bestChoice.recommendedApproachTitle,
    confidenceLabel: bestChoice.confidenceLabel,
    methodologyRationale: bestChoice.executiveReason,
    overallSnpAverage: avgSnp,
    chapterTitle,
    sections,
    rootCauses,
    bestChoice,
    fullChapterText,
    characteristicsDigestForKsp,
    updatedAt: new Date().toISOString(),
  };
}

export async function createCurriculumReportDocxBuffer(
  report: UnifiedCurriculumReport,
  school: SchoolProfile
): Promise<Uint8Array> {
  const zip = new JSZip();

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-officedocument.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const p = (text: string, bold = false, sizeHalfPt = 22) =>
    `<w:p><w:r><w:rPr>${bold ? '<w:b/>' : ''}<w:sz w:val="${sizeHalfPt}"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;

  const lines: string[] = [
    p(report.chapterTitle, true, 28),
    p(`Dokumen Pendukung Kurikulum Satuan Pendidikan (KSP) Tahun Ajaran ${report.academicYear}`, true, 22),
    p(`${school.name} (NPSN: ${school.npsn}) · ${school.district}, ${school.city}`, false, 20),
    p(`Pendekatan Analisis Terpilih: ${report.selectedMethodologyTitle} (${report.confidenceLabel})`, false, 20),
    p(''),
    ...report.sections.flatMap((sec) => [
      p(`${sec.numberLabel} ${sec.title}`, true, 24),
      ...sec.paragraphs.map((par) => p(par)),
      p('Poin Kunci:', true, 20),
      ...sec.keyHighlights.map((h) => p(`• ${h}`, false, 20)),
      p(''),
    ]),
  ];

  if (report.aiRefinedNarrative) {
    lines.push(p('CATATAN PENAJAMAN AI PENGAWAS PEMBINA', true, 24));
    for (const para of report.aiRefinedNarrative.split('\n').filter(Boolean)) {
      lines.push(p(para));
    }
    lines.push(p(''));
  }

  lines.push(
    p('LANDASAN REGULASI RUJUKAN PUSAT KURIKULUM 2026', true, 22),
    ...PERMENDIKDASMEN_2026_REFERENCES.map((r, i) => p(`${i + 1}. ${r}`, false, 20)),
    p(''),
    p(`Kepala Sekolah: ${school.principal || '-'} (NIP. ${school.principalNip || '-'})`, true),
    p(`Pengawas Pembina: ${school.supervisor || '-'} (NIP. ${school.supervisorNip || '-'})`, true)
  );

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${lines.join('\n    ')}
    <w:sectPr/>
  </w:body>
</w:document>`;

  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', relsXml);
  zip.file('word/document.xml', documentXml);

  return zip.generateAsync({ type: 'uint8array' });
}

export function loadPersistedUnifiedReportDigest(
  npsn: string,
  storage?: StorageLike | null
): { characteristicsSummary: string; aiRefinedNarrative?: string; updatedAt: string } | null {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return null;
  try {
    const raw = store.getItem(`${ARP_UNIFIED_CURRICULUM_REPORT_KEY}_${npsn}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.characteristicsSummary !== 'string') return null;
    return {
      characteristicsSummary: parsed.characteristicsSummary,
      aiRefinedNarrative:
        typeof parsed.aiRefinedNarrative === 'string' ? parsed.aiRefinedNarrative : undefined,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function savePersistedUnifiedReportDigest(
  npsn: string,
  payload: { characteristicsSummary: string; aiRefinedNarrative?: string },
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
    store.setItem(
      `${ARP_UNIFIED_CURRICULUM_REPORT_KEY}_${npsn}`,
      JSON.stringify({ ...payload, updatedAt: new Date().toISOString() })
    );
    return true;
  } catch {
    return false;
  }
}
