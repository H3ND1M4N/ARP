import JSZip from 'jszip';
import {
  RaporIndicator,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import {
  buildKurikulumFromRapor,
  CurriculumStructureItem,
  KurikulumBlueprint,
} from './kurikulumPbd';
import { StorageLike } from './storagePersistence';

export const ARP_KSP_UPLOAD_STORAGE_KEY = 'arp_persisted_ksp_upload_v1';

export interface CurriculumAuditItem {
  id: string;
  aspect: string;
  beforeCondition: string;
  regulatoryReference: string;
  afterRecommendation: string;
  status: 'Perlu Pemutakhiran' | 'Selaras Sebagian' | 'Wajib Diperbarui';
}

export interface ParsedOldCurriculum {
  filename: string;
  fileType: 'docx' | 'txt' | 'pdf' | 'manual';
  extractedCharCount: number;
  rawTextExcerpt: string;
  fullText: string;
  detectedEra: string;
  detectedSchoolName?: string;
  detectedNpsn?: string;
  detectedVisi?: string;
  detectedMisi: string[];
  detectedTujuan: string[];
  legacyIndicators: string[];
  hasDeepLearningPrincipals: boolean;
  hasEightGraduateDimensions: boolean;
  hasCodingAiElective: boolean;
  hasRaporIntegration: boolean;
}

export interface UpdatedKurikulumResult {
  auditItems: CurriculumAuditItem[];
  beforeAfterSummary: {
    aspek: string;
    kurikulumLama: string;
    kurikulumUpdate2026: string;
  }[];
  refinedVision: string;
  refinedMissions: string[];
  refinedGoals: string[];
  deepLearningStructures: CurriculumStructureItem[];
  eightGraduateDimensions: string[];
  fourHolisticPillars: { title: string; focus: string }[];
  regulatoryBasis: string[];
  editorialNarrative: string;
  modelUsed: string;
}

export const PERMENDIKDASMEN_2026_REFERENCES = [
  'Permendikdasmen Nomor 13 Tahun 2025 (Perubahan atas Permendikbudristek No. 12 Tahun 2024 tentang Kurikulum pada PAUD, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah)',
  'Kepmendikdasmen Nomor 126/P/2025 tentang Pedoman Implementasi Pembelajaran Mendalam (Deep Learning: Berkesadaran, Bermakna, Menggembirakan)',
  'Kepmendikdasmen Nomor 127/P/2025 tentang Mata Pelajaran Pilihan Koding dan Kecerdasan Artifisial (KKA) bertahap mulai kelas V–VI SD, VII SMP, dan X SMA/SMK',
  'Panduan Pengembangan Kurikulum Satuan Pendidikan (KSP) Pusat Kurikulum dan Pembelajaran (Puskurjar) BSKAP Update 2026 & Integrasi PBD Rapor Pendidikan',
];

export const EIGHT_GRADUATE_DIMENSIONS = [
  'Keimanan dan Ketakwaan kepada Tuhan Yang Maha Esa',
  'Kewargaan',
  'Penalaran Kritis',
  'Kreativitas',
  'Kolaborasi',
  'Kemandirian',
  'Kesehatan',
  'Komunikasi',
];

export const FOUR_HOLISTIC_PILLARS = [
  {
    title: 'Olah Pikir',
    focus: 'Mengasah penalaran kritis, literasi, numerasi, dan pemecahan masalah nyata lintas mapel.',
  },
  {
    title: 'Olah Hati',
    focus: 'Menumbuhkan nilai keimanan, etika, empati, dan budaya sekolah aman, nyaman, bebas perundungan.',
  },
  {
    title: 'Olah Rasa',
    focus: 'Mengembangkan kepekaan estetika, kreativitas karya, toleransi, dan kolaborasi inklusif.',
  },
  {
    title: 'Olah Raga',
    focus: 'Menjaga kebugaran jasmani, kesehatan mental, dan pembiasaan lingkungan belajar yang menggembirakan.',
  },
];

function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Ekstraksi paragraf teks bersih dari file Word (.docx) melalui word/document.xml
 */
export async function extractTextFromDocxBuffer(buffer: ArrayBuffer | Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('Berkas .docx tidak memiliki struktur word/document.xml yang valid.');
  }

  const xml = await docXmlFile.async('text');
  const paragraphs: string[] = [];
  const pMatches = xml.match(/<w:p[\s>][\s\S]*?<\/w:p>/g) || [];

  for (const pXml of pMatches) {
    const texts: string[] = [];
    const tMatches = pXml.match(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g) || [];
    for (const tTag of tMatches) {
      const inner = tTag.replace(/^<w:t(?:\s[^>]*)?>/, '').replace(/<\/w:t>$/, '');
      texts.push(decodeXmlEntities(inner));
    }
    const line = texts.join('').replace(/\s+/g, ' ').trim();
    if (line) {
      paragraphs.push(line);
    }
  }

  // Fallback if XML has text nodes outside <w:p>
  if (paragraphs.length === 0) {
    const rawText = decodeXmlEntities(xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    return rawText;
  }

  return paragraphs.join('\n');
}

/**
 * Ekstraksi teks dasar dari PDF atau teks polos apabila pengguna mengunggah .pdf/.txt/.md
 */
export function extractReadableTextFromGenericBuffer(
  buffer: ArrayBuffer | Uint8Array,
  filename: string
): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const raw = decoder.decode(bytes);
  const lower = filename.toLowerCase();

  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    return raw
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, '\n')
      .replace(/\n{2,}/g, '\n')
      .trim();
  }

  if (lower.endsWith('.pdf')) {
    // Extract text literals inside PDF parentheses (...) when uncompressed
    const matches = raw.match(/\(([^()\\]{3,160})\)/g) || [];
    const cleaned = matches
      .map((m) => m.slice(1, -1).replace(/\\[nrt]/g, ' ').trim())
      .filter((s) => /[a-zA-Z]{2,}/.test(s) && !/^Type\d|^Font|^FlateDecode/.test(s));
    if (cleaned.length >= 6) {
      return cleaned.join('\n');
    }
    // Printable ASCII lines fallback
    const asciiLines = raw
      .replace(/[^\x20-\x7E\n]/g, ' ')
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 12 && /[a-zA-Z]{4,}/.test(l) && !/obj|endobj|stream|xref/.test(l));
    return asciiLines.slice(0, 120).join('\n');
  }

  return raw.replace(/\r\n/g, '\n').trim();
}

