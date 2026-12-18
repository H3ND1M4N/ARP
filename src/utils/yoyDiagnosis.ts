import { RaporIndicator, SchoolProfile, SnpStandardData } from '../data/simantapData';
import { RktActionItem } from './petaMutuMath';

export type YoyChangeStatus = 'Menurun' | 'Stagnan' | 'Meningkat' | 'Data Baru';

export interface YoyIndicatorDiagnosis {
  code: string;
  name: string;
  dimensionLabel: string;
  currentScore: number;
  previousScore: number | null;
  diff: number | null;
  diffText: string;
  status: YoyChangeStatus;
  categoryLabel: 'Baik' | 'Sedang' | 'Kurang';
  priorityScore: number; // Lower = higher urgency
  apaPenyebabnya: string;
  dampakSekolah: string;
  langkahPembelajaran: string; // Intrakurikuler / Kurikulum / Deep Learning
  langkahNonArkas: string; // Rp 0 / Kombel / Supervisi / Budaya Sekolah
  langkahArkas: string; // Program berbayar BOSP
  arkasCode: string;
  estimatedBudget: number;
  targetTahunDepan: number;
}

export interface YoyComparisonSummary {
  totalIndicators: number;
  menurunCount: number;
  stagnanCount: number;
  meningkatCount: number;
  baruCount: number;
  needAttentionCount: number;
  averageCurrentScore: number;
  averagePreviousScore: number | null;
  averageDiff: number | null;
  diagnoses: YoyIndicatorDiagnosis[];
  topUrgentFixes: YoyIndicatorDiagnosis[];
}

