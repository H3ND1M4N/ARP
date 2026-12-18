import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import {
  RaporIndicator,
  SchoolProfile,
  SnpStandardData,
} from '../data/simantapData';
import { RktActionItem } from './petaMutuMath';
import { StorageLike } from './storagePersistence';
import { buildYoyComparisonSummary } from './yoyDiagnosis';

export const ARP_RKJM_STORAGE_KEY = 'arp_persisted_rkjm_v1';

export interface RkjmProgramItem {
  id: string;
  snpCode: string;
  snpName: string;
  raporCode: string;
  sasaranStrategis: string;
  namaProgram: string;
  akarMasalah: string;
  skorAwal: number;
  targetTahun1: number;
  targetTahun2: number;
  targetTahun3: number;
  targetTahun4: number;
  kegiatanTahun1: string;
  kegiatanTahun2: string;
  kegiatanTahun3: string;
  kegiatanTahun4: string;
  estimasiAnggaran4Tahun: number;
  estimasiTahun1: number;
  sumberDana: 'BOS Reguler' | 'BOS Kinerja' | 'APBD / DAK' | 'Non-Biaya (Swadaya)';
  arkasCode: string;
  penanggungJawab: string;
}

export interface RkjmDocumentPlan {
  npsn: string;
  schoolName: string;
  periodLabel: string; // e.g. '2026–2030'
  startYear: number;
  visiSingkat: string;
  items: RkjmProgramItem[];
  updatedAt: string;
}

function round1(v: number): number {
  return Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
}

function interpolateTargets(baseline: number, finalTarget: number): [number, number, number, number] {
  const safeBase = Math.min(99, Math.max(10, baseline));
  const safeGoal = Math.min(99, Math.max(safeBase + 3, finalTarget));
  const step = (safeGoal - safeBase) / 4;
  return [
    round1(safeBase + step * 1),
    round1(safeBase + step * 2),
    round1(safeBase + step * 3),
    round1(safeGoal),
  ];
}