export function analyzeOldCurriculumText(
  fullText: string,
  filename: string,
  fileType: ParsedOldCurriculum['fileType']
): ParsedOldCurriculum {
  const cleanText = (fullText || '').replace(/\r\n/g, '\n').trim();
  const lower = cleanText.toLowerCase();

  const lines = cleanText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Detect era/framework
  let detectedEra = 'KSP / KOSP Kurikulum Merdeka Lama';
  const legacyIndicators: string[] = [];

  if (lower.includes('ktsp') || lower.includes('kurikulum 2006') || lower.includes('standar kompetensi')) {
    detectedEra = 'KTSP / Kurikulum Lama';
    legacyIndicators.push('Masih merujuk kerangka KTSP/SK-KD lama');
  } else if (lower.includes('kurikulum 2013') || lower.includes('k-13') || lower.includes('k13') || lower.includes('ki-kd') || lower.includes('kompetensi inti')) {
    detectedEra = 'Kurikulum 2013 (K-13)';
    legacyIndicators.push('Masih memakai struktur Kompetensi Inti & Kompetensi Dasar (KI-KD)');
  } else if (lower.includes('permendikbudristek') || lower.includes('no. 12 tahun 2024') || lower.includes('kosp') || lower.includes('p5')) {
    detectedEra = 'KOSP / KSP Lama (Era Permendikbudristek 12/2024 & P5)';
  }

  if (lower.includes('kosp') && !lower.includes('permendikdasmen')) {
    legacyIndicators.push('Masih memakai nomenklatur KOSP lama, belum dimutakhirkan ke KSP Permendikdasmen 13/2025');
  }
  if (lower.includes('p5') || lower.includes('projek penguatan profil pelajar pancasila')) {
    legacyIndicators.push('Kokurikuler masih berpola P5 lama (6 dimensi), belum diarahkan ke 8 Dimensi Profil Lulusan');
  }

  const hasDeepLearningPrincipals =
    (lower.includes('berkesadaran') && lower.includes('bermakna') && lower.includes('menggembirakan')) ||
    lower.includes('pembelajaran mendalam') ||
    lower.includes('deep learning');

  const hasEightGraduateDimensions =
    lower.includes('8 dimensi profil lulusan') ||
    lower.includes('delapan dimensi profil lulusan') ||
    (lower.includes('kewargaan') && lower.includes('penalaran kritis') && lower.includes('komunikasi'));

  const hasCodingAiElective =
    lower.includes('koding') || lower.includes('kecerdasan artifisial') || lower.includes('127/p/2025');

  const hasRaporIntegration =
    lower.includes('rapor pendidikan') && (lower.includes('pbd') || lower.includes('benahi') || lower.includes('numerasi') || lower.includes('literasi'));

  // Extract Visi, Misi, Tujuan lines heuristically
  let detectedVisi = '';
  const detectedMisi: string[] = [];
  const detectedTujuan: string[] = [];

  let activeSection: 'none' | 'visi' | 'misi' | 'tujuan' = 'none';
  for (const line of lines) {
    const lLower = line.toLowerCase();
    if (/^(?:[ivx0-9]+\.\s*)?visi(?:\s+sekolah|\s+satuan)?\s*:?$/i.test(line) || lLower.startsWith('visi:')) {
      activeSection = 'visi';
      const inline = line.replace(/^.*?visi(?:\s+sekolah|\s+satuan)?\s*:?\s*/i, '').trim();
      if (inline.length > 10) detectedVisi = inline;
      continue;
    }
    if (/^(?:[ivx0-9]+\.\s*)?misi(?:\s+sekolah|\s+satuan)?\s*:?$/i.test(line) || lLower.startsWith('misi:')) {
      activeSection = 'misi';
      const inline = line.replace(/^.*?misi(?:\s+sekolah|\s+satuan)?\s*:?\s*/i, '').trim();
      if (inline.length > 8) detectedMisi.push(inline);
      continue;
    }
    if (/^(?:[ivx0-9]+\.\s*)?tujuan(?:\s+sekolah|\s+satuan)?\s*:?$/i.test(line) || lLower.startsWith('tujuan:')) {
      activeSection = 'tujuan';
      const inline = line.replace(/^.*?tujuan(?:\s+sekolah|\s+satuan)?\s*:?\s*/i, '').trim();
      if (inline.length > 8) detectedTujuan.push(inline);
      continue;
    }
    if (/^(?:bab\s+[ivx0-9]+|[ivx0-9]+\.\s+[A-Z])/.test(line) && !/^\d+\.\s/.test(line)) {
      activeSection = 'none';
      continue;
    }

    if (activeSection === 'visi' && !detectedVisi && line.length > 12) {
      detectedVisi = line.replace(/^["“]|["”]$/g, '');
      activeSection = 'none';
    } else if (activeSection === 'misi' && detectedMisi.length < 6) {
      detectedMisi.push(line.replace(/^[\d•\-*.)]+\s*/, '').trim());
    } else if (activeSection === 'tujuan' && detectedTujuan.length < 6) {
      detectedTujuan.push(line.replace(/^[\d•\-*.)]+\s*/, '').trim());
    }
  }

  const npsnMatch = cleanText.match(/\bNPSN\s*[:\-]?\s*(\d{8})\b/i);
  const schoolMatch = cleanText.match(/\b(SD|SMP|SMA|SMK|MI|MTs|MA)\s+(?:NEGERI|SWASTA|[A-Z0-9\s]{3,40})/i);

  return {
    filename,
    fileType,
    extractedCharCount: cleanText.length,
    rawTextExcerpt: cleanText.slice(0, 1200),
    fullText: cleanText,
    detectedEra,
    detectedSchoolName: schoolMatch?.[0]?.trim(),
    detectedNpsn: npsnMatch?.[1],
    detectedVisi: detectedVisi || undefined,
    detectedMisi,
    detectedTujuan,
    legacyIndicators,
    hasDeepLearningPrincipals,
    hasEightGraduateDimensions,
    hasCodingAiElective,
    hasRaporIntegration,
  };
}