function parseNumericDelta(delta?: string): number | null {
  if (!delta) return null;
  const trimmed = String(delta).trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(',', '.');
  const match = normalized.match(/([+-]?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = Number(match[1]);
  if (Number.isNaN(num)) return null;
  if (/turun/i.test(trimmed) && num > 0) return -num;
  return num;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

function getDimensionMeta(code: string, name: string): {
  domainKey: 'A1' | 'A2' | 'A3' | 'D1' | 'D4' | 'D8' | 'D10' | 'C' | 'E' | 'GENERIC';
  dimensionLabel: string;
} {
  const upper = code.trim().toUpperCase();
  const lowerName = name.toLowerCase();

  if (upper.startsWith('A.1') || lowerName.includes('literasi')) {
    return { domainKey: 'A1', dimensionLabel: 'Mutu & Relevansi Hasil Belajar (Literasi)' };
  }
  if (upper.startsWith('A.2') || lowerName.includes('numerasi')) {
    return { domainKey: 'A2', dimensionLabel: 'Mutu & Relevansi Hasil Belajar (Numerasi)' };
  }
  if (upper.startsWith('A.3') || lowerName.includes('karakter')) {
    return { domainKey: 'A3', dimensionLabel: 'Karakter & Profil Lulusan' };
  }
  if (upper.startsWith('D.10') || lowerName.includes('inklusiv') || lowerName.includes('disabilitas')) {
    return { domainKey: 'D10', dimensionLabel: 'Iklim Inklusivitas & Ramah Disabilitas' };
  }
  if (upper.startsWith('D.4') || lowerName.includes('keamanan') || lowerName.includes('perundungan')) {
    return { domainKey: 'D4', dimensionLabel: 'Iklim Keamanan Satuan Pendidikan' };
  }
  if (upper.startsWith('D.8') || lowerName.includes('kebinekaan')) {
    return { domainKey: 'D8', dimensionLabel: 'Iklim Kebinekaan & Toleransi' };
  }
  if (upper.startsWith('D.') || lowerName.includes('pembelajaran') || lowerName.includes('refleksi')) {
    return { domainKey: 'D1', dimensionLabel: 'Kualitas Proses Pembelajaran' };
  }
  if (upper.startsWith('C.') || lowerName.includes('ptk') || lowerName.includes('guru') || lowerName.includes('sertifikasi')) {
    return { domainKey: 'C', dimensionLabel: 'Kompetensi & Kinerja PTK' };
  }
  if (upper.startsWith('E.') || lowerName.includes('partisipasi') || lowerName.includes('anggaran') || lowerName.includes('kelola')) {
    return { domainKey: 'E', dimensionLabel: 'Pengelolaan Satuan Pendidikan' };
  }

  return { domainKey: 'GENERIC', dimensionLabel: 'Indikator Mutu Sekolah' };
}

function buildDomainCauseAndSolution(
  domainKey: ReturnType<typeof getDimensionMeta>['domainKey'],
  ind: RaporIndicator,
  status: YoyChangeStatus,
  diff: number | null,
  lowestSnp?: SnpStandardData
): {
  apaPenyebabnya: string;
  dampakSekolah: string;
  langkahPembelajaran: string;
  langkahNonArkas: string;
  langkahArkas: string;
  arkasCode: string;
  estimatedBudget: number;
} {
  const snpHint = lowestSnp ? `${lowestSnp.name} (skor ${lowestSnp.score})` : 'Standar Proses dan Sarpras';
  const diffAbs = diff !== null ? Math.abs(diff).toFixed(1) : null;

  const trajectoryText =
    status === 'Menurun'
      ? `Skor turun ${diffAbs ?? ''} poin dari tahun lalu`
      : status === 'Stagnan'
        ? `Skor cenderung stagnan (${diff !== null && diff >= 0 ? `+${diff.toFixed(1)}` : '0'} poin) dibanding tahun lalu`
        : status === 'Meningkat'
          ? `Skor naik +${diffAbs ?? ''} poin namun tetap memerlukan pengawalan konsisten`
          : 'Data tahun sebelumnya belum tercantum di berkas, analisis bertumpu pada posisi skor saat ini';

  switch (domainKey) {
    case 'A1':
      return {
        apaPenyebabnya: `${trajectoryText}. Akar masalah pada ${ind.name} (${ind.score}) umumnya disebabkan keterbatasan buku bacaan non-pelajaran bergambar ramah anak, pembelajaran masih dominan teks hafalan daripada pemahaman teks informasi & inferensi, serta belum optimalnya pojok baca kelas (berkorelasi dengan ${snpHint}).`,
        dampakSekolah: 'Siswa kesulitan memahami soal cerita lintas mata pelajaran dan menyimpulkan bacaan panjang.',
        langkahPembelajaran: 'Terapkan metode membaca kritis/deep reading 15 menit terintegrasi ke seluruh mapel + asesmen formatif pemahaman teks informasi di Kurikulum (KSP).',
        langkahNonArkas: 'Gerakan Membaca Senyap 15 Menit Sebelum Jam Pertama & Jurnal Baca Harian tanpa biaya (Rp 0), disertai tukar pinjam buku antar kelas lewat Kombel.',
        langkahArkas: 'Revitalisasi Perpustakaan, Pojok Baca Kelas & Pengadaan Buku Bacaan Bermutu Non-Teks.',
        arkasCode: '02.02.01',
        estimatedBudget: 4500000,
      };

    case 'A2':
      return {
        apaPenyebabnya: `${trajectoryText}. Capaian ${ind.name} (${ind.score}) lemah karena guru masih dominan ceramah rumus tanpa benda konkrit, kurangnya latihan soal penalaran kontekstual sehari-hari, serta minimnya alat peraga manipulatif matematika (berhulu pada ${snpHint}).`,
        dampakSekolah: 'Peserta didik lemah dalam pemecahan masalah kuantitatif, pengukuran, dan literasi data.',
        langkahPembelajaran: 'Terapkan Pembelajaran Mendalam (PjBL/inkuiri kontekstual) di kelas dengan menghubungkan materi matematika dengan lingkungan sekitar dan asesmen diagnostik awal.',
        langkahNonArkas: 'Pertemuan Kombel Dwi-Mingguan (Rp 0) khusus bedah soal numerasi kontekstual, peer-coaching guru, dan pemanfaatan materi Ruang GTK.',
        langkahArkas: 'Bimtek Guru Numerasi Kontekstual & Pengadaan Kit Alat Peraga Manipulatif Matematika.',
        arkasCode: '03.03.02',
        estimatedBudget: 5200000,
      };

    case 'A3':
      return {
        apaPenyebabnya: `${trajectoryText}. Pembentukan karakter (${ind.name}: ${ind.score}) belum merata karena kegiatan kokurikuler belum sepenuhnya mengaitkan refleksi nilai gotong royong, kemandirian, dan bernalar kritis ke perilaku harian di kelas.`,
        dampakSekolah: 'Kebiasaan positif belum membudaya konsisten di luar jam proyek kokurikuler.',
        langkahPembelajaran: 'Integrasikan 8 Dimensi Profil Lulusan dan 4 Olahan Holistik dalam modul Kokurikuler lintas mata pelajaran yang bermakna dan menggembirakan.',
        langkahNonArkas: 'Pembiasaan Jumat Bersih Gotong Royong, Piket Kepemimpinan Siswa, dan Apresiasi Perilaku Positif Harian (Rp 0).',
        langkahArkas: 'Pengembangan Pembelajaran Berbasis Projek (P5) Karakter & Kewirausahaan Kearifan Lokal.',
        arkasCode: '03.03.04',
        estimatedBudget: 3500000,
      };

    case 'D1':
      return {
        apaPenyebabnya: `${trajectoryText}. Kualitas pembelajaran (${ind.score}) dipengaruhi variasi perangkat ajar berdiferensiasi yang masih minim, manajemen kelas interaktif belum merata, serta frekuensi supervisi klinis & umpan balik konstruktif kepala sekolah yang perlu ditingkatkan.`,
        dampakSekolah: 'Siswa dengan kecepatan belajar beragam belum terlayani optimal dalam pembelajaran aktif.',
        langkahPembelajaran: 'Wajibkan setiap guru menerapkan asesmen diagnostik awal, diferensiasi konten/proses, dan refleksi akhir bermakna di setiap RPP/Modul Ajar KSP.',
        langkahNonArkas: 'Supervisi Klinis Akademik Kepala Sekolah & Observasi Kelas Sejawat Antar Guru di Forum Kombel (Rp 0).',
        langkahArkas: 'Workshop KKG/Kombel Penyusunan Modul Ajar Berdiferensiasi & Asesmen Formatif.',
        arkasCode: '02.06.01',
        estimatedBudget: 2500000,
      };

    case 'D4':
      return {
        apaPenyebabnya: `${trajectoryText}. Pada ${ind.name} (${ind.score}), celah muncul apabila SOP Tim Pencegahan dan Penanganan Kekerasan (TPPK) belum disosialisasikan berkala, kurangnya pengawasan titik rawan istirahat, atau kanal aduan aman siswa belum berjalan rutin.`,
        dampakSekolah: 'Berpotensi menurunkan rasa aman psikologis dan kenyamanan belajar peserta didik.',
        langkahPembelajaran: 'Sisipkan materi disiplin positif, kesepakatan kelas ramah anak, dan edukasi anti-perundungan dalam budaya sekolah di KSP.',
        langkahNonArkas: 'Piket Satgas TPPK saat jam istirahat, Apel Deklarasi Sekolah Aman & Nyaman, dan Konseling Wali Kelas berkala (Rp 0).',
        langkahArkas: 'Penguatan Kapasitas TPPK, Kampanye Anti-Perundungan (PPKSP) & Papan Layanan Aduan Aman.',
        arkasCode: '03.03.11',
        estimatedBudget: 1500000,
      };

    case 'D8':
      return {
        apaPenyebabnya: `${trajectoryText}. ${ind.name} (${ind.score}) perlu diperkuat jika ruang perjumpaan lintas budaya/agama dan pemahaman toleransi keberagaman di lingkungan sekolah belum terprogram rutin sepanjang tahun.`,
        dampakSekolah: 'Kesadaran penghargaan keberagaman dan kesetaraan hak warga sekolah belum teruji dalam praktik nyata.',
        langkahPembelajaran: 'Rancang proyek kokurikuler bertema Kebinekaan Nusantara, dialog toleransi, dan kolaborasi inklusif antar siswa.',
        langkahNonArkas: 'Pekan Sapa Budaya & Kolaborasi Lintas Kelas dalam agenda upacara atau pembiasaan pagi (Rp 0).',
        langkahArkas: 'Gelar Budaya Nusantara, Dialog Kebinekaan & Projek Penguatan Toleransi Sekolah.',
        arkasCode: '03.03.04',
        estimatedBudget: 2000000,
      };

    case 'D10':
      return {
        apaPenyebabnya: `${trajectoryText}. Skor ${ind.name} (${ind.score}) tertahan karena pendidik belum terlatih menyusun Program Pembelajaran Individual (PPI) bagi siswa berkebutuhan khusus/lambat belajar, serta minimnya sarana belajar taktil dan akses ramah disabilitas.`,
        dampakSekolah: 'Siswa dengan hambatan belajar atau kebutuhan khusus kurang memperoleh layanan adaptif yang adil.',
        langkahPembelajaran: 'Masukkan panduan identifikasi dini kebutuhan belajar & skema akomodasi kurikulum adaptif di Bab Pengorganisasian Pembelajaran KSP.',
        langkahNonArkas: 'Pendampingan Sejawat Penyusunan PPI & Pemetaan Kebutuhan Belajar Siswa di Awal Semester (Rp 0).',
        langkahArkas: 'Pelatihan Layanan Inklusif Guru & Pengadaan Media Pembelajaran Adaptif Ramah Disabilitas.',
        arkasCode: '03.03.18',
        estimatedBudget: 2500000,
      };

    case 'C':
      return {
        apaPenyebabnya: `${trajectoryText}. Indikator PTK (${ind.name}: ${ind.score}) menandakan keikutsertaan guru dalam pelatihan terstruktur, praktik baik di Ruang GTK, serta kolaborasi pengajaran berbasis refleksi masih perlu dipercepat.`,
        dampakSekolah: 'Inovasi pedagogi antar kelas tidak merata dan berdampak langsung ke literasi-numerasi siswa.',
        langkahPembelajaran: 'Jadwalkan refleksi pembelajaran terintegrasi dalam kalender akademik KSP minimal 2 kali setiap semester.',
        langkahNonArkas: 'Optimalisasi Kombel Sekolah Mingguan, Berbagi Praktik Baik & Pendampingan Kepala Sekolah (Rp 0).',
        langkahArkas: 'Peningkatan Kompetensi PTK & Bimtek Pembelajaran Mendalam Berbasis Rapor Pendidikan.',
        arkasCode: '04.06.05',
        estimatedBudget: 3500000,
      };

    case 'E':
      return {
        apaPenyebabnya: `${trajectoryText}. Pada aspek tata kelola (${ind.name}: ${ind.score}), tantangan utama biasanya keterlibatan komite/orang tua dalam program sekolah dan ketepatan alokasi anggaran BOSP terhadap prioritas benahi masih belum selaras.`,
        dampakSekolah: 'Dukungan ekosistem orang tua kurang maksimal dan belanja anggaran berisiko kurang tepat sasaran.',
        langkahPembelajaran: 'Libatkan perwakilan komite dan orang tua saat penyusunan serta sosialisasi KSP, RKJM, dan RKT tahunan.',
        langkahNonArkas: 'Forum Paguyuban Orang Tua Per Kelas & Transparansi Realisasi RKT-RKAS di Papan Informasi Sekolah (Rp 0).',
        langkahArkas: 'Rapat Kerja Penyusunan KSP-RKT-ARKAS Partisipatif & Penguatan Tata Kelola Sekolah.',
        arkasCode: '02.03.01',
        estimatedBudget: 1800000,
      };

    default:
      return {
        apaPenyebabnya: `${trajectoryText}. Indikator ${ind.name} (${ind.score}) belum mencapai target optimal karena konsistensi pelaksanaan program belajar, evaluasi berkala guru, serta dukungan sarana prasarana (${snpHint}) masih perlu diperkuat.`,
        dampakSekolah: 'Menahan peningkatan indeks mutu satuan pendidikan pada tahun berjalan.',
        langkahPembelajaran: `Tambahkan penguatan materi dan asesmen formatif untuk indikator ${ind.name} ke dalam perangkat ajar KSP.`,
        langkahNonArkas: `Pantau capaian indikator ${ind.code} setiap bulan melalui forum Kombel & supervisi kepala sekolah (Rp 0).`,
        langkahArkas: `Program Pembenahan Indikator ${ind.code} (${ind.name}) Terintegrasi PBD.`,
        arkasCode: '08.04.01',
        estimatedBudget: 2000000,
      };
  }
}

export function buildYoyComparisonSummary(
  raporIndicators: RaporIndicator[],
  snpStandards: SnpStandardData[] = []
): YoyComparisonSummary {
  const lowestSnp = [...snpStandards].sort((a, b) => a.score - b.score)[0];

  const diagnoses: YoyIndicatorDiagnosis[] = raporIndicators.map((ind) => {
    const parsedDelta = parseNumericDelta(ind.delta);
    let previousScore: number | null =
      ind.previousScore !== null && ind.previousScore !== undefined && !Number.isNaN(Number(ind.previousScore))
        ? round2(Number(ind.previousScore))
        : null;

    if (previousScore === null && parsedDelta !== null) {
      const derived = round2(ind.score - parsedDelta);
      if (derived >= 0 && derived <= 100) {
        previousScore = derived;
      }
    }

    const diff = previousScore !== null ? round2(ind.score - previousScore) : parsedDelta;

    let status: YoyChangeStatus = 'Data Baru';
    if (diff !== null) {
      if (diff <= -0.5) status = 'Menurun';
      else if (diff >= 1.5) status = 'Meningkat';
      else status = 'Stagnan';
    }

    const diffText =
      diff === null
        ? ind.delta || '—'
        : diff > 0
          ? `+${diff.toFixed(1)}`
          : diff < 0
            ? diff.toFixed(1)
            : '0.0';

    const meta = getDimensionMeta(ind.code, ind.name);
    const guide = buildDomainCauseAndSolution(meta.domainKey, ind, status, diff, lowestSnp);

    // Urgency ranking: declining scores first, then Kurang/Sedang, then lowest score
    let urgency = ind.score;
    if (status === 'Menurun') urgency -= 40;
    else if (status === 'Stagnan') urgency -= 15;
    if (ind.label === 'Kurang') urgency -= 30;
    else if (ind.label === 'Sedang') urgency -= 15;

    const targetTahunDepan = Math.min(98, round2(Math.max(ind.score + 4.5, ind.label === 'Baik' ? ind.score + 2.5 : 74)));

    return {
      code: ind.code,
      name: ind.name,
      dimensionLabel: meta.dimensionLabel,
      currentScore: round2(ind.score),
      previousScore,
      diff,
      diffText,
      status,
      categoryLabel: ind.label,
      priorityScore: round2(urgency),
      apaPenyebabnya: guide.apaPenyebabnya,
      dampakSekolah: guide.dampakSekolah,
      langkahPembelajaran: guide.langkahPembelajaran,
      langkahNonArkas: guide.langkahNonArkas,
      langkahArkas: guide.langkahArkas,
      arkasCode: guide.arkasCode,
      estimatedBudget: guide.estimatedBudget,
      targetTahunDepan,
    };
  });

  const sortedByUrgency = [...diagnoses].sort((a, b) => a.priorityScore - b.priorityScore);

  const menurunCount = diagnoses.filter((d) => d.status === 'Menurun').length;
  const stagnanCount = diagnoses.filter((d) => d.status === 'Stagnan').length;
  const meningkatCount = diagnoses.filter((d) => d.status === 'Meningkat').length;
  const baruCount = diagnoses.filter((d) => d.status === 'Data Baru').length;
  const needAttentionCount = diagnoses.filter(
    (d) => d.status === 'Menurun' || d.categoryLabel !== 'Baik' || (d.status === 'Stagnan' && d.currentScore < 75)
  ).length;

  const avgCurrent =
    diagnoses.length > 0
      ? round2(diagnoses.reduce((s, d) => s + d.currentScore, 0) / diagnoses.length)
      : 0;

  const withPrev = diagnoses.filter((d) => d.previousScore !== null);
  const avgPrev =
    withPrev.length > 0
      ? round2(withPrev.reduce((s, d) => s + (d.previousScore ?? 0), 0) / withPrev.length)
      : null;

  const averageDiff = avgPrev !== null ? round2(avgCurrent - avgPrev) : null;

  return {
    totalIndicators: diagnoses.length,
    menurunCount,
    stagnanCount,
    meningkatCount,
    baruCount,
    needAttentionCount,
    averageCurrentScore: avgCurrent,
    averagePreviousScore: avgPrev,
    averageDiff,
    diagnoses,
    topUrgentFixes: sortedByUrgency.slice(0, 4),
  };
}

export function buildRktActionFromDiagnosis(
  diag: YoyIndicatorDiagnosis,
  school: SchoolProfile,
  preferNonCost: boolean = false
): RktActionItem {
  return {
    id: `rkt-yoy-${diag.code.replace(/[^a-z0-9]/gi, '').toLowerCase()}-${preferNonCost ? 'non' : 'ark'}-${Date.now()}`,
    raporCode: diag.code,
    raporName: diag.name,
    currentScore: diag.currentScore,
    category: diag.categoryLabel,
    priorityLevel:
      diag.status === 'Menurun' || diag.categoryLabel === 'Kurang'
        ? 'Prioritas Utama (P1)'
        : diag.categoryLabel === 'Sedang'
          ? 'Prioritas Lanjutan (P2)'
          : 'Pemeliharaan Mutu (P3)',
    rootCause: diag.apaPenyebabnya,
    programName: preferNonCost
      ? `Pembiasaan & Kombel Pembenahan ${diag.name} (Non-ARKAS)`
      : `Program Pembenahan ${diag.name} (${diag.dimensionLabel})`,
    activityName: preferNonCost ? diag.langkahNonArkas : diag.langkahArkas,
    arkasCode: preferNonCost ? 'NON-ARKAS' : diag.arkasCode,
    targetIndicator: `Skor ${diag.code} meningkat dari ${diag.currentScore} menuju ${diag.targetTahunDepan} pada tahun ajaran berikutnya.`,
    estimatedBudget: preferNonCost ? 0 : diag.estimatedBudget,
    fundingSource: preferNonCost ? 'Non-Biaya' : 'BOS Reguler',
    isNonArkas: preferNonCost,
    quarterTimeline: preferNonCost ? ['TW1', 'TW2', 'TW3', 'TW4'] : ['TW1', 'TW2', 'TW3'],
    personInCharge: `Kepala Sekolah (${school.principal || '-'}) & Tim Pengembang Sekolah`,
    notes: diag.langkahPembelajaran,
  };
}