function mapSnpToBlueprint(snp: SnpStandardData): {
  raporCode: string;
  sasaran: string;
  program: string;
  akarMasalah: string;
  kegiatan1: string;
  kegiatan2: string;
  kegiatan3: string;
  kegiatan4: string;
  budget1: number;
  sumberDana: RkjmProgramItem['sumberDana'];
  arkasCode: string;
  pic: string;
} {
  switch (snp.code) {
    case 'SKL':
      return {
        raporCode: 'A.1 / A.2 / A.3',
        sasaran: 'Meningkatnya kompetensi literasi, numerasi, dan karakter 8 Dimensi Profil Lulusan peserta didik.',
        program: 'Program Penguatan Literasi, Numerasi Kontekstual & Budaya Karakter Lulusan',
        akarMasalah: 'Penguasaan soal penalaran numerasi dan bacaan informasi mendalam belum merata di semua jenjang kelas.',
        kegiatan1: 'Pemetaan kemampuan awal siswa, gerakan baca 15 menit (Rp 0), dan pengadaan sudut baca serta kit numerasi dasar.',
        kegiatan2: 'Pengembangan modul proyek P5 & kokurikuler kontekstual berbasis pemecahan masalah nyata.',
        kegiatan3: 'Akselerasi kelas literasi-numerasi digital dan portofolio karya ilmiah/kreatif siswa.',
        kegiatan4: 'Evaluasi dampak 4 tahun & sertifikasi prestasi akademik-nonakademik peserta didik.',
        budget1: 5000000,
        sumberDana: 'BOS Reguler',
        arkasCode: '03.03.02',
        pic: 'Waka Kurikulum & Tim Literasi-Numerasi',
      };
    case 'ISI':
      return {
        raporCode: 'D.1 / A.1',
        sasaran: 'Tersusun dan terlaksananya Kurikulum Satuan Pendidikan (KSP) berbasis Pembelajaran Mendalam & Rapor Pendidikan.',
        program: 'Program Pemutakhiran & Implementasi KSP Deep Learning Permendikdasmen 2026',
        akarMasalah: 'Sebagian perangkat ajar masih mengadopsi template umum tanpa adaptasi konteks sekolah dan diferensiasi fase.',
        kegiatan1: 'Revisi total KSP dengan muatan Pembelajaran Mendalam (Mindful, Meaningful, Joyful) & rintisan KKA.',
        kegiatan2: 'Standarisasi Alur Tujuan Pembelajaran (ATP) & bank modul ajar berdiferensiasi seluruh guru.',
        kegiatan3: 'Integrasi penuh proyek kokurikuler lintas mapel berbasis kearifan lokal dan digitalisasi.',
        kegiatan4: 'Review komprehensif KSP siklus 4 tahun bersama komite, pengawas, dan dinas pendidikan.',
        budget1: 2200000,
        sumberDana: 'BOS Reguler',
        arkasCode: '02.03.01',
        pic: 'Tim Pengembang Kurikulum Sekolah',
      };
    case 'PROSES':
      return {
        raporCode: 'D.1 / A.2',
        sasaran: 'Terwujudnya pembelajaran aktif, berkesadaran, bermakna, dan menggembirakan di 100% kelas.',
        program: 'Program Transformasi Proses Belajar Mengajar & Supervisi Klinis Akademik',
        akarMasalah: 'Metode pembelajaran sebagian kelas masih konvensional ceramah dengan minim alat peraga manipulatif.',
        kegiatan1: 'Pelatihan PjBL kontekstual, penyusunan kesepakatan kelas positif, dan supervisi klinis semesteran.',
        kegiatan2: 'Penerapan lesson study antar guru melalui Kombel (Rp 0) dan pemanfaatan media ajar digital.',
        kegiatan3: 'Pengembangan praktik pembelajaran berbasis riset kecil siswa & kelas inklusif adaptif.',
        kegiatan4: 'Sekolah menjadi rujukan berbagi praktik baik pembelajaran mendalam di tingkat gugus/kecamatan.',
        budget1: 4200000,
        sumberDana: 'BOS Reguler',
        arkasCode: '02.06.01',
        pic: 'Waka Kurikulum & Ketua Kombel',
      };
    case 'PENILAIAN':
      return {
        raporCode: 'D.1 / A.2',
        sasaran: 'Terlaksananya asesmen diagnostik awal, formatif berkala, dan tindak lanjut remedial-pengayaan berbasis data.',
        program: 'Program Sistem Asesmen Diagnostik, Formatif HOTS & Pelaporan Mutu Digital',
        akarMasalah: 'Pencatatan tindak lanjut hasil asesmen diagnostik dan program pengayaan siswa masih bersifat manual.',
        kegiatan1: 'Penyusunan instrumen asesmen diagnostik awal tahun dan rubrik penilaian autentik.',
        kegiatan2: 'Digitalisasi bank soal penalaran literasi-numerasi (HOTS) & rekap perkembangan siswa.',
        kegiatan3: 'Integrasi portofolio proyek kokurikuler ke rapor capaian belajar siswa.',
        kegiatan4: 'Audit mutu instrumen evaluasi dan penyelarasan target kelulusan di atas SPM nasional.',
        budget1: 1800000,
        sumberDana: 'BOS Reguler',
        arkasCode: '08.04.01',
        pic: 'Koordinator Evaluasi & Wali Kelas',
      };
    case 'PTK':
      return {
        raporCode: 'C.1 / D.1',
        sasaran: 'Meningkatnya kompetensi pedagogik, profesional, sertifikasi, dan budaya kolaborasi 100% pendidik.',
        program: 'Program Pengembangan Keprofesian Berkelanjutan (PKB) & Komunitas Belajar (Kombel)',
        akarMasalah: 'Partisipasi aktif guru menyelesaikan aksi nyata diferensiasi dan layanan inklusif masih perlu dipercepat.',
        kegiatan1: 'Aktivasi Kombel dwi-mingguan (Rp 0) dan Bimtek numerasi-literasi serta layanan disabilitas.',
        kegiatan2: 'Pendampingan portofolio sertifikasi pendidik dan pelatihan pembelajaran Koding/AI dasar.',
        kegiatan3: 'Pengembangan guru fasilitator/penggerak internal sekolah & publikasi karya inovatif guru.',
        kegiatan4: 'Target >=85% guru tersertifikasi/menguasai pedagogi deep learning dan asesmen adaptif.',
        budget1: 3500000,
        sumberDana: 'BOS Reguler',
        arkasCode: '04.06.05',
        pic: 'Kepala Sekolah & Koordinator PKB',
      };
    case 'SARPRAS':
      return {
        raporCode: 'A.1 / D.4 / D.10',
        sasaran: 'Tersedianya sarana belajar literasi-numerasi, perangkat TIK/Chromebook memadai, dan sanitasi ramah anak.',
        program: 'Program Revitalisasi Perpustakaan, Digitalisasi Belajar & Sarpras Ramah Inklusif',
        akarMasalah: 'Koleksi buku bacaan bermutu terbatas serta rasio perangkat TIK dan sarana ramah disabilitas belum ideal.',
        kegiatan1: 'Belanja buku bacaan non-teks bermutu (min. 10% BOS) dan perbaikan sanitasi/handwash sekolah.',
        kegiatan2: 'Penambahan bertahap perangkat Chromebook/proyektor kelas dan alat peraga IPA-Matematika.',
        kegiatan3: 'Penataan ruang perpustakaan ramah anak & jalur aksesibilitas ramah disabilitas.',
        kegiatan4: 'Pemenuhan penuh rasio sarana prasarana pembelajaran berbasis TIK dan standar keamanan gedung.',
        budget1: 6800000,
        sumberDana: 'APBD / DAK',
        arkasCode: '05.05.01',
        pic: 'Waka Sarpras & Kepala Perpustakaan',
      };
    case 'PENGELOLAAN':
      return {
        raporCode: 'D.4 / D.8 / D.10',
        sasaran: 'Terwujudnya tata kelola sekolah akuntabel berbasis data, aman dari perundungan, toleran, dan inklusif.',
        program: 'Program Tata Kelola Perencanaan Berbasis Data (PBD) & Sekolah Aman Nyaman (PPKSP)',
        akarMasalah: 'Keterpaduan dokumen RKJM-RKT-ARKAS-KSP serta sosialisasi SOP PPKSP perlu dikawal lintas pemangku.',
        kegiatan1: 'Penguatan TPPK, apel sekolah aman nyaman (Rp 0), dan sinkronisasi penuh RKJM-RKT-KSP.',
        kegiatan2: 'Digitalisasi arsip mutu sekolah & survei kepuasan layanan orang tua dan komite berkala.',
        kegiatan3: 'Pengembangan kemitraan dunia usaha/komunitas lokal untuk mendukung pembelajaran kontekstual.',
        kegiatan4: 'Evaluasi tata kelola 4 tahun menuju akreditasi unggul dan tata kelola transparan penuh.',
        budget1: 1500000,
        sumberDana: 'BOS Reguler',
        arkasCode: '03.03.11',
        pic: 'Kepala Sekolah, TPPK & Komite Sekolah',
      };
    default: // PEMBIAYAAN
      return {
        raporCode: 'E.2',
        sasaran: 'Terwujudnya penganggaran ARKAS yang proporsional pada peningkatan mutu pembelajaran dan akuntabel.',
        program: 'Program Efisiensi & Transparansi Penganggaran BOSP Berbasis Peta Mutu',
        akarMasalah: 'Proporsi belanja peningkatan mutu guru dan media belajar perlu dijaga konsisten tiap tahun anggaran.',
        kegiatan1: 'Penyelarasan RKT-RKAS berbasis ARKAS 4.3.2 & publikasi papan transparansi dana sekolah (Rp 0).',
        kegiatan2: 'Optimalisasi kegiatan swadaya Non-ARKAS (Rp 0) agar dana BOS terfokus pada prioritas tertinggi.',
        kegiatan3: 'Penggalangan partisipasi sah komite/APBD/BOS Kinerja untuk investasi sarpras jangka menengah.',
        kegiatan4: 'Audit internal bebas temuan dan efisiensi serapan anggaran mutu tepat sasaran 100%.',
        budget1: 0,
        sumberDana: 'Non-Biaya (Swadaya)',
        arkasCode: 'NON-ARKAS',
        pic: 'Bendahara BOS & Kepala Sekolah',
      };
  }
}