export async function parseUploadedCurriculumBuffer(
  buffer: ArrayBuffer | Uint8Array,
  filename: string
): Promise<ParsedOldCurriculum> {
  const lower = filename.toLowerCase();
  let fileType: ParsedOldCurriculum['fileType'] = 'txt';
  let text = '';

  if (lower.endsWith('.docx')) {
    fileType = 'docx';
    text = await extractTextFromDocxBuffer(buffer);
  } else if (lower.endsWith('.pdf')) {
    fileType = 'pdf';
    text = extractReadableTextFromGenericBuffer(buffer, filename);
  } else {
    fileType = 'txt';
    text = extractReadableTextFromGenericBuffer(buffer, filename);
  }

  return analyzeOldCurriculumText(text, filename, fileType);
}

/**
 * Mengaudit dokumen kurikulum lama dan menghasilkan kurikulum hasil penyempurnaan
 * yang selaras dengan Rapor Pendidikan, Pembelajaran Mendalam (Deep Learning),
 * dan Permendikdasmen No. 13 Tahun 2025 / Pusat Kurikulum Update 2026.
 */
export function buildUpdatedKurikulumFromUpload(
  parsedOld: ParsedOldCurriculum,
  school: SchoolProfile,
  standards: SnpStandardData[],
  raporIndicators: RaporIndicator[]
): UpdatedKurikulumResult {
  const baseBlueprint: KurikulumBlueprint = buildKurikulumFromRapor(
    school,
    standards,
    raporIndicators,
    '2026/2027'
  );

  const sortedIndAsc = [...raporIndicators].sort((a, b) => a.score - b.score);
  const lowestInd = sortedIndAsc[0];
  const secondLowInd = sortedIndAsc[1];

  const auditItems: CurriculumAuditItem[] = [
    {
      id: 'audit-reg',
      aspect: 'Landasan Hukum & Nomenklatur Kurikulum',
      beforeCondition: parsedOld.detectedEra,
      regulatoryReference: 'Permendikdasmen No. 13 Tahun 2025 & Panduan KSP Puskurjar 2026',
      afterRecommendation:
        'Dimutakhirkan ke Kurikulum Satuan Pendidikan (KSP) Kurikulum Merdeka berpendekatan Pembelajaran Mendalam.',
      status: parsedOld.detectedEra.includes('Permendikdasmen') ? 'Selaras Sebagian' : 'Wajib Diperbarui',
    },
    {
      id: 'audit-dl',
      aspect: 'Pendekatan Pembelajaran Mendalam (Deep Learning)',
      beforeCondition: parsedOld.hasDeepLearningPrincipals
        ? 'Sudah mencantumkan prinsip Pembelajaran Mendalam'
        : 'Belum memuat prinsip Berkesadaran, Bermakna, Menggembirakan & 4 Olahan Holistik',
      regulatoryReference: 'Kepmendikdasmen No. 126/P/2025 (Olah Pikir, Olah Hati, Olah Rasa, Olah Raga)',
      afterRecommendation:
        'Terintegrasi pada kegiatan Intrakurikuler, Kokurikuler, dan Budaya Sekolah Aman-Nyaman secara konkret.',
      status: parsedOld.hasDeepLearningPrincipals ? 'Selaras Sebagian' : 'Wajib Diperbarui',
    },
    {
      id: 'audit-dimensi',
      aspect: '8 Dimensi Profil Lulusan & Kokurikuler',
      beforeCondition: parsedOld.hasEightGraduateDimensions
        ? 'Sudah mengacu pada 8 Dimensi Profil Lulusan'
        : 'Masih memakai pola P5 lama / belum memetakan 8 Dimensi Profil Lulusan secara eksplisit',
      regulatoryReference: 'Permendikdasmen 13/2025 — 8 Dimensi Profil Lulusan & Kokurikuler Kontekstual',
      afterRecommendation:
        'Kokurikuler disederhanakan berbasis pengalaman nyata untuk menumbuhkan 8 Dimensi Profil Lulusan.',
      status: parsedOld.hasEightGraduateDimensions ? 'Selaras Sebagian' : 'Wajib Diperbarui',
    },
    {
      id: 'audit-rapor',
      aspect: 'Keselarasan dengan Data Rapor Pendidikan & PBD',
      beforeCondition: parsedOld.hasRaporIntegration
        ? 'Sudah menyinggung Rapor Pendidikan namun perlu pembaruan skor terbaru'
        : 'Dokumen lama belum terhubung ke indikator prioritas Rapor Pendidikan & rencana ARKAS',
      regulatoryReference: 'Rapor Pendidikan Aktif & PBD Kemendikdasmen',
      afterRecommendation: `Menempatkan ${lowestInd ? `${lowestInd.code} ${lowestInd.name} (${lowestInd.score.toFixed(1)})` : 'Numerasi'} dan ${secondLowInd ? `${secondLowInd.code} ${secondLowInd.name}` : 'Iklim Inklusivitas'} sebagai fokus kurikuler & RKT.`,
      status: parsedOld.hasRaporIntegration ? 'Selaras Sebagian' : 'Wajib Diperbarui',
    },
    {
      id: 'audit-kka',
      aspect: 'Mata Pelajaran Pilihan Koding & Kecerdasan Artifisial (KKA)',
      beforeCondition: parsedOld.hasCodingAiElective
        ? 'Sudah mencantumkan Koding & Kecerdasan Artifisial'
        : 'Belum mengakomodasi opsi Koding & Kecerdasan Artifisial / literasi digital terapan',
      regulatoryReference: 'Kepmendikdasmen No. 127/P/2025 (Implementasi Bertahap Kelas V–VI / VII / X)',
      afterRecommendation:
        'Ditambahkan ke struktur Intrakurikuler sebagai muatan pilihan bertahap atau penguatan logika komputasional.',
      status: parsedOld.hasCodingAiElective ? 'Selaras Sebagian' : 'Perlu Pemutakhiran',
    },
  ];

  // Preserve school identity from uploaded old Visi if available while upgrading with Rapor + Deep Learning
  const baseVisi = parsedOld.detectedVisi
    ? `${parsedOld.detectedVisi.replace(/\.$/, '')}, serta cakap literasi-numerasi dalam budaya belajar yang berkesadaran, bermakna, menggembirakan, aman, dan inklusif.`
    : baseBlueprint.defaultVision;

  const preservedMisi =
    parsedOld.detectedMisi.length > 0
      ? [
          ...parsedOld.detectedMisi.slice(0, 2).map((m) => `${m} (diperkuat dengan praktik Pembelajaran Mendalam & Rapor Pendidikan).`),
          ...baseBlueprint.defaultMissions.slice(0, 2),
          'Mengoptimalkan Kokurikuler berbasis pengalaman nyata untuk pencapaian 8 Dimensi Profil Lulusan dan opsi Koding & Kecerdasan Artifisial bertahap.',
        ]
      : [
          ...baseBlueprint.defaultMissions,
          'Mengembangkan pembelajaran Kokurikuler lintas disiplin berbasis pengalaman nyata untuk menumbuhkan 8 Dimensi Profil Lulusan.',
        ];

  const refinedGoals = [
    ...baseBlueprint.defaultGoals,
    'Mengimplementasikan kerangka KSP sesuai Permendikdasmen No. 13 Tahun 2025 dengan prinsip Berkesadaran, Bermakna, dan Menggembirakan di seluruh kelas.',
  ];

  const deepLearningStructures: CurriculumStructureItem[] = [
    ...baseBlueprint.learningStructures,
    {
      id: 'ksp-intra-kka-2026',
      pillar: 'Intrakurikuler',
      raporCode: lowestInd?.code || 'A.2',
      raporName: 'Penalaran Kritis & Koding/AI (Kepmendikdasmen 127/P/2025)',
      title: 'Integrasi Penalaran Komputasional & Pilihan Koding-Kecerdasan Artifisial (Bertahap)',
      learningFocus:
        'Menanamkan logika berpikir terstruktur, pemecahan masalah bertahap, serta pengenalan Koding & Kecerdasan Artifisial (KKA) sesuai kesiapan guru dan sarana sekolah (Kelas V–VI SD / VII SMP / X SMA).',
      activityInspiration:
        'Inspirasi Deep Learning (Olah Pikir): Permainan logika unplugged tanpa gawai untuk kelas rendah/awal & proyek simulasi algoritma sederhana.',
      scheduleLabel: 'Semester 1 & 2 (Pilihan / Terintegrasi)',
      personInCharge: 'Tim Kurikulum & Guru Informatika/Kelas Tinggi',
      fundingType: 'Non-ARKAS (Rp 0)',
      arkasCode: 'NON-ARKAS',
      estimatedBudget: 0,
    },
  ];

  const beforeAfterSummary = [
    {
      aspek: 'Visi & Fokus Mutu',
      kurikulumLama: parsedOld.detectedVisi || 'Visi normatif umum, belum mengaitkan skor Rapor Pendidikan.',
      kurikulumUpdate2026: baseVisi,
    },
    {
      aspek: 'Struktur Kokurikuler',
      kurikulumLama: parsedOld.legacyIndicators.find((x) => x.includes('P5'))
        ? 'Berpola P5 lama dengan tema kaku dan belum terhubung ke 8 Dimensi Profil Lulusan.'
        : 'Proyek tematik terpisah dari evaluasi SPM Rapor.',
      kurikulumUpdate2026:
        'Kokurikuler fleksibel berbasis pengalaman nyata (Kepmendikdasmen 126/P/2025) menyasar 8 Dimensi Profil Lulusan & pembenahan indikator terendah Rapor.',
    },
    {
      aspek: 'Pengalaman Belajar & Budaya',
      kurikulumLama: 'Fokus penuntasan administrasi materi ajar per semester.',
      kurikulumUpdate2026:
        'Pendekatan Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan) via Olah Pikir, Olah Hati, Olah Rasa, Olah Raga & Budaya Sekolah Aman Nyaman.',
    },
    {
      aspek: 'Opsi Pembaruan Mapel 2026',
      kurikulumLama: parsedOld.hasCodingAiElective
        ? 'Sudah menyinggung literasi digital.'
        : 'Belum memuat muatan pilihan Koding & Kecerdasan Artifisial.',
      kurikulumUpdate2026:
        'Menambahkan jalur bertahap Koding & Kecerdasan Artifisial (Kepmendikdasmen 127/P/2025) + penguatan literasi-numerasi kontekstual.',
    },
  ];

  const editorialNarrative = [
    `RINGKASAN PENYEMPURNAAN KURIKULUM (${school.name} · NPSN ${school.npsn})`,
    `Berdasarkan audit dokumen lama "${parsedOld.filename}" (${parsedOld.detectedEra}), ditemukan ${auditItems.filter((a) => a.status === 'Wajib Diperbarui').length} aspek wajib diperbarui dan ${auditItems.filter((a) => a.status !== 'Wajib Diperbarui').length} aspek penyelarasan agar sesuai dengan Permendikdasmen Nomor 13 Tahun 2025 dan pedoman Pusat Kurikulum (Puskurjar) Update 2026.`,
    `Fokus utama penyempurnaan: (1) Memasukkan hasil Rapor Pendidikan (${lowestInd ? `${lowestInd.code} ${lowestInd.name} skor ${lowestInd.score.toFixed(1)}` : 'Numerasi'}) sebagai pijakan karakteristik & target Intrakurikuler; (2) Mengonversi projek lama menjadi Kokurikuler Pembelajaran Mendalam yang menyasar 8 Dimensi Profil Lulusan; (3) Menguatkan 4 Olahan Holistik (Pikir, Hati, Rasa, Raga) & Budaya Sekolah Aman Nyaman; serta (4) Menyiapkan muatan pilihan Koding & Kecerdasan Artifisial secara bertahap.`,
  ].join('\n\n');

  return {
    auditItems,
    beforeAfterSummary,
    refinedVision: baseVisi,
    refinedMissions: preservedMisi,
    refinedGoals,
    deepLearningStructures,
    eightGraduateDimensions: EIGHT_GRADUATE_DIMENSIONS,
    fourHolisticPillars: FOUR_HOLISTIC_PILLARS,
    regulatoryBasis: PERMENDIKDASMEN_2026_REFERENCES,
    editorialNarrative,
    modelUsed: 'Kurikulum Updater Puskurjar 2026 (Mode Mandiri)',
  };
}