export function generateRkjmFromSchoolData(
  school: SchoolProfile,
  standards: SnpStandardData[],
  raporIndicators: RaporIndicator[],
  startYear: number = 2026
): RkjmDocumentPlan {
  const yoy = buildYoyComparisonSummary(raporIndicators, standards);
  const items: RkjmProgramItem[] = [];

  // 1. Strategic programs for each of the 8 SNP sorted by lowest baseline first (most urgent first)
  const orderedSnps = [...standards].sort((a, b) => a.score - b.score);

  for (const snp of orderedSnps) {
    const bp = mapSnpToBlueprint(snp);
    const finalTarget = Math.max(snp.target || 85, snp.score + 8);
    const [t1, t2, t3, t4] = interpolateTargets(snp.score, finalTarget);

    items.push({
      id: `rkjm-${snp.code.toLowerCase()}`,
      snpCode: snp.code,
      snpName: snp.name,
      raporCode: bp.raporCode,
      sasaranStrategis: bp.sasaran,
      namaProgram: bp.program,
      akarMasalah: bp.akarMasalah,
      skorAwal: round1(snp.score),
      targetTahun1: t1,
      targetTahun2: t2,
      targetTahun3: t3,
      targetTahun4: t4,
      kegiatanTahun1: bp.kegiatan1,
      kegiatanTahun2: bp.kegiatan2,
      kegiatanTahun3: bp.kegiatan3,
      kegiatanTahun4: bp.kegiatan4,
      estimasiTahun1: bp.budget1,
      estimasiAnggaran4Tahun: bp.budget1 * 4,
      sumberDana: bp.sumberDana,
      arkasCode: bp.arkasCode,
      penanggungJawab: bp.pic,
    });
  }

  // 2. Ensure any declining or non-Baik YoY urgent Rapor indicator has a clear 4-year catch-up milestone if not covered
  for (const diag of yoy.topUrgentFixes.slice(0, 2)) {
    const alreadyMapped = items.some(
      (it) =>
        it.raporCode.toUpperCase().includes(diag.code.toUpperCase()) &&
        diag.status === 'Menurun'
    );
    if (!alreadyMapped && (diag.status === 'Menurun' || diag.categoryLabel !== 'Baik')) {
      const [t1, t2, t3, t4] = interpolateTargets(diag.currentScore, Math.max(82, diag.currentScore + 12));
      items.push({
        id: `rkjm-yoy-${diag.code.replace(/[^a-z0-9]/gi, '').toLowerCase()}`,
        snpCode: 'PROSES',
        snpName: `Prioritas Rapor ${diag.code}`,
        raporCode: diag.code,
        sasaranStrategis: `Pemulihan dan penguatan bertahap indikator ${diag.code} (${diag.name}) dari capaian ${diag.currentScore}.`,
        namaProgram: `Akselerasi 4 Tahun Pembenahan ${diag.name}`,
        akarMasalah: diag.apaPenyebabnya,
        skorAwal: round1(diag.currentScore),
        targetTahun1: t1,
        targetTahun2: t2,
        targetTahun3: t3,
        targetTahun4: t4,
        kegiatanTahun1: `${diag.langkahPembelajaran} + ${diag.langkahArkas}`,
        kegiatanTahun2: `${diag.langkahNonArkas} dan evaluasi tindak lanjut hasil belajar tengah periode.`,
        kegiatan3: '',
        kegiatanTahun3: `Penguatan lanjutan inovasi modul ajar dan perluasan praktik baik untuk indikator ${diag.code}.`,
        kegiatanTahun4: `Stabilisasi skor ${diag.code} di kategori Baik/Sangat Baik (>= ${t4}).`,
        estimasiTahun1: diag.estimatedBudget,
        estimasiAnggaran4Tahun: diag.estimatedBudget * 3,
        sumberDana: 'BOS Reguler',
        arkasCode: diag.arkasCode,
        penanggungJawab: `Kepala Sekolah & Koordinator ${diag.dimensionLabel}`,
      } as RkjmProgramItem);
    }
  }

  return {
    npsn: school.npsn,
    schoolName: school.name,
    periodLabel: `${startYear}–${startYear + 4}`,
    startYear,
    visiSingkat: `Mewujudkan ${school.name} yang unggul dalam literasi-numerasi, berkarakter 8 Dimensi Profil Lulusan, aman, nyaman, inklusif, dan berdaya saing pada tahun ${startYear + 4}.`,
    items,
    updatedAt: new Date().toISOString(),
  };
}

export function convertRkjmYear1ToRktItems(
  rkjmPlan: RkjmDocumentPlan,
  raporIndicators: RaporIndicator[],
  school: SchoolProfile
): RktActionItem[] {
  return rkjmPlan.items.map((item, idx) => {
    const primaryCode = item.raporCode.split('/')[0].trim();
    const matchedInd = raporIndicators.find((r) => r.code.toUpperCase() === primaryCode.toUpperCase());
    const isNonCost = item.estimasiTahun1 <= 0 || item.arkasCode === 'NON-ARKAS';

    return {
      id: `rkt-from-rkjm-${item.id}-${idx}`,
      raporCode: primaryCode || item.snpCode,
      raporName: matchedInd ? matchedInd.name : item.snpName,
      currentScore: matchedInd ? matchedInd.score : item.skorAwal,
      category: matchedInd ? matchedInd.label : item.skorAwal >= 70 ? 'Baik' : 'Sedang',
      priorityLevel: idx < 3 ? 'Prioritas Utama (P1)' : idx < 6 ? 'Prioritas Lanjutan (P2)' : 'Pemeliharaan Mutu (P3)',
      rootCause: item.akarMasalah,
      programName: item.namaProgram,
      activityName: item.kegiatanTahun1,
      arkasCode: isNonCost ? 'NON-ARKAS' : item.arkasCode,
      targetIndicator: `Target Tahun 1 RKJM: Skor naik dari ${item.skorAwal} menjadi ${item.targetTahun1}.`,
      estimatedBudget: isNonCost ? 0 : item.estimasiTahun1,
      fundingSource: isNonCost
        ? 'Non-Biaya'
        : item.sumberDana === 'BOS Kinerja'
          ? 'BOS Kinerja'
          : item.sumberDana === 'APBD / DAK'
            ? 'APBD'
            : 'BOS Reguler',
      isNonArkas: isNonCost,
      quarterTimeline: isNonCost ? ['TW1', 'TW2', 'TW3', 'TW4'] : ['TW1', 'TW2', 'TW3'],
      personInCharge: item.penanggungJawab || school.principal || 'Kepala Sekolah',
      notes: `Turunan Tahun 1 RKJM Periode ${rkjmPlan.periodLabel} · ${item.sasaranStrategis}`,
    };
  });
}