/**
 * Membuat dokumen Word (.docx) resmi untuk Kurikulum Sekolah (KSP) hasil pemutakhiran
 * sehingga Kepala Sekolah & Pengawas dapat langsung mengedit dan mencetaknya di Microsoft Word.
 */
export async function createUpdatedKspDocxBuffer(
  school: SchoolProfile,
  vision: string,
  missionsText: string,
  goalsText: string,
  result: UpdatedKurikulumResult,
  academicYear = '2026/2027'
): Promise<Uint8Array> {
  const zip = new JSZip();

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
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
    p(`KURIKULUM SATUAN PENDIDIKAN (KSP) HASIL PEMUTAKHIRAN ${academicYear}`, true, 28),
    p(`${school.name} (NPSN: ${school.npsn}) — ${school.district}, ${school.city}`, true, 24),
    p(`Acuan Regulasi: Permendikdasmen No. 13 Tahun 2025, Pendekatan Pembelajaran Mendalam (Deep Learning), & Rapor Pendidikan`, false, 20),
    p(''),
    p('I. LANDASAN PEMUTAKHIRAN PUSAT KURIKULUM 2026', true, 24),
    ...result.regulatoryBasis.map((r, idx) => p(`${idx + 1}. ${r}`)),
    p(''),
    p('II. VISI, MISI, DAN TUJUAN SATUAN PENDIDIKAN (TERINTEGRASI RAPOR PENDIDIKAN)', true, 24),
    p('Visi:', true),
    p(vision),
    p('Misi:', true),
    ...missionsText.split('\n').filter(Boolean).map((m) => p(m)),
    p('Tujuan:', true),
    ...goalsText.split('\n').filter(Boolean).map((g) => p(g)),
    p(''),
    p('III. KERANGKA PEMBELAJARAN MENDALAM & 8 DIMENSI PROFIL LULUSAN', true, 24),
    p(`Prinsip Pembelajaran: Berkesadaran (Mindful), Bermakna (Meaningful), Menggembirakan (Joyful).`),
    p(`8 Dimensi Profil Lulusan: ${result.eightGraduateDimensions.join(', ')}.`),
    ...result.fourHolisticPillars.map((pil) => p(`- ${pil.title}: ${pil.focus}`)),
    p(''),
    p('IV. STRUKTUR PENGORGANISASIAN PEMBELAJARAN (INTRAKURIKULER, KOKURIKULER & BUDAYA SEKOLAH)', true, 24),
    ...result.deepLearningStructures.map((st, idx) =>
      p(`${idx + 1}. [${st.pillar}] ${st.title} — Rapor ${st.raporCode} | ${st.learningFocus} | ${st.activityInspiration} | Jadwal: ${st.scheduleLabel} | Pendanaan: ${st.fundingType}`)
    ),
    p(''),
    p('V. RINGKASAN AUDIT KURIKULUM LAMA VS UPDATE 2026', true, 24),
    ...result.beforeAfterSummary.map((row, idx) =>
      p(`${idx + 1}. ${row.aspek}: [Lama] ${row.kurikulumLama}  --->  [Update 2026] ${row.kurikulumUpdate2026}`)
    ),
    p(''),
    p(`Disahkan oleh Kepala Sekolah: ${school.principal || '-'} (NIP. ${school.principalNip || '-'})`, true),
    p(`Diverifikasi oleh Pengawas Pembina: ${school.supervisor || '-'} (NIP. ${school.supervisorNip || '-'})`, true),
  ];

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

export interface PersistedKspUploadBundle {
  npsn: string;
  parsedOld: ParsedOldCurriculum;
  updatedResult: UpdatedKurikulumResult;
  updatedAt: string;
}

export function loadPersistedKspUploadBundle(
  npsn: string,
  storage?: StorageLike | null
): PersistedKspUploadBundle | null {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return null;
  try {
    const raw = store.getItem(`${ARP_KSP_UPLOAD_STORAGE_KEY}_${npsn}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedKspUploadBundle>;
    if (!parsed || !parsed.parsedOld || !parsed.updatedResult) return null;
    return {
      npsn,
      parsedOld: parsed.parsedOld,
      updatedResult: parsed.updatedResult,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function savePersistedKspUploadBundle(
  bundle: Omit<PersistedKspUploadBundle, 'updatedAt'>,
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
      `${ARP_KSP_UPLOAD_STORAGE_KEY}_${bundle.npsn}`,
      JSON.stringify({ ...bundle, updatedAt: new Date().toISOString() })
    );
    return true;
  } catch {
    return false;
  }
}