export async function createRkjmExcelBuffer(plan: RkjmDocumentPlan, school: SchoolProfile): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'ARP Peta Mutu Sekolah';
  const sheet = workbook.addWorksheet(`RKJM ${plan.periodLabel}`);

  sheet.mergeCells('A1:N1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = `RENCANA KERJA JANGKA MENENGAH (RKJM 4 TAHUN) PERIODE ${plan.periodLabel}`;
  titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FF1E1B4B' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(1).height = 26;

  sheet.mergeCells('A2:N2');
  const subCell = sheet.getCell('A2');
  subCell.value = `${school.name} (NPSN: ${school.npsn}) · ${school.district}, ${school.city} · Visi: ${plan.visiSingkat}`;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF475569' } };
  subCell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  sheet.getRow(2).height = 24;

  const y1 = plan.startYear;
  const headers = [
    'No',
    'SNP / Rapor',
    'Sasaran Strategis',
    'Program 4 Tahun',
    'Akar Masalah',
    'Skor Awal',
    `Target ${y1}/${y1 + 1}`,
    `Target ${y1 + 1}/${y1 + 2}`,
    `Target ${y1 + 2}/${y1 + 3}`,
    `Target ${y1 + 3}/${y1 + 4}`,
    'Fokus Kegiatan Tahun 1',
    'Fokus Kegiatan Tahun 2–4',
    'Kode ARKAS & Sumber Dana',
    'Estimasi 4 Tahun (Rp)',
  ];

  const headerRow = sheet.addRow(headers);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF40189D' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  plan.items.forEach((item, idx) => {
    const row = sheet.addRow([
      idx + 1,
      `${item.snpCode}\n(${item.raporCode})`,
      item.sasaranStrategis,
      item.namaProgram,
      item.akarMasalah,
      item.skorAwal,
      item.targetTahun1,
      item.targetTahun2,
      item.targetTahun3,
      item.targetTahun4,
      item.kegiatanTahun1,
      `Th 2: ${item.kegiatanTahun2}\nTh 3: ${item.kegiatanTahun3}\nTh 4: ${item.kegiatanTahun4}`,
      `${item.arkasCode} · ${item.sumberDana}`,
      item.estimasiAnggaran4Tahun,
    ]);
    row.eachCell((cell, colNum) => {
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF0F172A' } };
      cell.alignment = {
        vertical: 'top',
        horizontal: colNum === 1 || (colNum >= 6 && colNum <= 10) ? 'center' : colNum === 14 ? 'right' : 'left',
        wrapText: true,
      };
      if (colNum === 14) {
        cell.numFmt = '#,##0';
      }
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    });
  });

  const widths = [5, 14, 28, 28, 28, 10, 11, 11, 11, 11, 30, 36, 18, 18];
  widths.forEach((w, i) => {
    sheet.getColumn(i + 1).width = w;
  });

  const buf = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buf as ArrayBuffer);
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function createRkjmDocxBuffer(plan: RkjmDocumentPlan, school: SchoolProfile): Promise<Uint8Array> {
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

  const p = (text: string, bold = false, sizeHalfPt = 21) =>
    `<w:p><w:r><w:rPr>${bold ? '<w:b/>' : ''}<w:sz w:val="${sizeHalfPt}"/></w:rPr><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;

  const formatRp = (n: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

  const total4Yr = plan.items.reduce((acc, it) => acc + it.estimasiAnggaran4Tahun, 0);

  const lines: string[] = [
    p(`RENCANA KERJA JANGKA MENENGAH (RKJM 4 TAHUN) PERIODE ${plan.periodLabel}`, true, 28),
    p(`${school.name} (NPSN: ${school.npsn}) · ${school.district}, ${school.city}`, true, 22),
    p(`Visi Strategis: ${plan.visiSingkat}`, false, 20),
    p(`Total Estimasi Kebutuhan 4 Tahun: ${formatRp(total4Yr)} (${plan.items.length} Program Strategis SNP & PBD)`, true, 20),
    p(''),
    ...plan.items.flatMap((it, idx) => [
      p(`${idx + 1}. [${it.snpCode} | Rapor ${it.raporCode}] ${it.namaProgram}`, true, 23),
      p(`Sasaran Strategis: ${it.sasaranStrategis}`),
      p(`Akar Masalah Rapor: ${it.akarMasalah}`),
      p(`Progresi Skor Target: Awal ${it.skorAwal} -> Th1 (${it.targetTahun1}) -> Th2 (${it.targetTahun2}) -> Th3 (${it.targetTahun3}) -> Th4 (${it.targetTahun4})`, true, 20),
      p(`• Tahun 1 (${plan.startYear}/${plan.startYear + 1}): ${it.kegiatanTahun1}`),
      p(`• Tahun 2 (${plan.startYear + 1}/${plan.startYear + 2}): ${it.kegiatanTahun2}`),
      p(`• Tahun 3 (${plan.startYear + 2}/${plan.startYear + 3}): ${it.kegiatanTahun3}`),
      p(`• Tahun 4 (${plan.startYear + 3}/${plan.startYear + 4}): ${it.kegiatanTahun4}`),
      p(`Pembiayaan: ${it.arkasCode} (${it.sumberDana}) · Tahun 1: ${formatRp(it.estimasiTahun1)} · Total 4 Thn: ${formatRp(it.estimasiAnggaran4Tahun)} · PJ: ${it.penanggungJawab}`),
      p(''),
    ]),
    p(`Mengetahui, Pengawas Pembina: ${school.supervisor || '-'} (NIP. ${school.supervisorNip || '-'})`, true),
    p(`Kepala Satuan Pendidikan: ${school.principal || '-'} (NIP. ${school.principalNip || '-'})`, true),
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

export function loadPersistedRkjmPlan(
  npsn: string,
  storage?: StorageLike | null
): RkjmDocumentPlan | null {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return null;
  try {
    const raw = store.getItem(`${ARP_RKJM_STORAGE_KEY}_${npsn}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RkjmDocumentPlan;
    if (!parsed || !Array.isArray(parsed.items) || parsed.items.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function savePersistedRkjmPlan(
  plan: RkjmDocumentPlan,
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
    store.setItem(`${ARP_RKJM_STORAGE_KEY}_${plan.npsn}`, JSON.stringify(plan));
    return true;
  } catch {
    return false;
  }
}
